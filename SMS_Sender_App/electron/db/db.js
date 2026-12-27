import Database from "better-sqlite3";
import { app } from "electron";
import path from "path";

export const dbPath = path.join(app.getPath("userData"), "app.db");
export const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

console.log("DB Path:", dbPath);

const addColumn = (table, definition) => {
  try {
    db.prepare(`ALTER TABLE ${table} ADD COLUMN ${definition}`).run();
  } catch (error) {
    if (!String(error.message).includes("duplicate column")) throw error;
  }
};

db.prepare(
  `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    password TEXT,
    role TEXT DEFAULT 'USER',
    is_active INTEGER DEFAULT 1,
    change_password INTEGER DEFAULT 1,
    joined_on DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`,
).run();

db.prepare(
  `
CREATE TABLE IF NOT EXISTS message_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id TEXT NOT NULL,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  total_recipients INTEGER NOT NULL,
  total_token_used INTEGER DEFAULT 0,
  failed_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'SENT',
  springedge_group_id TEXT,
  sent_on DATETIME DEFAULT CURRENT_TIMESTAMP,
  sent_by TEXT
);`,
).run();

// New Table Delivery Detail.
db.prepare(
  `
  CREATE TABLE IF NOT EXISTS delivery_detail (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id TEXT NOT NULL,
  recipient   TEXT NOT NULL,
  message_id  TEXT,
  status      TEXT DEFAULT 'PENDING',
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
)`,
).run();

db.prepare(
  `
CREATE TABLE IF NOT EXISTS app_setting(
  id            INTEGER PRIMARY KEY CHECK (id = 1),
  smsApiKey     TEXT,
  senderId      TEXT,
  smsUrl        TEXT,
  orgName       TEXT,
  orgPhone      TEXT,
  orgEmail      TEXT,
  orgAddress    TEXT,
  dailySmsLimit INTEGER DEFAULT 5000,
  appVersion    TEXT,
  appInstalledOn DATETIME DEFAULT CURRENT_TIMESTAMP,
  settingsLastUpdatedOn DATETIME,
  settingsLastUpdatedBy TEXT
)

  `,
).run();

// Create New Indexes.
db.prepare(
  `
  CREATE INDEX IF NOT EXISTS idx_delivery_campaign ON delivery_detail(campaign_id)
`,
).run();

db.prepare(
  `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_recipient ON delivery_detail(campaign_id, recipient)`,
).run();

db.prepare(
  `
  CREATE TABLE IF NOT EXISTS sms_templates (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    variables TEXT
  )`,
).run();

// Migrations (safe to re-run).
addColumn("message_history", "delivered_count INTEGER DEFAULT 0");
addColumn("message_history", "dlr_final INTEGER DEFAULT 0");
addColumn("app_setting", "telegramBotToken TEXT");
addColumn("app_setting", "telegramChatId TEXT");
addColumn("app_setting", "telegramEnabled INTEGER DEFAULT 0");
addColumn("app_setting", "telegramDailySummaryEnabled INTEGER DEFAULT 0");
addColumn("app_setting", "telegramDailySummaryTime TEXT DEFAULT '21:00'");
addColumn("app_setting", "telegramLastDailySummaryOn TEXT");
addColumn("app_setting", "dataRetentionDays INTEGER DEFAULT 90");
addColumn("delivery_detail", "group_id TEXT");
