import { sql } from "drizzle-orm";
import { index, integer, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";

/**
 * 民眾／監票志工的即時通報案件（一筆 = 一個投開票所的一則通報）
 * evidence_* 以 bytea 內嵌存放現場影像，避免任何需終端機設定的外部儲存空間。
 */
export const reports = pgTable(
  "reports",
  {
    id: serial("id").primaryKey(),
    trackingCode: varchar("tracking_code", { length: 24 }).notNull().unique().default(""),
    district: varchar("district", { length: 40 }).notNull(),
    township: varchar("township", { length: 60 }),
    pollingNo: varchar("polling_no", { length: 8 }).notNull(),
    pollingPlace: varchar("polling_place", { length: 200 }),
    violations: text("violations").array().notNull().default(sql`'{}'`),
    detail: text("detail"),
    reporterName: varchar("reporter_name", { length: 60 }),
    signName: varchar("sign_name", { length: 60 }),
    status: varchar("status", { length: 24 }).notNull().default("pending"),
    evidenceKind: varchar("evidence_kind", { length: 16 }),
    evidenceMime: varchar("evidence_mime", { length: 80 }),
    evidenceName: varchar("evidence_name", { length: 200 }),
    evidenceSize: integer("evidence_size"),
    evidenceData: text("evidence_data"),
    firstResponseAt: timestamp("first_response_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("reports_spot_idx").on(table.district, table.pollingNo)],
);

/** 監察小組致電選委會的通話紀錄存證 */
export const callLogs = pgTable(
  "call_logs",
  {
    id: serial("id").primaryKey(),
    reportId: integer("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    calledAt: timestamp("called_at", { withTimezone: true }).notNull().defaultNow(),
    agency: varchar("agency", { length: 120 }).notNull(),
    contact: varchar("contact", { length: 120 }),
    reply: text("reply").notNull(),
    outcome: varchar("outcome", { length: 24 }).notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("call_logs_report_idx").on(table.reportId)],
);

export type Report = typeof reports.$inferSelect;
export type CallLog = typeof callLogs.$inferSelect;
