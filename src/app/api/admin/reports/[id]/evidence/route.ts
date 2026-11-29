import { UNAUTHORIZED, isAdminRequest } from "@/lib/auth";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

/**
 * 影像存證讀取端點（僅限已驗證值班人員）。
 * 以 data URL 回傳，前端可直接餵給 <video> / <img>，免下載播放。
 */
export async function GET(_req: Request, { params }: Params) {
  if (!(await isAdminRequest())) return UNAUTHORIZED;

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isFinite(id)) {
    return Response.json({ ok: false, error: "案件編號格式錯誤。" }, { status: 400 });
  }

  try {
    const rows = await db
      .select({
        evidenceKind: reports.evidenceKind,
        evidenceMime: reports.evidenceMime,
        evidenceName: reports.evidenceName,
        evidenceSize: reports.evidenceSize,
        evidenceData: reports.evidenceData,
      })
      .from(reports)
      .where(eq(reports.id, id))
      .limit(1);

    const row = rows[0];
    if (!row || !row.evidenceData) {
      return Response.json(
        { ok: false, error: "本案未附影像存證檔案。" },
        { status: 404 },
      );
    }

    const mime = row.evidenceMime || (row.evidenceKind === "video" ? "video/mp4" : "image/jpeg");
    return Response.json(
      {
        ok: true,
        kind: row.evidenceKind,
        mime,
        name: row.evidenceName,
        size: row.evidenceSize,
        dataUrl: `data:${mime};base64,${row.evidenceData}`,
      },
      { headers: { "Cache-Control": "private, max-age=300" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json(
      { ok: false, error: `影像讀取失敗：${message}` },
      { status: 500 },
    );
  }
}
