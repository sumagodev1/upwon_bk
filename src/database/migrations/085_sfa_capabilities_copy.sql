-- SFA-DMS page: the comparison grid becomes a showcase of our own capabilities.
--
-- The section no longer names or scores other companies. Only the copy needs
-- moving: each part is replaced only while it still holds the original wording,
-- so anything an administrator has rewritten is left alone.
--
-- The stored comparison columns and scores are untouched, and no longer
-- published.

UPDATE page_section_copy
   SET eyebrow = 'One Connected System'
 WHERE page_key = 'sfa-dms' AND section_key = 'alternatives'
   AND eyebrow = 'UpWon vs the Alternatives';

UPDATE page_section_copy
   SET heading = 'Everything Your Field Team Needs.' || chr(10) || '**In One Connected System.**'
 WHERE page_key = 'sfa-dms' AND section_key = 'alternatives'
   AND heading = 'A Smarter App for Your Field Team Is Not the Same as **One Connected System.**';

UPDATE page_section_copy
   SET subtext = 'From the first retailer order to the final distributor claim, every step runs on the same data as your ERP. Nothing to re-type, export or reconcile.'
 WHERE page_key = 'sfa-dms' AND section_key = 'alternatives'
   AND subtext = 'Out-of-the-box capability, rated capability by capability — UpWon against the standalone SFA / DMS point solutions field teams usually stitch together.';
