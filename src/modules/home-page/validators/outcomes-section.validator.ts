// src/modules/home-page/validators/outcomes-section.validator.ts

import { CONTENT_STATUSES, LIMITS } from '../../../config/constants';
import { PaginationParams } from '../../../core/types/common.types';
import { parsePagination } from '../../../core/utils/pagination';
import { validator, Validator } from '../../../core/utils/validation';
import { validateContentUrl } from '../utils/content-url';
import {
  CreateOutcomeEntryInput,
  OutcomeEntryFilters,
  ReorderOutcomeEntriesInput,
  UpdateOutcomeEntryInput,
} from '../types/outcomes-section.types';

/**
 * Mirrored by RULES in the admin's OutcomeEntryEditPage and by the column
 * widths in 083_home_outcomes_section.sql.
 *
 * The metric's ceiling is tight on purpose: it is drawn at display size, so a
 * sentence there breaks the card.
 */
const TEXT_RULES = {
  brand: { min: 2, max: 120 },
  location: { min: 2, max: 120 },
  category: { min: 2, max: 120 },
  metricValue: { min: 1, max: 24 },
  metricLabel: { min: 2, max: 80 },
  quote: { min: 10, max: 300 },
} as const;
const LINK_LABEL = { min: 2, max: 60 };
const STORY_URL_MAX = 500;

/** The card draws its own quotation marks, so a pasted pair would double up. */
const stripQuoteMarks = (value: string): string =>
  value.replace(/^["\u201C\u201D]+|["\u201C\u201D]+$/g, '').trim();

function readText(v: Validator, field: keyof typeof TEXT_RULES): string {
  const value = v.requiredString(field, TEXT_RULES[field]);
  if (field !== 'quote' || !value) return value;

  const quote = stripQuoteMarks(value);
  v.custom(
    value.length < TEXT_RULES.quote.min || quote.length >= TEXT_RULES.quote.min,
    'quote',
    `quote must be at least ${TEXT_RULES.quote.min} characters`,
    'TOO_SHORT',
  );
  return quote;
}

/** Absent leaves it alone; null or blank clears it. */
function readStoryUrl(v: Validator): string | null | undefined {
  const storyUrl = v.nullableString('storyUrl', { max: STORY_URL_MAX });
  if (storyUrl) validateContentUrl(v, 'storyUrl', storyUrl, 'INVALID_STORY_URL');
  return storyUrl;
}

/** Absent leaves it alone; null or blank disconnects the card. */
function readCaseId(v: Validator): string | null | undefined {
  const caseId = v.nullableString('caseId');
  return caseId ? v.requiredUuid('caseId') : caseId;
}

export function validateCreateOutcomeEntry(body: unknown): CreateOutcomeEntryInput {
  const v = validator(body);
  const caseId = readCaseId(v) ?? null;
  // A connected card takes these from its case study - see the service.
  const own = (field: 'brand' | 'location' | 'category'): string =>
    caseId ? '' : readText(v, field);

  const dto: CreateOutcomeEntryInput = {
    caseId,
    brand: own('brand'),
    location: own('location'),
    category: own('category'),
    metricValue: readText(v, 'metricValue'),
    metricLabel: readText(v, 'metricLabel'),
    quote: readText(v, 'quote'),
    linkLabel: v.nullableString('linkLabel', LINK_LABEL) ?? null,
    storyUrl: caseId ? null : (readStoryUrl(v) ?? null),
    // Left undefined on purpose when absent - the service appends to the end.
    displayOrder: v.optionalNumber('displayOrder', { min: 0, max: 9999, integer: true }),
    status: v.optionalEnum('status', CONTENT_STATUSES) ?? 'ACTIVE',
  };

  v.assert();
  return dto;
}

export function validateUpdateOutcomeEntry(body: unknown): UpdateOutcomeEntryInput {
  const v = validator(body);

  v.requireAtLeastOne([
    ...Object.keys(TEXT_RULES),
    'caseId',
    'linkLabel',
    'storyUrl',
    'displayOrder',
    'status',
  ]);

  const text = (field: keyof typeof TEXT_RULES): string | undefined =>
    v.has(field) ? readText(v, field) : undefined;

  const dto: UpdateOutcomeEntryInput = {
    caseId: readCaseId(v),
    brand: text('brand'),
    location: text('location'),
    category: text('category'),
    metricValue: text('metricValue'),
    metricLabel: text('metricLabel'),
    quote: text('quote'),
    linkLabel: v.nullableString('linkLabel', LINK_LABEL),
    storyUrl: readStoryUrl(v),
    displayOrder: v.optionalNumber('displayOrder', { min: 0, max: 9999, integer: true }),
    status: v.optionalEnum('status', CONTENT_STATUSES),
  };

  v.assert();
  return dto;
}

export function validateOutcomeEntryStatus(body: unknown): { status: 'ACTIVE' | 'INACTIVE' } {
  const v = validator(body);
  const status = v.requiredEnum('status', CONTENT_STATUSES);
  v.assert();
  return { status };
}

/**
 * Reorder takes the complete id list in its new order, not a single moved id.
 * A whole-set rewrite is idempotent and cannot leave gaps or duplicates, which
 * a "move card X to position N" endpoint can when two admins drag at once.
 */
export function validateReorderOutcomeEntries(body: unknown): ReorderOutcomeEntriesInput {
  const v = validator(body);
  const ids = v.uuidArray('ids', { max: LIMITS.MAX_HOME_OUTCOME_ENTRIES });

  v.custom(ids.length > 0, 'ids', 'ids must contain at least one card id', 'REQUIRED');

  // uuidArray dedupes silently, which would turn a duplicated id into a
  // partial reorder. Compare against the raw length to catch it.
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

export function validateOutcomeEntryListQuery(query: Record<string, unknown>): {
  filters: OutcomeEntryFilters;
  pagination: PaginationParams;
} {
  const v = validator(query);
  const filters: OutcomeEntryFilters = { status: v.optionalEnum('status', CONTENT_STATUSES) };
  v.assert();
  return { filters, pagination: parsePagination(query) };
}
