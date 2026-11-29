import { findByTrackingCode } from "./queries";
import { REPORT_STATUS } from "./constants";

/**
 * 追蹤碼查詢共用處理器：
 * 同時支援 `/api/track?code=EW-2027-0018` 與 `/api/track/EW-2027-0018` 兩種呼叫方式。
 */
export async function buildTrackResponse(rawCode: string): Promise<Response> {
  const code = String(rawCode ?? "").trim();

  if (!code) {
    return Response.json(
      { ok: false, error: "請輸入案件追蹤碼，例如 EW-2027-0018。" },
      { status: 400 },
    );
  }

  const report = await findByTrackingCode(code);
  if (!report) {
    return Response.json(
      {
        ok: false,
        error: "查無此追蹤碼，請確認是否為送出通報後系統產生的 EW-2027-XXXX 格式。",
      },
      { status: 404 },
    );
  }

  const cnNum = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

  const timeline = [
    {
      key: "received",
      label: "通報已受理",
      done: true,
      at: report.createdAt,
      note: `受理編號 ${report.trackingCode}`,
    },
    {
      key: "dispatched",
      label: "監察小組排案",
      done: report.callLogs.length > 0 || report.status !== "pending",
      at: report.callLogs[0]?.calledAt ?? null,
      note: report.callLogs.length > 0 ? "已列入值班調度清單" : "值班人員審閱中",
    },
    {
      key: "called",
      label: "已致電選委會介入",
      done: report.callLogs.length > 0,
      at: report.callLogs[0]?.calledAt ?? null,
      note: report.callLogs[0]?.agency ?? "尚未致電",
    },
    {
      key: "resolved",
      label:
        report.status === "corrected"
          ? "現場已恢復逐張開票"
          : report.status === "refused"
            ? "選委會推諉／拒不改正（續行舉報）"
            : "處理結果回覆",
      done: report.status === "corrected" || report.status === "refused",
      at: report.status === "corrected" || report.status === "refused" ? report.updatedAt : null,
      note: REPORT_STATUS[report.status]?.hint ?? "",
    },
  ];

  return Response.json(
    {
      ok: true,
      report: {
        trackingCode: report.trackingCode,
        district: report.district,
        township: report.township,
        pollingNo: report.pollingNo,
        pollingPlace: report.pollingPlace,
        violations: report.violations,
        status: report.status,
        statusLabel: REPORT_STATUS[report.status]?.label ?? report.status,
        createdAt: report.createdAt,
        updatedAt: report.updatedAt,
        hasEvidence: report.hasEvidence,
        evidenceKind: report.evidenceKind,
        callLogs: report.callLogs.map((l, i) => ({
          calledAt: l.calledAt,
          agency: l.agency,
          contact: l.contact,
          reply: l.reply,
          outcome: l.outcome,
          outcomeLabel: REPORT_STATUS[l.outcome]?.label ?? l.outcome,
          index: cnNum[i] ?? String(i + 1),
        })),
      },
      timeline,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
