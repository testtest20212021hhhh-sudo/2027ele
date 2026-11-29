export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} role="img" aria-label="系統識別">
      <rect x="3" y="14" width="34" height="23" rx="2" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <rect x="12" y="19" width="16" height="3" rx="1.5" fill="currentColor" />
      <path
        d="M20 3 L27 13 L13 13 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M6 33 h28" stroke="#C8102E" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function SiteFooter() {
  return (
    <footer className="border-t border-ink/15 bg-paper-2/70 px-5 py-10 text-sm text-clay-2">
      <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
        <div>
          <p className="font-display font-bold text-ink">2027 立委補選・開票即時監察戰情系統</p>
          <p className="mt-2 leading-relaxed">
            由公民科技志工維運的獨立監察系統，與中央選舉委員會無隸屬關係。
          </p>
        </div>
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-clay-2">資料與法規依據</p>
          <ul className="mt-2 space-y-1">
            <li>中央選舉委員會《投開票所工作人員手冊》</li>
            <li>《公職人員選舉罷免法》開票及計票規定</li>
            <li>各級選舉委員會連絡表（中選會官網）</li>
          </ul>
        </div>
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-clay-2">影像存證聲明</p>
          <ul className="mt-2 space-y-1">
            <li>僅供開票作業違規查證使用</li>
            <li>案件追蹤碼 EW-2027-XXXX 對應單一案件</li>
            <li>通話紀錄逐字存證，不得竄改</li>
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-8 max-w-6xl border-t border-ink/10 pt-4 font-mono text-[11px] tracking-widest text-clay-2">
        EW-2027 / OPEN BALLOT OBSERVATION / ASIA-TAIPEI
      </div>
    </footer>
  );
}
