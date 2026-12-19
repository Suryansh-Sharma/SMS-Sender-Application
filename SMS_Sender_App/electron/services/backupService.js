import fs from "fs";
import path from "path";
import { app } from "electron";
import { db, dbPath } from "../db/db.js";

const KEEP = 7;
const APP_BACKUP_RE = /^app_\d{4}-\d{2}-\d{2}\.db$/;

const todayIst = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" }); // "2026-12-15"

export const getBackupDir = () => path.join(app.getPath("userData"), "backups");

export async function runDailyBackup() {
  const dir = getBackupDir();
  fs.mkdirSync(dir, { recursive: true });

  const file = path.join(dir, `app_${todayIst()}.db`);
  if (fs.existsSync(file)) return; // already backed up today

  await db.backup(file);

  const backups = fs
    .readdirSync(dir)
    .filter((name) => APP_BACKUP_RE.test(name))
    .sort()
    .reverse(); // newest first (YYYY-MM-DD sorts as text)

  let removed = 0;
  for (const name of backups.slice(KEEP)) {
    fs.unlinkSync(path.join(dir, name));
    removed += 1;
  }

  console.log(
    `Daily backup created: ${path.basename(file)}` +
      (removed > 0 ? ` (removed ${removed} old)` : ""),
  );
}

/** Online backup to an arbitrary path (safe while the app is running). */
export async function backupTo(filePath) {
  await db.backup(filePath);
}

/**
 * Replace app.db with a chosen backup, clear WAL sidecars, then restart.
 * Caller must have closed any pending work; this closes the DB connection.
 */
export function restoreFrom(filePath) {
  db.close();
  fs.copyFileSync(filePath, dbPath);
  for (const suffix of ["-wal", "-shm"]) {
    const side = dbPath + suffix;
    if (fs.existsSync(side)) fs.unlinkSync(side);
  }
  app.relaunch();
  app.exit(0);
}
