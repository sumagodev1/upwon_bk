-- Home page CMS: "Real Outcomes · Real Businesses" (The proof is in the numbers.)
--
-- One row per client result card. The eyebrow, heading and subtext above the
-- cards live once in page_section_copy under ('home', 'outcomes'); 'outcomes'
-- is already an allowed section key, so that table needs no change here.

CREATE TABLE home_outcome_entries (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),

  brand           VARCHAR(120)  NOT NULL,
  location        VARCHAR(120)  NOT NULL,
  category        VARCHAR(120)  NOT NULL,

  -- The big figure and the line under it: '18%' / 'Wastage cut in 60 days'.
  metric_value    VARCHAR(24)   NOT NULL,
  metric_label    VARCHAR(80)   NOT NULL,

  -- Stored without its quotation marks; the card draws those.
  quote           VARCHAR(300)  NOT NULL,

  -- The card's link: a site-relative path or an absolute URL, and its text.
  -- Both or neither; neither hides the link.
  link_label      VARCHAR(60),
  story_url       VARCHAR(500),

  display_order   INTEGER       NOT NULL DEFAULT 0,
  status          VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE',

  created_by      UUID          REFERENCES admins(id) ON DELETE SET NULL,
  updated_by      UUID          REFERENCES admins(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT home_outcome_entries_status_check
    CHECK (status IN ('ACTIVE', 'INACTIVE')),
  CONSTRAINT home_outcome_entries_display_order_check
    CHECK (display_order >= 0),
  CONSTRAINT home_outcome_entries_link_check
    CHECK ((link_label IS NULL) = (story_url IS NULL)),
  CONSTRAINT home_outcome_entries_not_blank_check
    CHECK (
      btrim(brand) <> '' AND btrim(location) <> '' AND btrim(category) <> ''
      AND btrim(metric_value) <> '' AND btrim(metric_label) <> '' AND btrim(quote) <> ''
      AND (link_label IS NULL OR btrim(link_label) <> '')
      AND (story_url IS NULL OR btrim(story_url) <> '')
    )
);

-- The public read path: ACTIVE rows in display order.
CREATE INDEX home_outcome_entries_published_idx
  ON home_outcome_entries (display_order, created_at)
  WHERE status = 'ACTIVE';

CREATE TRIGGER home_outcome_entries_set_updated_at
  BEFORE UPDATE ON home_outcome_entries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
