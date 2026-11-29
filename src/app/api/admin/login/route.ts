import { timingSafeEqual } from "crypto";
import { adminPasscode, isAdminRequest, isPasscodeFromEnv, issueToken, setAdminCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  if (await isAdminRequest()) {
    return Response.json({ ok: true, authenticated: true, passcodeFromEnv: isPasscodeFromEnv() });
  }
  return Response.json({ ok: true, authenticated: false, passcodeFromEnv: isPasscodeFromEnv() });
}

export async function POST(req: Request) {
  let body: { passcode?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "請求格式錯誤。" }, { status: 400 });
  }

  const provided = String(body.passcode ?? "");
  if (!provided) {
    return Response.json({ ok: false, error: "請輸入值班密碼。" }, { status: 400 });
  }

  const expected = adminPasscode();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  const match = a.length === b.length && timingSafeEqual(a, b);

  if (!match) {
    return Response.json({ ok: false, error: "值班密碼錯誤，請再試一次。" }, { status: 401 });
  }

  await setAdminCookie(issueToken());
  return Response.json({ ok: true, authenticated: true });
}
