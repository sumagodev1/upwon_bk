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

export interface OutcomeEntry extends OutcomeCardFields {
  id: string;
  displayOrder: number;
  status: ContentStatus;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOutcomeEntryInput extends OutcomeCardFields {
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
