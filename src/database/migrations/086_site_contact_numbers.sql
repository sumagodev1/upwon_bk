-- Website CMS: the numbers behind the floating WhatsApp and Call buttons and the
-- toll-free number in the navbar.
--
-- One row, enforced by the unique `singleton` column like home_video_popup.
-- The row is created here, with the numbers the website shows today, so the site
-- does not change until somebody edits them.

CREATE TABLE site_contact_numbers (
  id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton          BOOLEAN      NOT NULL DEFAULT TRUE UNIQUE,

  -- Stored as typed; the site strips them to digits for the wa.me / tel: link.
  whatsapp_number    VARCHAR(30)  NOT NULL,
  whatsapp_enabled   BOOLEAN      NOT NULL DEFAULT TRUE,

  call_number        VARCHAR(30)  NOT NULL,
  call_enabled       BOOLEAN      NOT NULL DEFAULT TRUE,

  toll_free_number   VARCHAR(30)  NOT NULL,
  -- The small word after "Toll-Free" in the navbar.
  toll_free_label    VARCHAR(20)  NOT NULL,
  toll_free_enabled  BOOLEAN      NOT NULL DEFAULT TRUE,

  updated_by         UUID         REFERENCES admins(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT site_contact_numbers_singleton_check CHECK (singleton),
  -- wa.me needs the country code, so the leading + is not optional.
  CONSTRAINT site_contact_numbers_whatsapp_check CHECK (whatsapp_number ~ '^\+[0-9]'),
  CONSTRAINT site_contact_numbers_call_check CHECK (call_number ~ '^\+?[0-9]'),
  CONSTRAINT site_contact_numbers_toll_free_check CHECK (toll_free_number ~ '^\+?[0-9]'),
  CONSTRAINT site_contact_numbers_label_check CHECK (btrim(toll_free_label) <> '')
);

CREATE TRIGGER site_contact_numbers_set_updated_at
  BEFORE UPDATE ON site_contact_numbers
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO site_contact_numbers
  (whatsapp_number, call_number, toll_free_number, toll_free_label)
VALUES
  ('+91 93568 98277', '1800-123-4567', '1800-123-4567', 'Sales');
