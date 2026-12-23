// src/modules/home-page/types/video-popup.types.ts

/** The first-visit video popup. One record - see 084_home_video_popup.sql. */
export interface VideoPopup {
  id: string;
  enabled: boolean;
  /** Null means "use the Industries We Serve video". */
  videoFileId: string | null;
  delaySeconds: number;
  durationSeconds: number;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** The record plus what the panel previews. */
export interface ResolvedVideoPopup extends VideoPopup {
  /** The popup's own upload, or null when it has none (or it was deleted). */
  video: string | null;
}

/** A full replacement, not a patch: one small form saves all of it. */
export interface UpsertVideoPopupInput {
  enabled: boolean;
  videoFileId: string | null;
  delaySeconds: number;
  durationSeconds: number;
}

export interface PublicVideoPopup {
  /** Null when neither video is available; the site then plays its own. */
  video: string | null;
  delaySeconds: number;
  durationSeconds: number;
}
