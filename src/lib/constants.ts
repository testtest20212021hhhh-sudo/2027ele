export const APP_NAME = "2027 台灣立委補選・開票即時監察通報與調度戰情系統";
export const APP_SHORT = "開票即時監察戰情系統";
export const TRACK_PREFIX = "EW-2027-";

/** 開票黃金時段（台北時間） */
export const GOLDEN_HOUR = { start: "16:00", end: "18:30" };

/** 影像存證限制 */
export const MAX_EVIDENCE_MB = 50;
export const MAX_EVIDENCE_BYTES = MAX_EVIDENCE_MB * 1024 * 1024;
export const RECOMMENDED_EVIDENCE = "建議 10–30 秒短片，50MB 以內";
export const ALLOWED_EVIDENCE_MIME = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/3gpp",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

export type ReportStatus = "pending" | "called" | "corrected" | "refused";

export interface District {
  id: string;
  name: string;
  note: string;
  agencyId: string;
}

/** 2027 立委補選 8 大重點縣市選區（2026 九合一 8 位區域立委當選縣市長遺缺額） */
export const DISTRICTS: District[] = [
  { id: "taichung", name: "臺中市", note: "直轄市區域立委遺缺額", agencyId: "taichung" },
  { id: "tainan", name: "臺南市", note: "直轄市區域立委遺缺額", agencyId: "tainan" },
  { id: "kaohsiung", name: "高雄市", note: "直轄市區域立委遺缺額", agencyId: "kaohsiung" },
  { id: "changhua", name: "彰化縣", note: "縣區域立委遺缺額", agencyId: "changhua" },
  { id: "yunlin", name: "雲林縣", note: "縣區域立委遺缺額", agencyId: "yunlin" },
  { id: "chiayiCounty", name: "嘉義縣", note: "縣區域立委遺缺額", agencyId: "chiayiCounty" },
  { id: "chiayiCity", name: "嘉義市", note: "市區域立委遺缺額", agencyId: "chiayiCity" },
  { id: "kinmen", name: "金門縣", note: "離島區域立委遺缺額", agencyId: "kinmen" },
  { id: "other", name: "其他／新增選區", note: "非上述八個補選選區", agencyId: "cec" },
];

export const DISTRICT_NAMES = DISTRICTS.map((d) => d.name);

export interface Violation {
  id: string;
  label: string;
  basis: string;
}

/** 依中選會《投開票所工作人員手冊》開票作業規定整理的結構化違規標籤 */
export const VIOLATIONS: Violation[] = [
  {
    id: "V1",
    label: "唱票前預先整票／成疊分類",
    basis: "手冊開票作業：應逐張檢票、逐張唱票、逐張記票，不得預先整理或分類",
  },
  {
    id: "V2",
    label: "工作人員背對參觀席／站位遮擋視線",
    basis: "手冊開票作業：參觀席視線不得遭遮蔽，工作人員面向參觀席",
  },
  {
    id: "V3",
    label: "未正面朝參觀席亮票／舉票時間過短",
    basis: "手冊開票作業：唱票時應將選票正面朝向參觀席亮票",
  },
  {
    id: "V4",
    label: "唱票未同時唸出候選人號次及姓名",
    basis: "手冊開票作業：唱票應同時宣讀候選人號次及姓名",
  },
  {
    id: "V5",
    label: "唱票語速過快／未同步畫記計票紙",
    basis: "手冊開票作業：唱票與記票應同步，使參觀席得以核對",
  },
  {
    id: "V6",
    label: "開票前未公告各類選舉領票人數",
    basis: "手冊開票作業：開票前應公告各類選舉領票人數",
  },
  {
    id: "V7",
    label: "領票人數與開出總票數不符／疑多畫或漏畫",
    basis: "手冊開票作業：領票人數應與開出票數核對相符",
  },
  {
    id: "V8",
    label: "現場主管拒絕糾正／不當言詞阻撓監督",
    basis: "手冊參觀與監察：應接受監察人員糾正，不得以言詞或行動阻撓",
  },
];

export const VIOLATION_MAP: Record<string, Violation> = Object.fromEntries(
  VIOLATIONS.map((v) => [v.id, v]),
);

export const REPORT_STATUS: Record<
  ReportStatus,
  { label: string; short: string; hint: string; hex: string }
> = {
  pending: {
    label: "待處理",
    short: "待處理",
    hint: "監察小組尚未致電介入",
    hex: "#8A8471",
  },
  called: {
    label: "已致電要求票站暫停 2 分鐘糾正",
    short: "致電介入中",
    hint: "已連繫選委會／票站主管，要求暫停並糾正",
    hex: "#D7E03B",
  },
  corrected: {
    label: "現場已恢復逐張開票",
    short: "已糾正改善",
    hint: "現場已依規定恢復逐張開票",
    hex: "#4E9A6B",
  },
  refused: {
    label: "選委會推諉或現場拒不改正",
    short: "拒不改正",
    hint: "選委會推諉或現場拒絕改善，須升級舉報",
    hex: "#C8102E",
  },
};

export const STATUS_ORDER: ReportStatus[] = ["pending", "called", "corrected", "refused"];

/** 值班時常用到的推諉說詞快速插入（一字不漏存證） */
export const REPLY_CHIPS = [
  "沒有分類不算整票",
  "一張一張撿會腰痠",
  "我們都照規定做",
  "你哪位？請出示證件",
  "現在很忙，等一下再說",
  "這不歸我管，你去找主委",
];

export interface Agency {
  id: string;
  name: string;
  phone: string;
  address?: string;
  note?: string;
}

/** 各級選舉委員會聯絡資料（中選會官網《各級選舉委員會連絡表》） */
export const AGENCIES: Agency[] = [
  {
    id: "cec",
    name: "中央選舉委員會",
    phone: "02-2356-5484",
    address: "臺北市中正區徐州路 5 號 10 樓",
    note: "首長信箱／選務監察",
  },
  {
    id: "taichung",
    name: "臺中市選舉委員會",
    phone: "04-2228-9111",
    address: "臺中市西屯區市政北二路 388 號",
    note: "轉 29093",
  },
  {
    id: "tainan",
    name: "臺南市選舉委員會",
    phone: "06-299-1111",
    address: "臺南市安平區永華路 2 段 6 號",
    note: "轉 8659",
  },
  {
    id: "kaohsiung",
    name: "高雄市選舉委員會",
    phone: "07-799-5678",
    address: "高雄市鳳山區行政中心",
    note: "轉 5091",
  },
  {
    id: "changhua",
    name: "彰化縣選舉委員會",
    phone: "04-725-6091",
    address: "彰化市中興路 100 號 7 樓",
  },
  {
    id: "yunlin",
    name: "雲林縣選舉委員會",
    phone: "05-532-1143",
    address: "雲林縣斗六市府文路 20 號",
  },
  {
    id: "chiayiCounty",
    name: "嘉義縣選舉委員會",
    phone: "05-362-0166",
    address: "嘉義縣朴子市祥和二路西段 2-1 號 3 樓",
  },
  {
    id: "chiayiCity",
    name: "嘉義市選舉委員會",
    phone: "05-275-4633",
    address: "嘉義市博東路 333 號",
  },
  {
    id: "kinmen",
    name: "金門縣選舉委員會",
    phone: "082-322-190",
    address: "金門縣金城鎮民生路 60 號",
  },
];

export const AGENCY_MAP: Record<string, Agency> = Object.fromEntries(
  AGENCIES.map((a) => [a.id, a]),
);

/** 多人通報熱點門檻 */
export const HOT_THRESHOLD = 2;

/** 前台輪詢間隔（毫秒） */
export const PUBLIC_POLL_MS = 20_000;
/** 戰情室輪詢間隔（毫秒） */
export const ADMIN_POLL_MS = 15_000;

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function agencyForDistrict(districtName: string): Agency {
  const d = DISTRICTS.find((x) => x.name === districtName);
  return AGENCY_MAP[d?.agencyId ?? "cec"] ?? AGENCIES[0];
}
