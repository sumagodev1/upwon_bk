// src/modules/home-page/validators/video-popup.validator.ts

import { validator } from '../../../core/utils/validation';
import { UpsertVideoPopupInput } from '../types/video-popup.types';

/** Mirrored by the CHECKs in 084_home_video_popup.sql and the admin's form. */
const DELAY = { min: 0, max: 10, integer: true };
const DURATION = { min: 2, max: 15, integer: true };

export function validateUpsertVideoPopup(body: unknown): UpsertVideoPopupInput {
  const v = validator(body);

  // Required, not defaulted: a body that forgot it must not switch the popup on.
  const enabled = v.optionalBoolean('enabled');
  v.custom(enabled !== undefined, 'enabled', 'enabled must be true or false', 'REQUIRED');

  const dto: UpsertVideoPopupInput = {
    enabled: enabled ?? false,
    videoFileId: v.optionalUuid('videoFileId') ?? null,
    delaySeconds: v.requiredNumber('delaySeconds', DELAY),
    durationSeconds: v.requiredNumber('durationSeconds', DURATION),
  };

  v.assert();
  return dto;
}
