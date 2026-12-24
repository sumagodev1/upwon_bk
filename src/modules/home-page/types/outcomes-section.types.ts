// src/modules/home-page/types/outcomes-section.types.ts

import { ContentStatus } from '../../../config/constants';
import { HeadingLine } from '../utils/heading-markup';

/**
 * "Real Outcomes · Real Businesses" - the row of client result cards.
 *
 * One row is one card. The eyebrow, heading and subtext above the cards live
 * once in page_section_copy under ('home', 'outcomes').
 */

interface OutcomeCardFields {
  brand: string;
  location: string;
  category: string;
  /** The big figure: '35 → 200+', '18%', '₹23 L'. Text, not a number. */
  metricValue: string;
  metricLabel: string;
  /** Stored without quotation marks; the card draws those. */
  quote: string;
  /** Null together with storyUrl, which hides the card's link. */
  linkLabel: string | null;
  storyUrl: string | null;
}

/** What a card, and the admin's picker, need to know about a case study. */
export interface OutcomeCaseStudy {
  id: string;
  brand: string;
  location: string;
  category: string;
  /** Null when the case study has no story page. */
  slug: string | null;
  status: ContentStatus;
}

/**
 * A connected card's brand, location, category and storyUrl are the case
 * study's current ones, not the card's own columns. storyUrl is null while the
 * case study has no published story page, which hides the link.
 */
export interface OutcomeEntry extends OutcomeCardFields {
  id: string;
  /** Null for a card written by hand. */
  caseId: string | null;
  caseStudy: OutcomeCaseStudy | null;
  displayOrder: number;
  status: ContentStatus;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOutcomeEntryInput extends OutcomeCardFields {
  /** When set, the service fills brand, location, category and storyUrl. */
  caseId: string | null;
  /** Omitted means "append to the end" - resolved by the service. */
  displayOrder?: number;
  status: ContentStatus;
}

/** Every field optional; absent leaves the stored value untouched. */
export type UpdateOutcomeEntryInput = Partial<CreateOutcomeEntryInput>;

export interface OutcomeEntryFilters {
  status?: ContentStatus;
}

export interface ReorderOutcomeEntriesInput {
  ids: string[];
}

/** The website-facing shape: the section's copy above its active cards. */
export interface PublicOutcomesSection {
  eyebrow: string | null;
  heading: string;
  headingLines: HeadingLine[];
  subtext: string;
  cards: OutcomeCardFields[];
}
