import { double, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  teamRole: varchar("teamRole", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const forecastRuns = mysqlTable("forecast_runs", {
  id: int("id").autoincrement().primaryKey(),
  reservoirId: varchar("reservoirId", { length: 32 }).notNull(),
  modelSpec: varchar("modelSpec", { length: 64 }).notNull(),
  horizon: int("horizon").notNull().default(12),
  rmse: double("rmse"),
  mae: double("mae"),
  mape: double("mape"),
  droughtScore: double("droughtScore"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ForecastRun = typeof forecastRuns.$inferSelect;
export type InsertForecastRun = typeof forecastRuns.$inferInsert;

export const scenarios = mysqlTable("scenarios", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  reservoirId: varchar("reservoirId", { length: 32 }).notNull(),
  rainfallShock: double("rainfallShock").notNull().default(0),
  snowpackShock: double("snowpackShock").notNull().default(0),
  soilShock: double("soilShock").notNull().default(0),
  resultInflowChange: double("resultInflowChange"),
  droughtScore: double("droughtScore"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Scenario = typeof scenarios.$inferSelect;
export type InsertScenario = typeof scenarios.$inferInsert;

export const alerts = mysqlTable("alerts", {
  id: int("id").autoincrement().primaryKey(),
  reservoirId: varchar("reservoirId", { length: 32 }).notNull(),
  metric: varchar("metric", { length: 64 }).notNull(),
  threshold: double("threshold").notNull(),
  condition: varchar("condition", { length: 16 }).notNull().default("above"),
  channel: varchar("channel", { length: 32 }).notNull().default("dashboard"),
  active: int("active").notNull().default(1),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = typeof alerts.$inferInsert;
