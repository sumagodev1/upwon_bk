// src/modules/social-media-links/routes/contact-numbers.routes.ts

import { Router } from 'express';
import {
  getContactNumbersController,
  updateContactNumbersController,
} from '../controllers/contact-numbers.controller';
import { PERMISSIONS } from '../../../config/constants';
import { requirePermission } from '../../../core/middleware/authorization.middleware';
import { asyncHandler } from '../../../core/utils/async-handler';

/**
 * One record, so only a read and a replace. It shares the footer's permissions:
 * whoever may change how to reach us there may change it here.
 */
const router = Router();

router.get(
  '/',
  requirePermission(PERMISSIONS.SOCIAL_MEDIA_LINKS_READ),
  asyncHandler(getContactNumbersController),
);

router.put(
  '/',
  requirePermission(PERMISSIONS.SOCIAL_MEDIA_LINKS_UPDATE),
  asyncHandler(updateContactNumbersController),
);

export default router;
