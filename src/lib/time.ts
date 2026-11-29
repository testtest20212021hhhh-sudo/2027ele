const FULL = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const CLOCK = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const DATE_ONLY = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Taipei",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function toDate(value: Date | string | number): Date {
  if (value instanceof Date) return value;
  return new Date(value);
}

/** 2027/03/14 16:42:07（Asia/Taipei） */
export function formatTP(value: Date | string | number): string {
  try {
    return FULL.format(toDate(value)).replace(/\//g, "/");
  } catch {
    return String(value);
  }
}

/** 16:42:07 */
export function clockTP(value: Date | string | number): string {
  try {
    return CLOCK.format(toDate(value));
  } catch {
    return "--:--:--";
  }
}

/** 2027/03/14 */
export function dateTP(value: Date | string | number): string {
  try {
    return DATE_ONLY.format(toDate(value));
  } catch {
    return "----/--/--";
  }
}

export interface TaipeiParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function partsTP(value: Date | string | number = new Date()): TaipeiParts {
  const d = toDate(value);
  const parts = PARTS.formatToParts(d);
  const get = (type: Intl.DateTimeFormatPartTypes) => {
    const found = parts.find((p) => p.type === type);
    return found ? Number(found.value) : 0;
  };
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

/** 中華民國紀年，例如 116 年 3 月 14 日 */
export function rocDate(value: Date | string | number = new Date()): string {
  const p = partsTP(value);
  return `中華民國 ${p.year - 1911} 年 ${p.month} 月 ${p.day} 日`;
}

export function rocDateTime(value: Date | string | number = new Date()): string {
  const p = partsTP(value);
  return `${rocDate(value)} ${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

/** 是否位於開票黃金時段 16:00–18:30 */
export function isGoldenHour(value: Date | string | number = new Date()): boolean {
  const p = partsTP(value);
  const minutes = p.hour * 60 + p.minute;
  return minutes >= 16 * 60 && minutes <= 18 * 60 + 30;
}

/** 距離黃金時段開始／結束的狀態 */
export function goldenState(
  value: Date | string | number = new Date(),
): "before" | "during" | "after" {
  const p = partsTP(value);
  const minutes = p.hour * 60 + p.minute;
  if (minutes < 16 * 60) return "before";
  if (minutes <= 18 * 60 + 30) return "during";
  return "after";
}

export function minutesBetween(from: Date | string, to: Date | string): number {
  const a = toDate(from).getTime();
  const b = toDate(to).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, (b - a) / 60000);
}

export function hourTP(value: Date | string | number): number {
  return partsTP(value).hour;
}

/** 手機可直接顯示的輸入用時間（datetime-local 值，台北時間） */
export function localInputValue(value: Date = new Date()): string {
  const p = partsTP(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** 把 datetime-local 字串（視為台北時間）轉成 UTC ISO */
export function taipeiInputToIso(value: string): string {
  if (!value) return new Date().toISOString();
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return new Date().toISOString();
  const utcGuess = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
  );
  // 以台北時間為準（UTC+8，台灣無日光節約時間）
  return new Date(utcGuess - 8 * 3600 * 1000).toISOString();
}
