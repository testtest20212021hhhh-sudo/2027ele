"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { BarChart3, Flame, LogOut, RefreshCw, Search, Loader2, Radio } from "lucide-react";
import AgencyPanel from "./AgencyPanel";
import ReportCard from "./ReportCard";
import {
  ADMIN_POLL_MS,
  GOLDEN_HOUR,
  STATUS_ORDER,
  VIOLATIONS,
  REPORT_STATUS,
} from "@/lib/constants";
import type { AdminPayload, ReportDTO, Stats } from "@/lib/types";
import { clockTP, dateTP, isGoldenHour } from "@/lib/time";
import { useRouter } from "next/navigation";

type FilterKey = "all" | "hot" | "pending" | "active" | "closed";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "全部案件" },
  { key: "hot", label: "🔥 熱點" },
  { key: "pending", label: "待處理" },
  { key: "active", label: "致電介入中" },
  { key: "closed", label: "已結案" },
];

function StatCell({
  value,
  label,
  sub,
  color,
  index,
}: {
  value: string | number;
  label: string;
  sub?: string;
  color?: string;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.35 }}
      className="px-4 py-4 sm:px-5"
    >
      <div
        className="tnum font-mono text-[clamp(2rem,5vw,3.75rem)] font-semibold leading-none"
        style={{ color: color ?? "#f4f1e8" }}
      >
        {value}
      </div>
      <div className="mt-2 font-mono text-[10px] tracking-[0.18em] text-clay">{label}</div>
      {sub ? <div className="mt-0.5 text-[11px] text-paper/50">{sub}</div> : null}
    </motion.div>
  );
}

export default function WarRoom() {
  const router = useRouter();
  const [reports, setReports] = useState<ReportDTO[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [generatedAt, setGeneratedAt] = useState("");
  const [countdown, setCountdown] = useState(Math.round(ADMIN_POLL_MS / 1000));
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [clock, setClock] = useState("");
  const [golden, setGolden] = useState(false);

  const refreshRef = useRef<() => void>(() => {});

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/reports", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/admin");
        return;
      }
      const data = (await res.json()) as AdminPayload & { ok: boolean; error?: string };
      if (!data.ok) {
        setError(data.error ?? "資料載入失敗");
        setLoading(false);
        return;
      }
      setReports(data.reports ?? []);
      setStats(data.stats);
      setGeneratedAt(data.generatedAt ?? "");
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "網路連線中斷");
    } finally {
      setLoading(false);
    }
  }, [router]);

  refreshRef.current = refresh;

  useEffect(() => {
    refreshRef.current();
    const seconds = Math.round(ADMIN_POLL_MS / 1000);
    let left = seconds;
    const tick = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        left = seconds;
        refreshRef.current();
      }
      setCountdown(left);
    }, 1000);
    const clockTimer = window.setInterval(() => {
      setClock(clockTP(new Date()));
      setGolden(isGoldenHour(new Date()));
    }, 1000);
    setClock(clockTP(new Date()));
    setGolden(isGoldenHour(new Date()));
    return () => {
      window.clearInterval(tick);
      window.clearInterval(clockTimer);
    };
  }, []);

  function updateReport(next: ReportDTO) {
    setReports((prev) => {
      const idx = prev.findIndex((r) => r.id === next.id);
      if (idx === -1) return [next, ...prev];
      const copy = [...prev];
      copy[idx] = next;
      copy.sort((a, b) => {
        if (a.hot !== b.hot) return a.hot ? -1 : 1;
        if (a.spotCount !== b.spotCount) return b.spotCount - a.spotCount;
        return b.createdAt.localeCompare(a.createdAt);
      });
      return copy;
    });
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin");
    router.refresh();
  }

  const visible = reports.filter((r) => {
    if (filter === "hot" && !r.hot) return false;
    if (filter === "pending" && r.status !== "pending") return false;
    if (filter === "active" && r.status !== "called") return false;
    if (filter === "closed" && r.status !== "corrected" && r.status !== "refused") return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      r.trackingCode.toLowerCase().includes(q) ||
      r.district.toLowerCase().includes(q) ||
      r.pollingNo.includes(q) ||
      (r.township ?? "").toLowerCase().includes(q) ||
      (r.pollingPlace ?? "").toLowerCase().includes(q)
    );
  });

  const maxViolation = Math.max(1, ...(stats?.byViolation ?? []).map((v) => v.count));

  return (
    <div className="grain grain-dark min-h-screen bg-ink text-paper">
      {/* ---------- 滿版統計帶 ---------- */}
      <header className="border-b border-ink-4 bg-ink-2">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-4 px-4 py-3 sm:px-5">
          <span className="flex items-center gap-2">
            <Radio size={16} className={golden ? "text-flame" : "text-clay"} />
            <span className="font-display text-base font-bold tracking-tight">
              開票黃金時段調度戰情室
            </span>
          </span>
          <span className="font-mono text-[11px] tracking-[0.18em] text-clay">
            {dateTP(new Date())} <span className="tnum text-fluor">{clock}</span> TPE
            <span className="ml-2 text-paper/60">
              黃金時段 {GOLDEN_HOUR.start}–{GOLDEN_HOUR.end}
            </span>
          </span>
          <span className="ml-auto flex items-center gap-2">
            <span className="hidden font-mono text-[11px] tracking-widest text-clay sm:inline">
              {generatedAt ? `更新 ${clockTP(generatedAt)}` : "尚未載入"}
            </span>
            <button
              type="button"
              onClick={() => refreshRef.current()}
              className="inline-flex items-center gap-1.5 border border-ink-4 px-3 py-1.5 font-mono text-[11px] tracking-widest text-paper/80 transition hover:border-fluor hover:text-fluor"
            >
              <RefreshCw size={13} />
              手動重整
            </button>
            <button
              type="button"
              onClick={() => router.push("/admin/report")}
              className="inline-flex items-center gap-1.5 border border-ink-4 px-3 py-1.5 font-mono text-[11px] tracking-widest text-paper/80 transition hover:border-fluor hover:text-fluor"
            >
              <BarChart3 size={13} />
              實測報表
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 bg-vermilion px-3 py-1.5 font-mono text-[11px] tracking-widest text-white transition hover:bg-vermilion-2"
            >
              <LogOut size={13} />
              登出
            </button>
          </span>
        </div>

        <div className="grid grid-cols-2 divide-x divide-y divide-ink-4 sm:grid-cols-4 xl:grid-cols-8 xl:divide-y-0">
          <StatCell index={0} value={stats?.total ?? "—"} label="總通報件數" />
          <StatCell
            index={1}
            value={stats?.pending ?? "—"}
            label="待處理"
            color="#C8102E"
            sub="監察小組尚未致電"
          />
          <StatCell
            index={2}
            value={stats?.called ?? "—"}
            label="致電介入中"
            color="#D7E03B"
            sub="要求暫停糾正"
          />
          <StatCell
            index={3}
            value={stats?.corrected ?? "—"}
            label="已糾正改善"
            color="#4E9A6B"
            sub="恢復逐張開票"
          />
          <StatCell
            index={4}
            value={stats?.refused ?? "—"}
            label="拒不改正"
            color="#C8102E"
            sub="須升級舉報"
          />
          <StatCell
            index={5}
            value={stats?.hotSpots ?? "—"}
            label="🔥 熱點投開票所"
            color="#D7E03B"
            sub="同所累計 ≥ 2 則"
          />
          <StatCell
            index={6}
            value={stats?.avgResponseMin !== null && stats !== null ? `${stats.avgResponseMin}` : "—"}
            label="平均接單反應（分鐘）"
          />
          <StatCell
            index={7}
            value={stats?.correctionRate !== null && stats !== null ? `${stats.correctionRate}%` : "—"}
            label="介入後糾正成功率"
            color="#4E9A6B"
          />
        </div>
      </header>

      <div className="grid lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* ---------- 左側固定欄 ---------- */}
        <aside className="space-y-4 border-b border-ink-4 p-4 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r scroll-thin">
          <AgencyPanel />

          <div className="border border-ink-4 bg-ink-2 p-3">
            <div className="flex items-baseline justify-between border-b border-ink-4 pb-2">
              <h2 className="font-display text-sm font-bold text-paper">違規型錄</h2>
              <span className="font-mono text-[9px] tracking-[0.2em] text-clay">HANDBOOK</span>
            </div>
            <ul className="mt-2 space-y-2">
              {(stats?.byViolation ?? VIOLATIONS.map((v) => ({ id: v.id, label: v.label, count: 0 }))).map(
                (v) => (
                  <li key={v.id}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12px] text-paper/80">
                        <span className="mr-1 font-mono text-[9.5px] text-flame">{v.id}</span>
                        {v.label}
                      </span>
                      <span className="tnum font-mono text-[12px] text-fluor">{v.count}</span>
                    </div>
                    <div className="mt-1 h-1 w-full bg-ink-4">
                      <div
                        className="h-full bg-vermilion transition-all duration-700"
                        style={{ width: `${(v.count / maxViolation) * 100}%` }}
                      />
                    </div>
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="border border-ink-4 bg-ink-2 p-3">
            <h2 className="border-b border-ink-4 pb-2 font-display text-sm font-bold text-paper">
              處置狀態定義
            </h2>
            <ul className="mt-2 space-y-1.5">
              {STATUS_ORDER.map((s) => (
                <li key={s} className="flex items-start gap-2 text-[12px] text-paper/75">
                  <span
                    className="mt-1.5 h-2.5 w-2.5 shrink-0"
                    style={{ backgroundColor: REPORT_STATUS[s].hex }}
                    aria-hidden
                  />
                  <span>
                    <span className="text-paper">{REPORT_STATUS[s].short}</span>
                    <span className="block text-[11px] text-clay">{REPORT_STATUS[s].hint}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* ---------- 通報流 ---------- */}
        <main className="min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-3 border-b border-ink-4 pb-3">
            <h2 className="font-display text-lg font-bold tracking-tight">值班通報流</h2>
            <span className="font-mono text-[11px] tracking-widest text-clay">
              {visible.length} / {reports.length} 件
            </span>

            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`px-2.5 py-1.5 text-[12px] transition ${
                    filter === f.key
                      ? "bg-paper text-ink"
                      : "border border-ink-4 text-paper/70 hover:border-paper/50"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <label className="ml-auto flex min-w-[200px] flex-1 items-center gap-2 border border-ink-4 bg-black/30 px-3 py-1.5 sm:max-w-xs">
              <Search size={14} className="text-clay" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜尋追蹤碼／縣市／投開票所"
                className="w-full bg-transparent text-[13px] text-paper outline-none placeholder:text-clay"
              />
            </label>

            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-widest text-clay">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-fluor" />
              {countdown}s 後自動刷新
            </span>
          </div>

          {loading ? (
            <p className="flex items-center gap-2 py-16 text-sm text-clay">
              <Loader2 size={16} className="animate-spin" />
              正在載入值班通報…
            </p>
          ) : error ? (
            <div className="mt-6 border-l-4 border-vermilion bg-vermilion/10 p-5">
              <p className="font-display text-base font-bold text-flame">資料載入失敗</p>
              <p className="mt-2 text-sm leading-relaxed text-paper/80">{error}</p>
              <button
                type="button"
                onClick={() => refreshRef.current()}
                className="mt-3 inline-flex items-center gap-2 border border-vermilion px-4 py-2 text-sm text-flame transition hover:bg-vermilion hover:text-white"
              >
                <RefreshCw size={14} />
                重試
              </button>
            </div>
          ) : visible.length === 0 ? (
            <div className="mt-10 border border-dashed border-ink-4 p-10 text-center">
              <Flame size={28} className="mx-auto text-clay" />
              <p className="mt-3 font-display text-base font-bold text-paper">
                {reports.length === 0 ? "目前沒有任何通報" : "沒有符合條件的案件"}
              </p>
              <p className="mt-2 text-sm text-clay">
                {reports.length === 0
                  ? "民眾於前台送出通報後，案件會在此以 15 秒輪詢即時出現。"
                  : "請切換篩選條件或清除搜尋關鍵字。"}
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {visible.map((r) => (
                <ReportCard key={r.id} report={r} onUpdate={updateReport} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
