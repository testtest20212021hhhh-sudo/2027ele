import { HOT_THRESHOLD, VIOLATIONS } from "./constants";
import type { ReportDTO, Stats } from "./types";
import { hourTP, minutesBetween } from "./time";

export function buildStats(reports: ReportDTO[]): Stats {
  const byStatus = { pending: 0, called: 0, corrected: 0, refused: 0 } as Record<string, number>;
  const districtCount = new Map<string, number>();
  const violationCount = new Map<string, number>();
  const hourCount = new Map<number, number>();
  const spotMap = new Map<string, { district: string; pollingNo: string; count: number; labels: Set<string> }>();

  let hotReports = 0;
  let withVideo = 0;
  let withImage = 0;
  let withoutEvidence = 0;
  let interventionCount = 0;
  let correctedAfterCall = 0;
  let refusedAfterCall = 0;
  const responseSamples: number[] = [];

  for (const r of reports) {
    byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    districtCount.set(r.district, (districtCount.get(r.district) ?? 0) + 1);

    for (const v of r.violations) {
      violationCount.set(v, (violationCount.get(v) ?? 0) + 1);
    }

    try {
      const h = hourTP(r.createdAt);
      hourCount.set(h, (hourCount.get(h) ?? 0) + 1);
    } catch {
      /* 忽略非法時間 */
    }

    if (r.hot) hotReports += 1;

    if (r.evidenceKind === "video") withVideo += 1;
    else if (r.evidenceKind === "image") withImage += 1;
    else withoutEvidence += 1;

    if (r.firstResponseAt && r.responseMin !== null) responseSamples.push(r.responseMin);

    if (r.status === "corrected" || r.status === "refused") {
      interventionCount += 1;
      if (r.status === "corrected") correctedAfterCall += 1;
      else refusedAfterCall += 1;
    }

    const key = `${r.district}::${r.pollingNo}`;
    const entry = spotMap.get(key) ?? {
      district: r.district,
      pollingNo: r.pollingNo,
      count: 0,
      labels: new Set<string>(),
    };
    entry.count += 1;
    for (const v of r.violations) entry.labels.add(v);
    spotMap.set(key, entry);
  }

  const avgResponseMin =
    responseSamples.length > 0
      ? Math.round((responseSamples.reduce((a, b) => a + b, 0) / responseSamples.length) * 10) / 10
      : null;

  const resolved = correctedAfterCall + refusedAfterCall;
  const correctionRate =
    resolved > 0 ? Math.round((correctedAfterCall / resolved) * 1000) / 10 : null;

  const topSpots = Array.from(spotMap.values())
    .filter((s) => s.count >= HOT_THRESHOLD)
    .sort((a, b) => b.count - a.count)
    .slice(0, 12)
    .map((s) => ({
      district: s.district,
      pollingNo: s.pollingNo,
      count: s.count,
      labels: Array.from(s.labels),
    }));

  const byDistrict = Array.from(districtCount.entries())
    .map(([district, count]) => ({ district, count }))
    .sort((a, b) => b.count - a.count);

  const byViolation = VIOLATIONS.map((v) => ({
    id: v.id,
    label: v.label,
    count: violationCount.get(v.id) ?? 0,
  })).sort((a, b) => b.count - a.count);

  const byHour = Array.from(hourCount.entries())
    .map(([hour, count]) => ({ hour, count }))
    .sort((a, b) => a.hour - b.hour);

  const total = reports.length;

  return {
    total,
    pending: byStatus.pending ?? 0,
    called: byStatus.called ?? 0,
    corrected: byStatus.corrected ?? 0,
    refused: byStatus.refused ?? 0,
    hotReports,
    hotSpots: topSpots.length,
    withVideo,
    withImage,
    withoutEvidence,
    evidenceRate: total > 0 ? Math.round(((withVideo + withImage) / total) * 1000) / 10 : 0,
    avgResponseMin,
    interventionCount,
    correctionRate,
    byDistrict,
    byViolation,
    byHour,
    topSpots,
  };
}

export function responseMinutesOf(
  createdAt: string,
  firstResponseAt: string | null,
): number | null {
  if (!firstResponseAt) return null;
  const m = minutesBetween(createdAt, firstResponseAt);
  return Math.round(m * 10) / 10;
}
