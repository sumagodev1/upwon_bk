// src/modules/social-media-links/services/contact-numbers.service.ts

import { withTransaction } from '../../../config/database';
import { AUDIT_ACTIONS } from '../../../config/constants';
import { RequestContext } from '../../../core/types/common.types';
import * as auditLogService from '../../audit-logs/services/audit-log.service';
import * as contactNumbersRepository from '../repositories/contact-numbers.repository';
import {
  ContactNumbers,
  PublicContactNumbers,
  UpsertContactNumbersInput,
} from '../types/contact-numbers.types';

const MODULE = 'social_media_links';
const ENTITY = 'site_contact_numbers';

export const get = async (): Promise<ContactNumbers | null> => contactNumbersRepository.find();

/** The website-facing read. Null only when the record itself is missing. */
export const getPublished = async (): Promise<PublicContactNumbers | null> => {
  const numbers = await contactNumbersRepository.find();
  if (!numbers) return null;

  return {
    whatsapp: numbers.whatsappEnabled ? numbers.whatsappNumber : null,
    call: numbers.callEnabled ? numbers.callNumber : null,
    tollFree: numbers.tollFreeEnabled
      ? { number: numbers.tollFreeNumber, label: numbers.tollFreeLabel }
      : null,
  };
};

const auditValues = (numbers: ContactNumbers) => ({
  whatsappNumber: numbers.whatsappNumber,
  whatsappEnabled: numbers.whatsappEnabled,
  callNumber: numbers.callNumber,
  callEnabled: numbers.callEnabled,
  tollFreeNumber: numbers.tollFreeNumber,
  tollFreeLabel: numbers.tollFreeLabel,
  tollFreeEnabled: numbers.tollFreeEnabled,
});

export const upsert = async (
  input: UpsertContactNumbersInput,
  context: RequestContext,
): Promise<ContactNumbers> =>
  withTransaction(async (client) => {
    const existing = await contactNumbersRepository.find(client);
    const saved = await contactNumbersRepository.upsert(input, context.adminId, client);

    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.SITE_CONTACT_NUMBERS_UPDATED,
        module: MODULE,
        entityType: ENTITY,
        entityId: saved.id,
        oldValues: existing ? auditValues(existing) : undefined,
        newValues: auditValues(saved),
      },
      context,
      client,
    );

    return saved;
  });
