import { UNAUTHORIZED, isAdminRequest } from "@/lib/auth";
import { listReports } from "@/lib/queries";
import { buildStats } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminRequest())) return UNAUTHORIZED;

  const result = await listReports();
  if (!result.ok) {
    return Response.json(
      {
        ok: false,
        error: `無法讀取通報資料：${result.error}。請確認已於 Vercel 設定 DATABASE_URL（Neon）。`,
        stats: null,
        reports: [],
      },
      { status: 503 },
    );
  }

  return Response.json(
    {
      ok: true,
      stats: buildStats(result.data),
      reports: result.data,
      generatedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
