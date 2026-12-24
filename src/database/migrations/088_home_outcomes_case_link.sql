-- Home page CMS: connects a "Real Outcomes" card to its case study.
--
-- A connected card reads its client name, location, industry and link from the
-- case study, so editing the case study updates the home page. The figure, the
-- quote and the link text stay on the card. NULL is a card written by hand.
--
-- The card keeps its own brand / location / category / story_url columns: they
-- are what an unconnected card shows, and what a card falls back to when its
-- case study is deleted.

ALTER TABLE home_outcome_entries
  ADD COLUMN case_id UUID REFERENCES clients_case_cards(id) ON DELETE SET NULL;

CREATE INDEX home_outcome_entries_case_idx
  ON home_outcome_entries (case_id)
  WHERE case_id IS NOT NULL;

-- Connect the existing cards, but only where the case study already says
-- exactly the same thing, so nothing on the live page changes.
UPDATE home_outcome_entries oe
   SET case_id = c.id
  FROM clients_case_cards c
 WHERE c.slug IS NOT NULL
   AND c.status = 'ACTIVE'
   AND oe.story_url = '/clients/' || c.slug
   AND oe.brand = c.brand
   AND oe.location = c.location
   AND oe.category = c.category;
