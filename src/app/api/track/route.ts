import { buildTrackResponse } from "@/lib/track";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/track?code=EW-2027-0018 —— 前台追蹤碼查詢 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  return buildTrackResponse(url.searchParams.get("code") ?? "");
}
