// src/modules/product-pages/shared/media/product-media.types.ts

import { ContentStatus, ProductMediaKey, ProductMediaKind } from '../../../../config/constants';
import { HeadingLine } from '../../../home-page/utils/heading-markup';

/** Which section is meant: one product page's videos, or its images. */
export interface MediaScope {
  productKey: ProductMediaKey;
  kind: ProductMediaKind;
}

export interface ProductMediaSection extends MediaScope {
  /** False hides the section from the page; everything in it is kept. */
  enabled: boolean;
  eyebrow: string | null;
  heading: string;
  subtext: string | null;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateProductMediaSectionInput {
  eyebrow: string | null;
  heading: string;
  subtext: string | null;
}

export interface ProductMediaItem extends MediaScope {
  id: string;
  title: string;
  caption: string | null;
  /** A link or site path. Exclusive with mediaFileId. */
  mediaUrl: string | null;
  mediaFileId: string | null;
  /** Videos only: an optional cover image. Exclusive with posterFileId. */
  posterUrl: string | null;
  posterFileId: string | null;
  displayOrder: number;
  status: ContentStatus;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** An item with its sources collapsed into the URLs a browser loads. */
export interface ResolvedProductMediaItem extends ProductMediaItem {
  media: string | null;
  poster: string | null;
}

/** Saving an item always sends the whole of it. */
export interface SaveProductMediaItemInput {
  title: string;
  caption: string | null;
  mediaUrl: string | null;
  mediaFileId: string | null;
  posterUrl: string | null;
  posterFileId: string | null;
  status: ContentStatus;
}

/** What one admin tab shows. */
export interface ProductMediaOverview {
  section: ProductMediaSection;
  items: ResolvedProductMediaItem[];
  maxItems: number;
}

export interface PublicProductMediaItem {
  id: string;
  title: string;
  caption: string | null;
  src: string;
  poster: string | null;
}

/** Null when the section is hidden or has nothing live to show. */
export interface PublicProductMediaSection {
  eyebrow: string | null;
  headingLines: HeadingLine[];
  subtext: string | null;
  items: PublicProductMediaItem[];
}

export interface PublicProductMedia {
  videos: PublicProductMediaSection | null;
  images: PublicProductMediaSection | null;
}
