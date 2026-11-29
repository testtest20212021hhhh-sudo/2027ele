import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { reports } from "@/db/schema";
import {
  ALLOWED_EVIDENCE_MIME,
  DISTRICT_NAMES,
  MAX_EVIDENCE_BYTES,
  MAX_EVIDENCE_MB,
  TRACK_PREFIX,
  VIOLATIONS,
  type ReportStatus,
} from "@/lib/constants";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

function fail(message: string, status = 400) {
  return Response.json({ ok: false, error: message }, { status });
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("請求格式錯誤：請以 multipart/form-data 送出。", 400);
  }

  const district = String(form.get("district") ?? "").trim();
  const township = String(form.get("township") ?? "").trim();
  const pollingNo = String(form.get("pollingNo") ?? "").trim();
  const pollingPlace = String(form.get("pollingPlace") ?? "").trim();
  const detail = String(form.get("detail") ?? "").trim();
  const reporterName = String(form.get("reporterName") ?? "").trim();
  const signName = String(form.get("signName") ?? "").trim();

  let violations: string[] = [];
  const rawViolations = form.get("violations");
  if (typeof rawViolations === "string" && rawViolations.trim()) {
    try {
      const parsed = JSON.parse(rawViolations);
      if (Array.isArray(parsed)) violations = parsed.map(String);
    } catch {
      violations = rawViolations.split(",").map((s) => s.trim()).filter(Boolean);
    }
  }
  if (Array.isArray(rawViolations)) {
    violations = rawViolations.map(String);
  }

  if (!district) return fail("請選擇補選選區（縣市）。");
  if (!DISTRICT_NAMES.includes(district)) {
    return fail(`選區「${district}」不在 2027 補選選區清單內，請重新選擇。`);
  }
  if (!/^\d{4}$/.test(pollingNo)) {
    return fail("投開票所編號必須為 4 碼數字（例如 0597、1377）。");
  }
  const validIds = new Set(VIOLATIONS.map((v) => v.id));
  violations = violations.filter((v) => validIds.has(v));
  if (violations.length === 0) {
    return fail("請至少勾選一項選務違規標籤（可多選）。");
  }
  if (detail.length > 2000) return fail("現場補充說明過長（上限 2000 字）。");
  if (reporterName.length > 60) return fail("通報人暱稱過長（上限 60 字）。");
  if (signName.length > 60) return fail("署名過長（上限 60 字）。");

  const file = form.get("evidence");
  if (!file || typeof file === "string" || file.size === 0) {
    return fail("強制影像存證：必須上傳現場短片或現場照片才能送出通報。", 422);
  }
  if (file.size > MAX_EVIDENCE_BYTES) {
    return fail(`影像檔 ${(
      file.size /
      (1024 * 1024)
    ).toFixed(1)} MB 超過上限 ${MAX_EVIDENCE_MB} MB，請改用較短的片段或壓縮後再傳。`, 413);
  }
  const mime = (file.type || "").toLowerCase();
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  const extOk = ["mp4", "mov", "webm", "3gp", "m4v", "jpg", "jpeg", "png", "webp", "heic", "heif"];
  if (!ALLOWED_EVIDENCE_MIME.includes(mime) && !extOk.includes(ext)) {
    return fail(
      `不支援的檔案格式（${mime || ext || "未知"}）。請上傳 MP4 / MOV / WebM 短片，或 JPG / PNG 照片。`,
      415,
    );
  }

  const kind = mime.startsWith("video") || ["mp4", "mov", "webm", "3gp", "m4v"].includes(ext)
    ? "video"
    : "image";

  let buffer: Buffer;
  try {
    buffer = Buffer.from(await file.arrayBuffer());
  } catch {
    return fail("影像檔讀取失敗，請重新選擇檔案。", 400);
  }

  try {
    const inserted = await db
      .insert(reports)
      .values({
        trackingCode: "",
        district,
        township: township || null,
        pollingNo,
        pollingPlace: pollingPlace || null,
        violations,
        detail: detail || null,
        reporterName: reporterName || null,
        signName: signName || null,
        status: "pending" satisfies ReportStatus,
        evidenceKind: kind,
        evidenceMime: mime || null,
        evidenceName: (file.name || "evidence").slice(0, 200),
        evidenceSize: buffer.length,
        evidenceData: buffer.toString("base64"),
        firstResponseAt: null,
      })
      .returning({ id: reports.id });

    const id = inserted[0].id;
    const trackingCode = `${TRACK_PREFIX}${String(id).padStart(4, "0")}`;
    await db
      .update(reports)
      .set({ trackingCode, updatedAt: new Date() })
      .where(eq(reports.id, id));

    return Response.json({
      ok: true,
      trackingCode,
      id,
      kind,
      size: buffer.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/DATABASE_URL|ECONNREFUSED|connect|ENOTFOUND|timeout/i.test(message)) {
      return Response.json(
        {
          ok: false,
          error:
            "資料庫尚未連線：請於 Vercel 專案設定中填入 Neon 的 DATABASE_URL 後再試一次（本頁面不會因此無法建置）。",
        },
        { status: 503 },
      );
    }
    return Response.json({ ok: false, error: `通報寫入失敗：${message}` }, { status: 500 });
  }
}

/** 前台「今日累計」小統計，不揭露個案內容 */
export async function GET() {
  try {
    const rows = await db.select({ status: reports.status }).from(reports);
    const pending = rows.filter((r) => r.status === "pending").length;
    const last = await db
      .select({ createdAt: reports.createdAt })
      .from(reports)
      .orderBy(desc(reports.createdAt))
      .limit(1);
    return Response.json({
      ok: true,
      total: rows.length,
      pending,
      lastAt: last[0]?.createdAt ?? null,
    });
  } catch {
    return Response.json({ ok: false, total: 0, pending: 0, lastAt: null });
  }
}
