import { buildTrackResponse } from "@/lib/track";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ code: string }> };

/** GET /api/track/EW-2027-0018 —— 路徑式追蹤碼查詢 */
export async function GET(_req: Request, { params }: Params) {
  const { code } = await params;
  return buildTrackResponse(code);
}
