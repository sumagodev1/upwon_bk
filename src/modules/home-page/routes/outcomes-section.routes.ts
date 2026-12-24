// src/modules/home-page/routes/outcomes-section.routes.ts

import { Router } from 'express';
import {
  createOutcomeEntryController,
  deleteOutcomeEntryController,
  getAllOutcomeEntriesController,
  getOutcomeCaseStudiesController,
  getOutcomeEntryByIdController,
  getPublicOutcomesSectionController,
  reorderOutcomeEntriesController,
  updateOutcomeEntryController,
  updateOutcomeEntryStatusController,
} from '../controllers/outcomes-section.controller';
import { PERMISSIONS } from '../../../config/constants';
import { requirePermission } from '../../../core/middleware/authorization.middleware';
import { standardRateLimit } from '../../../core/middleware/rate-limit.middleware';
import { asyncHandler } from '../../../core/utils/async-handler';

/**
 * Admin router for the "Real Outcomes · Real Businesses" section.
 *
 * Deliberately the same surface as the other home page sections: a list of
 * entries with the same lifecycle gets the same routes rather than a shape of
 * its own to learn.
 */
const router = Router();

router.get(
  '/',
  requirePermission(PERMISSIONS.HOME_PAGE_READ),
  asyncHandler(getAllOutcomeEntriesController),
);

router.post(
  '/',
  requirePermission(PERMISSIONS.HOME_PAGE_CREATE),
  asyncHandler(createOutcomeEntryController),
);

/*
 * Declared before '/:id' - Express matches in registration order, so the
 * reverse would make 'reorder' get parsed as an id and fail UUID validation.
 */
router.put(
  '/reorder',
  requirePermission(PERMISSIONS.HOME_PAGE_UPDATE),
  asyncHandler(reorderOutcomeEntriesController),
);

// The picker's options. Under the home page permission, so an admin who edits
// these cards does not also need access to the Clients page.
router.get(
  '/case-studies',
  requirePermission(PERMISSIONS.HOME_PAGE_READ),
  asyncHandler(getOutcomeCaseStudiesController),
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.HOME_PAGE_READ),
  asyncHandler(getOutcomeEntryByIdController),
);

router.put(
  '/:id',
  requirePermission(PERMISSIONS.HOME_PAGE_UPDATE),
  asyncHandler(updateOutcomeEntryController),
);

router.put(
  '/:id/status',
  requirePermission(PERMISSIONS.HOME_PAGE_UPDATE),
  asyncHandler(updateOutcomeEntryStatusController),
);

router.delete(
  '/:id',
  requirePermission(PERMISSIONS.HOME_PAGE_DELETE),
  asyncHandler(deleteOutcomeEntryController),
);

export default router;

/**
 * Public router, mounted outside the authentication middleware.
 *
 * One endpoint returning the assembled section, not the rows: the site renders
 * one heading above one row of cards.
 */
export const publicOutcomesSectionRouter = Router();

publicOutcomesSectionRouter.get('/', standardRateLimit, asyncHandler(getPublicOutcomesSectionController));
