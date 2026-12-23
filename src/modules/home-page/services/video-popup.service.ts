// src/modules/home-page/services/video-popup.service.ts

import { withTransaction } from '../../../config/database';
import { AUDIT_ACTIONS } from '../../../config/constants';
import { env } from '../../../config/env';
import { ValidationError } from '../../../core/errors/ValidationError';
import { RequestContext } from '../../../core/types/common.types';
import * as auditLogService from '../../audit-logs/services/audit-log.service';
import * as fileRepository from '../../files/repositories/file.repository';
import * as videoPopupRepository from '../repositories/video-popup.repository';
import * as industriesSectionService from './industries-section.service';
import {
  PublicVideoPopup,
  ResolvedVideoPopup,
  UpsertVideoPopupInput,
  VideoPopup,
} from '../types/video-popup.types';

const MODULE = 'home_page';
const ENTITY = 'home_video_popup';
const VIDEO_ENTITY_TYPE = 'home_popup_video';

const resolveVideo = async (fileId: string | null): Promise<string | null> => {
  if (!fileId) return null;
  const file = await fileRepository.findById(fileId);
  return file ? `${env.publicApiBaseUrl}/public/files/${file.id}` : null;
};

const toResolved = async (popup: VideoPopup): Promise<ResolvedVideoPopup> => ({
  ...popup,
  video: await resolveVideo(popup.videoFileId),
});

const assertUsableVideoFile = async (fileId: string): Promise<void> => {
  const field = 'videoFileId';
  const file = await fileRepository.findById(fileId);
  if (!file) {
    throw new ValidationError('Video file not found', [
      { field, message: 'No such uploaded file, or it has been deleted', code: 'UNKNOWN_FILE' },
    ]);
  }
  if (!file.mimeType.startsWith('video/')) {
    throw new ValidationError('The file must be a video', [
      {
        field,
        message: `Expected an MP4 or WebM video, got ${file.mimeType}`,
        code: 'INVALID_FILE_TYPE',
      },
    ]);
  }
  // Any other type may not be publicly served, so the popup would never play.
  if (file.entityType !== VIDEO_ENTITY_TYPE) {
    throw new ValidationError('This file cannot be used here', [
      { field, message: 'Upload the video from the popup form', code: 'INVALID_FILE_OWNER' },
    ]);
  }
};

/** The panel's read. Null when the popup has never been saved. */
export const get = async (): Promise<ResolvedVideoPopup | null> => {
  const popup = await videoPopupRepository.find();
  return popup ? toResolved(popup) : null;
};

/**
 * The website-facing read, or null when the popup is off.
 *
 * The popup's own video first, then the Industries We Serve video.
 */
export const getPublished = async (): Promise<PublicVideoPopup | null> => {
  const popup = await videoPopupRepository.find();
  if (!popup || !popup.enabled) return null;

  const video =
    (await resolveVideo(popup.videoFileId)) ??
    (await industriesSectionService.getPublished())?.video ??
    null;

  return {
    video,
    delaySeconds: popup.delaySeconds,
    durationSeconds: popup.durationSeconds,
  };
};

export const upsert = async (
  input: UpsertVideoPopupInput,
  context: RequestContext,
): Promise<ResolvedVideoPopup> => {
  if (input.videoFileId) await assertUsableVideoFile(input.videoFileId);

  const auditValues = (popup: VideoPopup) => ({
    enabled: popup.enabled,
    videoFileId: popup.videoFileId,
    delaySeconds: popup.delaySeconds,
    durationSeconds: popup.durationSeconds,
  });

  const popup = await withTransaction(async (client) => {
    const existing = await videoPopupRepository.find(client);
    const saved = await videoPopupRepository.upsert(input, context.adminId, client);

    await auditLogService.record(
      {
        action: AUDIT_ACTIONS.HOME_VIDEO_POPUP_UPDATED,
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

  return toResolved(popup);
};
