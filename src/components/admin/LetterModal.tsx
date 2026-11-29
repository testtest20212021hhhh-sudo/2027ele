"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, X } from "lucide-react";
import { buildLetter, letterFilename } from "@/lib/letter";
import type { ReportDTO } from "@/lib/types";

interface Props {
  report: ReportDTO;
  onClose: () => void;
}

/**
 * 一鍵生成正式舉報公文：
 * 組裝地點、違規標籤與法規依據、現場描述、影像存證與致電推諉對話紀錄。
 */
export default function LetterModal({ report, onClose }: Props) {
  const [signName, setSignName] = useState(report.signName ?? report.reporterName ?? "");
  const [copied, setCopied] = useState(false);

  const letter = useMemo(
    () => buildLetter(report, { signName }),
    [report, signName],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function download() {
    const blob = new Blob([letter], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = letterFilename(report);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-3 sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`舉報公文 ${report.trackingCode}`}
        className="my-4 w-full max-w-3xl bg-paper shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 border-b-2 border-ink px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] tracking-[0.3em] text-vermilion">
              OFFICIAL COMPLAINT DRAFT / 一鍵生成
            </p>
            <h2 className="mt-1 font-display text-xl font-black tracking-tight text-ink">
              中選會／地方選委會正式舉報信
            </h2>
            <p className="mt-1 font-mono text-[11px] tracking-widest text-clay-2">
              {report.trackingCode}｜{report.district} 第 {report.pollingNo} 號投開票所
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center border border-ink/30 text-ink transition hover:bg-ink hover:text-paper"
            aria-label="關閉"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid gap-3 border-b border-ink/20 bg-paper-2/70 px-5 py-3 sm:grid-cols-[1fr_auto]">
          <label className="block">
            <span className="font-mono text-[10px] tracking-[0.18em] text-clay-2">
              自訂署名（舉報人簽名欄）
            </span>
            <input
              value={signName}
              onChange={(e) => setSignName(e.target.value)}
              maxLength={60}
              placeholder="留空則顯示空白簽名欄＿＿＿＿"
              className="mt-1 w-full border border-ink/30 bg-white/70 px-3 py-2 text-sm outline-none focus:border-navy"
            />
          </label>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center gap-2 bg-vermilion px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-vermilion-2"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "已複製全文" : "一鍵複製"}
            </button>
            <button
              type="button"
              onClick={download}
              className="inline-flex items-center gap-2 border border-ink/40 px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-ink hover:text-paper"
            >
              <Download size={15} />
              下載 .txt
            </button>
          </div>
        </div>

        <div className="px-5 py-4">
          <pre className="max-h-[52vh] overflow-auto whitespace-pre-wrap break-words border border-ink/20 bg-white/70 p-4 font-mono text-[12.5px] leading-[1.85] text-ink">
            {letter}
          </pre>
        </div>

        <div className="border-t border-ink/20 px-5 py-3 font-mono text-[10.5px] leading-relaxed tracking-wider text-clay-2">
          直接複製後貼至中選會或地方選委會「首長信箱」即可送出；本公文已含地點、法規依據、
          影像存證說明與通話紀錄，可獨立成案，無需附件。
        </div>
      </div>
    </div>
  );
}
