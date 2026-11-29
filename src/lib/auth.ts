import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "ew2027_duty";
const COOKIE_MAX_AGE = 60 * 60 * 12; // 12 小時值班時效

/**
 * 值班密碼：優先使用 Vercel 環境變數 ADMIN_PASSCODE。
 * 若尚未設定，系統以公開揭露的預設值運作並在登入頁明確提示（優雅降級，不阻擋建置）。
 */
export function adminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || "EW2027";
}

export function isPasscodeFromEnv(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE?.trim());
}

function sign(payload: string): string {
  return createHmac("sha256", `ew2027::${adminPasscode()}`).update(payload).digest("hex");
}

export function issueToken(now = Date.now()): string {
  const exp = String(now + COOKIE_MAX_AGE * 1000);
  return `${exp}.${sign(exp)}`;
}

export function verifyToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const idx = token.indexOf(".");
  if (idx <= 0) return false;
  const exp = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = sign(exp);
  if (sig.length !== expected.length) return false;
  try {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (!timingSafeEqual(a, b)) return false;
  } catch {
    return false;
  }
  const expNum = Number(exp);
  if (!Number.isFinite(expNum)) return false;
  return Date.now() < expNum;
}

export async function isAdminRequest(): Promise<boolean> {
  const store = await cookies();
  return verifyToken(store.get(ADMIN_COOKIE)?.value);
}

export async function setAdminCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}

export async function clearAdminCookie(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export const UNAUTHORIZED = Response.json(
  { ok: false, error: "未授權：請先於 /admin 輸入值班密碼。" },
  { status: 401 },
);
