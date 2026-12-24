// src/modules/home-page/services/outcomes-section.service.ts

import { Executor, withTransaction } from '../../../config/database';
import { AUDIT_ACTIONS, ContentStatus, LIMITS } from '../../../config/constants';
import { ConflictError } from '../../../core/errors/ConflictError';
import { NotFoundError } from '../../../core/errors/NotFoundError';
import { ValidationError } from '../../../core/errors/ValidationError';
import { PaginationParams, RequestContext } from '../../../core/types/common.types';
import { buildPaginationMeta, PaginationMeta } from '../../../core/utils/pagination';
import * as auditLogService from '../../audit-logs/services/audit-log.service';
import * as outcomesRepository from '../repositories/outcomes-section.repository';
import * as sectionCopyService from './section-copy.service';
import {
  CreateOutcomeEntryInput,
  OutcomeCaseStudy,
  OutcomeEntry,
  OutcomeEntryFilters,
  PublicOutcomesSection,
  UpdateOutcomeEntryInput,
} from '../types/outcomes-section.types';

const MODULE = 'home_page';
const ENTITY = 'home_outcome_entry';

// ── reads ─────────────────────────────────────────────────────────────────

export const list = async (
  filters: OutcomeEntryFilters,
  pagination: PaginationParams,
): Promise<{ rows: OutcomeEntry[]; meta: PaginationMeta }> => {
  const { rows, total } = await outcomesRepository.findAll(filters, pagination);
  return { rows, meta: buildPaginationMeta(total, pagination) };
};

export const getById = async (id: string): Promise<OutcomeEntry> => {
  const entry = await outcomesRepository.findById(id);
  if (!entry) throw new NotFoundError('Outcome card');
  return entry;
};

/** The case studies a card can be connected to. */
export const listCaseStudies = async (): Promise<OutcomeCaseStudy[]> =>
  outcomesRepository.findCaseStudies();

/**
 * The website-facing read, or null when nothing is published.
 *
 * Null rather than an empty section, so the site can tell "nothing published"
 * from "a section with empty fields" and keep its built-in cards.
 */
export const getPublished = async (): Promise<PublicOutcomesSection | null> => {
  const entries = await outcomesRepository.findPublished();
  if (entries.length === 0) return null;

  /*
   * The section's copy lives in home_section_copy, not on these rows, so a
   * section with entries but no copy authored yet has nothing to head them
   * with - which reads as "not published" rather than as a bare list.
   */
  const copy = await sectionCopyService.get('home', 'outcomes');
  if (!copy) return null;

  return {
    eyebrow: copy.eyebrow,
    heading: copy.heading,
    headingLines: copy.headingLines,
    subtext: copy.subtext ?? '',
    cards: entries.map((entry) => ({
      brand: entry.brand,
      location: entry.location,
      category: entry.category,
      metricValue: entry.metricValue,
      metricLabel: entry.metricLabel,
      quote: entry.quote,
      // Null together: a connected card keeps its link text while its case
      // study is unpublished, and the site must not get one without the other.
      linkLabel: entry.storyUrl ? entry.linkLabel : null,
      storyUrl: entry.linkLabel ? entry.storyUrl : null,
    })),
  };
};

// ── writes ────────────────────────────────────────────────────────────────

/** The card's link needs both its text and its target, or neither. */
const assertLinkComplete = (linkLabel: string | null, storyUrl: string | null): void => {
  if (Boolean(linkLabel) === Boolean(storyUrl)) return;
  const field = linkLabel ? 'storyUrl' : 'linkLabel';
  throw new ValidationError('The card link is incomplete', [
    {
      field,
      message: 'Give the link text and the link address together, or leave both blank',
      code: 'INCOMPLETE_LINK',
    },
  ]);
};

/**
 * The columns a connected card copies from its case study. They are what the
 * card falls back to if it is disconnected later.
 */
const fromCaseStudy = async (
  caseId: string,
  linkLabel: string | null,
  client: Executor,
): Promise<Pick<OutcomeEntry, 'brand' | 'location' | 'category' | 'storyUrl'>> => {
  const study = await outcomesRepository.findCaseStudyForShare(caseId, client);
  if (!study) {
    throw new ValidationError('The case study does not exist', [
      {
        field: 'caseId',
        message: 'This case study no longer exists. Choose another one.',
        code: 'UNKNOWN_CASE_STUDY',
      },
    ]);
  }
  if (linkLabel && !study.slug) {
    throw new ValidationError('The case study has no story page', [
      {
        field: 'linkLabel',
        message:
          'This case study has no story page to link to. Leave the link text blank, or add a story URL to the case study first.',
        code: 'NO_STORY_PAGE',
      },
    ]);
  }
  return {
    brand: study.brand,
    location: study.location,
    category: study.category,
    storyUrl: linkLabel ? `/clients/${study.slug}` : null,
  };
};

export const create = async (
  input: CreateOutcomeEntryInput,
  context: RequestContext,
): Promise<OutcomeEntry> => {
  if (!input.caseId) assertLinkComplete(input.linkLabel, input.storyUrl);

  const entry = await withTransaction(async (client) => {
    const existing = await outcomesRepository.countAll(client);
    if (existing >= LIMITS.MAX_HOME_OUTCOME_ENTRIES) {
      throw new ConflictError(
        `The section holds at most ${LIMITS.MAX_HOME_OUTCOME_ENTRIES} cards. Delete or deactivate one first.`,
      );
    }

    const displayOrder = input.displayOrder ?? (await outcomesRepository.nextDisplayOrder(client));
    const derived = input.caseId
      ? await fromCaseStudy(input.caseId, input.linkLabel, client)
      : {};
    const created = await outcomesRepository.create(
      { ...input, ...derived, displayOrder },
      context.adminId,
      client,
    );

    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.HOME_OUTCOME_ENTRY_CREATED,
        module: MODULE,
        entityType: ENTITY,
        entityId: created.id,
        newValues: { brand: created.brand, status: created.status },
      },
      context,
      client,
    );

    return created;
  });

  return entry;
};

export const update = async (
  id: string,
  patch: UpdateOutcomeEntryInput,
  context: RequestContext,
): Promise<OutcomeEntry> => {
  const entry = await withTransaction(async (client) => {
    const existing = await outcomesRepository.findByIdForUpdate(id, client);
    if (!existing) throw new NotFoundError('Outcome card');

    const caseId = patch.caseId === undefined ? existing.caseId : patch.caseId;
    const linkLabel = patch.linkLabel === undefined ? existing.linkLabel : patch.linkLabel;

    let changes = patch;
    if (caseId) {
      changes = { ...patch, ...(await fromCaseStudy(caseId, linkLabel, client)) };
    } else {
      // Disconnecting keeps what the card was showing, unless the patch says
      // otherwise; its own columns may be older than the case study.
      if (existing.caseId) {
        const { brand, location, category, storyUrl } = existing;
        const sent = Object.fromEntries(
          Object.entries(patch).filter(([, value]) => value !== undefined),
        );
        changes = { brand, location, category, storyUrl, ...sent };
      }
      // Checked on the merged row, since a patch may carry only one of the two.
      assertLinkComplete(
        linkLabel,
        changes.storyUrl === undefined ? existing.storyUrl : changes.storyUrl,
      );
    }

    const updated = await outcomesRepository.update(id, changes, context.adminId, client);
    if (!updated) throw new NotFoundError('Outcome card');

    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.HOME_OUTCOME_ENTRY_UPDATED,
        module: MODULE,
        entityType: ENTITY,
        entityId: id,
        oldValues: { brand: existing.brand, caseId: existing.caseId, status: existing.status },
        newValues: { brand: updated.brand, caseId: updated.caseId, status: updated.status },
      },
      context,
      client,
    );

    return updated;
  });

  return entry;
};

export const setStatus = async (
  id: string,
  status: ContentStatus,
  context: RequestContext,
): Promise<OutcomeEntry> => {
  const entry = await withTransaction(async (client) => {
    const existing = await outcomesRepository.findByIdForUpdate(id, client);
    if (!existing) throw new NotFoundError('Outcome card');

    const updated = await outcomesRepository.updateStatus(id, status, context.adminId, client);
    if (!updated) throw new NotFoundError('Outcome card');

    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.HOME_OUTCOME_ENTRY_UPDATED,
        module: MODULE,
        entityType: ENTITY,
        entityId: id,
        oldValues: { status: existing.status },
        newValues: { status: updated.status },
      },
      context,
      client,
    );

    return updated;
  });

  return entry;
};

/**
 * Reorder takes the complete id list in its new order, not a single moved id.
 * A whole-set rewrite is idempotent and cannot leave gaps or duplicates, which
 * a "move card X to position N" endpoint can when two admins drag at once.
 */
export const reorder = async (
  orderedIds: string[],
  context: RequestContext,
): Promise<OutcomeEntry[]> => {
  const entries = await withTransaction(async (client) => {
    const total = await outcomesRepository.countAll(client);
    const existingIds = await outcomesRepository.findExistingIds(orderedIds, client);

    const unknown = orderedIds.filter((id) => !existingIds.includes(id));
    if (unknown.length > 0) {
      throw new ValidationError('One or more cards do not exist', [
        {
          field: 'ids',
          message: `Unknown card ids: ${unknown.join(', ')}`,
          code: 'UNKNOWN_OUTCOME_ENTRY',
        },
      ]);
    }

    if (orderedIds.length !== total) {
      throw new ValidationError('Reorder must list every card', [
        {
          field: 'ids',
          message: `Expected all ${total} card ids, received ${orderedIds.length}`,
          code: 'INCOMPLETE_ORDER',
        },
      ]);
    }

    await outcomesRepository.applyOrder(orderedIds, context.adminId, client);

    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.HOME_OUTCOME_ENTRIES_REORDERED,
        module: MODULE,
        entityType: ENTITY,
        newValues: { order: orderedIds },
      },
      context,
      client,
    );

    // Reads on `client`, inside the transaction, so the returned list reflects
    // the order just written rather than the committed state it replaced.
    return outcomesRepository.findAll(
      {},
      { page: 1, limit: LIMITS.MAX_HOME_OUTCOME_ENTRIES, offset: 0 },
      client,
    );
  });

  return entries.rows;
};

export const remove = async (id: string, context: RequestContext): Promise<void> => {
  await withTransaction(async (client) => {
    const existing = await outcomesRepository.findByIdForUpdate(id, client);
    if (!existing) throw new NotFoundError('Outcome card');

    await outcomesRepository.remove(id, client);

    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.HOME_OUTCOME_ENTRY_DELETED,
        module: MODULE,
        entityType: ENTITY,
        entityId: id,
        oldValues: { brand: existing.brand },
      },
      context,
      client,
    );
  });
};
