// src/modules/product-pages/shared/media/product-media.service.ts

import { Executor, withTransaction } from '../../../../config/database';
import {
  AUDIT_ACTIONS,
  ContentStatus,
  isPubliclyServableEntityType,
  LIMITS,
  ProductMediaKey,
  ProductMediaKind,
} from '../../../../config/constants';
import { ConflictError } from '../../../../core/errors/ConflictError';
import { NotFoundError } from '../../../../core/errors/NotFoundError';
import { ValidationError } from '../../../../core/errors/ValidationError';
import { RequestContext } from '../../../../core/types/common.types';
import * as auditLogService from '../../../audit-logs/services/audit-log.service';
import * as fileRepository from '../../../files/repositories/file.repository';
import { parseHeading } from '../../../home-page/utils/heading-markup';
import { assertUsableImageFile, resolveImageSource } from '../../../home-page/utils/image-asset';
import * as repo from './product-media.repository';
import {
  MediaScope,
  ProductMediaItem,
  ProductMediaOverview,
  ProductMediaSection,
  PublicProductMedia,
  PublicProductMediaSection,
  ResolvedProductMediaItem,
  SaveProductMediaItemInput,
  UpdateProductMediaSectionInput,
} from './product-media.types';

const MODULE = 'product_pages';
const SECTION_ENTITY = 'product_media_section';
const ITEM_ENTITY = 'product_media_item';

const MAX_ITEMS: Readonly<Record<ProductMediaKind, number>> = {
  VIDEO: LIMITS.MAX_PRODUCT_VIDEOS,
  IMAGE: LIMITS.MAX_PRODUCT_IMAGES,
};

/** Any shape is fine - the gallery crops its tiles and opens the whole picture. */
const IMAGE_SPEC = { label: 'Image', width: 600, height: 400, ratioTolerance: null };
const POSTER_SPEC = { label: 'Cover image', width: 640, height: 360, ratioTolerance: null };

const resolveItem = async (item: ProductMediaItem): Promise<ResolvedProductMediaItem> => ({
  ...item,
  // The same lookup serves a video: it only turns a link or a file id into a URL.
  media: await resolveImageSource(item.mediaUrl, item.mediaFileId),
  poster: await resolveImageSource(item.posterUrl, item.posterFileId),
});

const resolveItems = (items: ProductMediaItem[]): Promise<ResolvedProductMediaItem[]> =>
  Promise.all(items.map(resolveItem));

const assertUsableVideoFile = async (fileId: string): Promise<void> => {
  const file = await fileRepository.findById(fileId);
  const problem = !file
    ? { message: 'No such uploaded file, or it has been deleted', code: 'UNKNOWN_FILE' }
    : !file.mimeType.startsWith('video/')
      ? { message: `Expected an MP4 or WebM video, got ${file.mimeType}`, code: 'INVALID_FILE_TYPE' }
      : !isPubliclyServableEntityType(file.entityType)
        ? { message: 'Upload the video through this form', code: 'FILE_NOT_PUBLIC' }
        : null;
  if (problem) {
    throw new ValidationError('The video cannot be used', [{ field: 'mediaFileId', ...problem }]);
  }
};

/** Checks only the files that changed, so an old row can still be renamed. */
const assertUsableFiles = async (
  kind: ProductMediaKind,
  input: SaveProductMediaItemInput,
  existing: ProductMediaItem | null,
): Promise<void> => {
  if (input.mediaFileId && input.mediaFileId !== existing?.mediaFileId) {
    if (kind === 'VIDEO') await assertUsableVideoFile(input.mediaFileId);
    else await assertUsableImageFile(input.mediaFileId, IMAGE_SPEC, 'mediaFileId');
  }
  if (input.posterFileId && input.posterFileId !== existing?.posterFileId) {
    await assertUsableImageFile(input.posterFileId, POSTER_SPEC, 'posterFileId');
  }
};

const lock = async (scope: MediaScope, client: Executor): Promise<ProductMediaSection> => {
  const section = await repo.lockSection(scope, client);
  if (!section) throw new NotFoundError('Product media section');
  return section;
};

const requireItem = async (
  scope: MediaScope,
  id: string,
  client?: Executor,
): Promise<ProductMediaItem> => {
  const item = await repo.findItem(scope, id, client);
  if (!item) throw new NotFoundError(scope.kind === 'VIDEO' ? 'Video' : 'Image');
  return item;
};

const summary = (item: ProductMediaItem) => ({
  product: item.productKey,
  kind: item.kind,
  title: item.title,
  status: item.status,
  mediaUrl: item.mediaUrl,
  mediaFileId: item.mediaFileId,
});

// ── reads ─────────────────────────────────────────────────────────────────

export const getOverview = async (scope: MediaScope): Promise<ProductMediaOverview> => {
  const [section, items] = await Promise.all([repo.findSection(scope), repo.findItems(scope)]);
  if (!section) throw new NotFoundError('Product media section');
  return { section, items: await resolveItems(items), maxItems: MAX_ITEMS[scope.kind] };
};

export const getItem = async (scope: MediaScope, id: string): Promise<ResolvedProductMediaItem> =>
  resolveItem(await requireItem(scope, id));

// ── the section ───────────────────────────────────────────────────────────

export const updateSection = async (
  scope: MediaScope,
  input: UpdateProductMediaSectionInput,
  context: RequestContext,
): Promise<ProductMediaOverview> => {
  await withTransaction(async (client) => {
    const before = await lock(scope, client);
    await repo.updateSection(scope, input, context.adminId, client);
    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.PRODUCT_MEDIA_SECTION_UPDATED,
        module: MODULE,
        entityType: SECTION_ENTITY,
        oldValues: { ...scope, heading: before.heading },
        newValues: { ...scope, heading: input.heading },
      },
      context,
      client,
    );
  });
  return getOverview(scope);
};

/** Shows or hides the whole section on the product page. */
export const setEnabled = async (
  scope: MediaScope,
  enabled: boolean,
  context: RequestContext,
): Promise<ProductMediaOverview> => {
  await withTransaction(async (client) => {
    const before = await lock(scope, client);
    await repo.updateEnabled(scope, enabled, context.adminId, client);
    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.PRODUCT_MEDIA_SECTION_UPDATED,
        module: MODULE,
        entityType: SECTION_ENTITY,
        oldValues: { ...scope, enabled: before.enabled },
        newValues: { ...scope, enabled },
      },
      context,
      client,
    );
  });
  return getOverview(scope);
};

// ── the items ─────────────────────────────────────────────────────────────

export const createItem = async (
  scope: MediaScope,
  input: SaveProductMediaItemInput,
  context: RequestContext,
): Promise<ResolvedProductMediaItem> => {
  await assertUsableFiles(scope.kind, input, null);
  const created = await withTransaction(async (client) => {
    await lock(scope, client);
    const max = MAX_ITEMS[scope.kind];
    if ((await repo.findItems(scope, undefined, client)).length >= max) {
      throw new ConflictError(
        `This section holds at most ${max} ${scope.kind === 'VIDEO' ? 'videos' : 'images'}. Delete one first.`,
      );
    }
    const item = await repo.createItem(scope, input, context.adminId, client);
    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.PRODUCT_MEDIA_ITEM_CREATED,
        module: MODULE,
        entityType: ITEM_ENTITY,
        entityId: item.id,
        newValues: summary(item),
      },
      context,
      client,
    );
    return item;
  });
  return resolveItem(created);
};

export const updateItem = async (
  scope: MediaScope,
  id: string,
  input: SaveProductMediaItemInput,
  context: RequestContext,
): Promise<ResolvedProductMediaItem> => {
  await assertUsableFiles(scope.kind, input, await requireItem(scope, id));
  const updated = await withTransaction(async (client) => {
    await lock(scope, client);
    const before = await requireItem(scope, id, client);
    const item = await repo.updateItem(id, input, context.adminId, client);
    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.PRODUCT_MEDIA_ITEM_UPDATED,
        module: MODULE,
        entityType: ITEM_ENTITY,
        entityId: id,
        oldValues: summary(before),
        newValues: summary(item),
      },
      context,
      client,
    );
    return item;
  });
  return resolveItem(updated);
};

export const setItemStatus = async (
  scope: MediaScope,
  id: string,
  status: ContentStatus,
  context: RequestContext,
): Promise<ResolvedProductMediaItem> => {
  const updated = await withTransaction(async (client) => {
    await lock(scope, client);
    const before = await requireItem(scope, id, client);
    const item = await repo.updateItemStatus(id, status, context.adminId, client);
    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.PRODUCT_MEDIA_ITEM_UPDATED,
        module: MODULE,
        entityType: ITEM_ENTITY,
        entityId: id,
        oldValues: summary(before),
        newValues: summary(item),
      },
      context,
      client,
    );
    return item;
  });
  return resolveItem(updated);
};

export const reorderItems = async (
  scope: MediaScope,
  ids: string[],
  context: RequestContext,
): Promise<ProductMediaOverview> => {
  await withTransaction(async (client) => {
    await lock(scope, client);
    const current = new Set((await repo.findItems(scope, undefined, client)).map((i) => i.id));
    if (ids.length !== current.size || ids.some((id) => !current.has(id))) {
      throw new ValidationError('The order must list every item in this section', [
        {
          field: 'ids',
          message: 'The list has changed since it was opened. Refresh the page and try again.',
          code: 'INCOMPLETE_ORDER',
        },
      ]);
    }
    await repo.applyOrder(ids, context.adminId, client);
    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.PRODUCT_MEDIA_ITEMS_REORDERED,
        module: MODULE,
        entityType: ITEM_ENTITY,
        newValues: { ...scope, order: ids },
      },
      context,
      client,
    );
  });
  return getOverview(scope);
};

export const removeItem = async (
  scope: MediaScope,
  id: string,
  context: RequestContext,
): Promise<void> => {
  await withTransaction(async (client) => {
    await lock(scope, client);
    const before = await requireItem(scope, id, client);
    await repo.removeItem(id, client);
    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.PRODUCT_MEDIA_ITEM_DELETED,
        module: MODULE,
        entityType: ITEM_ENTITY,
        entityId: id,
        oldValues: summary(before),
      },
      context,
      client,
    );
  });
};

// ── the website-facing read ───────────────────────────────────────────────

const getPublishedSection = async (
  scope: MediaScope,
): Promise<PublicProductMediaSection | null> => {
  const section = await repo.findSection(scope);
  if (!section?.enabled) return null;

  const items = (await resolveItems(await repo.findItems(scope, 'ACTIVE'))).flatMap((item) =>
    item.media
      ? [{ id: item.id, title: item.title, caption: item.caption, src: item.media, poster: item.poster }]
      : [],
  );
  if (items.length === 0) return null;

  return {
    eyebrow: section.eyebrow,
    headingLines: parseHeading(section.heading),
    subtext: section.subtext,
    items,
  };
};

export const getPublished = async (productKey: ProductMediaKey): Promise<PublicProductMedia> => {
  const [videos, images] = await Promise.all([
    getPublishedSection({ productKey, kind: 'VIDEO' }),
    getPublishedSection({ productKey, kind: 'IMAGE' }),
  ]);
  return { videos, images };
};
