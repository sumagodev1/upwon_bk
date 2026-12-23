-- Website CMS: the first-visit video popup.
--
-- One row, enforced by the unique `singleton` column like home_cta_section.
-- With no video of its own the popup plays the home page's Industries We Serve
-- video, so changing that one changes both.

CREATE TABLE home_video_popup (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton         BOOLEAN      NOT NULL DEFAULT TRUE UNIQUE,

  enabled           BOOLEAN      NOT NULL DEFAULT TRUE,

  -- NULL means "use the Industries We Serve video".
  video_file_id     UUID         REFERENCES files(id) ON DELETE SET NULL,

  -- Seconds after the site opens, and seconds of play before it closes itself.
  delay_seconds     INTEGER      NOT NULL DEFAULT 0,
  duration_seconds  INTEGER      NOT NULL DEFAULT 3,

  updated_by        UUID         REFERENCES admins(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT home_video_popup_singleton_check CHECK (singleton),
  CONSTRAINT home_video_popup_delay_check CHECK (delay_seconds BETWEEN 0 AND 10),
  CONSTRAINT home_video_popup_duration_check CHECK (duration_seconds BETWEEN 2 AND 15)
);

-- Let the files module answer "is this asset still referenced?" before a purge.
CREATE INDEX home_video_popup_file_idx
  ON home_video_popup (video_file_id)
  WHERE video_file_id IS NOT NULL;

CREATE TRIGGER home_video_popup_set_updated_at
  BEFORE UPDATE ON home_video_popup
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
