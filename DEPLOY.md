# 《零終端機完整部署手冊》
## 2027 台灣立委補選・開票即時監察通報與調度戰情系統

> **這份手冊假設你完全沒碰過程式與終端機。**
> 全程只需要「瀏覽器」：在 **Neon**、**GitHub**、**Vercel** 三個網站上點點按按、複製貼上，
> 不需要安裝任何軟體、不需要打任何指令、不需要 `npm install`、不需要 `git`、不需要 `vercel cli`。

---

## 目錄

1. [你會得到什麼（系統架構與資料表設計）](#一系統架構與資料表設計)
2. [完整專案檔案樹](#二完整專案檔案樹)
3. [步驟一：Neonbase 資料庫與影像空間設定](#步驟一neonbase-資料庫與影像空間設定)
4. [步驟二：GitHub 網頁版上傳程式碼](#步驟二github-網頁版上傳程式碼)
5. [步驟三：Vercel 網頁版一鍵部署與環境變數](#步驟三vercel-網頁版一鍵部署與環境變數)
6. [步驟四：上線後完整驗收測試清單](#步驟四上線後完整驗收測試清單)
7. [常見問題排解](#常見問題排解)
8. [附錄：環境變數與 API 一覽](#附錄)

---

# 一、系統架構與資料表設計

## 1-1. 架構圖（一句話版）

```
民眾手機（前台 /）
   │  一鍵通報 + 影像上傳
   ▼
Next.js（Vercel 全球邊緣網路）
   ├── /api/reports      新增通報（含影像）
   ├── /api/track        民眾查追蹤碼進度
   ├── /api/summary      前台即時計票板
   └── /api/admin/*      值班戰情室（ADMIN_PASSCODE 驗證）
   ▼
PostgreSQL（Neon 免費方案，純網頁 SQL Editor 建表）
   ├── reports      通報案件 + 影像本體
   └── call_logs    致電選委會通話存證
```

* **前台 `/`**：Mobile-First 通報表單（選區 → 4 碼投開票所 → 8 類違規標籤多選 →
  強製影像存證 → 補充說明），送出後產生 `EW-2027-XXXX` 追蹤碼，可用於查詢處理進度。
* **戰情室 `/admin`**：值班密碼登入、15 秒輪詢、統計帶、
  「同縣市＋同投開票所 ≥ 2 則」自動蓋紅色熱點章並置頂、卡片內播放影像（免下載、可調播放速度）、
  一鍵撥號 + 電話存證表單、一鍵生成正式舉報信。
* **實測報表 `/admin/report`**：一鍵匯出 Markdown / CSV，含接單反應時間、糾正成功率、
  熱點排行、高頻違規分布，可直接作為向中選會提案的實證附件。

## 1-2. 資料表（共 2 張表 + 1 個檢視）

### `reports` — 通報案件
| 欄位 | 型別 | 說明 |
|---|---|---|
| `id` | SERIAL PK | 內部編號 |
| `tracking_code` | VARCHAR(24) UNIQUE | 民眾追蹤碼 `EW-2027-0018`（由 id 自動產生） |
| `district` | VARCHAR(40) | 選區縣市（臺中市…金門縣／其他） |
| `township` | VARCHAR(60) | 行政區（鄉鎮市區） |
| `polling_no` | VARCHAR(8) | 投開票所 4 碼編號 |
| `polling_place` | VARCHAR(200) | 地點／里別（選填） |
| `violations` | TEXT[] | 違規標籤 `V1…V8` 多選 |
| `detail` | TEXT | 現場補充說明 |
| `reporter_name` / `sign_name` | VARCHAR(60) | 通報人暱稱／舉報署名 |
| `status` | VARCHAR(24) | `pending` 待處理 → `called` 致電介入 → `corrected` 已糾正 / `refused` 拒不改正 |
| `evidence_kind/mime/name/size/data` | VARCHAR + TEXT | 影像存證（`video`/`image`、格式、檔名、大小、**影像本體 base64** |
| `first_response_at` | TIMESTAMPTZ | 值班首次致電時間，用來算「平均接單反應時間」 |
| `created_at` / `updated_at` | TIMESTAMPTZ | 受理／更新時間（Asia/Taipei 顯示） |

索引：`reports_spot_idx (district, polling_no)` 供熱點判斷、`reports_code_idx` 供追蹤碼查詢、`reports_time_idx` 供時間排序。

### `call_logs` — 致電存證
| 欄位 | 型別 | 說明 |
|---|---|---|
| `id` | SERIAL PK | |
| `report_id` | INTEGER FK → reports | 刪除案件時連動刪除 |
| `called_at` | TIMESTAMPTZ | 致電時間（表單自動帶入台北時間） |
| `agency` | VARCHAR(120) | 致電單位（各縣市選委會） |
| `contact` | VARCHAR(120) | 接聽人員 |
| `reply` | TEXT | **接聽人員原始回覆摘要，逐字存證、不可覆寫** |
| `outcome` | VARCHAR(24) | 該通電話之後的處置狀態 |

### `report_hotspots` — 熱點檢視
同一 `district + polling_no` 累計 `COUNT(*) >= 2` 即 `is_hot = true`，前台紅色🔥與戰情室置頂都由它驅動。

## 1-3. 關於「影像空間（Storage Bucket）」——重要說明

本專案**不需要另外開任何 Storage Bucket**：

* 影像直接以 base64 存進 Neon 的 `reports.evidence_data` 欄位，
  上限 50MB／件，**零設定、零金鑰、零終端機**，避免第三方儲存串接失敗導致建置掛掉。
* 檔案過大會在上傳時被擋下並顯示明確錯誤（不會靜默失敗）。
* 若你日後確實想改用 Supabase Storage 存影片，**屬選配**，
  於 Supabase SQL Editor 貼上以下指令即可（見 [附錄 C](#附錄-c選配supabase-storage)），
  但**不貼也不影響本專案運作**。

---

# 二、完整專案檔案樹

以下每一個檔案都已寫好 **100% 完整內容**（沒有 TODO、沒有省略），你在 GitHub 網頁版照著路徑建立即可：

```
your-repo-name/
├── package.json                 # 相依套件（只有 next/react/drizzle/pg/lucide/framer-motion/tailwind）
├── next.config.ts               # Next.js 設定（空白安全設定）
├── tsconfig.json                # TypeScript 設定
├── postcss.config.mjs           # Tailwind v4 設定
├── eslint.config.mjs            # ESLint 設定
├── drizzle.config.json          # Drizzle ORM 設定（本專案可不用執行）
├── DEPLOY.md                    # 本手冊
├── scripts/
│   └── neon-setup.sql           # ★ 步驟一要貼進 Neon 的 SQL（建表＋範例資料）
├── public/
│   ├── images/
│   │   ├── hero-counting.jpg    # 前台主視覺（開票所現場）
│   │   └── warroom.jpg          # 值班登入頁背景
├── src/
│   ├── app/
│   │   ├── globals.css          # 色票／字體／紙張紋理（Tailwind v4 @theme）
│   │   ├── layout.tsx           # 版面：字體載入、網站標題
│   │   ├── page.tsx             # ★ 前台首頁（民眾通報）
│   │   ├── admin/
│   │   │   ├── page.tsx         # ★ 戰情室（含登入）
│   │   │   └── report/page.tsx  # ★ 實測統計報表
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── summary/route.ts
│   │       ├── reports/route.ts
│   │       ├── track/[code]/route.ts
│   │       └── admin/
│   │           ├── login/route.ts
│   │           ├── logout/route.ts
│   │           ├── reports/route.ts
│   │           └── reports/[id]/
│   │               ├── route.ts
│   │               └── evidence/route.ts
│   ├── components/
│   │   ├── ReportDesk.tsx       # 前台通報表單＋計票板＋進度查詢
│   │   ├── Seal.tsx             # 受理戳記 SVG
│   │   ├── SiteFooter.tsx       # 頁尾與識別 SVG
│   │   └── admin/
│   │       ├── LoginScreen.tsx  # 值班登入
│   │       ├── WarRoom.tsx      # 戰情室主體
│   │       ├── ReportCard.tsx   # 通報卡（影像播放＋致電存證表單）
│   │       ├── LetterModal.tsx  # 一鍵生成舉報信
│   │       ├── AgencyPanel.tsx  # 選委會一鍵撥號速查
│   │       └── Analytics.tsx    # 實測報表與匯出
│   ├── lib/
│   │   ├── constants.ts         # 8 選區、8 違規標籤、狀態、選委會電話
│   │   ├── time.ts              # Asia/Taipei 時間工具
│   │   ├── auth.ts              # 值班密碼 Cookie 簽章
│   │   ├── letter.ts            # 舉報公文組裝器
│   │   ├── queries.ts           # 資料查詢（含降級處理）
│   │   ├── stats.ts             # 統計計算
│   │   └── types.ts             # 前後端共用型別
│   └── db/
│       ├── index.ts             # 連線（未設定環境變數也不會建置失敗）
│       └── schema.ts            # Drizzle 資料表定義
└── .env.local                   # 【不要上傳到 GitHub】只有你本機測試才需要
```

> **.env / .env.local 千萬不要上傳到 GitHub**，裡面是資料庫密碼。Vercel 的環境變數是用網頁表單填的。

---

# 步驟一：Neonbase 資料庫與影像空間設定

> 目標：拿到一條 **Connection string**（連線字串），並把資料表建好。
> 全程約 5 分鐘，都在網頁上完成。

### 1-1 註冊並建立專案

1. 打開瀏覽器，進入 **<https://neon.tech>**，按 `Sign Up`（可用 GitHub 或 Google 帳號直接登入，免驗證信煩惱）。
2. 登入後按 **`Create a project`**（建立新專案）。
3. 依序填寫：
   * **Project name**：`ew-2027`
   * **Region**：選 **Asia（Singapore）** 或 **US East**（離台灣近、延遲低）
   * **Postgres version**：預設 16 或 17 皆可
   * **Plan**：選 **Free（免費方案）**
4. 按 **`Create project`**。約 10 秒後會看到專案儀表板。

### 1-2 開啟 SQL Editor 並執行建表腳本

1. 左側選單點 **`SQL Editor`**。
2. 你會看到一個空白的輸入區。
3. 打開本專案的 **`scripts/neon-setup.sql`** 檔案，**全選複製**（這份檔案包含：建表、索引、熱點檢視、欄位註解、以及 8 筆範例通報＋6 筆致電紀錄，讓你上線後戰情室不會是空的）。
4. 貼進 SQL Editor，按右下角 **`Run`**（或 Ctrl+Enter / Cmd+Enter）。
5. 下方出現 `SUCCESS` / `CREATE TABLE` 字樣即完成。
   * 若出現 `ERROR: relation "reports" already exists` —— 代表你之前跑過了，**可以忽略**，資料沒問題。

> **欄位說明**已寫在 SQL 裡的 `COMMENT ON` 與本手冊第一節的表格中。

### 1-3 取得連線字串（Connection string）

1. 左側選單點 **`Dashboard`**（或專案首頁）。
2. 找到區塊 **`Connect to your application`**。
3. 選單切到 **`Pooled connection`**（**務必選 Pooled**，Vercel 免費方案用 pooled 才不會連線數爆掉）。
4. 按右邊的 **複製圖示**，把整串貼到**記事本**存起來。長得像：

```
postgresql://neondb_owner:npg_xxxxxxxx@ep-xxxxx-yyyy.us-east-2.aws.neon.tech/neondb?sslmode=require
```

> 這就是之後要填進 Vercel 的 `DATABASE_URL`。
> **密碼就是其中的 `npg_xxxx...` 部分**，請妥善保管，不要貼到 GitHub 上。

### 1-4 （選配）Supabase Storage — 只有你想改用外部影片空間才需要

本專案**不需要**這一步。若你決定把影片改放 Supabase Storage：
到 Supabase 專案的 **SQL Editor** 貼上執行：

```sql
-- 建立公開的 evidence-videos Bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('evidence-videos', 'evidence-videos', true)
ON CONFLICT (id) DO NOTHING;

-- 允許任何人讀取與上傳該 Bucket 內的檔案
CREATE POLICY "evidence videos public read"
  ON storage.objects FOR SELECT USING (bucket_id = 'evidence-videos');
CREATE POLICY "evidence videos public insert"
  ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'evidence-videos');
```

* **建表 SQL 仍以本專案 `scripts/neon-setup.sql` 為準**（Supabase 也內含 Postgres，可在同一個 SQL Editor 裡執行）。
* 若你同時用 Supabase，Vercel 的 `DATABASE_URL` 就填 Supabase 的 Connection string。

### 步驟一完成檢查

- [ ] SQL Editor 跑完沒有紅字錯誤
- [ ] 左側 **Tables** 看得到 `reports`、`call_logs` 兩張表
- [ ] Connection string 已複製到記事本

---

# 步驟二：GitHub 網頁版上傳程式碼

> 目標：在 GitHub 網頁上建立一個 Repository，把所有程式碼檔案放進去。
> **不需要安裝 Git，不需要下任何指令。**

### 2-1 建立 Repository

1. 打開 **<https://github.com>** 並登入。
2. 按右上角 **`+`** → **`New repository`**。
3. 填寫：
   * **Repository name**：`ew-2027-election-watch`
   * **選 `Private`（私有）** 或 `Public` 皆可（Vercel 免費方案兩種都能部署）
   * **千萬不要勾**「Add a README file」（會跟你的檔案衝突）
4. 按 **`Create repository`**。

### 2-2 上傳檔案（兩種方法，擇一）

#### 方法 A：直接拖曳整個資料夾（最快）

1. 在 Repository 頁面按綠色按鈕 **`<> Code`** → 切到 **`Upload files`**。
2. 把你電腦上**已經下載好的專案資料夾**（包含 `src`、`public`、`scripts` 與各設定檔）
   **整個拖曳**到虛線區域。
   * GitHub 會自動保留資料夾層級（`src/app/...` 會正確建立）。
3. 等全部檔案跑完後，按綠色 **`Commit changes`**。

#### 方法 B：一個一個用網頁新增（最穩，適合檔案不多時）

1. 在 Repository 頁面按 **`Add file` → `Create new file`**。
2. **檔名輸入框有個小技巧**：直接輸入路徑，例如輸入 `src/app/page.tsx`，
   當你打到 `/` 的時候 GitHub 會自動幫你建立資料夾（如下圖示意）：

```
repo首頁 ── Add file ── Create new file
                         │
                         ▼
              ┌─────────────────────────────┐
              │ name: src/app/page.tsx      │  ← 打字時會自動分層
              │                             │
              │   （貼上該檔案的完整內容）    │
              │                             │
              └─────────────────────────────┘
                         │
                         ▼
              Commit changes（建議每 3–5 個檔案 commit 一次）
```

3. 依 **第二節的檔案樹**，把每一個路徑與內容貼上、Commit。
4. 最後確認 `src/`、`public/`、`scripts/` 三個資料夾都有出現。

### 2-3 特別注意

| 項目 | 說明 |
|---|---|
| `public/images/hero-counting.jpg`、`warroom.jpg` | 是**圖片檔**，無法用「新增文字檔案」貼上。請用 **Upload files** 上傳（拖曳進去即可），或保留你原本下載專案時就有的檔案。 |
| `.env`、`.env.local` | **絕對不要上傳**。資料庫密碼只填在 Vercel 網頁上。 |
| `node_modules`、`.next` | 不要上傳（本專案檔案樹裡本來就沒有）。 |

### 步驟二完成檢查

- [ ] GitHub Repository 首頁看得到 `package.json`、`src`、`public`、`scripts`
- [ ] 點進 `src/app/page.tsx` 看得到程式碼（不是空的）
- [ ] 沒有上傳任何 `.env` 檔

---

# 步驟三：Vercel 網頁版一鍵部署與環境變數

> 目標：把 GitHub 專案匯入 Vercel、填 3 個環境變數、按一次 Deploy。

### 3-1 註冊並連結 GitHub

1. 打開 **<https://vercel.com>** → `Sign Up` → 選 **`Continue with GitHub`**。
2. 第一次會要求授權，按 **`Authorize`**（只授權 Repo，不需給管理權限）。

### 3-2 匯入專案

1. 按 **`Add New…` → `Project`**。
2. 在 **Import Git Repository** 清單中找到 `ew-2027-election-watch`，按右邊的 **`Import`**。
   * 如果清單裡沒有，按 `Adjust GitHub App Permissions` → 勾選你的 repo → 再 Import。
3. 來到 **Configure Project** 頁面，**Framework Preset** 會自動偵測成 `Next.js`
   （若沒有，手動選 `Next.js`）。**其餘 Build & Development Settings 全部保持預設，不要改。**

### 3-3 填入環境變數（3 個）

在同一頁找到 **`Environment Variables`** 區塊，逐列新增：

| Name | Value（從哪拿） |
|---|---|
| `DATABASE_URL` | 步驟 1-3 複製的 **Neon Pooled connection string** 整串 |
| `ADMIN_PASSCODE` | 你自己想的值班密碼（英文或數字，例如 `vote2027!`），**要記住，這是登入戰情室的鑰匙** |

> 新增方式：在 Name 欄輸入、Value 欄貼上、按 `Add`，三列都要出現才算完成。
>
> **優雅降級說明**：就算你先不填 `DATABASE_URL`、直接部署，
> 網站**照樣建置成功**（不會紅字掛掉），只是前台會顯示「資料庫尚未連線」的提示；
> 之後回來補上變數、按 `Redeploy` 即可。`ADMIN_PASSCODE` 若沒填，登入頁會明確提示
> 目前使用預設值班密碼 `EW2027`。

### 3-4 一鍵部署

1. 按綠色 **`Deploy`** 按鈕。
2. 等待 1–3 分鐘，畫面會依序跑 `Building → Running → Ready`。
3. 看到 **`Congratulations!`** 與一個網址（例如 `ew-2027-election-watch.vercel.app`）就成功了。
4. 點網址 → 應看到開票所現場的首頁。

### 3-5 之後如何改程式

在 GitHub 網頁上改任何檔案並 Commit，Vercel 會**自動重新部署**（約 1 分鐘），
完全不需要回到終端機。若只想改環境變數：
Vercel 專案 → **`Settings` → `Environment Variables`** → 改完回 **`Deployments`**
→ 點最新一列右邊的 **`…` → Redeploy**。

### 步驟三完成檢查

- [ ] Deploy 顯示 `Ready`（綠色）
- [ ] 打開網址看得到首頁主視覺與「一鍵即時通報」
- [ ] 網址後面加 `/admin` 看得到值班登入頁

---

# 步驟四：上線後完整驗收測試清單

照著由上到下勾，全部通過即代表可正式值勤。

### A. 民眾通報前台

- [ ] **A1** 手機打開首頁，版面單手可操作、字體清晰不需縮放
- [ ] **A2** 左（上）方「票匭計票板」顯示 8 大選區與總通報／待處理數字
- [ ] **A3** 選一個選區（例如 `臺中市`）、輸入 4 碼投開票所（例如 `0597`）
- [ ] **A4** 勾選至少 1 個違規標籤（8 類皆有法規依據文字）
- [ ] **A5** **不附影像直接按送出 → 必須被擋下**，顯示「強制影像存證」紅字
- [ ] **A6** 選擇「開啟相機錄影／拍照」→ 拍一段短片 → 出現**即時上傳進度條與 MB 數**
- [ ] **A7** 送出後跳出**受理回執**，有紅色受理戳記與 `EW-2027-00XX` 追蹤碼
- [ ] **A8** 按「複製追蹤碼」→ 貼上有正確碼

### B. 追蹤碼查詢

- [ ] **B1** 首頁 `查詢通報處理進度` 輸入剛剛的追蹤碼 → 顯示案件地點與違規標籤
- [ ] **B2** 時間軸顯示「通報已受理」已完成、其餘狀態依序
- [ ] **B3** 輸入亂碼 → 顯示「查無此追蹤碼」的明確錯誤

### C. 戰情室（`/admin`）

- [ ] **C1** 錯誤密碼 → 顯示「值班密碼錯誤」；正確密碼 → 進入戰情室
- [ ] **C2** 頂部統計帶顯示：總通報、待處理、致電介入中、已糾正、拒不改正、熱點所、平均接單反應（分鐘）、糾正成功率
- [ ] **C3** 通報流每 **15 秒**自動刷新（右側有倒數秒數），「手動重整」可立即更新
- [ ] **C4** 同一縣市＋同一投開票所累計 **2 則** → 卡片出現紅框與「🔥 多人通報熱點 ×2」並**置頂**
- [ ] **C5** 點「載入現場影像存證」→ **卡片內直接播放**（免下載）
- [ ] **C6** 播放速度 `0.5× / 1× / 1.5× / 2×` 可切換、時間軸可拖曳
- [ ] **C7** 左側「選委會速查」：手機點電話圖示會**跳出撥號**、複製鈕可複製號碼
- [ ] **C8** 打開「電話調度與存證表單」→ 致電時間**已自動帶入當前台北時間**
- [ ] **C9** 用推諉說詞快速插入鈕加入「沒有分類不算整票」→ 存證後出現於通話紀錄
- [ ] **C10** 切換四段處置狀態：`待處理 → 已致電要求票站暫停 2 分鐘糾正 → 現場已恢復逐張開票 / 選委會推諉或現場拒不改正`

### D. 一鍵生成舉報公文

- [ ] **D1** 任一案件按「一鍵生成正式舉報信」→ 彈出視窗顯示完整純文字公文
- [ ] **D2** 公文內含：受文者、案件編號、違規地點（縣市＋4 碼所號）、
      違規標籤與《投開票所工作人員手冊》依據、現場補充說明、影像存證說明、
      **致電時間／單位／接聽人員／原始回覆原話**、正副本與署名欄
- [ ] **D3** 修改「自訂署名」→ 公文簽名欄即時變化
- [ ] **D4** 按「一鍵複製」→ 可直接貼進中選會首長信箱；「下載 .txt」也可用

### E. 實測報表（`/admin/report`）

- [ ] **E1** 顯示 4 大指標卡與「實測摘要」段落
- [ ] **E2** 各選區通報熱點排行、高頻違規類型分布、各選區件數、逐小時分布四張圖表皆有資料
- [ ] **E3** 按「匯出 Markdown」下載 `.md`，打開是完整報告
- [ ] **E4** 按「匯出 CSV」下載 `.csv`（含 BOM，Excel 直接開啟中文不亂碼）

### F. 安全與降級

- [ ] **F1** 未登入直接開 `/api/admin/reports` → 回傳 `401 未授權`
- [ ] **F2** 登出後 `/admin` 重新要求輸入密碼
- [ ] **F3** （可測）暫時把 Vercel 的 `DATABASE_URL` 刪除並 Redeploy → **網站仍能建置**，
      前台顯示「資料庫尚未連線」提示而非白屏

---

# 常見問題排解

**Q1：Vercel Build 失敗了怎麼辦？**
到 Vercel 專案 → `Deployments` → 點失敗那一列 → `Building Logs`，
把紅色 `Error` 那幾行對照本手冊。最常見是：
① 檔案沒貼完整（重新貼該檔案）② `package.json` 被改過（還原成原本內容）。
**環境變數沒填不會導致 Build 失敗**，這點本專案已做保護。

**Q2：前台顯示「資料庫尚未連線」**
`DATABASE_URL` 沒填或填錯。到 Vercel `Settings → Environment Variables` 檢查：
必須是 **Pooled** 連線字串、結尾有 `?sslmode=require`、**複製時沒有斷行**。改完要 Redeploy。

**Q3：忘記值班密碼**
`ADMIN_PASSCODE` 是你自己設定的。到 Vercel `Settings → Environment Variables`
直接改成新值 → Redeploy 即可（系統不儲存密碼，改環境變數就是改密碼）。
若你從未設定過，預設值是 `EW2027`（登入頁會明確提示）。

**Q4：影像上傳失敗／太大**
限制是 **50MB**。手機錄影時把解析度調到 720p、錄 10–30 秒即可遠低於上限。
超過會顯示明確錯誤訊息，不會送出無影像的假通報。

**Q5：想換掉首頁照片**
替換 `public/images/hero-counting.jpg`（同名覆蓋）→ 到 Vercel `Deployments` → `…` → `Redeploy`。

**Q6：範例資料想清掉**
到 Neon `SQL Editor` 執行：

```sql
DELETE FROM call_logs;
DELETE FROM reports;
```

**Q7：會不會有資料庫連線數爆炸？**
本專案使用 **Pooled** 連線字串，且連線池上限 10、閒置 30 秒自動釋放，
符合 Neon / Vercel 免費方案的連線限制。

---

# 附錄

## 附錄 A：環境變數一覽

| 變數 | 必填 | 說明 | 未設定時的行為 |
|---|---|---|---|
| `DATABASE_URL` | ✅（正式值勤必填） | Neon / Supabase PostgreSQL 連線字串 | 網站仍可建置；前台顯示連線提示，API 回傳 503 與明確指引 |
| `ADMIN_PASSCODE` | ⚠️ 建議必填 | 戰情室值班密碼 | 使用預設值 `EW2027`，登入頁會明確揭示 |

## 附錄 B：API 一覽

| Method | 路徑 | 權限 | 用途 |
|---|---|---|---|
| GET | `/api/health` | 公開 | 健康檢查 |
| GET | `/api/summary` | 公開 | 前台票匭計票板即時統計 |
| POST | `/api/reports` | 公開 | 新增通報（multipart，含影像） |
| GET | `/api/track?code=EW-2027-0018` | 公開 | 民眾查詢案件進度與通話紀錄 |
| GET / POST | `/api/admin/login` | 公開 | 值班登入／狀態查詢 |
| POST | `/api/admin/logout` | 已登入 | 登出 |
| GET | `/api/admin/reports` | 已登入 | 戰情室案件清單＋統計 |
| GET / PATCH | `/api/admin/reports/[id]` | 已登入 | 讀取／更新狀態與致電存證 |
| GET | `/api/admin/reports/[id]/evidence` | 已登入 | 讀取影像存證（base64） |

## 附錄 C（選配）Supabase Storage

見 [步驟 1-4](#1-4-選配supabase-storage--只有你想改用外部影片空間才需要)。

---

**完成以上四步，你的系統即可直接上線值勤。**
祝 2027 補選開票當下，每一張票都有人盯。
