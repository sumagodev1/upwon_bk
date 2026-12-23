// src/modules/social-media-links/types/contact-numbers.types.ts

/** The site-wide contact buttons. One record - see 086_site_contact_numbers.sql. */
export interface UpsertContactNumbersInput {
  whatsappNumber: string;
  whatsappEnabled: boolean;
  callNumber: string;
  callEnabled: boolean;
  tollFreeNumber: string;
  tollFreeLabel: string;
  tollFreeEnabled: boolean;
}

export interface ContactNumbers extends UpsertContactNumbersInput {
  id: string;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Null for each one that is switched off, so a hidden number is never sent. */
export interface PublicContactNumbers {
  whatsapp: string | null;
  call: string | null;
  tollFree: { number: string; label: string } | null;
}
