import { eq } from "drizzle-orm";
import { db } from "@/db";
import { callLogs, reports } from "@/db/schema";
import { UNAUTHORIZED, isAdminRequest } from "@/lib/auth";
import { REPORT_STATUS, STATUS_ORDER, type ReportStatus } from "@/lib/constants";
import { getReportById } from "@/lib/queries";
import { taipeiInputToIso } from "@/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  if (!(await isAdminRequest())) return UNAUTHORIZED;

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isFinite(id)) {
    return Response.json({ ok: false, error: "案件編號格式錯誤。" }, { status: 400 });
  }

  let body: {
    status?: string;
    signName?: string;
    call?: {
      agency?: string;
      contact?: string;
      reply?: string;
      outcome?: string;
      calledAt?: string;
    };
  };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "請求格式錯誤。" }, { status: 400 });
  }

  const existing = await getReportById(id);
  if (!existing) {
    return Response.json({ ok: false, error: "查無此通報案件。" }, { status: 404 });
  }

  const now = new Date();

  if (typeof body.signName === "string") {
    await db
      .update(reports)
      .set({ signName: body.signName.slice(0, 60) || null, updatedAt: now })
      .where(eq(reports.id, id));
  }

  if (body.status !== undefined) {
    if (!STATUS_ORDER.includes(body.status as ReportStatus)) {
      return Response.json(
        { ok: false, error: `處置狀態必須是：${STATUS_ORDER.join(" / ")}` },
        { status: 400 },
      );
    }
    await db
      .update(reports)
      .set({ status: body.status, updatedAt: now })
      .where(eq(reports.id, id));
  }

  if (body.call) {
    const call = body.call;
    const agency = String(call.agency ?? "").trim();
    const reply = String(call.reply ?? "").trim();
    const outcome = (call.outcome ?? "called") as ReportStatus;
    if (!agency) {
      return Response.json({ ok: false, error: "請填寫致電單位。" }, { status: 400 });
    }
    if (!reply) {
      return Response.json(
        { ok: false, error: "請填寫接聽人員原始回覆摘要（存證用，須逐字記錄）。" },
        { status: 400 },
      );
    }
    if (!STATUS_ORDER.includes(outcome)) {
      return Response.json({ ok: false, error: "處置狀態格式錯誤。" }, { status: 400 });
    }

    const calledAt = call.calledAt ? new Date(taipeiInputToIso(call.calledAt)) : now;
    const safeCalledAt = Number.isNaN(calledAt.getTime()) ? now : calledAt;

    await db.insert(callLogs).values({
      reportId: id,
      calledAt: safeCalledAt,
      agency: agency.slice(0, 120),
      contact: String(call.contact ?? "").trim().slice(0, 120) || null,
      reply,
      outcome,
    });

    const patch: Partial<typeof reports.$inferInsert> = { status: outcome, updatedAt: now };
    if (!existing.firstResponseAt) patch.firstResponseAt = safeCalledAt;
    await db.update(reports).set(patch).where(eq(reports.id, id));
  }

  const updated = await getReportById(id);
  return Response.json({
    ok: true,
    statusLabel: REPORT_STATUS[updated?.status ?? "pending"]?.label,
    report: updated,
  });
}

export async function GET(_req: Request, { params }: Params) {
  if (!(await isAdminRequest())) return UNAUTHORIZED;
  const { id: rawId } = await params;
  const id = Number(rawId);
  const report = await getReportById(id);
  if (!report) return Response.json({ ok: false, error: "查無此通報案件。" }, { status: 404 });
  return Response.json({ ok: true, report });
}
