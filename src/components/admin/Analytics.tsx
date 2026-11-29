"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, FileText, Loader2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import type { AdminPayload, ReportDTO, Stats } from "@/lib/types";
import { VIOLATION_MAP, REPORT_STATUS, type ReportStatus } from "@/lib/constants";
import { dateTP, formatTP, rocDate } from "@/lib/time";

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvEscape(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function Metric({
  value,
  label,
  note,
  accent,
}: {
  value: string;
  label: string;
  note?: string;
  accent?: string;
}) {
  return (
    <div className="border border-ink-4 bg-ink-2 p-4">
      <div
        className="tnum font-mono text-[clamp(1.8rem,4vw,3rem)] font-semibold leading-none"
        style={{ color: accent ?? "#f4f1e8" }}
      >
        {value}
      </div>
      <div className="mt-2 font-mono text-[10px] tracking-[0.18em] text-clay">{label}</div>
      {note ? <div className="mt-1 text-[11.5px] leading-relaxed text-paper/55">{note}</div> : null}
    </div>
  );
}

function BarRow({
  label,
  value,
  max,
  suffix = "",
  accent = "#C8102E",
}: {
  label: string;
  value: number;
  max: number;
  suffix?: string;
  accent?: string;
}) {
  return (
    <li className="py-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-[13px] text-paper/85">{label}</span>
        <span className="tnum shrink-0 font-mono text-[13px] text-fluor">
          {value}
          {suffix}
        </span>
      </div>
      <div className="mt-1.5 h-2 w-full bg-ink-4">
        <div
          className="h-full transition-all duration-700"
          style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, backgroundColor: accent }}
        />
      </div>
    </li>
  );
}

export default function Analytics() {
  const router = useRouter();
  const [reports, setReports] = useState<ReportDTO[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/reports", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/admin");
        return;
      }
      const data = (await res.json()) as AdminPayload & { ok: boolean; error?: string };
      if (!data.ok) {
        setError(data.error ?? "載入失敗");
        return;
      }
      setReports(data.reports);
      setStats(data.stats);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "網路連線中斷");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const hotRanking = useMemo(() => stats?.topSpots ?? [], [stats]);
  const maxDistrict = Math.max(1, ...(stats?.byDistrict ?? []).map((d) => d.count));
  const maxViolation = Math.max(1, ...(stats?.byViolation ?? []).map((v) => v.count));
  const maxHour = Math.max(1, ...(stats?.byHour ?? []).map((h) => h.count));

  const headline = useMemo(() => {
    if (!stats) return "";
    return (
      `本次實測共受理 ${stats.total} 件開票作業即時通報，其中 ${stats.evidenceRate}% 附有現場影像舉證；` +
      `值班小組平均接單反應時間為 ${
        stats.avgResponseMin !== null ? `${stats.avgResponseMin} 分鐘` : "尚無樣本"
      }；` +
      `電話介入後現場糾正成功率為 ${
        stats.correctionRate !== null ? `${stats.correctionRate}%` : "尚無結案樣本"
      }；` +
      `共出現 ${stats.hotSpots} 個多人通報熱點投開票所。`
    );
  }, [stats]);

  function buildMarkdown(): string {
    if (!stats) return "";
    const lines: string[] = [
      "# 2027 立委補選開票即時監察實測報告",
      "",
      `- 產製時間：${formatTP(new Date())}（Asia/Taipei）`,
      `- 統計區間：${reports.length > 0 ? dateTP(reports[reports.length - 1].createdAt) : "—"} ～ ${
        reports.length > 0 ? dateTP(reports[0].createdAt) : "—"
      }`,
      `- 資料來源：開票即時監察通報與調度戰情系統（EW-2027）`,
      "",
      "## 一、核心實測數據",
      "",
      "| 指標 | 數值 |",
      "| --- | --- |",
      `| 總通報件數 | ${stats.total} |`,
      `| 有效影音舉證比例 | ${stats.evidenceRate}%（影像 ${stats.withVideo} 件、照片 ${stats.withImage} 件） |`,
      `| 值班小組平均接單反應時間 | ${
        stats.avgResponseMin !== null ? `${stats.avgResponseMin} 分鐘` : "尚無樣本"
      } |`,
      `| 電話介入後現場糾正成功率 | ${
        stats.correctionRate !== null ? `${stats.correctionRate}%` : "尚無結案樣本"
      } |`,
      `| 多人通報熱點投開票所 | ${stats.hotSpots} 處 |`,
      `| 待處理 / 致電中 / 已糾正 / 拒不改正 | ${stats.pending} / ${stats.called} / ${stats.corrected} / ${stats.refused} |`,
      "",
      "## 二、各選區通報熱點排行",
      "",
      "| 排名 | 選區 | 投開票所 | 通報數 |",
      "| --- | --- | --- | --- |",
      ...(stats.topSpots.length
        ? stats.topSpots.map((s, i) => `| ${i + 1} | ${s.district} | ${s.pollingNo} | ${s.count} |`)
        : ["| — | — | — | 0 |"]),
      "",
      "## 三、高頻違規類型分布",
      "",
      "| 代號 | 違規類型 | 件數 |",
      "| --- | --- | --- |",
      ...stats.byViolation.map((v) => `| ${v.id} | ${v.label} | ${v.count} |`),
      "",
      "## 四、各選區通報件數",
      "",
      "| 選區 | 件數 |",
      "| --- | --- |",
      ...stats.byDistrict.map((d) => `| ${d.district} | ${d.count} |`),
      "",
      "## 五、案件明細",
      "",
      "| 追蹤碼 | 選區 | 投開票所 | 違規標籤 | 處置狀態 | 反應(分) | 影像 | 致電次數 |",
      "| --- | --- | --- | --- | --- | --- | --- | --- |",
      ...reports.map(
        (r) =>
          `| ${r.trackingCode} | ${r.district} | ${r.pollingNo} | ${r.violations
            .map((v) => VIOLATION_MAP[v]?.label ?? v)
            .join("、")} | ${REPORT_STATUS[r.status as ReportStatus]?.short ?? r.status} | ${
            r.responseMin ?? "—"
          } | ${r.evidenceKind === "video" ? "影像" : r.evidenceKind === "image" ? "照片" : "無"} | ${
            r.callLogs.length
          } |`,
      ),
      "",
      "## 六、提案建議",
      "",
      headline,
      "",
      "綜上，本系統於開票黃金時段以 15 秒輪詢完成通報接單、致電存證與公文自動組裝，",
      "建議中央選舉委員會將「即時通報—調度—存證—舉報」機制納入官方標準配備，",
      "並開放民眾於各投開票所進行同等之即時監察。",
      "",
      "---",
      "報告由 2027 立委補選・開票即時監察通報與調度戰情系統自動產生。",
    ];
    return lines.join("\n");
  }

  function buildCsv(): string {
    const header = [
      "追蹤碼",
      "選區縣市",
      "行政區",
      "投開票所編號",
      "地點",
      "違規標籤",
      "處置狀態",
      "受理時間",
      "接單反應_分鐘",
      "影像種類",
      "影像大小_位元組",
      "致電次數",
      "最後致電時間",
      "通報人署名",
    ];
    const rows = reports.map((r) =>
      [
        r.trackingCode,
        r.district,
        r.township ?? "",
        r.pollingNo,
        r.pollingPlace ?? "",
        r.violations.map((v) => VIOLATION_MAP[v]?.label ?? v).join(" | "),
        REPORT_STATUS[r.status as ReportStatus]?.label ?? r.status,
        formatTP(r.createdAt),
        r.responseMin ?? "",
        r.evidenceKind === "video" ? "現場短片" : r.evidenceKind === "image" ? "現場照片" : "無",
        r.evidenceSize ?? "",
        r.callLogs.length,
        r.callLogs.length ? formatTP(r.callLogs[r.callLogs.length - 1].calledAt) : "",
        r.signName ?? r.reporterName ?? "",
      ]
        .map(csvEscape)
        .join(","),
    );
    return "\uFEFF" + [header.join(","), ...rows].join("\n");
  }

  return (
    <div className="grain grain-dark min-h-screen bg-ink text-paper">
      <header className="border-b border-ink-4 bg-ink-2 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/admin")}
            className="inline-flex items-center gap-1.5 border border-ink-4 px-3 py-1.5 font-mono text-[11px] tracking-widest text-paper/80 transition hover:border-fluor hover:text-fluor"
          >
            <ArrowLeft size={13} />
            回戰情室
          </button>
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.3em] text-flame">
              MODULE 04 / FIELD RESEARCH REPORT
            </p>
            <h1 className="font-display text-xl font-black tracking-tight sm:text-2xl">
              選務透明度實測統計報表
            </h1>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => refresh()}
              className="inline-flex items-center gap-1.5 border border-ink-4 px-3 py-2 font-mono text-[11px] tracking-widest text-paper/80 transition hover:border-fluor hover:text-fluor"
            >
              <RefreshCw size={13} />
              重整
            </button>
            <button
              type="button"
              disabled={!stats}
              onClick={() =>
                download(`EW2027_實測報告_${dateTP(new Date())}.md`, buildMarkdown(), "text/markdown")
              }
              className="inline-flex items-center gap-1.5 bg-fluor px-3 py-2 font-mono text-[11px] font-semibold tracking-widest text-ink transition hover:brightness-105 disabled:opacity-50"
            >
              <FileText size={13} />
              匯出 Markdown
            </button>
            <button
              type="button"
              disabled={!stats}
              onClick={() =>
                download(`EW2027_通報明細_${dateTP(new Date())}.csv`, buildCsv(), "text/csv")
              }
              className="inline-flex items-center gap-1.5 bg-vermilion px-3 py-2 font-mono text-[11px] font-semibold tracking-widest text-white transition hover:bg-vermilion-2 disabled:opacity-50"
            >
              <Download size={13} />
              匯出 CSV
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {loading ? (
          <p className="flex items-center gap-2 py-20 text-sm text-clay">
            <Loader2 size={16} className="animate-spin" />
            正在統計實測數據…
          </p>
        ) : error ? (
          <div className="border-l-4 border-vermilion bg-vermilion/10 p-5 text-sm text-flame">
            {error}
          </div>
        ) : stats ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric
                value={String(stats.total)}
                label="總通報件數"
                note={`含熱點案件 ${stats.hotReports} 件`}
              />
              <Metric
                value={`${stats.evidenceRate}%`}
                label="有效影音舉證比例"
                note={`短片 ${stats.withVideo}・照片 ${stats.withImage}・無 ${stats.withoutEvidence}`}
                accent="#D7E03B"
              />
              <Metric
                value={stats.avgResponseMin !== null ? `${stats.avgResponseMin}` : "—"}
                label="平均接單反應（分鐘）"
                note={`樣本 ${reports.filter((r) => r.firstResponseAt).length} 件`}
                accent="#4E9A6B"
              />
              <Metric
                value={stats.correctionRate !== null ? `${stats.correctionRate}%` : "—"}
                label="電話介入後糾正成功率"
                note={`介入結案 ${stats.interventionCount} 件`}
                accent="#4E9A6B"
              />
            </div>

            <section className="mt-6 border border-ink-4 bg-ink-2 p-4 sm:p-5">
              <h2 className="font-display text-base font-bold">實測摘要（可直接附於提案）</h2>
              <p className="mt-2 text-[14.5px] leading-[1.9] text-paper/85">{headline}</p>
              <p className="mt-3 border-l-2 border-vermilion pl-3 text-[13.5px] leading-relaxed text-paper/70">
                建議將「即時通報 → 15 秒接單 → 電話存證 → 自動組裝舉報公文」之閉環機制，
                納入中選會開票作業標準配備，並於各投開票所公告民眾通報管道。
              </p>
            </section>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <section className="border border-ink-4 bg-ink-2 p-4">
                <h2 className="border-b border-ink-4 pb-2 font-display text-sm font-bold">
                  各選區通報熱點排行
                </h2>
                {hotRanking.length === 0 ? (
                  <p className="py-6 text-center text-sm text-clay">
                    尚無同縣市同投開票所累計 2 則以上之熱點。
                  </p>
                ) : (
                  <ul className="mt-1 divide-y divide-ink-4">
                    {hotRanking.map((s, i) => (
                      <li key={`${s.district}-${s.pollingNo}`} className="flex items-center gap-3 py-2.5">
                        <span className="tnum w-6 shrink-0 font-mono text-sm text-clay">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] text-paper">
                            {s.district} 第 {s.pollingNo} 號投開票所
                          </span>
                          <span className="block truncate text-[11.5px] text-clay">
                            {s.labels
                              .map((v) => VIOLATION_MAP[v]?.label ?? v)
                              .slice(0, 2)
                              .join("・")}
                            {s.labels.length > 2 ? ` 等 ${s.labels.length} 類` : ""}
                          </span>
                        </span>
                        <span className="tnum shrink-0 bg-vermilion px-2 py-1 font-mono text-[13px] font-semibold text-white">
                          {s.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="border border-ink-4 bg-ink-2 p-4">
                <h2 className="border-b border-ink-4 pb-2 font-display text-sm font-bold">
                  高頻違規類型分布
                </h2>
                <ul className="mt-1 divide-y divide-ink-4">
                  {stats.byViolation.map((v) => (
                    <BarRow
                      key={v.id}
                      label={`${v.id}・${v.label}`}
                      value={v.count}
                      max={maxViolation}
                      accent={v.count > 0 ? "#C8102E" : "#3a372d"}
                    />
                  ))}
                </ul>
              </section>

              <section className="border border-ink-4 bg-ink-2 p-4">
                <h2 className="border-b border-ink-4 pb-2 font-display text-sm font-bold">
                  各選區通報件數
                </h2>
                <ul className="mt-1 divide-y divide-ink-4">
                  {stats.byDistrict.map((d) => (
                    <BarRow
                      key={d.district}
                      label={d.district}
                      value={d.count}
                      max={maxDistrict}
                      accent="#2B5391"
                    />
                  ))}
                </ul>
              </section>

              <section className="border border-ink-4 bg-ink-2 p-4">
                <h2 className="border-b border-ink-4 pb-2 font-display text-sm font-bold">
                  逐小時通報分布（台北時間）
                </h2>
                {stats.byHour.length === 0 ? (
                  <p className="py-6 text-center text-sm text-clay">尚無資料。</p>
                ) : (
                  <ul className="mt-1 flex h-48 items-end gap-1.5 pt-3">
                    {stats.byHour.map((h) => (
                      <li key={h.hour} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                        <span className="tnum font-mono text-[11px] text-fluor">{h.count}</span>
                        <div
                          className="w-full bg-fluor/80"
                          style={{ height: `${(h.count / maxHour) * 100}%`, minHeight: 2 }}
                        />
                        <span className="tnum font-mono text-[10px] text-clay">{h.hour}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 border-t border-ink-4 pt-2 font-mono text-[10.5px] tracking-wider text-clay">
                  開票黃金時段 16:00–18:30｜資料區間 {rocDate()}
                </p>
              </section>
            </div>

            <section className="mt-6 border border-ink-4 bg-ink-2 p-4">
              <h2 className="border-b border-ink-4 pb-2 font-display text-sm font-bold">
                處置狀態總覽
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-4">
                {(
                  [
                    ["pending", stats.pending],
                    ["called", stats.called],
                    ["corrected", stats.corrected],
                    ["refused", stats.refused],
                  ] as [ReportStatus, number][]
                ).map(([key, n]) => (
                  <div key={key} className="border border-ink-4 p-3">
                    <div
                      className="tnum font-mono text-3xl font-semibold"
                      style={{ color: REPORT_STATUS[key].hex }}
                    >
                      {n}
                    </div>
                    <div className="mt-1 text-[12px] text-paper/75">
                      {REPORT_STATUS[key].short}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-clay">
                      {REPORT_STATUS[key].hint}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
