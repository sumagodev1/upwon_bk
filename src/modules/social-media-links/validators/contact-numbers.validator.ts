// src/modules/social-media-links/validators/contact-numbers.validator.ts

import { validator, Validator } from '../../../core/utils/validation';
import { UpsertContactNumbersInput } from '../types/contact-numbers.types';
import { PHONE_MAX, validatePhoneLike } from './contact-lines.validator';

/** Matches toll_free_label VARCHAR(20): the word has to fit in the navbar. */
const LABEL_MAX = 20;

const readNumber = (v: Validator, field: string): string => {
  const value = v.requiredString(field, { max: PHONE_MAX });
  validatePhoneLike(v, field, value);
  return value;
};

/** Required, not defaulted: a body that forgot it must not switch a button on. */
const readSwitch = (v: Validator, field: string): boolean => {
  const value = v.optionalBoolean(field);
  v.custom(value !== undefined, field, `${field} must be true or false`, 'REQUIRED');
  return value ?? false;
};

export function validateUpsertContactNumbers(body: unknown): UpsertContactNumbersInput {
  const v = validator(body);

  const whatsappNumber = readNumber(v, 'whatsappNumber');
  // Without the country code wa.me opens "this link is invalid".
  v.custom(
    !whatsappNumber || whatsappNumber.startsWith('+'),
    'whatsappNumber',
    'whatsappNumber must start with the country code, such as +91',
    'COUNTRY_CODE_REQUIRED',
  );

  const dto: UpsertContactNumbersInput = {
    whatsappNumber,
    whatsappEnabled: readSwitch(v, 'whatsappEnabled'),
    callNumber: readNumber(v, 'callNumber'),
    callEnabled: readSwitch(v, 'callEnabled'),
    tollFreeNumber: readNumber(v, 'tollFreeNumber'),
    tollFreeLabel: v.requiredString('tollFreeLabel', { min: 2, max: LABEL_MAX }),
    tollFreeEnabled: readSwitch(v, 'tollFreeEnabled'),
  };

  v.assert();
  return dto;
}
