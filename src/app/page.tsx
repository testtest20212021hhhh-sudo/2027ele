import ReportDesk, { LiveClock } from "@/components/ReportDesk";
import SiteFooter, { Mark } from "@/components/SiteFooter";
import { getPublicSummary, getSummary } from "@/lib/queries";
import { GOLDEN_HOUR } from "@/lib/constants";

export const dynamic = "force-dynamic";

const FLOW = [
  {
    n: "01",
    title: "一鍵通報",
    body: "選投開票所、勾違規標籤、附現場短片，30 秒內完成並取得 EW-2027-XXXX 追蹤碼。",
  },
  {
    n: "02",
    title: "15 秒接單",
    body: "戰情室每 15 秒輪詢，同縣市同所累計 2 則自動蓋上紅色熱點章並置頂。",
  },
  {
    n: "03",
    title: "致電存證",
    body: "一鍵撥號選委會，逐字記下接聽人員的推諉原話，切換四段處置狀態。",
  },
  {
    n: "04",
    title: "舉報公文",
    body: "自動組裝地點、法規依據、影像與通話紀錄，一鍵複製貼進首長信箱。",
  },
];

export default async function HomePage() {
  const [summary, publicSummary] = await Promise.all([getSummary(), getPublicSummary()]);

  return (
    <main className="min-h-screen bg-paper">
      {/* ---------------- Hero ---------------- */}
      <header className="relative isolate overflow-hidden bg-ink text-paper">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="images/hero-counting.jpg"
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover object-[72%_50%] opacity-75"
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(96deg, #14140f 0%, #14140fF2 34%, #14140fB8 62%, #14140fE6 100%)",
          }}
        />
        <div className="absolute inset-x-0 top-0 h-1.5 bg-vermilion" />

        <div className="relative mx-auto flex min-h-[88vh] max-w-6xl flex-col px-5 pb-8 pt-6">
          <nav className="flex flex-wrap items-center gap-4 border-b border-paper/15 pb-5">
            <span className="flex items-center gap-2 text-paper">
              <Mark className="h-8 w-8" />
              <span className="font-display text-sm font-bold leading-tight">
                開票即時監察
                <br />
                <span className="font-mono text-[10px] font-normal tracking-[0.2em] text-paper/60">
                  EW-2027 SITUATION ROOM
                </span>
              </span>
            </span>
            <span className="ml-auto hidden sm:block">
              <LiveClock />
            </span>
            <a
              href="/admin"
              className="border border-paper/40 px-3 py-1.5 font-mono text-[11px] tracking-widest text-paper/80 transition hover:border-fluor hover:text-fluor"
            >
              值班登入 /admin
            </a>
          </nav>

          <div className="flex flex-1 flex-col justify-center py-10">
            <p className="font-mono text-[11px] tracking-[0.34em] text-fluor sm:text-xs">
              2027 LEGISLATIVE BY-ELECTION · BALLOT COUNT OBSERVATION
            </p>
            <h1 className="mt-4 max-w-3xl font-display text-[clamp(2.5rem,8vw,5.5rem)] font-black leading-[0.98] tracking-[-0.03em]">
              開票當下，
              <br />
              <span className="text-vermilion">每一張</span>都要有人盯
            </h1>
            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-paper/80 sm:text-base">
              民眾與監票志工一鍵通報投開票所選務違規；監察小組於戰情室即時接單、致電選委會，
              逐字留下「沒有分類不算整票」這類推諉原話，並一鍵組裝成可直接送出的正式舉報公文。
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="#report"
                className="inline-flex items-center justify-center gap-2 bg-vermilion px-7 py-4 text-base font-semibold tracking-wide text-white transition hover:bg-vermilion-2"
              >
                立即通報違規
              </a>
              <a
                href="#track"
                className="inline-flex items-center justify-center gap-2 border border-paper/50 px-7 py-4 text-base font-medium text-paper transition hover:bg-paper hover:text-ink"
              >
                查詢處理進度
              </a>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-px border-t border-paper/20 pt-5 sm:grid-cols-4">
            {[
              { k: "開票黃金時段", v: GOLDEN_HOUR.start, s: `– ${GOLDEN_HOUR.end}` },
              { k: "重點補選選區", v: "8", s: "縣市＋其他" },
              { k: "違規標籤", v: "8", s: "依工作人員手冊" },
              { k: "戰情室刷新", v: "15", s: "秒／次" },
            ].map((x) => (
              <div key={x.k} className="pr-4">
                <dt className="font-mono text-[10px] tracking-[0.18em] text-paper/55">{x.k}</dt>
                <dd className="tnum mt-1 font-mono text-3xl font-semibold leading-none text-paper">
                  {x.v}
                  <span className="ml-1 text-sm text-fluor">{x.s}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      {/* ---------------- 流程帶 ---------------- */}
      <section className="border-b border-ink/15 bg-paper-2/60 px-5 py-10">
        <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FLOW.map((f) => (
            <div key={f.n} className="border-t-2 border-ink pt-3">
              <p className="tnum font-mono text-xs tracking-[0.3em] text-vermilion">{f.n}</p>
              <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink">
                {f.title}
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-clay-2">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <ReportDesk initialSummary={publicSummary} dbOk={summary.ok} />

      <SiteFooter />
    </main>
  );
}
