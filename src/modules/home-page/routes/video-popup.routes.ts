// src/modules/home-page/routes/video-popup.routes.ts

import { Router } from 'express';
import {
  getPublicVideoPopupController,
  getVideoPopupController,
  updateVideoPopupController,
} from '../controllers/video-popup.controller';
import { PERMISSIONS } from '../../../config/constants';
import { requirePermission } from '../../../core/middleware/authorization.middleware';
import { standardRateLimit } from '../../../core/middleware/rate-limit.middleware';
import { asyncHandler } from '../../../core/utils/async-handler';

/** One record, so only a read and a replace - the same pair cta-section has. */
const router = Router();

router.get(
  '/',
  requirePermission(PERMISSIONS.HOME_PAGE_READ),
  asyncHandler(getVideoPopupController),
);

router.put(
  '/',
  requirePermission(PERMISSIONS.HOME_PAGE_UPDATE),
  asyncHandler(updateVideoPopupController),
);

export default router;

/** Public router, mounted outside the authentication middleware. */
export const publicVideoPopupRouter = Router();

publicVideoPopupRouter.get('/', standardRateLimit, asyncHandler(getPublicVideoPopupController));
