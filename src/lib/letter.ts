import { AGENCY_MAP, DISTRICTS, REPORT_STATUS, VIOLATION_MAP, type ReportStatus } from "./constants";
import { rocDateTime, formatTP } from "./time";
import type { CallLogDTO, ReportDTO } from "./types";

export interface LetterOptions {
  /** 自訂署名；未填則回報案件既有署名，再退回空白簽名欄 */
  signName?: string;
  /** 自訂受文機關 */
  addressee?: string;
  now?: Date;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function rocStamp(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return formatTP(value);
  const p = new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: Intl.DateTimeFormatPartTypes) => p.find((x) => x.type === t)?.value ?? "";
  const year = Number(get("year")) - 1911;
  return `中華民國 ${year} 年 ${Number(get("month"))} 月 ${Number(get("day"))} 日 ${get(
    "hour",
  )} 時 ${get("minute")} 分`;
}

function evidenceLine(r: ReportDTO): string {
  if (!r.hasEvidence || !r.evidenceKind) {
    return "本案通報時未附影像檔，惟通報時間戳記與現場描述完整可稽。";
  }
  const kind = r.evidenceKind === "video" ? "現場短片" : "現場照片";
  const sizeMb = r.evidenceSize ? (r.evidenceSize / (1024 * 1024)).toFixed(2) : "—";
  const name = r.evidenceName ?? "現場存證檔";
  return `本案通報時已檢附${kind}一則（檔名：${name}；大小：${sizeMb} MB；格式：${
    r.evidenceMime ?? "未知"
  }），影像內容清楚記錄該所開票過程，貴會可隨時函請調閱或由本系統提供。`;
}

function callLines(logs: CallLogDTO[]): string[] {
  if (logs.length === 0) {
    return ["（截至本函發文時，監察小組尚未取得貴會回應，續行追蹤中。）"];
  }
  return logs.map((log, i) => {
    const contact = log.contact ? `由「${log.contact}」接聽` : "由值班人員接聽";
    const outcome = REPORT_STATUS[log.outcome as ReportStatus]?.label ?? log.outcome;
    return `（${["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"][i] ?? i + 1}）${rocStamp(
      log.calledAt,
    )}，致電${log.agency}，${contact}；接聽人員原始回覆摘要：「${log.reply.replace(
      /["“”]/g,
      "",
    )}」；通話後處置狀態：${outcome}。`;
  });
}

/**
 * 一鍵生成可獨立成案的純文字舉報公文，
 * 可直接貼至中選會／地方選委會首長信箱。
 */
export function buildLetter(report: ReportDTO, options: LetterOptions = {}): string {
  const districtDef = DISTRICTS.find((d) => d.name === report.district);
  const agency = AGENCY_MAP[districtDef?.agencyId ?? "cec"] ?? AGENCY_MAP.cec;
  const now = options.now ?? new Date();
  const addressee = options.addressee ?? "中央選舉委員會";
  const signName =
    options.signName?.trim() || report.signName?.trim() || report.reporterName?.trim() || "";

  const place = report.pollingPlace ? `（${report.pollingPlace}）` : "";
  const township = report.township ? `${report.township}` : "";

  const violationBlocks = report.violations.length
    ? report.violations.map((id, i) => {
        const v = VIOLATION_MAP[id];
        const num = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"][i] ?? String(i + 1);
        if (!v) return `（${num}）「${id}」`;
        return `（${num}）「${v.label}」──${v.basis}。`;
      })
    : ["（一）通報人指稱現場未依規定逐張開票。"];

  const statusLabel = REPORT_STATUS[report.status]?.label ?? report.status;
  const detail = report.detail?.trim() || "（通報人未另外填寫補充說明）";

  const lines: string[] = [
    "檢  舉  書",
    "",
    `受文者：${addressee}`,
    `副  本：${agency.name} 監察小組`,
    `發文日期：${rocDateTime(now)}`,
    `案件編號：${report.trackingCode}（本系統受理追蹤碼）`,
    "",
    "主  旨：",
    `檢舉 2027 年立法委員補選開票作業，於${report.district}${township}第 ${report.pollingNo} 號投開票所未依中央選舉委員會《投開票所工作人員手冊》規定確實逐張開票，為維護選務公正與民眾監督權，爰檢具具體事實，陳請貴會迅予派員查處，並將處理結果惠予書面回覆。`,
    "",
    "說  明：",
    `一、違規地點：${report.district}${township ? township : ""}第 ${report.pollingNo} 號投開票所${place}`,
    `二、違規事實與法規依據（依中央選舉委員會《投開票所工作人員手冊》）：`,
    ...violationBlocks.map((b) => `　　${b}`),
    `三、現場補充說明：`,
    `　　${detail.replace(/\n/g, "\n　　")}`,
    `四、現場影像存證：`,
    `　　${evidenceLine(report)}`,
    `五、監察小組致電紀錄與接聽人員原始回覆（通話內容存證）：`,
    ...callLines(report.callLogs).map((l) => `　　${l}`),
    `　　目前處置狀態：${statusLabel}。`,
    `六、附陳：`,
    `　　上開事實均有現場影像、通報時間戳記及通話紀錄可資核對，並無虛偽。請貴會依《公職人員選舉罷免法》及開票作業規定迅予查處，倘認本件尚有不足，請惠予函詢補正，本人等願隨時配合。`,
    "",
    `正  本：${addressee}`,
    `副  本：${agency.name}`,
    "",
    `檢舉人（署名）：${signName || "＿＿＿＿＿＿＿＿"}`,
    "聯絡方式：＿＿＿＿＿＿＿＿",
    "",
    `中華民國 ${new Date(now).getFullYear() - 1911} 年 ${pad2(
      Number(
        new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", month: "numeric" }).format(now),
      ),
    )} 月 ${pad2(
      Number(
        new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", day: "numeric" }).format(now),
      ),
    )} 日`,
    "",
    "（本函由「2027 立委補選・開票即時監察通報與調度戰情系統」自動組裝，內容與受理案件 EW 系列追蹤碼一對一對應，可獨立成案。）",
  ];

  return lines.join("\n");
}

export function letterFilename(report: ReportDTO): string {
  return `檢舉_${report.trackingCode}_${report.district}_${report.pollingNo}號所.txt`;
}
