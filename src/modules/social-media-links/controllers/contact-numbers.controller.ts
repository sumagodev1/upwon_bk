// src/modules/social-media-links/controllers/contact-numbers.controller.ts

import { Request, Response } from 'express';
import * as contactNumbersService from '../services/contact-numbers.service';
import { validateUpsertContactNumbers } from '../validators/contact-numbers.validator';
import { ApiResponse } from '../../../core/utils/ApiResponse';
import { buildContext } from '../../../core/utils/context';

export const getContactNumbersController = async (
  _req: Request,
  res: Response,
): Promise<Response> => {
  const numbers = await contactNumbersService.get();
  return ApiResponse.success(res, numbers, 'Contact numbers retrieved successfully');
};

export const updateContactNumbersController = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const dto = validateUpsertContactNumbers(req.body);
  const numbers = await contactNumbersService.upsert(dto, buildContext(req));
  return ApiResponse.success(res, numbers, 'Contact numbers saved successfully');
};

export const getPublicContactNumbersController = async (
  _req: Request,
  res: Response,
): Promise<Response> => {
  const numbers = await contactNumbersService.getPublished();
  return ApiResponse.success(res, numbers, 'Contact numbers retrieved successfully');
};
