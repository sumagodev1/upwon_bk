// src/modules/home-page/repositories/outcomes-section.repository.ts

import { Executor, runQuery } from '../../../config/database';
import { ContentStatus } from '../../../config/constants';
import { PaginatedResult, PaginationParams } from '../../../core/types/common.types';
import { resolveSort, SqlBuilder } from '../../../core/utils/query-builder';
import {
  CreateOutcomeEntryInput,
  OutcomeEntry,
  OutcomeEntryFilters,
  UpdateOutcomeEntryInput,
} from '../types/outcomes-section.types';

/**
 * One table, one row per card - the same shape as the other home page sections,
 * so all the repositories read the same way.
 */

const SORT_COLUMNS: Readonly<Record<string, string>> = {
  brand: 'oe.brand',
  displayOrder: 'oe.display_order',
  status: 'oe.status',
  createdAt: 'oe.created_at',
  updatedAt: 'oe.updated_at',
} as const;

/**
 * Columns an update may touch. updated_by is absent because it comes from the
 * request context, never from the body.
 */
const UPDATABLE_COLUMNS: Readonly<Record<string, string>> = {
  brand: 'brand',
  location: 'location',
  category: 'category',
  metricValue: 'metric_value',
  metricLabel: 'metric_label',
  quote: 'quote',
  linkLabel: 'link_label',
  storyUrl: 'story_url',
  displayOrder: 'display_order',
  status: 'status',
} as const;

const QUALIFIED_COLUMNS = `
  oe.id, oe.brand, oe.location, oe.category, oe.metric_value, oe.metric_label,
  oe.quote, oe.link_label, oe.story_url,
  oe.display_order, oe.status,
  oe.created_by, oe.updated_by, oe.created_at, oe.updated_at
`;

const RETURNING_COLUMNS = `
  id, brand, location, category, metric_value, metric_label,
  quote, link_label, story_url,
  display_order, status,
  created_by, updated_by, created_at, updated_at
`;

interface EntryRow {
  id: string;
  brand: string;
  location: string;
  category: string;
  metric_value: string;
  metric_label: string;
  quote: string;
  link_label: string | null;
  story_url: string | null;
  display_order: number;
  status: string;
  created_by: string | null;
  updated_by: string | null;
  created_at: Date;
  updated_at: Date;
}

const toEntry = (row: EntryRow): OutcomeEntry => ({
  id: row.id,
  brand: row.brand,
  location: row.location,
  category: row.category,
  metricValue: row.metric_value,
  metricLabel: row.metric_label,
  quote: row.quote,
  linkLabel: row.link_label,
  storyUrl: row.story_url,
  displayOrder: row.display_order,
  status: row.status as ContentStatus,
  createdBy: row.created_by,
  updatedBy: row.updated_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/**
 * created_at is the tiebreaker rather than id, so two cards sharing a
 * display_order keep a stable, authoring-order sequence on the live site.
 */
const PUBLISHED_ORDER = 'ORDER BY oe.display_order ASC, oe.created_at ASC';

export const findById = async (id: string, executor?: Executor): Promise<OutcomeEntry | null> => {
  const result = await runQuery<EntryRow>(
    executor,
    `SELECT ${QUALIFIED_COLUMNS} FROM home_outcome_entries oe WHERE oe.id = $1`,
    [id],
  );
  return result.rows[0] ? toEntry(result.rows[0]) : null;
};

/** Read-then-write paths take the row lock, so a concurrent update serialises. */
export const findByIdForUpdate = async (
  id: string,
  executor: Executor,
): Promise<OutcomeEntry | null> => {
  const result = await runQuery<EntryRow>(
    executor,
    `SELECT ${QUALIFIED_COLUMNS} FROM home_outcome_entries oe
      WHERE oe.id = $1 FOR UPDATE`,
    [id],
  );
  return result.rows[0] ? toEntry(result.rows[0]) : null;
};

export const findAll = async (
  filters: OutcomeEntryFilters,
  pagination: PaginationParams,
  executor?: Executor,
): Promise<PaginatedResult<OutcomeEntry>> => {
  const builder = new SqlBuilder();
  builder.whereIf(filters.status, {
    column: 'oe.status',
    operator: '=',
    value: filters.status,
  });
  if (pagination.search) {
    builder.raw(
      '(oe.brand ILIKE ? OR oe.location ILIKE ? OR oe.category ILIKE ? OR oe.metric_label ILIKE ? OR oe.quote ILIKE ?)',
      ...Array.from({ length: 5 }, () => `%${pagination.search}%`),
    );
  }

  // Display order is the default: the admin list should read like the live row of cards.
  const sort = resolveSort(pagination.sortBy, pagination.sortOrder, SORT_COLUMNS, {
    field: 'displayOrder',
    order: 'asc',
  });

  const sql = `
    SELECT ${QUALIFIED_COLUMNS}, COUNT(*) OVER() AS total_count
      FROM home_outcome_entries oe
    ${builder.buildWhere()}
     ORDER BY ${sort.column} ${sort.order}, oe.created_at ASC
    ${builder.buildLimitOffset(pagination.limit, pagination.offset)}
  `;
  const result = await runQuery<EntryRow & { total_count: number }>(
    executor,
    sql,
    builder.getValues(),
  );

  return {
    rows: result.rows.map(toEntry),
    total: result.rows.length > 0 ? Number(result.rows[0].total_count) : 0,
  };
};

/** The public read path: every ACTIVE card, in order. */
export const findPublished = async (executor?: Executor): Promise<OutcomeEntry[]> => {
  const result = await runQuery<EntryRow>(
    executor,
    `SELECT ${QUALIFIED_COLUMNS} FROM home_outcome_entries oe
      WHERE oe.status = 'ACTIVE'
     ${PUBLISHED_ORDER}`,
    [],
  );
  return result.rows.map(toEntry);
};

export const countAll = async (executor?: Executor): Promise<number> => {
  const result = await runQuery<{ count: number }>(
    executor,
    'SELECT COUNT(*) AS count FROM home_outcome_entries',
    [],
  );
  return Number(result.rows[0]?.count ?? 0);
};

/** Feeds the "append to the end" default for a create with no displayOrder. */
export const nextDisplayOrder = async (executor?: Executor): Promise<number> => {
  const result = await runQuery<{ next: number }>(
    executor,
    'SELECT COALESCE(MAX(display_order), -1) + 1 AS next FROM home_outcome_entries',
    [],
  );
  return Number(result.rows[0]?.next ?? 0);
};

export const create = async (
  input: CreateOutcomeEntryInput & { displayOrder: number },
  createdBy: string | null,
  executor?: Executor,
): Promise<OutcomeEntry> => {
  const sql = `
    INSERT INTO home_outcome_entries
      (brand, location, category, metric_value, metric_label, quote,
       link_label, story_url, display_order, status, created_by, updated_by)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)
    RETURNING ${RETURNING_COLUMNS}
  `;
  const result = await runQuery<EntryRow>(executor, sql, [
    input.brand,
    input.location,
    input.category,
    input.metricValue,
    input.metricLabel,
    input.quote,
    input.linkLabel,
    input.storyUrl,
    input.displayOrder,
    input.status,
    createdBy,
  ]);
  return toEntry(result.rows[0]);
};

export const update = async (
  id: string,
  patch: UpdateOutcomeEntryInput,
  updatedBy: string | null,
  executor?: Executor,
): Promise<OutcomeEntry | null> => {
  const assignments: string[] = [];
  const values: unknown[] = [];

  const assign = (column: string, value: unknown): void => {
    values.push(value);
    assignments.push(`${column} = $${values.length}`);
  };

  for (const [key, column] of Object.entries(UPDATABLE_COLUMNS)) {
    const value = (patch as Record<string, unknown>)[key];
    if (value === undefined) continue;
    assign(column, value);
  }

  if (assignments.length === 0) return findById(id, executor);

  assign('updated_by', updatedBy);
  values.push(id);

  const sql = `
    UPDATE home_outcome_entries SET ${assignments.join(', ')}
     WHERE id = $${values.length}
    RETURNING ${RETURNING_COLUMNS}
  `;
  const result = await runQuery<EntryRow>(executor, sql, values);
  return result.rows[0] ? toEntry(result.rows[0]) : null;
};

export const updateStatus = async (
  id: string,
  status: ContentStatus,
  updatedBy: string | null,
  executor?: Executor,
): Promise<OutcomeEntry | null> => {
  const result = await runQuery<EntryRow>(
    executor,
    `UPDATE home_outcome_entries SET status = $2, updated_by = $3
      WHERE id = $1
     RETURNING ${RETURNING_COLUMNS}`,
    [id, status, updatedBy],
  );
  return result.rows[0] ? toEntry(result.rows[0]) : null;
};

/**
 * Rewrites display_order for the given ids in one statement, each row's
 * position taken from its index in the array. One UPDATE rather than N keeps
 * the reorder atomic and holds the row locks for as short a time as possible.
 */
export const applyOrder = async (
  orderedIds: string[],
  updatedBy: string | null,
  executor: Executor,
): Promise<number> => {
  if (orderedIds.length === 0) return 0;
  const result = await runQuery(
    executor,
    `UPDATE home_outcome_entries AS oe
        SET display_order = ordered.position - 1, updated_by = $2
       FROM unnest($1::uuid[]) WITH ORDINALITY AS ordered(id, position)
      WHERE oe.id = ordered.id`,
    [orderedIds, updatedBy],
  );
  return result.rowCount ?? 0;
};

/** Returns the ids that actually exist, so a reorder can reject unknown ones. */
export const findExistingIds = async (
  ids: string[],
  executor?: Executor,
): Promise<string[]> => {
  if (ids.length === 0) return [];
  const result = await runQuery<{ id: string }>(
    executor,
    'SELECT id FROM home_outcome_entries WHERE id = ANY($1::uuid[])',
    [ids],
  );
  return result.rows.map((row) => row.id);
};

export const remove = async (id: string, executor?: Executor): Promise<boolean> => {
  const result = await runQuery(executor, 'DELETE FROM home_outcome_entries WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
};
