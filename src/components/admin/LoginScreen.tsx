"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { KeyRound, Loader2, ShieldAlert } from "lucide-react";
import { Mark } from "@/components/SiteFooter";

export default function LoginScreen() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fromEnv, setFromEnv] = useState(true);

  useEffect(() => {
    fetch("/api/admin/login")
      .then((r) => r.json())
      .then((d) => {
        if (d.authenticated) router.replace("/admin");
        if (typeof d.passcodeFromEnv === "boolean") setFromEnv(d.passcodeFromEnv);
      })
      .catch(() => undefined);
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!passcode) {
      setError("請輸入值班密碼。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error ?? "登入失敗");
        setBusy(false);
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("網路連線中斷，請再試一次。");
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-ink text-paper lg:grid-cols-2">
      <div className="relative flex items-center justify-center px-6 py-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="w-full max-w-sm"
        >
          <span className="flex items-center gap-2">
            <Mark className="h-9 w-9 text-paper" />
            <span className="font-display text-sm font-bold leading-tight">
              開票即時監察
              <br />
              <span className="font-mono text-[10px] font-normal tracking-[0.2em] text-clay">
                EW-2027 SITUATION ROOM
              </span>
            </span>
          </span>

          <h1 className="mt-8 font-display text-3xl font-black leading-tight tracking-tight">
            監察小組
            <br />
            值班登入
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-paper/70">
            輸入值班密碼即可進入戰情室，無需註冊帳號。值班時效 12 小時。
          </p>

          <form onSubmit={submit} className="mt-7">
            <label className="block">
              <span className="font-mono text-[11px] tracking-[0.2em] text-clay">ADMIN PASSCODE</span>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                autoFocus
                placeholder="值班密碼"
                className="mt-2 w-full border border-ink-4 bg-black/40 px-4 py-3.5 font-mono text-lg tracking-[0.2em] text-paper outline-none placeholder:tracking-normal placeholder:text-clay focus:border-fluor"
              />
            </label>

            {error ? (
              <p className="mt-3 flex items-center gap-2 border-l-2 border-vermilion bg-vermilion/10 px-3 py-2 text-sm text-flame">
                <ShieldAlert size={15} />
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="mt-4 flex w-full items-center justify-center gap-2 bg-vermilion px-5 py-4 text-base font-semibold text-white transition hover:bg-vermilion-2 disabled:opacity-60"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <KeyRound size={18} />}
              進入戰情室
            </button>
          </form>

          {!fromEnv ? (
            <p className="mt-4 border border-dashed border-fluor/60 px-3 py-2.5 text-[12.5px] leading-relaxed text-fluor">
              尚未設定環境變數 ADMIN_PASSCODE，目前使用預設值班密碼
              <span className="mx-1 font-mono font-semibold">EW2027</span>。
              請於 Vercel 專案 Settings → Environment Variables 新增後重新部署。
            </p>
          ) : (
            <p className="mt-4 font-mono text-[11px] leading-relaxed tracking-wider text-clay">
              值班密碼由 Vercel 環境變數 ADMIN_PASSCODE 管理，系統不儲存任何帳號個資。
            </p>
          )}

          <a
            href="/"
            className="mt-6 inline-block font-mono text-[11px] tracking-widest text-paper/60 underline underline-offset-4 hover:text-fluor"
          >
            ← 返回民眾通報前台
          </a>
        </motion.div>
      </div>

      <div className="relative hidden lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="images/warroom.jpg"
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(270deg, rgba(20,20,15,0.35) 0%, rgba(20,20,15,0.85) 100%)",
          }}
        />
        <div className="absolute bottom-8 left-8 right-8 border-l-2 border-vermilion pl-4">
          <p className="font-display text-xl font-bold leading-snug text-paper">
            「沒有分類不算整票」
          </p>
          <p className="mt-1.5 font-mono text-[11px] tracking-widest text-fluor">
            接聽人員原始回覆・逐字存證・不得竄改
          </p>
        </div>
      </div>
    </div>
  );
}
