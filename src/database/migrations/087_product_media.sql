-- Website CMS: the video section and the image gallery on every product page.
--
-- One pair of tables for all seven product pages, keyed by product, because the
-- two sections are the same on each of them.
--
-- The section rows and the starting items are created here. The items point at
-- videos and images the website already ships in its public folder.

-- ── one row per product and kind ──────────────────────────────────────────

CREATE TABLE product_media_sections (
  product_key  VARCHAR(40)   NOT NULL,
  kind         VARCHAR(10)   NOT NULL,

  -- FALSE hides the whole section from the page; its content is kept.
  enabled      BOOLEAN       NOT NULL DEFAULT TRUE,

  eyebrow      VARCHAR(120),
  heading      VARCHAR(300)  NOT NULL,
  subtext      VARCHAR(600),

  updated_by   UUID          REFERENCES admins(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),

  PRIMARY KEY (product_key, kind),
  CONSTRAINT product_media_sections_product_check
    CHECK (product_key IN ('erp', 'sfa-dms', 'fms', 'pos', 'hrms', 'wms', 'vendor-portal')),
  CONSTRAINT product_media_sections_kind_check CHECK (kind IN ('VIDEO', 'IMAGE')),
  CONSTRAINT product_media_sections_heading_check CHECK (btrim(heading) <> '')
);

CREATE TRIGGER product_media_sections_set_updated_at
  BEFORE UPDATE ON product_media_sections
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── the videos and images themselves ──────────────────────────────────────

CREATE TABLE product_media_items (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  product_key     VARCHAR(40)   NOT NULL,
  kind            VARCHAR(10)   NOT NULL,

  title           VARCHAR(120)  NOT NULL,
  caption         VARCHAR(240),

  -- Exactly one source: a link or site path, or an uploaded file.
  media_url       VARCHAR(1000),
  media_file_id   UUID          REFERENCES files(id) ON DELETE RESTRICT,

  -- A video's optional cover image. At most one source.
  poster_url      VARCHAR(1000),
  poster_file_id  UUID          REFERENCES files(id) ON DELETE RESTRICT,

  display_order   INTEGER       NOT NULL DEFAULT 0,
  status          VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE',

  created_by      UUID          REFERENCES admins(id) ON DELETE SET NULL,
  updated_by      UUID          REFERENCES admins(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT product_media_items_section_fkey
    FOREIGN KEY (product_key, kind) REFERENCES product_media_sections (product_key, kind),
  CONSTRAINT product_media_items_title_check CHECK (btrim(title) <> ''),
  CONSTRAINT product_media_items_status_check CHECK (status IN ('ACTIVE', 'INACTIVE')),
  CONSTRAINT product_media_items_order_check CHECK (display_order >= 0),
  CONSTRAINT product_media_items_source_check
    CHECK (num_nonnulls(media_url, media_file_id) = 1),
  CONSTRAINT product_media_items_poster_check
    CHECK (num_nonnulls(poster_url, poster_file_id) <= 1),
  CONSTRAINT product_media_items_poster_kind_check
    CHECK (kind = 'VIDEO' OR num_nonnulls(poster_url, poster_file_id) = 0)
);

CREATE INDEX product_media_items_section_idx
  ON product_media_items (product_key, kind, display_order);

CREATE TRIGGER product_media_items_set_updated_at
  BEFORE UPDATE ON product_media_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── the headings ──────────────────────────────────────────────────────────

INSERT INTO product_media_sections (product_key, kind, eyebrow, heading, subtext) VALUES
  ('erp', 'VIDEO', 'Watch It Work', 'See UpWon ERP **In Action.**', 'Short videos you can play in a minute. Pick one and watch how the work flows.'),
  ('erp', 'IMAGE', 'A Closer Look', 'Look Inside **UpWon ERP.**', 'Click any picture to see it full size.'),
  ('sfa-dms', 'VIDEO', 'Watch It Work', 'See SFA & DMS **In Action.**', 'Short videos you can play in a minute. Pick one and watch how the work flows.'),
  ('sfa-dms', 'IMAGE', 'A Closer Look', 'Look Inside **SFA & DMS.**', 'Click any picture to see it full size.'),
  ('fms', 'VIDEO', 'Watch It Work', 'See Franchise Management **In Action.**', 'Short videos you can play in a minute. Pick one and watch how the work flows.'),
  ('fms', 'IMAGE', 'A Closer Look', 'Look Inside **UpWon FMS.**', 'Click any picture to see it full size.'),
  ('pos', 'VIDEO', 'Watch It Work', 'See UpWon POS **In Action.**', 'Follow one sale from the counter to finance. Pick a video and press play.'),
  ('pos', 'IMAGE', 'A Closer Look', 'Look Inside **UpWon POS.**', 'Click any picture to see it full size.'),
  ('hrms', 'VIDEO', 'Watch It Work', 'See HREasy **In Action.**', 'Short videos you can play in a minute. Pick one and watch how the work flows.'),
  ('hrms', 'IMAGE', 'A Closer Look', 'Look Inside **HREasy.**', 'Click any picture to see it full size.'),
  ('wms', 'VIDEO', 'Watch It Work', 'See Warehouse Management **In Action.**', 'Short videos you can play in a minute. Pick one and watch how the work flows.'),
  ('wms', 'IMAGE', 'A Closer Look', 'Look Inside **UpWon WMS.**', 'Click any picture to see it full size.'),
  ('vendor-portal', 'VIDEO', 'Watch It Work', 'See the Vendor Portal **In Action.**', 'Short videos you can play in a minute. Pick one and watch how the work flows.'),
  ('vendor-portal', 'IMAGE', 'A Closer Look', 'Look Inside **the Vendor Portal.**', 'Click any picture to see it full size.');

-- ── the starting videos and images ────────────────────────────────────────

INSERT INTO product_media_items
  (product_key, kind, title, caption, media_url, poster_url, display_order)
VALUES
  ('erp', 'VIDEO', 'Finance Sees It', 'The same sale reaches finance without typing it again.', '/video/connected_by_design/cbd_4_finance.mp4', '/images/product_media/fin.webp', 1),
  ('erp', 'VIDEO', 'True Food Cost Updates', 'See the real cost behind what you sell.', '/video/connected_by_design/cbd_3_foodcost.mp4', '/images/product_media/cost.webp', 2),
  ('erp', 'VIDEO', 'No Manual Stock Count', 'Sales, stock and cost stay in step.', '/video/connected_by_design/cbd_5_outcome.mp4', '/images/product_media/stock.webp', 3),
  ('erp', 'VIDEO', 'One Platform, Every Department', 'How the UpWon products connect around one system.', '/video/with_upwon_platform.mp4', '/images/product_media/platform.webp', 4),
  ('sfa-dms', 'VIDEO', 'One Platform, Every Department', 'How the UpWon products connect around one system.', '/video/with_upwon_platform.mp4', '/images/product_media/platform.webp', 1),
  ('sfa-dms', 'VIDEO', 'Meet the UpWon Business Growth Suite', 'A quick introduction to UpWon.', '/video/video_test.mp4', '/images/product_media/brand.webp', 2),
  ('sfa-dms', 'VIDEO', 'From Discovery to Scale', 'The steps from first discussion to a growing rollout.', '/video/pos_growth_engine.mp4', '/images/product_media/steps.webp', 3),
  ('fms', 'VIDEO', 'A Sale Is Billed at the Counter', 'The order is billed and paid in one place.', '/video/connected_by_design/cbd_1_sale.mp4', '/images/product_media/sale.webp', 1),
  ('fms', 'VIDEO', 'True Food Cost Updates', 'See the real cost behind what you sell.', '/video/connected_by_design/cbd_3_foodcost.mp4', '/images/product_media/cost.webp', 2),
  ('fms', 'VIDEO', 'Finance Sees It', 'The same sale reaches finance without typing it again.', '/video/connected_by_design/cbd_4_finance.mp4', '/images/product_media/fin.webp', 3),
  ('fms', 'VIDEO', 'One Platform, Every Department', 'How the UpWon products connect around one system.', '/video/with_upwon_platform.mp4', '/images/product_media/platform.webp', 4),
  ('pos', 'VIDEO', 'A Sale Is Billed at the Counter', 'The order is billed and paid in one place.', '/video/connected_by_design/cbd_1_sale.mp4', '/images/product_media/sale.webp', 1),
  ('pos', 'VIDEO', 'The Recipe Deducts Ingredient Stock', 'Every item sold reduces the stock it was made from.', '/video/connected_by_design/cbd_2_recipe.mp4', '/images/product_media/recipe.webp', 2),
  ('pos', 'VIDEO', 'True Food Cost Updates', 'See the real cost behind what you sell.', '/video/connected_by_design/cbd_3_foodcost.mp4', '/images/product_media/cost.webp', 3),
  ('pos', 'VIDEO', 'Finance Sees It', 'The same sale reaches finance without typing it again.', '/video/connected_by_design/cbd_4_finance.mp4', '/images/product_media/fin.webp', 4),
  ('pos', 'VIDEO', 'No Manual Stock Count', 'Sales, stock and cost stay in step.', '/video/connected_by_design/cbd_5_outcome.mp4', '/images/product_media/stock.webp', 5),
  ('hrms', 'VIDEO', 'One Platform, Every Department', 'How the UpWon products connect around one system.', '/video/with_upwon_platform.mp4', '/images/product_media/platform.webp', 1),
  ('hrms', 'VIDEO', 'Meet the UpWon Business Growth Suite', 'A quick introduction to UpWon.', '/video/video_test.mp4', '/images/product_media/brand.webp', 2),
  ('hrms', 'VIDEO', 'From Discovery to Scale', 'The steps from first discussion to a growing rollout.', '/video/pos_growth_engine.mp4', '/images/product_media/steps.webp', 3),
  ('wms', 'VIDEO', 'No Manual Stock Count', 'Sales, stock and cost stay in step.', '/video/connected_by_design/cbd_5_outcome.mp4', '/images/product_media/stock.webp', 1),
  ('wms', 'VIDEO', 'One Platform, Every Department', 'How the UpWon products connect around one system.', '/video/with_upwon_platform.mp4', '/images/product_media/platform.webp', 2),
  ('wms', 'VIDEO', 'From Discovery to Scale', 'The steps from first discussion to a growing rollout.', '/video/pos_growth_engine.mp4', '/images/product_media/steps.webp', 3),
  ('vendor-portal', 'VIDEO', 'One Platform, Every Department', 'How the UpWon products connect around one system.', '/video/with_upwon_platform.mp4', '/images/product_media/platform.webp', 1),
  ('vendor-portal', 'VIDEO', 'Meet the UpWon Business Growth Suite', 'A quick introduction to UpWon.', '/video/video_test.mp4', '/images/product_media/brand.webp', 2),
  ('vendor-portal', 'VIDEO', 'From Discovery to Scale', 'The steps from first discussion to a growing rollout.', '/video/pos_growth_engine.mp4', '/images/product_media/steps.webp', 3),
  ('erp', 'IMAGE', 'Live Production Dashboard', 'Plant numbers on screen, next to the line.', '/images/erp_hero2.webp', NULL, 1),
  ('erp', 'IMAGE', 'One Dashboard for the Business', NULL, '/images/industry_cov_dashboard.webp', NULL, 2),
  ('erp', 'IMAGE', 'Operations at a Glance', NULL, '/images/erp_hero5.webp', NULL, 3),
  ('erp', 'IMAGE', 'Warehouse Operations', 'Stock movements recorded as they happen.', '/images/warehouse_operations.webp', NULL, 4),
  ('erp', 'IMAGE', 'Factory Monitoring', NULL, '/images/erp_hero4.webp', NULL, 5),
  ('erp', 'IMAGE', 'Sales and Finance Overview', NULL, '/images/dashboard1.webp', NULL, 6),
  ('sfa-dms', 'IMAGE', 'Field and Distribution Dashboard', NULL, '/images/sfa_dms_dashboard.webp', NULL, 1),
  ('sfa-dms', 'IMAGE', 'Field Reps on the Route', NULL, '/images/sfa_dms_hero1.webp', NULL, 2),
  ('sfa-dms', 'IMAGE', 'Distributor Stock on a Tablet', NULL, '/images/sfa_dms_hero2.webp', NULL, 3),
  ('sfa-dms', 'IMAGE', 'Orders Checked at the Warehouse', NULL, '/images/sfa_dms_hero5.webp', NULL, 4),
  ('sfa-dms', 'IMAGE', 'Mobile and Desktop Together', NULL, '/images/sfa_dms_hero6.webp', NULL, 5),
  ('fms', 'IMAGE', 'Central Production Control', NULL, '/images/fms_hero1.webp', NULL, 1),
  ('fms', 'IMAGE', 'Every Outlet on One Map', NULL, '/images/fms_hero2.webp', NULL, 2),
  ('fms', 'IMAGE', 'Outlet Performance on a Tablet', NULL, '/images/fms_hero3.webp', NULL, 3),
  ('fms', 'IMAGE', 'Inside a Franchise Store', NULL, '/images/fms_hero4.webp', NULL, 4),
  ('pos', 'IMAGE', 'Cloud POS Billing Screen', NULL, '/images/pos_core_capabilities/cloud%20pos%20img.webp', NULL, 1),
  ('pos', 'IMAGE', 'Kitchen Order Tickets', 'Orders reach the kitchen screen and printer.', '/images/pos_core_capabilities/kot%20img.webp', NULL, 2),
  ('pos', 'IMAGE', 'Delivery Orders in One Place', NULL, '/images/pos_core_capabilities/delevery%20aggaregator%20img.webp', NULL, 3),
  ('pos', 'IMAGE', 'Recipe-Level Stock', NULL, '/images/pos_core_capabilities/recipie%20level%20img.webp', NULL, 4),
  ('pos', 'IMAGE', 'GST Compliant Billing', NULL, '/images/pos_core_capabilities/gst%20compliance%20img.webp', NULL, 5),
  ('pos', 'IMAGE', 'Customer Loyalty', NULL, '/images/pos_core_capabilities/loyality%20img.webp', NULL, 6),
  ('hrms', 'IMAGE', 'Payroll Dashboard', NULL, '/images/hrms_payroll.webp', NULL, 1),
  ('hrms', 'IMAGE', 'Provident Fund Management', NULL, '/images/hrms_pf.webp', NULL, 2),
  ('hrms', 'IMAGE', 'ESI Contributions', NULL, '/images/hrms_esi.webp', NULL, 3),
  ('hrms', 'IMAGE', 'TDS on Salaries', NULL, '/images/hrms_tds.webp', NULL, 4),
  ('hrms', 'IMAGE', 'Multi-State Support', NULL, '/images/hrms_multistatesupport.webp', NULL, 5),
  ('hrms', 'IMAGE', 'Audit-Ready Reports', NULL, '/images/hrms_audit.webp', NULL, 6),
  ('wms', 'IMAGE', 'Warehouse Dashboard', NULL, '/images/wms_dashboard.webp', NULL, 1),
  ('wms', 'IMAGE', 'Receiving, Picking and Dispatch', NULL, '/images/warehouse_operations.webp', NULL, 2),
  ('wms', 'IMAGE', 'Contract Warehousing', NULL, '/images/wms_3PL_contract_warehousing.webp', NULL, 3),
  ('wms', 'IMAGE', 'Spare Parts Distribution', NULL, '/images/wms_auto_components_spare_parts_distribution.webp', NULL, 4),
  ('wms', 'IMAGE', 'Electricals Warehouse', NULL, '/images/wms_electricals_FMEG.webp', NULL, 5),
  ('vendor-portal', 'IMAGE', 'One Vendor Dashboard', NULL, '/images/vms_one_dashboard.webp', NULL, 1),
  ('vendor-portal', 'IMAGE', 'Vendor Quality Tracking', NULL, '/images/vms_deliver_quality.webp', NULL, 2),
  ('vendor-portal', 'IMAGE', 'One Record per Vendor', NULL, '/images/vms_one_place.webp', NULL, 3),
  ('vendor-portal', 'IMAGE', 'Vendor Quality Score', NULL, '/images/vms_quality_score.webp', NULL, 4),
  ('vendor-portal', 'IMAGE', 'Quotation Comparison', NULL, '/images/vms_quote.webp', NULL, 5),
  ('vendor-portal', 'IMAGE', 'RFQs on Desktop and Mobile', NULL, '/images/vms_rfq.webp', NULL, 6);
