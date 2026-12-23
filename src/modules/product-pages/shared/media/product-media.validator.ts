// src/modules/product-pages/shared/media/product-media.validator.ts

import {
  CONTENT_STATUSES,
  ContentStatus,
  LIMITS,
  PRODUCT_MEDIA_KEYS,
  ProductMediaKey,
  ProductMediaKind,
} from '../../../../config/constants';
import { NotFoundError } from '../../../../core/errors/NotFoundError';
import { Validator, validator } from '../../../../core/utils/validation';
import { hasBalancedAccentMarkers } from '../../../home-page/utils/heading-markup';
import {
  MediaScope,
  SaveProductMediaItemInput,
  UpdateProductMediaSectionInput,
} from './product-media.types';

const URL_MAX = 1000;

/** The path segment each kind is served under. */
const KIND_BY_SEGMENT: Readonly<Record<string, ProductMediaKind>> = {
  videos: 'VIDEO',
  images: 'IMAGE',
};

const YOUTUBE_ID = /^[\w-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
]);

export function validateProductKey(raw: string | undefined): ProductMediaKey {
  if (!raw || !(PRODUCT_MEDIA_KEYS as readonly string[]).includes(raw)) {
    throw new NotFoundError('Product page');
  }
  return raw as ProductMediaKey;
}

export function validateMediaScope(params: Record<string, string | undefined>): MediaScope {
  const kind = Object.prototype.hasOwnProperty.call(KIND_BY_SEGMENT, params.kind ?? '')
    ? KIND_BY_SEGMENT[params.kind as string]
    : undefined;
  if (!kind) throw new NotFoundError('Product media section');
  return { productKey: validateProductKey(params.product), kind };
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** The 11-character id of a YouTube watch, share, shorts or embed link. */
function youtubeId(url: URL): string | null {
  if (!YOUTUBE_HOSTS.has(url.hostname.toLowerCase())) return null;
  const parts = url.pathname.split('/').filter(Boolean);
  const id =
    url.hostname.toLowerCase() === 'youtu.be'
      ? parts[0]
      : parts[0] === 'watch'
        ? url.searchParams.get('v')
        : ['embed', 'shorts', 'live'].includes(parts[0] ?? '')
          ? parts[1]
          : null;
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** An https:// link, or a path on the website itself. Nothing else is safe in a src. */
function checkSource(v: Validator, field: string, value: string): void {
  const ok = value.startsWith('/')
    ? !/^\/[/\\]/.test(value)
    : ['https:', 'http:'].includes(parseUrl(value)?.protocol ?? '');
  v.custom(
    ok,
    field,
    `${field} must be a full https:// link or a website path starting with /`,
    'INVALID_URL',
  );
}

function checkVideoSource(v: Validator, field: string, value: string): void {
  checkSource(v, field, value);
  const parsed = parseUrl(value.startsWith('/') ? `https://site.invalid${value}` : value);
  if (!parsed) return;
  v.custom(
    /\.(mp4|webm)$/i.test(parsed.pathname) || youtubeId(parsed) !== null,
    field,
    `${field} must be a YouTube video link, or a link to an .mp4 or .webm file`,
    'UNSUPPORTED_VIDEO_LINK',
  );
}

export function validateUpdateMediaSection(body: unknown): UpdateProductMediaSectionInput {
  const v = validator(body);
  const heading = v.requiredString('heading', { min: 3, max: 300 });
  if (heading) {
    v.custom(
      hasBalancedAccentMarkers(heading),
      'heading',
      'heading has an unclosed ** accent marker; wrap accented words as **like this**',
      'UNBALANCED_ACCENT_MARKER',
    );
  }
  const dto = {
    eyebrow: v.optionalString('eyebrow', { min: 2, max: 120 }) ?? null,
    heading,
    subtext: v.optionalString('subtext', { min: 3, max: 600 }) ?? null,
  };
  v.assert();
  return dto;
}

export function validateMediaVisibility(body: unknown): { enabled: boolean } {
  const v = validator(body);
  const enabled = v.optionalBoolean('enabled');
  v.custom(v.has('enabled') && enabled !== undefined, 'enabled', 'enabled is required', 'REQUIRED');
  v.assert();
  return { enabled: enabled as boolean };
}

export function validateSaveMediaItem(
  body: unknown,
  kind: ProductMediaKind,
): SaveProductMediaItemInput {
  const v = validator(body);
  const isVideo = kind === 'VIDEO';

  const mediaUrl = v.optionalString('mediaUrl', { max: URL_MAX }) ?? null;
  const mediaFileId = v.optionalUuid('mediaFileId') ?? null;
  if (mediaUrl) (isVideo ? checkVideoSource : checkSource)(v, 'mediaUrl', mediaUrl);
  v.custom(
    !(mediaUrl && mediaFileId),
    'mediaUrl',
    'Give a link or an upload, not both',
    'CONFLICTING_SOURCE',
  );
  v.custom(
    mediaUrl !== null || mediaFileId !== null,
    'mediaFileId',
    `Upload ${isVideo ? 'a video' : 'an image'} or give a link to one`,
    'REQUIRED',
  );

  const posterUrl = v.optionalString('posterUrl', { max: URL_MAX }) ?? null;
  const posterFileId = v.optionalUuid('posterFileId') ?? null;
  if (posterUrl) checkSource(v, 'posterUrl', posterUrl);
  v.custom(
    !(posterUrl && posterFileId),
    'posterUrl',
    'Give a link or an upload, not both',
    'CONFLICTING_SOURCE',
  );
  v.custom(
    isVideo || (!posterUrl && !posterFileId),
    'posterFileId',
    'Only a video has a cover image',
    'NOT_ALLOWED',
  );

  const dto: SaveProductMediaItemInput = {
    title: v.requiredString('title', { min: 2, max: 120 }),
    caption: v.optionalString('caption', { min: 3, max: 240 }) ?? null,
    mediaUrl,
    mediaFileId,
    posterUrl,
    posterFileId,
    status: v.optionalEnum('status', CONTENT_STATUSES) ?? 'ACTIVE',
  };
  v.assert();
  return dto;
}

export function validateMediaItemStatus(body: unknown): { status: ContentStatus } {
  const v = validator(body);
  const status = v.requiredEnum('status', CONTENT_STATUSES);
  v.assert();
  return { status };
}

/** Takes the complete id list in its new order, so a repeat changes nothing. */
export function validateMediaReorder(body: unknown): { ids: string[] } {
  const v = validator(body);
  const ids = v.uuidArray('ids', { max: LIMITS.MAX_PRODUCT_IMAGES });
  v.custom(ids.length > 0, 'ids', 'ids must contain at least one id', 'REQUIRED');
  const raw = (body as { ids?: unknown } | null)?.ids;
  v.custom(
    !Array.isArray(raw) || raw.length === ids.length,
    'ids',
    'ids must not contain duplicates',
    'DUPLICATE_IDS',
  );
  v.assert();
  return { ids };
}
