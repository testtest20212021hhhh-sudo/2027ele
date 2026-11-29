-- =====================================================================
-- 2027 台灣立委補選・開票即時監察通報與調度戰情系統
-- Neonbase（Neon）網頁版 SQL Editor 一次貼上執行腳本
-- 執行方式：Neon Console → SQL Editor → 貼上 → Run（完全不需要終端機）
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) 通報案件表
--    一筆 = 某投開票所的一則民眾／志工通報
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reports (
  id                SERIAL PRIMARY KEY,
  tracking_code     VARCHAR(24)  NOT NULL DEFAULT '' UNIQUE,  -- 追蹤碼 EW-2027-0018
  district          VARCHAR(40)  NOT NULL,                   -- 選區縣市（臺中市…金門縣／其他）
  township          VARCHAR(60),                             -- 行政區（鄉鎮市區）
  polling_no        VARCHAR(8)   NOT NULL,                   -- 投開票所編號 4 碼
  polling_place     VARCHAR(200),                            -- 投開票所地點／里別（選填）
  violations        TEXT[]       NOT NULL DEFAULT '{}',      -- 違規標籤（V1…V8）多選
  detail            TEXT,                                    -- 現場補充說明
  reporter_name     VARCHAR(60),                             -- 通報人暱稱（選填）
  sign_name         VARCHAR(60),                             -- 舉報署名（自訂）
  status            VARCHAR(24)  NOT NULL DEFAULT 'pending', -- pending/called/corrected/refused
  evidence_kind     VARCHAR(16),                             -- video / image
  evidence_mime     VARCHAR(80),                             -- video/mp4, image/jpeg…
  evidence_name     VARCHAR(200),                            -- 原始檔名
  evidence_size     INTEGER,                                 -- 檔案位元組
  evidence_data     TEXT,                                    -- 影像本體（base64）
  first_response_at TIMESTAMPTZ,                             -- 值班首次致電時間（接單反應）
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 「同一縣市＋同一投開票所」熱點判斷與排序用索引
CREATE INDEX IF NOT EXISTS reports_spot_idx  ON reports (district, polling_no);
CREATE INDEX IF NOT EXISTS reports_time_idx  ON reports (created_at DESC);
CREATE INDEX IF NOT EXISTS reports_code_idx  ON reports (tracking_code);

-- ---------------------------------------------------------------------
-- 2) 監察小組致電選委會通話紀錄存證表
--    reply 欄位逐字保存接聽人員的推諉原話，不得覆寫
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS call_logs (
  id          SERIAL PRIMARY KEY,
  report_id   INTEGER      NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  called_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),   -- 致電時間（Asia/Taipei）
  agency      VARCHAR(120) NOT NULL,                 -- 致電單位
  contact     VARCHAR(120),                          -- 接聽人員
  reply       TEXT         NOT NULL,                 -- 原始回覆摘要（逐字存證）
  outcome     VARCHAR(24)  NOT NULL DEFAULT 'pending', -- 處置狀態
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS call_logs_report_idx ON call_logs (report_id);

-- ---------------------------------------------------------------------
-- 3) 熱點即時檢視：同縣市＋同投開票所累計 >= 2 則自動標記熱點
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW report_hotspots AS
SELECT
  r.district,
  r.polling_no,
  COUNT(*)::int AS report_count,
  (COUNT(*) >= 2) AS is_hot,
  array_agg(DISTINCT v) AS violation_codes
FROM reports r
CROSS JOIN LATERAL unnest(r.violations) AS v
GROUP BY r.district, r.polling_no;

-- ---------------------------------------------------------------------
-- 4) 欄位註解（方便日後在 Neon 端檢視）
-- ---------------------------------------------------------------------
COMMENT ON TABLE  reports IS '2027 立委補選開票所即時通報案件';
COMMENT ON COLUMN reports.tracking_code IS '民眾取得的案件追蹤碼 EW-2027-XXXX';
COMMENT ON COLUMN reports.evidence_data IS '現場短片／照片（base64，單筆上限 50MB）';
COMMENT ON TABLE  call_logs IS '監察小組致電選委會之通話存證';
COMMENT ON COLUMN call_logs.reply IS '接聽人員原始回覆摘要，逐字記錄';

-- =====================================================================
-- 5) 範例種子資料（可整段刪除，不影響系統運作）
--    讓戰情室上線後立即有可操作的案例
-- =====================================================================
INSERT INTO reports
  (tracking_code, district, township, polling_no, polling_place, violations, detail,
   reporter_name, status, evidence_kind, evidence_mime, evidence_name, evidence_size,
   first_response_at, created_at, updated_at)
VALUES
  ('EW-2027-0001','臺中市','西屯區','0597','西屯區公所 3 樓禮堂（惠來里）',
   ARRAY['V1','V3'],'開票前即見工作人員將選票成疊分類，唱票時未正面朝參觀席，舉票僅半秒。',
   '台中第七號觀察員','corrected','image','image/jpeg','IMG_0011.jpg',1843200,
   '2027-01-09T16:05:00+08:00','2027-01-09T16:02:00+08:00','2027-01-09T16:41:00+08:00'),
  ('EW-2027-0002','臺中市','西屯區','0597','西屯區公所 3 樓禮堂（惠來里）',
   ARRAY['V1','V5'],'第二位民眾通報同所：唱票語速過快且未同步畫記計票紙。',
   '惠來里志工','called',NULL,NULL,NULL,NULL,
   '2027-01-09T16:14:00+08:00','2027-01-09T16:16:00+08:00','2027-01-09T16:16:00+08:00'),
  ('EW-2027-0003','臺南市','安南區','1377','安南國小活動中心（安慶里）',
   ARRAY['V2','V8'],'工作人員背對參觀席且以身體遮擋視線，反映後遭喝斥「你哪位」。',
   '台南觀察員 A','refused',NULL,NULL,NULL,NULL,
   '2027-01-09T16:22:00+08:00','2027-01-09T16:19:00+08:00','2027-01-09T17:05:00+08:00'),
  ('EW-2027-0004','臺南市','安南區','1377','安南國小活動中心（安慶里）',
   ARRAY['V3','V4'],'同所第二則：唱票未唸號次姓名，亮票方向朝工作人員。',
   NULL,'pending',NULL,NULL,NULL,NULL,
   '2027-01-09T16:31:00+08:00','2027-01-09T16:31:00+08:00','2027-01-09T16:31:00+08:00'),
  ('EW-2027-0005','高雄市','前鎮區','0245','前鎮區行政中心 2 樓（興邦里）',
   ARRAY['V6','V7'],'開票前未公告領票人數，領票 1,204 人卻開出 1,211 票。',
   '高雄監票隊','corrected',NULL,NULL,NULL,NULL,
   '2027-01-09T16:36:00+08:00','2027-01-09T16:28:00+08:00','2027-01-09T17:12:00+08:00'),
  ('EW-2027-0006','彰化縣','彰化市','0812','彰化市中山國小禮堂（中山里）',
   ARRAY['V4','V5'],'唱票未同時宣讀號次及姓名，計票紙由工作人員自行代畫。',
   '彰化觀察員','corrected',NULL,NULL,NULL,NULL,
   '2027-01-09T16:48:00+08:00','2027-01-09T16:44:00+08:00','2027-01-09T17:20:00+08:00'),
  ('EW-2027-0007','金門縣','金城鎮','0031','金城國中活動中心（金城）',
   ARRAY['V1'],'開票前預先整票，經主任管理員口頭制止後改善。',
   '金門觀察員','pending',NULL,NULL,NULL,NULL,
   '2027-01-09T16:52:00+08:00','2027-01-09T16:52:00+08:00','2027-01-09T16:52:00+08:00'),
  ('EW-2027-0008','雲林縣','斗六市','0466','斗六市公所 4 樓（信義里）',
   ARRAY['V8'],'現場主管以「你哪位」回應監察人員，拒絕出示作業手冊。',
   '雲林觀察員 B','corrected',NULL,NULL,NULL,NULL,
   '2027-01-09T17:02:00+08:00','2027-01-09T16:58:00+08:00','2027-01-09T17:31:00+08:00')
ON CONFLICT (tracking_code) DO NOTHING;

-- 只在完全沒有通話紀錄時才補入（重複執行本腳本不會產生重複資料）
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM call_logs) = 0 THEN
    INSERT INTO call_logs (report_id, called_at, agency, contact, reply, outcome) VALUES
  (1,'2027-01-09T16:05:00+08:00','臺中市選舉委員會','監察小組 王先生',
   '沒有分類不算整票，我們都照規定做。','corrected'),
  (2,'2027-01-09T16:16:00+08:00','臺中市選舉委員會','選務中心 李小姐',
   '一張一張撿會腰痠，現在很忙等一下再說。','called'),
  (3,'2027-01-09T16:22:00+08:00','臺南市選舉委員會','監察小組 陳先生',
   '你哪位？請出示證件，這不歸我管，你去找主委。','refused'),
  (5,'2027-01-09T16:36:00+08:00','高雄市選舉委員會','選務中心 張先生',
   '領票人數我們會補公告，剛才漏貼了。','corrected'),
  (6,'2027-01-09T16:48:00+08:00','彰化縣選舉委員會','主任管理員 黃先生',
   '我們都照規定做，唱票速度是因為時間到了。','corrected'),
  (8,'2027-01-09T17:02:00+08:00','雲林縣選舉委員會','監察小組 吳小姐',
   '手冊放在主任委員那邊，現在調不到。','corrected');
  END IF;
END $$;

-- =====================================================================
-- 6)（選配）若日後改用 Supabase Storage 存放影片，於 Supabase SQL
--    Editor 貼上以下指令即可建立公開的 evidence-videos Bucket。
--    本專案預設不需此步驟：影像直接內嵌存放於 Neon 資料庫。
-- =====================================================================
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('evidence-videos', 'evidence-videos', true)
-- ON CONFLICT (id) DO NOTHING;
--
-- CREATE POLICY "evidence videos public read" ON storage.objects
--   FOR SELECT USING (bucket_id = 'evidence-videos');
-- CREATE POLICY "evidence videos public insert" ON storage.objects
--   FOR INSERT WITH CHECK (bucket_id = 'evidence-videos');
