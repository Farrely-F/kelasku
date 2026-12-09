import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const ts = (name: string) => integer(name, { mode: "timestamp" });
const createdAt = () => ts("created_at").notNull().default(sql`(unixepoch())`);
const updatedAt = () => ts("updated_at").notNull().default(sql`(unixepoch())`);
const schoolId = () => text("school_id").notNull().references(() => schools.id);

export const schools = sqliteTable("schools", {
  id: id(),
  name: text("name").notNull(),
  createdAt: createdAt(),
});

// ───────── Auth (Better Auth: plugin username) ─────────
export const users = sqliteTable("users", {
  id: id(),
  schoolId: schoolId(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(), // sintetis: <username>@kelasku.local
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  username: text("username").unique(),
  displayUsername: text("display_username"),
  usernameChanged: integer("username_changed", { mode: "boolean" }).notNull().default(false),
  tourDone: integer("tour_done", { mode: "boolean" }).notNull().default(false),
  mustChangePassword: integer("must_change_password", { mode: "boolean" }).notNull().default(true),
  nis: text("nis"),
  nip: text("nip"),
  classroomId: text("classroom_id"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  balance: integer("balance").notNull().default(0),
  xp: integer("xp").notNull().default(0),
  streak: integer("streak").notNull().default(0),
  invalidReports: integer("invalid_reports").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = sqliteTable("sessions", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: ts("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const accounts = sqliteTable("accounts", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  password: text("password"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: ts("access_token_expires_at"),
  refreshTokenExpiresAt: ts("refresh_token_expires_at"),
  scope: text("scope"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const verifications = sqliteTable("verifications", {
  id: id(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ───────── RBAC ─────────
export const roles = sqliteTable("roles", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  isSystem: integer("is_system", { mode: "boolean" }).notNull().default(false),
});
export const permissions = sqliteTable("permissions", {
  id: id(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull(),
});
export const rolePermissions = sqliteTable("role_permissions", {
  roleId: text("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  permissionId: text("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }),
  scoped: integer("scoped", { mode: "boolean" }).notNull().default(false), // 🔸 hanya dalam scope
}, (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })]);
export const userRoles = sqliteTable("user_roles", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  roleId: text("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.roleId] })]);

// ───────── Master data ─────────
export const classrooms = sqliteTable("classrooms", {
  id: id(),
  schoolId: schoolId(),
  name: text("name").notNull(),
  grade: integer("grade").notNull(),
  homeroomTeacherId: text("homeroom_teacher_id"),
});
export const locations = sqliteTable("locations", {
  id: id(),
  schoolId: schoolId(),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("ruang"),
});
export const locationManagers = sqliteTable("location_managers", {
  locationId: text("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.locationId, t.userId] })]);
export const reportCategories = sqliteTable("report_categories", {
  id: id(),
  schoolId: schoolId(),
  name: text("name").notNull(),
  isOther: integer("is_other", { mode: "boolean" }).notNull().default(false),
});
export const terms = sqliteTable("terms", {
  id: id(),
  schoolId: schoolId(),
  name: text("name").notNull(),
  startDate: text("start_date").notNull(), // YYYY-MM-DD
  endDate: text("end_date").notNull(),
  schoolDays: text("school_days").notNull().default("1,2,3,4,5"), // 0=Min
});
export const holidays = sqliteTable("holidays", {
  id: id(),
  schoolId: schoolId(),
  date: text("date").notNull(), // tanggal mulai
  endDate: text("end_date"), // null = satu hari
  kind: text("kind", { enum: ["libur", "kegiatan"] }).notNull().default("libur"), // hanya "libur" memengaruhi hari sekolah
  name: text("name").notNull(),
});

// ───────── QR ─────────
export const qrCodes = sqliteTable("qr_codes", {
  id: id(),
  schoolId: schoolId(),
  code: text("code").notNull().unique(),
  targetType: text("target_type", { enum: ["location", "item_unit", "item_type"] }).notNull(),
  targetId: text("target_id").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  rotatedAt: ts("rotated_at"),
  createdAt: createdAt(),
});

// ───────── Laporan ─────────
export const reports = sqliteTable("reports", {
  id: id(),
  schoolId: schoolId(),
  locationId: text("location_id").notNull().references(() => locations.id),
  categoryId: text("category_id").notNull().references(() => reportCategories.id),
  reporterId: text("reporter_id").notNull().references(() => users.id),
  description: text("description").notNull().default(""),
  status: text("status", { enum: ["dilaporkan", "diproses", "selesai", "ditolak", "digabung"] }).notNull().default("dilaporkan"),
  duplicateOfId: text("duplicate_of_id"),
  isFirstReporter: integer("is_first_reporter", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("reports_status_idx").on(t.status), index("reports_location_idx").on(t.locationId)]);
export const reportUpdates = sqliteTable("report_updates", {
  id: id(),
  reportId: text("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  actorId: text("actor_id").references(() => users.id),
  status: text("status").notNull(),
  note: text("note").notNull().default(""),
  createdAt: createdAt(),
});
export const reportPhotos = sqliteTable("report_photos", {
  id: id(),
  reportId: text("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull(),
});
export const reportSupporters = sqliteTable("report_supporters", {
  reportId: text("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.reportId, t.userId] })]);

// ───────── Inventaris & pinjam ─────────
export const itemTypes = sqliteTable("item_types", {
  id: id(),
  schoolId: schoolId(),
  name: text("name").notNull(),
  mode: text("mode", { enum: ["unit", "bulk"] }).notNull(),
  locationId: text("location_id").references(() => locations.id),
  stock: integer("stock").notNull().default(0), // hanya bulk
  lowStockAt: integer("low_stock_at").notNull().default(1),
  requiresApproval: integer("requires_approval", { mode: "boolean" }).notNull().default(false),
  loanDays: integer("loan_days").notNull().default(0), // 0 = hari yang sama 15:00
});
export const itemUnits = sqliteTable("item_units", {
  id: id(),
  itemTypeId: text("item_type_id").notNull().references(() => itemTypes.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  status: text("status", { enum: ["tersedia", "dipinjam", "perbaikan", "hilang"] }).notNull().default("tersedia"),
});
export const loans = sqliteTable("loans", {
  id: id(),
  schoolId: schoolId(),
  userId: text("user_id").notNull().references(() => users.id),
  itemTypeId: text("item_type_id").notNull().references(() => itemTypes.id),
  unitId: text("unit_id").references(() => itemUnits.id),
  quantity: integer("quantity").notNull().default(1),
  status: text("status", { enum: ["diajukan", "dipinjam", "terlambat", "menunggu_cek", "selesai", "ditolak"] }).notNull(),
  dueAt: ts("due_at"),
  borrowedAt: ts("borrowed_at"),
  returnRequestedAt: ts("return_requested_at"),
  returnedAt: ts("returned_at"),
  condition: text("condition", { enum: ["baik", "rusak_ringan", "rusak_berat", "hilang"] }),
  note: text("note").notNull().default(""),
  remindedAt: ts("reminded_at"),
  lateDaysCharged: integer("late_days_charged").notNull().default(0),
  handledBy: text("handled_by"),
  createdAt: createdAt(),
}, (t) => [index("loans_user_idx").on(t.userId), index("loans_status_idx").on(t.status)]);

// ───────── Poin & koperasi ─────────
export const pointRules = sqliteTable("point_rules", {
  code: text("code").primaryKey(),
  label: text("label").notNull(),
  balance: integer("balance").notNull(),
  xp: integer("xp").notNull(),
  maxTotal: integer("max_total"), // mis. -10 untuk loan_late
});
export const pointLedger = sqliteTable("point_ledger", {
  id: id(),
  schoolId: schoolId(),
  userId: text("user_id").notNull().references(() => users.id),
  termId: text("term_id"),
  ruleCode: text("rule_code"),
  balanceDelta: integer("balance_delta").notNull(),
  xpDelta: integer("xp_delta").notNull(),
  sourceType: text("source_type").notNull(), // report|loan|assignment|redeem|manual|reversal
  sourceId: text("source_id"),
  actorId: text("actor_id"),
  reason: text("reason").notNull().default(""),
  reversesId: text("reverses_id"),
  createdAt: createdAt(),
}, (t) => [index("ledger_user_idx").on(t.userId)]);
export const assignments = sqliteTable("assignments", {
  id: id(),
  schoolId: schoolId(),
  classroomId: text("classroom_id").notNull().references(() => classrooms.id),
  teacherId: text("teacher_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  subject: text("subject").notNull(),
  dueAt: ts("due_at").notNull(),
  createdAt: createdAt(),
});
export const assignmentCompletions = sqliteTable("assignment_completions", {
  assignmentId: text("assignment_id").notNull().references(() => assignments.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id),
  ledgerId: text("ledger_id"),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.assignmentId, t.userId] })]);
export const storeItems = sqliteTable("store_items", {
  id: id(),
  schoolId: schoolId(),
  name: text("name").notNull(),
  price: integer("price").notNull(),
  stock: integer("stock").notNull().default(0),
  reserved: integer("reserved").notNull().default(0),
  weeklyLimit: integer("weekly_limit").notNull().default(1),
  lowStockAt: integer("low_stock_at").notNull().default(3),
});
export const redemptions = sqliteTable("redemptions", {
  id: id(),
  schoolId: schoolId(),
  userId: text("user_id").notNull().references(() => users.id),
  storeItemId: text("store_item_id").notNull().references(() => storeItems.id),
  price: integer("price").notNull(),
  code: text("code").notNull().unique(),
  status: text("status", { enum: ["aktif", "diambil", "dibatalkan", "kedaluwarsa"] }).notNull().default("aktif"),
  expiresAt: ts("expires_at").notNull(),
  createdAt: createdAt(),
});

// ───────── Badge, notifikasi, push, audit ─────────
export const badges = sqliteTable("badges", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  metric: text("metric").notNull(), // valid_reports|first_reports|streak|clean_returns|xp|class_star
  threshold: integer("threshold").notNull(),
});
export const userBadges = sqliteTable("user_badges", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  badgeId: text("badge_id").notNull().references(() => badges.id, { onDelete: "cascade" }),
  earnedAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.badgeId] })]);
export const notifications = sqliteTable("notifications", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  href: text("href"),
  readAt: ts("read_at"),
  createdAt: createdAt(),
}, (t) => [index("notif_user_idx").on(t.userId)]);
export const pushSubscriptions = sqliteTable("push_subscriptions", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
});
export const auditLogs = sqliteTable("audit_logs", {
  id: id(),
  schoolId: text("school_id"),
  actorId: text("actor_id"),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  meta: text("meta"),
  createdAt: createdAt(),
});
