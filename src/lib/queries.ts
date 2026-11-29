import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { callLogs, reports } from "@/db/schema";
import { DISTRICT_NAMES, HOT_THRESHOLD } from "./constants";
import { responseMinutesOf } from "./stats";
import type { CallLogDTO, PublicSummary, ReportDTO, SummaryEntry } from "./types";
import { goldenState } from "./time";

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

interface ReportRow {
  id: number;
  trackingCode: string;
  district: string;
  township: string | null;
  pollingNo: string;
  pollingPlace: string | null;
  violations: string[] | null;
  detail: string | null;
  reporterName: string | null;
  signName: string | null;
  status: string;
  evidenceKind: string | null;
  evidenceMime: string | null;
  evidenceName: string | null;
  evidenceSize: number | null;
  firstResponseAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface CallRow {
  id: number;
  reportId: number;
  calledAt: Date | string;
  agency: string;
  contact: string | null;
  reply: string;
  outcome: string;
}

function toCallDTO(row: CallRow): CallLogDTO {
  return {
    id: row.id,
    reportId: row.reportId,
    calledAt: iso(row.calledAt) ?? new Date().toISOString(),
    agency: row.agency,
    contact: row.contact,
    reply: row.reply,
    outcome: (row.outcome as CallLogDTO["outcome"]) ?? "pending",
  };
}

function toReportDTO(row: ReportRow, spotCount: number, logs: CallLogDTO[]): ReportDTO {
  const createdAt = iso(row.createdAt) ?? new Date().toISOString();
  const firstResponseAt = iso(row.firstResponseAt);
  return {
    id: row.id,
    trackingCode: row.trackingCode,
    district: row.district,
    township: row.township,
    pollingNo: row.pollingNo,
    pollingPlace: row.pollingPlace,
    violations: row.violations ?? [],
    detail: row.detail,
    reporterName: row.reporterName,
    signName: row.signName,
    status: (row.status as ReportDTO["status"]) ?? "pending",
    evidenceKind: row.evidenceKind,
    evidenceMime: row.evidenceMime,
    evidenceName: row.evidenceName,
    evidenceSize: row.evidenceSize,
    hasEvidence: Boolean(row.evidenceKind),
    firstResponseAt,
    createdAt,
    updatedAt: iso(row.updatedAt) ?? createdAt,
    spotCount,
    hot: spotCount >= HOT_THRESHOLD,
    callLogs: logs,
    responseMin: responseMinutesOf(createdAt, firstResponseAt),
  };
}

export type QueryResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** 全站統計摘要（前台票匭計票板） */
export async function getSummary(): Promise<
  { ok: boolean; entries: SummaryEntry[]; total: number; pending: number; error?: string }
> {
  const zero: SummaryEntry[] = DISTRICT_NAMES.map((district) => ({
    district,
    count: 0,
    hot: false,
  }));
  try {
    const rows = await db
      .select({ district: reports.district, status: reports.status })
      .from(reports);
    const map = new Map<string, number>();
    let pending = 0;
    for (const r of rows) {
      map.set(r.district, (map.get(r.district) ?? 0) + 1);
      if (r.status === "pending") pending += 1;
    }
    const entries = DISTRICT_NAMES.map((district) => {
      const count = map.get(district) ?? 0;
      return { district, count, hot: false };
    });
    // 已知選區之外的「其他／新增選區」也一併呈現
    const known = new Set(DISTRICT_NAMES);
    for (const [district, count] of map) {
      if (!known.has(district)) entries.push({ district, count, hot: false });
    }
    // 熱點判斷（同縣市＋同所 >= 2）
    const spots = await db
      .select({ district: reports.district, pollingNo: reports.pollingNo })
      .from(reports);
    const spotCount = new Map<string, number>();
    for (const s of spots) {
      const k = `${s.district}::${s.pollingNo}`;
      spotCount.set(k, (spotCount.get(k) ?? 0) + 1);
    }
    const hotDistricts = new Set<string>();
    for (const [k, n] of spotCount) {
      if (n >= HOT_THRESHOLD) hotDistricts.add(k.split("::")[0]);
    }
    for (const e of entries) e.hot = hotDistricts.has(e.district);
    return { ok: true, entries, total: rows.length, pending };
  } catch (error) {
    return {
      ok: false,
      entries: zero,
      total: 0,
      pending: 0,
      error: error instanceof Error ? error.message : "資料庫連線失敗",
    };
  }
}

export async function getPublicSummary(): Promise<PublicSummary> {
  const s = await getSummary();
  return {
    ok: s.ok,
    total: s.total,
    pending: s.pending,
    entries: s.entries,
    golden: goldenState() === "during",
    updatedAt: new Date().toISOString(),
  };
}

/** 戰情室用：完整案件清單（不含影像本體） */
export async function listReports(): Promise<QueryResult<ReportDTO[]>> {
  try {
    const rows = (await db
      .select({
        id: reports.id,
        trackingCode: reports.trackingCode,
        district: reports.district,
        township: reports.township,
        pollingNo: reports.pollingNo,
        pollingPlace: reports.pollingPlace,
        violations: reports.violations,
        detail: reports.detail,
        reporterName: reports.reporterName,
        signName: reports.signName,
        status: reports.status,
        evidenceKind: reports.evidenceKind,
        evidenceMime: reports.evidenceMime,
        evidenceName: reports.evidenceName,
        evidenceSize: reports.evidenceSize,
        firstResponseAt: reports.firstResponseAt,
        createdAt: reports.createdAt,
        updatedAt: reports.updatedAt,
      })
      .from(reports)
      .orderBy(desc(reports.createdAt))) as unknown as ReportRow[];

    const logs = (await db
      .select()
      .from(callLogs)
      .orderBy(callLogs.calledAt)) as unknown as CallRow[];

    const logsByReport = new Map<number, CallLogDTO[]>();
    for (const l of logs) {
      const arr = logsByReport.get(l.reportId) ?? [];
      arr.push(toCallDTO(l));
      logsByReport.set(l.reportId, arr);
    }

    const spotCount = new Map<string, number>();
    for (const r of rows) {
      const k = `${r.district}::${r.pollingNo}`;
      spotCount.set(k, (spotCount.get(k) ?? 0) + 1);
    }

    const dtos = rows.map((r) =>
      toReportDTO(r, spotCount.get(`${r.district}::${r.pollingNo}`) ?? 1, logsByReport.get(r.id) ?? []),
    );

    dtos.sort((a, b) => {
      if (a.hot !== b.hot) return a.hot ? -1 : 1;
      if (a.spotCount !== b.spotCount) return b.spotCount - a.spotCount;
      return b.createdAt.localeCompare(a.createdAt);
    });

    return { ok: true, data: dtos };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "資料庫連線失敗",
    };
  }
}

export async function getReportById(id: number): Promise<ReportDTO | null> {
  const all = await listReports();
  if (!all.ok) return null;
  return all.data.find((r) => r.id === id) ?? null;
}

export async function findByTrackingCode(rawCode: string): Promise<ReportDTO | null> {
  const normalized = normalizeTrackingCode(rawCode);
  if (!normalized) return null;
  try {
    const rows = (await db
      .select({ id: reports.id })
      .from(reports)
      .where(eq(reports.trackingCode, normalized))
      .limit(1)) as unknown as { id: number }[];
    if (rows.length === 0) return null;
    return await getReportById(rows[0].id);
  } catch {
    return null;
  }
}

export function normalizeTrackingCode(raw: string): string | null {
  const cleaned = String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!cleaned) return null;
  if (/^\d{1,6}$/.test(cleaned)) {
    return `EW-2027-${cleaned.padStart(4, "0")}`;
  }
  const m = cleaned.match(/^(?:EW-?)?2027-?(\d{1,6})$/);
  if (m) return `EW-2027-${m[1].padStart(4, "0")}`;
  if (/^EW-2027-\d{4}$/.test(cleaned)) return cleaned;
  return null;
}
