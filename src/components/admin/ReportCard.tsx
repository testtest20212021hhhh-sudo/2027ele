"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Phone,
  Play,
  Save,
} from "lucide-react";
import {
  AGENCIES,
  REPLY_CHIPS,
  REPORT_STATUS,
  STATUS_ORDER,
  VIOLATION_MAP,
  agencyForDistrict,
  telHref,
  type ReportStatus,
} from "@/lib/constants";
import type { ReportDTO } from "@/lib/types";
import { formatTP, localInputValue } from "@/lib/time";
import LetterModal from "./LetterModal";

interface Props {
  report: ReportDTO;
  onUpdate: (report: ReportDTO) => void;
}

export default function ReportCard({ report, onUpdate }: Props) {
  const [open, setOpen] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState("");
  const [rate, setRate] = useState(1);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [agency, setAgency] = useState(
    agencyForDistrict(report.district).name,
  );
  const [contact, setContact] = useState("");
  const [reply, setReply] = useState("");
  const [outcome, setOutcome] = useState<ReportStatus>("called");
  const [calledAt, setCalledAt] = useState(() => localInputValue());

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!open) return;
    setCalledAt(localInputValue());
  }, [open]);

  const statusMeta = REPORT_STATUS[report.status] ?? REPORT_STATUS.pending;
  const isVideo = report.evidenceKind === "video";

  async function loadEvidence() {
    if (evidenceUrl || evidenceLoading) return;
    setEvidenceLoading(true);
    setEvidenceError("");
    try {
      const res = await fetch(`/api/admin/reports/${report.id}/evidence`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? "讀取失敗");
      setEvidenceUrl(data.dataUrl as string);
    } catch (err) {
      setEvidenceError(err instanceof Error ? err.message : "影像讀取失敗");
    } finally {
      setEvidenceLoading(false);
    }
  }

  async function patch(body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/reports/${report.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as { ok: boolean; error?: string; report?: ReportDTO };
    if (!data.ok) throw new Error(data.error ?? "更新失敗");
    if (data.report) onUpdate(data.report);
    return data;
  }

  async function saveCall(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!reply.trim()) {
      setFormError("請逐字填寫接聽人員原始回覆摘要（存證用）。");
      return;
    }
    setSaving(true);
    try {
      await patch({
        status: outcome,
        call: { agency, contact, reply, outcome, calledAt },
      });
      setReply("");
      setContact("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "儲存失敗");
    } finally {
      setSaving(false);
    }
  }

  async function quickStatus(status: ReportStatus) {
    setFormError("");
    try {
      await patch({ status });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "儲存失敗");
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(report.trackingCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* 忽略 */
    }
  }

  const edgeColor = statusMeta.hex;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={`relative bg-ink-2 ${
        report.hot ? "outline outline-2 outline-vermilion" : "border border-ink-4"
      }`}
    >
      <span
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: edgeColor }}
        aria-hidden
      />

      {report.hot ? (
        <span className="absolute -top-3 right-3 -rotate-[6deg] border-2 border-vermilion bg-ink px-3 py-1 font-display text-[13px] font-black tracking-wide text-flame shadow-lg">
          🔥 多人通報熱點 ×{report.spotCount}
        </span>
      ) : null}

      <div className="p-4 pl-5">
        {/* 標題列 */}
        <div className="flex flex-wrap items-start gap-3 border-b border-ink-4 pb-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyCode}
                className="tnum font-mono text-lg font-semibold tracking-[0.14em] text-fluor transition hover:text-white"
                title="點擊複製追蹤碼"
              >
                {report.trackingCode}
              </button>
              {copied ? <Check size={13} className="text-jade" /> : null}
              <span
                className="px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: edgeColor,
                  color: edgeColor === "#C8102E" ? "#ffffff" : "#14140f",
                }}
              >
                {statusMeta.short}
              </span>
              {report.hasEvidence ? (
                <span className="inline-flex items-center gap-1 border border-ink-4 px-2 py-0.5 font-mono text-[10px] tracking-wider text-paper/70">
                  {isVideo ? <Film size={11} /> : <ImageIcon size={11} />}
                  {isVideo ? "VIDEO" : "PHOTO"}
                  {report.evidenceSize
                    ? ` ${(report.evidenceSize / 1048576).toFixed(1)}MB`
                    : ""}
                </span>
              ) : (
                <span className="border border-dashed border-ink-4 px-2 py-0.5 font-mono text-[10px] tracking-wider text-clay">
                  無影像
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm text-paper/90">
              <span className="font-semibold text-white">{report.district}</span>
              {report.township ? report.township : ""}｜第{" "}
              <span className="tnum font-mono text-flame">{report.pollingNo}</span> 號投開票所
              {report.pollingPlace ? (
                <span className="text-paper/60">｜{report.pollingPlace}</span>
              ) : null}
            </p>
          </div>
          <div className="text-right font-mono text-[11px] leading-relaxed text-clay">
            <div>{formatTP(report.createdAt)}</div>
            <div>
              反應{" "}
              <span className="tnum text-paper/80">
                {report.responseMin !== null ? `${report.responseMin} 分` : "—"}
              </span>
            </div>
          </div>
        </div>

        {/* 違規標籤 */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {report.violations.map((id) => (
            <span
              key={id}
              className="border border-vermilion/45 bg-vermilion/10 px-2 py-1 text-[11.5px] leading-tight text-paper"
              title={VIOLATION_MAP[id]?.basis}
            >
              <span className="mr-1 font-mono text-[9.5px] text-flame">{id}</span>
              {VIOLATION_MAP[id]?.label ?? id}
            </span>
          ))}
        </div>

        {report.detail ? (
          <p className="mt-3 border-l-2 border-ink-4 pl-3 text-[13px] leading-relaxed text-paper/75">
            {report.detail}
          </p>
        ) : null}

        {/* 影像存證 */}
        {report.hasEvidence ? (
          <div className="mt-3 border border-ink-4 bg-black/40 p-2">
            {!evidenceUrl && !evidenceLoading && !evidenceError ? (
              <button
                type="button"
                onClick={loadEvidence}
                className="flex w-full items-center justify-center gap-2 py-6 text-sm text-paper/80 transition hover:text-fluor"
              >
                <Play size={16} />
                載入現場影像存證（免下載，直接於卡片內播放）
              </button>
            ) : null}

            {evidenceLoading ? (
              <p className="flex items-center justify-center gap-2 py-6 text-sm text-paper/70">
                <Loader2 size={16} className="animate-spin" />
                讀取影像中…
              </p>
            ) : null}

            {evidenceError ? (
              <p className="py-4 text-center text-sm text-flame">{evidenceError}</p>
            ) : null}

            {evidenceUrl ? (
              <div>
                <video
                  ref={videoRef}
                  src={evidenceUrl}
                  controls
                  preload="metadata"
                  playsInline
                  className="max-h-72 w-full bg-black"
                />
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-mono text-[10px] tracking-widest text-clay">
                    播放速度
                  </span>
                  {[0.5, 1, 1.5, 2].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        if (videoRef.current) videoRef.current.playbackRate = r;
                        setRate(r);
                      }}
                      className={`px-2 py-1 font-mono text-[11px] transition ${
                        rate === r
                          ? "bg-fluor text-ink"
                          : "border border-ink-4 text-paper/70 hover:border-paper/50"
                      }`}
                    >
                      {r}×
                    </button>
                  ))}
                  <span className="ml-auto font-mono text-[10px] text-clay">
                    {report.evidenceName ?? "evidence"}
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* 致電紀錄 */}
        {report.callLogs.length > 0 ? (
          <div className="mt-3 space-y-2">
            {report.callLogs.map((log) => (
              <div key={log.id} className="border-l-2 border-fluor/70 bg-black/25 px-3 py-2">
                <p className="font-mono text-[10.5px] tracking-wider text-clay">
                  {formatTP(log.calledAt)}｜{log.agency}
                  {log.contact ? `｜${log.contact}` : ""}
                </p>
                <p className="mt-1 text-[13.5px] leading-relaxed text-paper">
                  「{log.reply}」
                </p>
                <p className="mt-1 text-[11px] text-fluor">
                  {REPORT_STATUS[log.outcome as ReportStatus]?.label ?? log.outcome}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        {formError ? (
          <p className="mt-3 border-l-2 border-vermilion bg-vermilion/10 px-3 py-2 text-[13px] text-flame">
            {formError}
          </p>
        ) : null}

        {/* 操作列 */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-4 pt-3">
          <button
            type="button"
            onClick={() => setLetterOpen(true)}
            className="inline-flex items-center gap-2 bg-vermilion px-3 py-2 text-[13px] font-semibold text-white transition hover:bg-vermilion-2"
          >
            <FileText size={14} />
            一鍵生成正式舉報信
          </button>
          <a
            href={telHref(agencyForDistrict(report.district).phone)}
            className="inline-flex items-center gap-2 bg-navy px-3 py-2 text-[13px] font-semibold text-white transition hover:bg-navy-2"
          >
            <Phone size={14} />
            一鍵撥號
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-ink-4 px-3 py-2 text-[13px] text-paper/85 transition hover:border-paper/50"
            aria-expanded={open}
          >
            電話調度與存證表單
            {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          <span className="ml-auto font-mono text-[10px] tracking-wider text-clay">
            {report.callLogs.length} 則通話紀錄
          </span>
        </div>

        {/* 快速切換處置狀態 */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {STATUS_ORDER.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => quickStatus(s)}
              disabled={report.status === s || saving}
              className={`px-2.5 py-1 text-[11.5px] transition ${
                report.status === s
                  ? "bg-paper/90 text-ink"
                  : "border border-ink-4 text-paper/70 hover:border-paper/60 disabled:opacity-40"
              }`}
            >
              {REPORT_STATUS[s].short}
            </button>
          ))}
        </div>

        {/* 展開的存證表單 */}
        {open ? (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            onSubmit={saveCall}
            className="mt-3 overflow-hidden border border-ink-4 bg-black/25 p-3"
          >
            <p className="font-mono text-[10px] tracking-[0.2em] text-clay">
              監察小組電話調度與存證表單
            </p>

            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <label className="block">
                <span className="text-[11px] text-paper/70">致電時間（台北時間）</span>
                <input
                  type="datetime-local"
                  value={calledAt}
                  onChange={(e) => setCalledAt(e.target.value)}
                  className="tnum mt-1 w-full border border-ink-4 bg-ink px-2 py-1.5 font-mono text-[12.5px] text-paper outline-none focus:border-fluor"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-paper/70">致電單位</span>
                <select
                  value={agency}
                  onChange={(e) => setAgency(e.target.value)}
                  className="mt-1 w-full border border-ink-4 bg-ink px-2 py-1.5 text-[13px] text-paper outline-none focus:border-fluor"
                >
                  {AGENCIES.map((a) => (
                    <option key={a.id} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] text-paper/70">接聽人員</span>
                <input
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="例如：監察小組 王先生"
                  className="mt-1 w-full border border-ink-4 bg-ink px-2 py-1.5 text-[13px] text-paper outline-none placeholder:text-clay focus:border-fluor"
                />
              </label>
            </div>

            <label className="mt-2 block">
              <span className="text-[11px] text-paper/70">
                接聽人員原始回覆摘要（逐字記錄推諉內容）
              </span>
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                rows={3}
                placeholder="例如：「沒有分類不算整票」「一張一張撿會腰痠」"
                className="mt-1 w-full resize-y border border-ink-4 bg-ink px-2 py-1.5 text-[13.5px] leading-relaxed text-paper outline-none placeholder:text-clay focus:border-fluor"
              />
            </label>

            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {REPLY_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setReply((prev) => (prev ? `${prev}「${chip}」` : `「${chip}」`))}
                  className="border border-ink-4 px-2 py-1 text-[11px] text-paper/70 transition hover:border-fluor hover:text-fluor"
                >
                  + {chip}
                </button>
              ))}
            </div>

            <fieldset className="mt-3">
              <legend className="text-[11px] text-paper/70">處置狀態切換</legend>
              <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                {STATUS_ORDER.map((s) => (
                  <label
                    key={s}
                    className={`flex cursor-pointer items-start gap-2 border px-2.5 py-2 text-[12.5px] leading-snug transition ${
                      outcome === s
                        ? "border-fluor bg-fluor/10 text-paper"
                        : "border-ink-4 text-paper/70 hover:border-paper/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`outcome-${report.id}`}
                      value={s}
                      checked={outcome === s}
                      onChange={() => setOutcome(s)}
                      className="sr-only"
                    />
                    <span
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                        outcome === s ? "bg-fluor" : "bg-ink-4"
                      }`}
                      aria-hidden
                    />
                    {REPORT_STATUS[s].label}
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={saving}
              className="mt-3 inline-flex items-center gap-2 bg-jade px-4 py-2.5 text-sm font-semibold text-ink transition hover:brightness-110 disabled:opacity-60"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              存證並更新處置狀態
            </button>
          </motion.form>
        ) : null}
      </div>

      {letterOpen ? (
        <LetterModal report={report} onClose={() => setLetterOpen(false)} />
      ) : null}
    </motion.article>
  );
}
