import type { ReportStatus } from "./constants";

export interface CallLogDTO {
  id: number;
  reportId: number;
  calledAt: string;
  agency: string;
  contact: string | null;
  reply: string;
  outcome: ReportStatus;
}

export interface ReportDTO {
  id: number;
  trackingCode: string;
  district: string;
  township: string | null;
  pollingNo: string;
  pollingPlace: string | null;
  violations: string[];
  detail: string | null;
  reporterName: string | null;
  signName: string | null;
  status: ReportStatus;
  evidenceKind: string | null;
  evidenceMime: string | null;
  evidenceName: string | null;
  evidenceSize: number | null;
  hasEvidence: boolean;
  firstResponseAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** 同一縣市＋同一投開票所的累計通報數 */
  spotCount: number;
  hot: boolean;
  callLogs: CallLogDTO[];
  /** 值班接單反應時間（分鐘） */
  responseMin: number | null;
}

export interface SummaryEntry {
  district: string;
  count: number;
  hot: boolean;
}

export interface PublicSummary {
  ok: boolean;
  total: number;
  pending: number;
  entries: SummaryEntry[];
  golden: boolean;
  updatedAt: string;
}

export interface HotSpot {
  district: string;
  pollingNo: string;
  count: number;
  labels: string[];
}

export interface Stats {
  total: number;
  pending: number;
  called: number;
  corrected: number;
  refused: number;
  hotReports: number;
  hotSpots: number;
  withVideo: number;
  withImage: number;
  withoutEvidence: number;
  evidenceRate: number;
  avgResponseMin: number | null;
  interventionCount: number;
  correctionRate: number | null;
  byDistrict: { district: string; count: number }[];
  byViolation: { id: string; label: string; count: number }[];
  byHour: { hour: number; count: number }[];
  topSpots: HotSpot[];
}

export interface AdminPayload {
  ok: true;
  stats: Stats;
  reports: ReportDTO[];
  generatedAt: string;
}
