// src/modules/product-pages/shared/media/product-media.repository.ts

import { Executor, runQuery } from '../../../../config/database';
import { ContentStatus, ProductMediaKey, ProductMediaKind } from '../../../../config/constants';
import {
  MediaScope,
  ProductMediaItem,
  ProductMediaSection,
  SaveProductMediaItemInput,
  UpdateProductMediaSectionInput,
} from './product-media.types';

const SECTION_COLUMNS = `
  product_key, kind, enabled, eyebrow, heading, subtext, updated_by, created_at, updated_at
`;

const ITEM_COLUMNS = `
  id, product_key, kind, title, caption, media_url, media_file_id,
  poster_url, poster_file_id, display_order, status,
  created_by, updated_by, created_at, updated_at
`;

interface SectionRow {
  product_key: ProductMediaKey;
  kind: ProductMediaKind;
  enabled: boolean;
  eyebrow: string | null;
  heading: string;
  subtext: string | null;
  updated_by: string | null;
  created_at: Date;
  updated_at: Date;
}

interface ItemRow {
  id: string;
  product_key: ProductMediaKey;
  kind: ProductMediaKind;
  title: string;
  caption: string | null;
  media_url: string | null;
  media_file_id: string | null;
  poster_url: string | null;
  poster_file_id: string | null;
  display_order: number;
  status: ContentStatus;
  created_by: string | null;
  updated_by: string | null;
  created_at: Date;
  updated_at: Date;
}

const toSection = (row: SectionRow): ProductMediaSection => ({
  productKey: row.product_key,
  kind: row.kind,
  enabled: row.enabled,
  eyebrow: row.eyebrow,
  heading: row.heading,
  subtext: row.subtext,
  updatedBy: row.updated_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const toItem = (row: ItemRow): ProductMediaItem => ({
  id: row.id,
  productKey: row.product_key,
  kind: row.kind,
  title: row.title,
  caption: row.caption,
  mediaUrl: row.media_url,
  mediaFileId: row.media_file_id,
  posterUrl: row.poster_url,
  posterFileId: row.poster_file_id,
  displayOrder: row.display_order,
  status: row.status,
  createdBy: row.created_by,
  updatedBy: row.updated_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// ── sections ──────────────────────────────────────────────────────────────

export const findSection = async (
  { productKey, kind }: MediaScope,
  executor?: Executor,
): Promise<ProductMediaSection | null> => {
  const result = await runQuery<SectionRow>(
    executor,
    `SELECT ${SECTION_COLUMNS} FROM product_media_sections WHERE product_key = $1 AND kind = $2`,
    [productKey, kind],
  );
  return result.rows[0] ? toSection(result.rows[0]) : null;
};

/**
 * Locks the section row. Every write to a section or its items takes this
 * first, so two administrators cannot pass the item limit or reorder at once.
 */
export const lockSection = async (
  { productKey, kind }: MediaScope,
  executor: Executor,
): Promise<ProductMediaSection | null> => {
  const result = await runQuery<SectionRow>(
    executor,
    `SELECT ${SECTION_COLUMNS} FROM product_media_sections
      WHERE product_key = $1 AND kind = $2 FOR UPDATE`,
    [productKey, kind],
  );
  return result.rows[0] ? toSection(result.rows[0]) : null;
};

export const updateSection = async (
  { productKey, kind }: MediaScope,
  input: UpdateProductMediaSectionInput,
  updatedBy: string | null,
  executor: Executor,
): Promise<void> => {
  await runQuery(
    executor,
    `UPDATE product_media_sections
        SET eyebrow = $3, heading = $4, subtext = $5, updated_by = $6
      WHERE product_key = $1 AND kind = $2`,
    [productKey, kind, input.eyebrow, input.heading, input.subtext, updatedBy],
  );
};

export const updateEnabled = async (
  { productKey, kind }: MediaScope,
  enabled: boolean,
  updatedBy: string | null,
  executor: Executor,
): Promise<void> => {
  await runQuery(
    executor,
    `UPDATE product_media_sections SET enabled = $3, updated_by = $4
      WHERE product_key = $1 AND kind = $2`,
    [productKey, kind, enabled, updatedBy],
  );
};

// ── items ─────────────────────────────────────────────────────────────────

export const findItems = async (
  { productKey, kind }: MediaScope,
  status?: ContentStatus,
  executor?: Executor,
): Promise<ProductMediaItem[]> => {
  const result = await runQuery<ItemRow>(
    executor,
    `SELECT ${ITEM_COLUMNS} FROM product_media_items
      WHERE product_key = $1 AND kind = $2 AND ($3::text IS NULL OR status = $3)
      ORDER BY display_order, created_at, id`,
    [productKey, kind, status ?? null],
  );
  return result.rows.map(toItem);
};

export const findItem = async (
  { productKey, kind }: MediaScope,
  id: string,
  executor?: Executor,
): Promise<ProductMediaItem | null> => {
  const result = await runQuery<ItemRow>(
    executor,
    `SELECT ${ITEM_COLUMNS} FROM product_media_items
      WHERE id = $1 AND product_key = $2 AND kind = $3`,
    [id, productKey, kind],
  );
  return result.rows[0] ? toItem(result.rows[0]) : null;
};

/** Appends to the end of its section. */
export const createItem = async (
  { productKey, kind }: MediaScope,
  input: SaveProductMediaItemInput,
  createdBy: string | null,
  executor: Executor,
): Promise<ProductMediaItem> => {
  const result = await runQuery<ItemRow>(
    executor,
    `INSERT INTO product_media_items
       (product_key, kind, title, caption, media_url, media_file_id,
        poster_url, poster_file_id, status, created_by, updated_by, display_order)
     VALUES ($1::varchar, $2::varchar, $3, $4, $5, $6, $7, $8, $9, $10, $10,
       (SELECT COALESCE(MAX(display_order), 0) + 1 FROM product_media_items
         WHERE product_key = $1::varchar AND kind = $2::varchar))
     RETURNING ${ITEM_COLUMNS}`,
    [
      productKey,
      kind,
      input.title,
      input.caption,
      input.mediaUrl,
      input.mediaFileId,
      input.posterUrl,
      input.posterFileId,
      input.status,
      createdBy,
    ],
  );
  return toItem(result.rows[0]);
};

export const updateItem = async (
  id: string,
  input: SaveProductMediaItemInput,
  updatedBy: string | null,
  executor: Executor,
): Promise<ProductMediaItem> => {
  const result = await runQuery<ItemRow>(
    executor,
    `UPDATE product_media_items
        SET title = $2, caption = $3, media_url = $4, media_file_id = $5,
            poster_url = $6, poster_file_id = $7, status = $8, updated_by = $9
      WHERE id = $1
     RETURNING ${ITEM_COLUMNS}`,
    [
      id,
      input.title,
      input.caption,
      input.mediaUrl,
      input.mediaFileId,
      input.posterUrl,
      input.posterFileId,
      input.status,
      updatedBy,
    ],
  );
  return toItem(result.rows[0]);
};

export const updateItemStatus = async (
  id: string,
  status: ContentStatus,
  updatedBy: string | null,
  executor: Executor,
): Promise<ProductMediaItem> => {
  const result = await runQuery<ItemRow>(
    executor,
    `UPDATE product_media_items SET status = $2, updated_by = $3 WHERE id = $1
     RETURNING ${ITEM_COLUMNS}`,
    [id, status, updatedBy],
  );
  return toItem(result.rows[0]);
};

export const applyOrder = async (
  ids: string[],
  updatedBy: string | null,
  executor: Executor,
): Promise<void> => {
  await runQuery(
    executor,
    `UPDATE product_media_items AS i
        SET display_order = ordered.position, updated_by = $2
       FROM unnest($1::uuid[]) WITH ORDINALITY AS ordered(id, position)
      WHERE i.id = ordered.id`,
    [ids, updatedBy],
  );
};

export const removeItem = async (id: string, executor: Executor): Promise<void> => {
  await runQuery(executor, 'DELETE FROM product_media_items WHERE id = $1', [id]);
};
