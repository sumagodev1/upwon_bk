// src/modules/home-page/controllers/outcomes-section.controller.ts

import { Request, Response } from 'express';
import * as outcomesSectionService from '../services/outcomes-section.service';
import {
  validateCreateOutcomeEntry,
  validateOutcomeEntryListQuery,
  validateOutcomeEntryStatus,
  validateReorderOutcomeEntries,
  validateUpdateOutcomeEntry,
} from '../validators/outcomes-section.validator';
import { ApiResponse } from '../../../core/utils/ApiResponse';
import { buildContext } from '../../../core/utils/context';
import { validateUuidParam } from '../../../core/utils/validation';

export const getAllOutcomeEntriesController = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { filters, pagination } = validateOutcomeEntryListQuery(
    req.query as Record<string, unknown>,
  );
  const { rows, meta } = await outcomesSectionService.list(filters, pagination);
  return ApiResponse.paginated(res, rows, meta, 'Outcome cards retrieved successfully');
};

export const getOutcomeCaseStudiesController = async (
  _req: Request,
  res: Response,
): Promise<Response> => {
  const studies = await outcomesSectionService.listCaseStudies();
  return ApiResponse.success(res, studies, 'Case studies retrieved successfully');
};

export const getOutcomeEntryByIdController = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const id = validateUuidParam(req.params.id);
  const entry = await outcomesSectionService.getById(id);
  return ApiResponse.success(res, entry, 'Outcome card retrieved successfully');
};

export const createOutcomeEntryController = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const dto = validateCreateOutcomeEntry(req.body);
  const entry = await outcomesSectionService.create(dto, buildContext(req));
  return ApiResponse.created(res, entry, 'Outcome card created successfully');
};

export const updateOutcomeEntryController = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const id = validateUuidParam(req.params.id);
  const dto = validateUpdateOutcomeEntry(req.body);
  const entry = await outcomesSectionService.update(id, dto, buildContext(req));
  return ApiResponse.success(res, entry, 'Outcome card updated successfully');
};

export const updateOutcomeEntryStatusController = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const id = validateUuidParam(req.params.id);
  const { status } = validateOutcomeEntryStatus(req.body);
  const entry = await outcomesSectionService.setStatus(id, status, buildContext(req));
  return ApiResponse.success(
    res,
    entry,
    status === 'ACTIVE' ? 'Outcome card activated' : 'Outcome card deactivated',
  );
};

export const reorderOutcomeEntriesController = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { ids } = validateReorderOutcomeEntries(req.body);
  const entries = await outcomesSectionService.reorder(ids, buildContext(req));
  return ApiResponse.success(res, entries, 'Outcome cards reordered successfully');
};

export const deleteOutcomeEntryController = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const id = validateUuidParam(req.params.id);
  await outcomesSectionService.remove(id, buildContext(req));
  return ApiResponse.noContent(res);
};

/**
 * The website-facing read: the section's copy above every active card.
 *
 * Returns 200 with a null body when nothing is published, rather than a 404 -
 * that is a normal answer here, and the site keeps its own built-in cards.
 */
export const getPublicOutcomesSectionController = async (
  _req: Request,
  res: Response,
): Promise<Response> => {
  const section = await outcomesSectionService.getPublished();
  return ApiResponse.success(res, section, 'Outcomes section retrieved successfully');
};
