"use client";

import { Phone, Copy, Check } from "lucide-react";
import { useState } from "react";
import { AGENCIES, telHref } from "@/lib/constants";

/**
 * 各補選縣市選舉委員會聯絡速查面板：
 * 手機一鍵撥號（tel:）與一鍵複製號碼。
 */
export default function AgencyPanel({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState<string>("");

  async function copy(id: string, phone: string) {
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(id);
      window.setTimeout(() => setCopied(""), 1600);
    } catch {
      /* 剪貼簿不可用時忽略 */
    }
  }

  return (
    <div className={compact ? "" : "border border-ink-4 bg-ink-2 p-3"}>
      <div className="flex items-baseline justify-between border-b border-ink-4 pb-2">
        <h2 className="font-display text-sm font-bold text-paper">選委會速查</h2>
        <span className="font-mono text-[9px] tracking-[0.2em] text-clay">TAP TO CALL</span>
      </div>
      <ul className="mt-2 space-y-1.5">
        {AGENCIES.map((a) => (
          <li key={a.id} className="flex items-center gap-2">
            <a
              href={telHref(a.phone)}
              className="grid h-8 w-8 shrink-0 place-items-center bg-navy text-paper transition hover:bg-navy-2"
              aria-label={`一鍵撥打 ${a.name}`}
            >
              <Phone size={14} />
            </a>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] text-paper/85">{a.name}</p>
              <p className="tnum font-mono text-[11.5px] text-fluor">
                {a.phone}
                {a.note ? <span className="text-clay"> {a.note}</span> : null}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copy(a.id, a.phone)}
              className="shrink-0 p-1 text-clay transition hover:text-paper"
              aria-label={`複製 ${a.name} 號碼`}
            >
              {copied === a.id ? <Check size={13} className="text-jade" /> : <Copy size={13} />}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 border-t border-ink-4 pt-2 font-mono text-[9.5px] leading-relaxed tracking-wider text-clay">
        資料來源：中選會《各級選舉委員會連絡表》。上線前請再核對當期公告。
      </p>
    </div>
  );
}
