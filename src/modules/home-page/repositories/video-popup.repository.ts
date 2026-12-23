// src/modules/home-page/repositories/video-popup.repository.ts

import { Executor, runQuery } from '../../../config/database';
import { UpsertVideoPopupInput, VideoPopup } from '../types/video-popup.types';

const COLUMNS = `
  id, enabled, video_file_id, delay_seconds, duration_seconds,
  updated_by, created_at, updated_at
`;

interface PopupRow {
  id: string;
  enabled: boolean;
  video_file_id: string | null;
  delay_seconds: number;
  duration_seconds: number;
  updated_by: string | null;
  created_at: Date;
  updated_at: Date;
}

const toPopup = (row: PopupRow): VideoPopup => ({
  id: row.id,
  enabled: row.enabled,
  videoFileId: row.video_file_id,
  delaySeconds: row.delay_seconds,
  durationSeconds: row.duration_seconds,
  updatedBy: row.updated_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const find = async (executor?: Executor): Promise<VideoPopup | null> => {
  const result = await runQuery<PopupRow>(
    executor,
    `SELECT ${COLUMNS} FROM home_video_popup LIMIT 1`,
    [],
  );
  return result.rows[0] ? toPopup(result.rows[0]) : null;
};

/** Conflicts on `singleton`, which is what keeps the table at one row. */
export const upsert = async (
  input: UpsertVideoPopupInput,
  updatedBy: string | null,
  executor?: Executor,
): Promise<VideoPopup> => {
  const result = await runQuery<PopupRow>(
    executor,
    `INSERT INTO home_video_popup
       (singleton, enabled, video_file_id, delay_seconds, duration_seconds, updated_by)
     VALUES (TRUE, $1, $2, $3, $4, $5)
     ON CONFLICT (singleton) DO UPDATE
        SET enabled = EXCLUDED.enabled,
            video_file_id = EXCLUDED.video_file_id,
            delay_seconds = EXCLUDED.delay_seconds,
            duration_seconds = EXCLUDED.duration_seconds,
            updated_by = EXCLUDED.updated_by
     RETURNING ${COLUMNS}`,
    [input.enabled, input.videoFileId, input.delaySeconds, input.durationSeconds, updatedBy],
  );
  return toPopup(result.rows[0]);
};
