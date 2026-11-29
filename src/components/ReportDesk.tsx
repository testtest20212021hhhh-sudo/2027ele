"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronRight,
  Copy,
  Film,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Phone,
  Search,
  Video,
} from "lucide-react";
import Seal from "./Seal";
import {
  AGENCIES,
  DISTRICTS,
  MAX_EVIDENCE_BYTES,
  MAX_EVIDENCE_MB,
  PUBLIC_POLL_MS,
  RECOMMENDED_EVIDENCE,
  VIOLATIONS,
  VIOLATION_MAP,
  agencyForDistrict,
  telHref,
} from "@/lib/constants";
import type { PublicSummary } from "@/lib/types";
import { clockTP, dateTP, formatTP, goldenState } from "@/lib/time";

/* ------------------------------------------------------------------ */
/* 即時時鐘（台北時間）                                                  */
/* ------------------------------------------------------------------ */
export function LiveClock() {
  const [now, setNow] = useState("");
  const [state, setState] = useState<"before" | "during" | "after">("before");

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNow(clockTP(d));
      setState(goldenState(d));
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, []);

  const label =
    state === "during" ? "開票黃金時段進行中" : state === "before" ? "距離開票尚有時間" : "開票時段已結束";

  return (
    <span className="inline-flex items-center gap-2 font-mono text-xs tracking-widest">
      <span
        className={`inline-block h-2 w-2 rounded-full ${
          state === "during" ? "animate-pulse bg-vermilion" : "bg-clay"
        }`}
        aria-hidden
      />
      <span className={state === "during" ? "text-fluor" : "text-paper/70"}>{label}</span>
      <span className="tnum text-paper/50">{dateTP(new Date())} {now} (TPE)</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 票匭計票板：左側黏著軌（手機變橫向計票帶）                              */
/* ------------------------------------------------------------------ */
interface VoteBoardProps {
  entries: { district: string; count: number; hot: boolean }[];
  total: number;
  pending: number;
  ok: boolean;
}

function VoteBoard({ entries, total, pending, ok }: VoteBoardProps) {
  const max = Math.max(1, ...entries.map((e) => e.count));
  return (
    <div className="rounded-none border border-ink/20 bg-paper-2/60 p-4 lg:sticky lg:top-6">
      <div className="flex items-baseline justify-between border-b border-ink/20 pb-2">
        <h2 className="font-display text-base font-bold tracking-tight text-ink">票匭計票板</h2>
        <span className="font-mono text-[10px] tracking-[0.2em] text-clay-2">LIVE</span>
      </div>

      <div className="mt-3 flex items-end gap-5">
        <div>
          <div className="tnum font-mono text-5xl font-semibold leading-none text-ink">{total}</div>
          <div className="mt-1 font-mono text-[10px] tracking-[0.18em] text-clay-2">總通報</div>
        </div>
        <div>
          <div className="tnum font-mono text-3xl font-semibold leading-none text-vermilion">
            {pending}
          </div>
          <div className="mt-1 font-mono text-[10px] tracking-[0.18em] text-clay-2">待處理</div>
        </div>
      </div>

      <ul className="scroll-thin mt-4 flex gap-3 overflow-x-auto pb-1 lg:block lg:space-y-3 lg:overflow-visible lg:pb-0">
        {entries.map((e) => (
          <li key={e.district} className="min-w-[132px] shrink-0 lg:min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`truncate text-[13px] font-medium ${e.hot ? "text-vermilion" : "text-ink/80"}`}
              >
                {e.hot ? "🔥 " : ""}
                {e.district}
              </span>
              <span
                className={`tnum font-mono text-sm ${e.hot ? "text-vermilion" : "text-navy"}`}
              >
                {String(e.count).padStart(2, "0")}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full bg-ink/10">
              <div
                className={`h-full transition-all duration-700 ease-out ${
                  e.hot ? "bg-vermilion" : e.count > 0 ? "bg-navy" : "bg-transparent"
                }`}
                style={{ width: `${(e.count / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-4 border-t border-ink/15 pt-3 font-mono text-[10px] leading-relaxed tracking-wider text-clay-2">
        {ok ? "● 資料即時同步" : "○ 資料庫尚未連線（請於 Vercel 設定 DATABASE_URL）"}
        <br />
        同一縣市＋同一投開票所累計 2 則即標記熱點
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 表單區段標題                                                          */
/* ------------------------------------------------------------------ */
function SectionHead({ n, title, hint }: { n: string; title: string; hint?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-ink/20 pb-2">
      <span className="font-mono text-sm font-semibold text-vermilion">{n}</span>
      <h3 className="font-display text-lg font-bold tracking-tight text-ink sm:text-xl">{title}</h3>
      {hint ? <span className="ml-auto text-xs text-clay-2">{hint}</span> : null}
    </div>
  );
}

interface TrackCallLog {
  calledAt: string;
  agency: string;
  contact: string | null;
  reply: string;
  outcomeLabel: string;
}

interface TrackResult {
  trackingCode: string;
  district: string;
  township: string | null;
  pollingNo: string;
  pollingPlace: string | null;
  violations: string[];
  status: string;
  statusLabel: string;
  createdAt: string;
  updatedAt: string;
  hasEvidence: boolean;
  evidenceKind: string | null;
  callLogs: TrackCallLog[];
}

interface TimelineItem {
  key: string;
  label: string;
  done: boolean;
  at: string | null;
  note: string;
}

/* ------------------------------------------------------------------ */
/* 主體                                                                  */
/* ------------------------------------------------------------------ */
interface Props {
  initialSummary: PublicSummary;
  /** 資料庫是否可連線（未設定 DATABASE_URL 時前端顯示降級提示） */
  dbOk?: boolean;
}

export default function ReportDesk({ initialSummary, dbOk = true }: Props) {
  const [summary, setSummary] = useState<PublicSummary>({ ...initialSummary, ok: initialSummary.ok && dbOk });
  const [district, setDistrict] = useState("");
  const [township, setTownship] = useState("");
  const [pollingNo, setPollingNo] = useState("");
  const [pollingPlace, setPollingPlace] = useState("");
  const [violations, setViolations] = useState<string[]>([]);
  const [detail, setDetail] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [progressLabel, setProgressLabel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const [copied, setCopied] = useState(false);

  const [trackInput, setTrackInput] = useState("");
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState("");
  const [trackResult, setTrackResult] = useState<TrackResult | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);

  const previewRef = useRef<string>("");

  const refreshSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/summary", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as PublicSummary;
      if (data && Array.isArray(data.entries)) setSummary(data);
    } catch {
      /* 靜默失敗，維持上一次資料 */
    }
  }, []);

  useEffect(() => {
    refreshSummary();
    const t = window.setInterval(refreshSummary, PUBLIC_POLL_MS);
    return () => window.clearInterval(t);
  }, [refreshSummary]);

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const agency = useMemo(
    () => agencyForDistrict(district || "其他／新增選區"),
    [district],
  );

  const isVideo = useMemo(() => {
    if (!file) return false;
    if (file.type.startsWith("video")) return true;
    return /\.(mp4|mov|webm|3gp|m4v)$/i.test(file.name);
  }, [file]);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > MAX_EVIDENCE_BYTES) {
      setError(
        `影像檔 ${(f.size / 1048576).toFixed(1)} MB 超過 ${MAX_EVIDENCE_MB} MB 上限，請改拍較短片段。`,
      );
      e.target.value = "";
      return;
    }
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const url = URL.createObjectURL(f);
    previewRef.current = url;
    setPreviewUrl(url);
    setFile(f);
    setError("");
    setProgress(null);
    setProgressLabel("");
    e.target.value = "";
  }

  function removeFile() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setPreviewUrl("");
    setFile(null);
    setProgress(null);
    setProgressLabel("");
  }

  function toggleViolation(id: string) {
    setViolations((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
  }

  function validate(): string {
    if (!district) return "請先選擇補選選區（縣市）。";
    if (!/^\d{4}$/.test(pollingNo)) return "投開票所編號必須為 4 碼數字，例如 0597。";
    if (violations.length === 0) return "請至少勾選一項選務違規標籤。";
    if (!file) return "強制影像存證：必須上傳現場短片或照片才能送出通報。";
    if (file.size > MAX_EVIDENCE_BYTES) return `影像檔超過 ${MAX_EVIDENCE_MB} MB 上限。`;
    return "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validate();
    if (v) {
      setError(v);
      return;
    }
    setError("");
    setSubmitting(true);
    setProgress(0);
    setProgressLabel("準備上傳…");

    const fd = new FormData();
    fd.append("district", district);
    fd.append("township", township);
    fd.append("pollingNo", pollingNo);
    fd.append("pollingPlace", pollingPlace);
    fd.append("violations", JSON.stringify(violations));
    fd.append("detail", detail);
    fd.append("reporterName", reporterName);
    if (file) fd.append("evidence", file);

    try {
      const result = await new Promise<{ ok: boolean; trackingCode?: string; error?: string }>(
        (resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", "/api/reports");
          xhr.upload.onprogress = (ev) => {
            if (!ev.lengthComputable) return;
            const pct = Math.round((ev.loaded / ev.total) * 100);
            setProgress(pct);
            setProgressLabel(
              `${(ev.loaded / 1048576).toFixed(1)} / ${(ev.total / 1048576).toFixed(1)} MB`,
            );
          };
          xhr.onload = () => {
            try {
              resolve(JSON.parse(xhr.responseText));
            } catch {
              reject(new Error("伺服器回應格式錯誤"));
            }
          };
          xhr.onerror = () => reject(new Error("網路連線中斷，請重試"));
          xhr.send(fd);
        },
      );

      if (!result.ok || !result.trackingCode) {
        throw new Error(result.error ?? "通報失敗，請稍後再試。");
      }

      setProgress(100);
      setProgressLabel("上傳完成");
      setReceipt(result.trackingCode);
      setDistrict("");
      setTownship("");
      setPollingNo("");
      setPollingPlace("");
      setViolations([]);
      setDetail("");
      setReporterName("");
      removeFile();
      refreshSummary();
    } catch (err) {
      setError(err instanceof Error ? err.message : "通報失敗，請稍後再試。");
      setProgress(null);
      setProgressLabel("");
    } finally {
      setSubmitting(false);
    }
  }

  async function searchTrack(e: React.FormEvent) {
    e.preventDefault();
    if (!trackInput.trim()) {
      setTrackError("請輸入案件追蹤碼。");
      return;
    }
    setTrackLoading(true);
    setTrackError("");
    try {
      const res = await fetch(`/api/track?code=${encodeURIComponent(trackInput.trim())}`);
      const data = await res.json();
      if (!data.ok) {
        setTrackError(data.error ?? "查無此案。");
        setTrackResult(null);
        setTimeline([]);
        return;
      }
      setTrackResult(data.report as TrackResult);
      setTimeline((data.timeline ?? []) as TimelineItem[]);
    } catch {
      setTrackError("查詢失敗，請確認網路連線。");
    } finally {
      setTrackLoading(false);
    }
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      {/* ---------------- 通報主區 ---------------- */}
      <section id="report" className="mx-auto max-w-6xl px-5 py-12 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-[290px_minmax(0,1fr)]">
          <aside className="lg:self-start">
            <VoteBoard
              entries={summary.entries}
              total={summary.total}
              pending={summary.pending}
              ok={summary.ok}
            />
          </aside>

          <div>
            <div className="mb-6">
              <p className="font-mono text-[11px] tracking-[0.3em] text-vermilion">
                MODULE 01 / FIELD REPORT
              </p>
              <h2 className="mt-2 font-display text-3xl font-black leading-tight tracking-tight text-ink sm:text-4xl">
                一鍵即時通報
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-clay-2">
                用單手可在 30 秒內完成：選投開票所 → 勾違規 → 附影像 → 送出。
                系統會立刻給你一組追蹤碼，隨時查得到監察小組有沒有打電話、對方怎麼講。
              </p>
            </div>

            <form onSubmit={submit} noValidate className="space-y-10">
              {/* 一、選區與投開票所 */}
              <div>
                <SectionHead n="一" title="補選選區與投開票所定位" hint="2027 立委補選 8 大重點縣市" />
                <div className="flex flex-wrap gap-2">
                  {DISTRICTS.map((d) => {
                    const active = district === d.name;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDistrict(d.name)}
                        className={`px-3 py-2 text-sm transition ${
                          active
                            ? "bg-ink text-paper"
                            : "border border-ink/25 bg-paper text-ink hover:border-ink/60"
                        }`}
                      >
                        {d.name}
                        <span
                          className={`ml-2 hidden font-mono text-[10px] sm:inline ${
                            active ? "text-paper/60" : "text-clay-2"
                          }`}
                        >
                          {d.note.includes("直轄市") ? "CITY" : d.id === "other" ? "ETC" : "COUNTY"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="font-mono text-[11px] tracking-widest text-clay-2">
                      行政區（鄉鎮市區）
                    </span>
                    <input
                      value={township}
                      onChange={(e) => setTownship(e.target.value)}
                      placeholder="例如：西屯區"
                      className="mt-1 w-full border border-ink/25 bg-white/60 px-3 py-2.5 text-[15px] outline-none placeholder:text-clay-2/70 focus:border-navy"
                    />
                  </label>
                  <label className="block">
                    <span className="font-mono text-[11px] tracking-widest text-clay-2">
                      投開票所編號（4 碼）
                    </span>
                    <input
                      value={pollingNo}
                      onChange={(e) => setPollingNo(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      inputMode="numeric"
                      placeholder="0597"
                      className="tnum mt-1 w-full border border-ink/25 bg-white/60 px-3 py-2.5 font-mono text-xl tracking-[0.3em] outline-none placeholder:text-clay-2/60 focus:border-navy"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="font-mono text-[11px] tracking-widest text-clay-2">
                      投開票所地點／里別（選填）
                    </span>
                    <input
                      value={pollingPlace}
                      onChange={(e) => setPollingPlace(e.target.value)}
                      placeholder="例如：西屯區公所 3 樓禮堂（惠來里）"
                      className="mt-1 w-full border border-ink/25 bg-white/60 px-3 py-2.5 text-[15px] outline-none placeholder:text-clay-2/70 focus:border-navy"
                    />
                  </label>
                </div>
              </div>

              {/* 二、違規標籤 */}
              <div>
                <SectionHead
                  n="二"
                  title="結構化選務違規標籤"
                  hint="可多選・依中選會《投開票所工作人員手冊》"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  {VIOLATIONS.map((v) => {
                    const active = violations.includes(v.id);
                    return (
                      <label
                        key={v.id}
                        className={`group flex cursor-pointer gap-3 border p-3 transition ${
                          active
                            ? "border-vermilion bg-vermilion/[0.06]"
                            : "border-ink/20 bg-white/50 hover:border-ink/50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleViolation(v.id)}
                          className="peer sr-only"
                        />
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center border text-[11px] ${
                            active
                              ? "border-vermilion bg-vermilion text-white"
                              : "border-ink/40 bg-paper"
                          }`}
                          aria-hidden
                        >
                          {active ? <Check size={13} strokeWidth={3} /> : null}
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-baseline gap-2">
                            <span className="font-mono text-[10px] tracking-widest text-clay-2">
                              {v.id}
                            </span>
                            <span
                              className={`text-[13.5px] font-medium leading-snug ${
                                active ? "text-vermilion" : "text-ink"
                              }`}
                            >
                              {v.label}
                            </span>
                          </span>
                          <span className="mt-1 block text-[11px] leading-relaxed text-clay-2">
                            {v.basis}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 三、影像存證 */}
              <div>
                <SectionHead
                  n="三"
                  title="強制現場影像存證"
                  hint={RECOMMENDED_EVIDENCE}
                />
                <div className="border-2 border-dashed border-vermilion/50 bg-vermilion/[0.03] p-4">
                  <p className="flex items-start gap-2 text-[13px] leading-relaxed text-vermilion-2">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <span>
                      防範假通報灌水：未附現場短片（MP4／MOV／WebM，10–30 秒）或現場照片，
                      系統不接受送出。檔案上限 {MAX_EVIDENCE_MB} MB。
                    </span>
                  </p>

                  {!file ? (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <label className="flex cursor-pointer items-center justify-center gap-2 bg-ink px-4 py-3.5 text-sm font-medium text-paper transition hover:bg-ink-3">
                        <Video size={17} />
                        開啟相機錄影／拍照
                        <input
                          type="file"
                          accept="video/*,image/*"
                          capture="environment"
                          className="sr-only"
                          onChange={handleFile}
                        />
                      </label>
                      <label className="flex cursor-pointer items-center justify-center gap-2 border border-ink/40 bg-paper px-4 py-3.5 text-sm font-medium text-ink transition hover:border-ink">
                        <ImageIcon size={17} />
                        從相簿選擇檔案
                        <input
                          type="file"
                          accept="video/*,image/*"
                          className="sr-only"
                          onChange={handleFile}
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="mt-3 border border-ink/20 bg-paper p-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center bg-ink text-paper">
                          {isVideo ? <Film size={18} /> : <ImageIcon size={18} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">
                            {file.name || "現場存證檔"}
                          </p>
                          <p className="font-mono text-[11px] text-clay-2">
                            {(file.size / 1048576).toFixed(2)} MB · {file.type || "未知格式"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={removeFile}
                          className="border border-ink/30 px-3 py-1.5 text-xs text-clay-2 transition hover:border-vermilion hover:text-vermilion"
                        >
                          取消重選
                        </button>
                      </div>

                      <div className="mt-3 max-h-56 overflow-hidden bg-ink">
                        {previewUrl ? (
                          isVideo ? (
                            <video
                              src={previewUrl}
                              className="h-56 w-full object-contain"
                              controls
                              playsInline
                              muted
                            />
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={previewUrl}
                              alt="現場存證預覽"
                              className="h-56 w-full object-contain"
                            />
                          )
                        ) : null}
                      </div>
                    </div>
                  )}

                  {progress !== null ? (
                    <div className="mt-3">
                      <div className="flex items-center justify-between font-mono text-[11px] text-clay-2">
                        <span>{submitting ? `上傳中 ${progress}%` : progressLabel}</span>
                        <span className="tnum">{progressLabel}</span>
                      </div>
                      <div className="mt-1 h-2 w-full bg-ink/10">
                        <div
                          className="h-full bg-vermilion transition-all duration-200"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* 四、補充說明 */}
              <div>
                <SectionHead n="四" title="現場補充與署名" hint="選填" />
                <div className="grid gap-3">
                  <label className="block">
                    <span className="font-mono text-[11px] tracking-widest text-clay-2">
                      現場補充說明
                    </span>
                    <textarea
                      value={detail}
                      onChange={(e) => setDetail(e.target.value)}
                      rows={4}
                      maxLength={2000}
                      placeholder="例如：已向主任管理員反映，但遭大小聲喝斥「你哪位」，並以身體擋住參觀席視線。"
                      className="mt-1 w-full resize-y border border-ink/25 bg-white/60 px-3 py-2.5 text-[15px] leading-relaxed outline-none placeholder:text-clay-2/70 focus:border-navy"
                    />
                    <span className="mt-1 block text-right font-mono text-[10px] text-clay-2">
                      {detail.length}/2000
                    </span>
                  </label>
                  <label className="block sm:max-w-xs">
                    <span className="font-mono text-[11px] tracking-widest text-clay-2">
                      通報人暱稱／署名（選填）
                    </span>
                    <input
                      value={reporterName}
                      onChange={(e) => setReporterName(e.target.value)}
                      maxLength={60}
                      placeholder="例如：台中第七號觀察員"
                      className="mt-1 w-full border border-ink/25 bg-white/60 px-3 py-2.5 text-[15px] outline-none placeholder:text-clay-2/70 focus:border-navy"
                    />
                  </label>
                </div>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="border-l-4 border-vermilion bg-vermilion/[0.07] px-4 py-3 text-sm text-vermilion-2"
                >
                  {error}
                </div>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex flex-1 items-center justify-center gap-2 bg-vermilion px-6 py-4 text-base font-semibold tracking-wide text-white transition hover:bg-vermilion-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      影像上傳中，請勿關閉頁面
                    </>
                  ) : (
                    <>
                      <MapPin size={18} />
                      送出即時通報並取得追蹤碼
                    </>
                  )}
                </button>
                <a
                  href="#track"
                  className="inline-flex items-center justify-center gap-2 border border-ink/40 px-5 py-4 text-sm font-medium text-ink transition hover:border-ink hover:bg-ink hover:text-paper"
                >
                  查詢處理進度
                  <ChevronRight size={16} />
                </a>
              </div>

              <p className="border-t border-ink/15 pt-4 font-mono text-[11px] leading-relaxed tracking-wider text-clay-2">
                受理單位：監察小組值班臺｜時區 ASIA-TAIPEI｜送出後於 {agency.name}
                （{agency.phone}）致電情形將完整存證。
              </p>
            </form>
          </div>
        </div>
      </section>

      {/* ---------------- 查詢進度 ---------------- */}
      <section id="track" className="border-t border-ink/15 bg-paper-2/50 px-5 py-12">
        <div className="mx-auto max-w-3xl">
          <p className="font-mono text-[11px] tracking-[0.3em] text-vermilion">MODULE 02 / TRACK</p>
          <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-ink">
            查詢通報處理進度
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-clay-2">
            輸入送出後取得的追蹤碼（例如 EW-2027-0018），即可看到監察小組是否已致電選委會、
            對方接聽人員的原始回覆，以及現場是否已恢復逐張開票。
          </p>

          <form onSubmit={searchTrack} className="mt-5 flex flex-col gap-2 sm:flex-row">
            <input
              value={trackInput}
              onChange={(e) => setTrackInput(e.target.value.toUpperCase())}
              placeholder="EW-2027-0018"
              aria-label="案件追蹤碼"
              className="tnum flex-1 border border-ink/30 bg-white/70 px-4 py-3.5 font-mono text-lg tracking-[0.18em] outline-none placeholder:text-clay-2/60 focus:border-navy"
            />
            <button
              type="submit"
              disabled={trackLoading}
              className="inline-flex items-center justify-center gap-2 bg-navy px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-navy-2 disabled:opacity-60"
            >
              {trackLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              查詢
            </button>
          </form>

          {trackError ? (
            <p className="mt-3 border-l-4 border-vermilion bg-vermilion/[0.07] px-4 py-3 text-sm text-vermilion-2">
              {trackError}
            </p>
          ) : null}

          {trackResult ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="mt-6 border border-ink/25 bg-paper p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/15 pb-3">
                <div>
                  <p className="font-mono text-2xl font-semibold tracking-[0.16em] text-vermilion">
                    {trackResult.trackingCode}
                  </p>
                  <p className="mt-1 text-sm text-ink">
                    {trackResult.district}
                    {trackResult.township ?? ""} 第 {trackResult.pollingNo} 號投開票所
                    {trackResult.pollingPlace ? `・${trackResult.pollingPlace}` : ""}
                  </p>
                </div>
                <span className="border border-ink/40 bg-ink px-3 py-1.5 text-xs font-medium text-paper">
                  {trackResult.statusLabel}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {trackResult.violations.map((id) => (
                  <span
                    key={id}
                    className="border border-vermilion/40 bg-vermilion/[0.06] px-2 py-1 text-[11px] text-vermilion-2"
                  >
                    {VIOLATION_MAP[id]?.label ?? id}
                  </span>
                ))}
              </div>

              <ol className="mt-5 space-y-0">
                {timeline.map((t, i) => (
                  <li key={t.key} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < timeline.length - 1 ? (
                      <span
                        className={`absolute left-[7px] top-4 h-full w-px ${
                          t.done ? "bg-vermilion/60" : "bg-ink/20"
                        }`}
                        aria-hidden
                      />
                    ) : null}
                    <span
                      className={`relative z-10 mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-2 ${
                        t.done
                          ? "border-vermilion bg-vermilion"
                          : "border-ink/30 bg-paper"
                      }`}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${t.done ? "text-ink" : "text-clay-2"}`}
                      >
                        {t.label}
                      </p>
                      <p className="font-mono text-[11px] text-clay-2">
                        {t.at ? formatTP(t.at) : "尚未發生"}
                        {t.note ? ` · ${t.note}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              {trackResult.callLogs.length > 0 ? (
                <div className="mt-4 border-t border-ink/15 pt-4">
                  <p className="font-mono text-[11px] tracking-[0.2em] text-clay-2">
                    監察小組致電存證
                  </p>
                  <div className="mt-2 space-y-3">
                    {trackResult.callLogs.map((log, i) => (
                      <div key={i} className="border-l-2 border-navy pl-3">
                        <p className="font-mono text-[11px] text-clay-2">
                          {formatTP(log.calledAt)}｜{log.agency}
                          {log.contact ? `｜${log.contact}` : ""}
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-ink">
                          「{log.reply}」
                        </p>
                        <p className="mt-1 text-[11px] text-vermilion">{log.outcomeLabel}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-4 border-t border-ink/15 pt-4 text-sm text-clay-2">
                  監察小組尚未致電，值班人員於開票黃金時段每 15 秒刷新一次排案清單。
                </p>
              )}
            </motion.div>
          ) : null}
        </div>
      </section>

      {/* ---------------- 選委會速查 ---------------- */}
      <section className="border-t border-ink/15 px-5 py-12">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink/20 pb-2">
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">
              各補選縣市選舉委員會一鍵撥號
            </h2>
            <span className="font-mono text-[11px] tracking-widest text-clay-2">
              CEC OFFICIAL CONTACT LIST
            </span>
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {AGENCIES.map((a) => (
              <li
                key={a.id}
                className="flex items-center gap-3 border border-ink/20 bg-white/50 p-3"
              >
                <a
                  href={telHref(a.phone)}
                  className="grid h-9 w-9 shrink-0 place-items-center bg-navy text-white transition hover:bg-navy-2"
                  aria-label={`撥打 ${a.name}`}
                >
                  <Phone size={16} />
                </a>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{a.name}</p>
                  <p className="tnum font-mono text-[13px] text-navy">
                    {a.phone}
                    {a.note ? <span className="text-clay-2"> {a.note}</span> : null}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------------- 回執視窗 ---------------- */}
      <AnimatePresence>
        {receipt ? (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReceipt("")}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="通報受理回執"
              className="grain relative w-full max-w-lg bg-paper p-7 shadow-[0_30px_80px_rgba(0,0,0,0.5)]"
              initial={{ y: 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 28, opacity: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
            >
              <Seal className="pointer-events-none absolute -right-3 -top-8 h-32 w-32 -rotate-[9deg] opacity-90" />
              <p className="font-mono text-[11px] tracking-[0.3em] text-vermilion">
                FIELD REPORT RECEIPT
              </p>
              <h3 className="mt-2 font-display text-2xl font-black tracking-tight text-ink">
                通報已受理
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-clay-2">
                影像存證已上傳完成。請保存下方追蹤碼，隨時可查到監察小組的致電紀錄與對方回覆。
              </p>

              <div className="mt-5 border-2 border-dashed border-ink/30 bg-white/60 px-4 py-5 text-center">
                <p className="tnum font-mono text-3xl font-semibold tracking-[0.14em] text-vermilion sm:text-4xl">
                  {receipt}
                </p>
                <p className="mt-2 font-mono text-[10px] tracking-[0.2em] text-clay-2">
                  CASE TRACKING CODE
                </p>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => copyText(receipt)}
                  className="inline-flex flex-1 items-center justify-center gap-2 bg-ink px-4 py-3 text-sm font-medium text-paper transition hover:bg-ink-3"
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? "已複製追蹤碼" : "複製追蹤碼"}
                </button>
                <button
                  type="button"
                  onClick={() => setReceipt("")}
                  className="inline-flex flex-1 items-center justify-center gap-2 border border-ink/40 px-4 py-3 text-sm font-medium text-ink transition hover:bg-ink hover:text-paper"
                >
                  <Camera size={16} />
                  繼續通報下一所
                </button>
              </div>

              <a
                href="#track"
                onClick={() => setReceipt("")}
                className="mt-3 flex items-center justify-center gap-1 text-sm text-navy underline underline-offset-4 hover:text-vermilion"
              >
                前往查詢處理進度 <ChevronRight size={14} />
              </a>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
