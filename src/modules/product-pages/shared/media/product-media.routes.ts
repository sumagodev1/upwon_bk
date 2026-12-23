// src/modules/product-pages/shared/media/product-media.routes.ts

import { Request, Response, Router } from 'express';
import { PERMISSIONS } from '../../../../config/constants';
import { requirePermission } from '../../../../core/middleware/authorization.middleware';
import { standardRateLimit } from '../../../../core/middleware/rate-limit.middleware';
import { ApiResponse } from '../../../../core/utils/ApiResponse';
import { asyncHandler } from '../../../../core/utils/async-handler';
import { buildContext } from '../../../../core/utils/context';
import { validateUuidParam } from '../../../../core/utils/validation';
import * as service from './product-media.service';
import {
  validateMediaItemStatus,
  validateMediaReorder,
  validateMediaScope,
  validateMediaVisibility,
  validateProductKey,
  validateSaveMediaItem,
  validateUpdateMediaSection,
} from './product-media.validator';

/**
 * The videos and images sections of every product page.
 *
 * Mounted once at /product-media rather than under each page's own router:
 * `/:product/:kind` names the section, as in /product-media/pos/videos.
 */

const read = requirePermission(PERMISSIONS.HOME_PAGE_READ);
const create = requirePermission(PERMISSIONS.HOME_PAGE_CREATE);
const update = requirePermission(PERMISSIONS.HOME_PAGE_UPDATE);
const destroy = requirePermission(PERMISSIONS.HOME_PAGE_DELETE);

const router = Router();
const SECTION = '/:product/:kind';

router.get(
  SECTION,
  read,
  asyncHandler(async (req: Request, res: Response) => {
    const overview = await service.getOverview(validateMediaScope(req.params));
    return ApiResponse.success(res, overview, 'Section retrieved successfully');
  }),
);

router.put(
  SECTION,
  update,
  asyncHandler(async (req: Request, res: Response) => {
    const scope = validateMediaScope(req.params);
    const dto = validateUpdateMediaSection(req.body);
    const overview = await service.updateSection(scope, dto, buildContext(req));
    return ApiResponse.success(res, overview, 'Section saved successfully');
  }),
);

router.put(
  `${SECTION}/visibility`,
  update,
  asyncHandler(async (req: Request, res: Response) => {
    const scope = validateMediaScope(req.params);
    const { enabled } = validateMediaVisibility(req.body);
    const overview = await service.setEnabled(scope, enabled, buildContext(req));
    return ApiResponse.success(res, overview, 'Section visibility saved successfully');
  }),
);

router.post(
  `${SECTION}/items`,
  create,
  asyncHandler(async (req: Request, res: Response) => {
    const scope = validateMediaScope(req.params);
    const dto = validateSaveMediaItem(req.body, scope.kind);
    const item = await service.createItem(scope, dto, buildContext(req));
    return ApiResponse.created(res, item, 'Item created successfully');
  }),
);

// Before '/:id', or 'reorder' would be read as an id.
router.put(
  `${SECTION}/items/reorder`,
  update,
  asyncHandler(async (req: Request, res: Response) => {
    const scope = validateMediaScope(req.params);
    const { ids } = validateMediaReorder(req.body);
    const overview = await service.reorderItems(scope, ids, buildContext(req));
    return ApiResponse.success(res, overview, 'Order saved successfully');
  }),
);

router.get(
  `${SECTION}/items/:id`,
  read,
  asyncHandler(async (req: Request, res: Response) => {
    const item = await service.getItem(
      validateMediaScope(req.params),
      validateUuidParam(req.params.id),
    );
    return ApiResponse.success(res, item, 'Item retrieved successfully');
  }),
);

router.put(
  `${SECTION}/items/:id`,
  update,
  asyncHandler(async (req: Request, res: Response) => {
    const scope = validateMediaScope(req.params);
    const id = validateUuidParam(req.params.id);
    const dto = validateSaveMediaItem(req.body, scope.kind);
    const item = await service.updateItem(scope, id, dto, buildContext(req));
    return ApiResponse.success(res, item, 'Item saved successfully');
  }),
);

router.put(
  `${SECTION}/items/:id/status`,
  update,
  asyncHandler(async (req: Request, res: Response) => {
    const scope = validateMediaScope(req.params);
    const id = validateUuidParam(req.params.id);
    const { status } = validateMediaItemStatus(req.body);
    const item = await service.setItemStatus(scope, id, status, buildContext(req));
    return ApiResponse.success(res, item, 'Item status saved successfully');
  }),
);

router.delete(
  `${SECTION}/items/:id`,
  destroy,
  asyncHandler(async (req: Request, res: Response) => {
    const scope = validateMediaScope(req.params);
    await service.removeItem(scope, validateUuidParam(req.params.id), buildContext(req));
    return ApiResponse.noContent(res);
  }),
);

export default router;

/** Both sections of one product page, in one call. */
export const publicProductMediaRouter = Router();

publicProductMediaRouter.get(
  '/:product',
  standardRateLimit,
  asyncHandler(async (req: Request, res: Response) => {
    const media = await service.getPublished(validateProductKey(req.params.product));
    return ApiResponse.success(res, media, 'Product media retrieved successfully');
  }),
);
