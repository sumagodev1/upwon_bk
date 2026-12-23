// src/modules/home-page/controllers/video-popup.controller.ts

import { Request, Response } from 'express';
import * as videoPopupService from '../services/video-popup.service';
import { validateUpsertVideoPopup } from '../validators/video-popup.validator';
import { ApiResponse } from '../../../core/utils/ApiResponse';
import { buildContext } from '../../../core/utils/context';

export const getVideoPopupController = async (
  _req: Request,
  res: Response,
): Promise<Response> => {
  const popup = await videoPopupService.get();
  return ApiResponse.success(res, popup, 'Video popup retrieved successfully');
};

export const updateVideoPopupController = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const dto = validateUpsertVideoPopup(req.body);
  const popup = await videoPopupService.upsert(dto, buildContext(req));
  return ApiResponse.success(res, popup, 'Video popup saved successfully');
};

/** 200 with a null body when the popup is off: a normal answer, not a 404. */
export const getPublicVideoPopupController = async (
  _req: Request,
  res: Response,
): Promise<Response> => {
  const popup = await videoPopupService.getPublished();
  return ApiResponse.success(res, popup, 'Video popup retrieved successfully');
};
