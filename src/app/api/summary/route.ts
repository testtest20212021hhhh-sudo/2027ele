import { getPublicSummary } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const summary = await getPublicSummary();
  return Response.json(summary, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
