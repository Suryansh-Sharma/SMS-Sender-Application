import fs from "fs";
import path from "path";
import { db } from "../db/db.js";
import { toCsv } from "../utils/csv.js";
import { getBackupDir } from "./backupService.js";
import { settingService } from "./settingService.js";

const todayIst = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });

const deleteOld = db.transaction((campaignIds) => {
  const deleteDetails = db.prepare(
    `DELETE FROM delivery_detail WHERE campaign_id = ?`,
  );
  const deleteCampaign = db.prepare(
    `DELETE FROM message_history WHERE campaign_id = ? AND status != 'SENDING'`,
  );
  let deleted = 0;
  for (const campaignId of campaignIds) {
    deleteDetails.run(campaignId);
    deleted += deleteCampaign.run(campaignId).changes;
  }
  return deleted;
});

export async function runCleanup() {
  let setting;
  try {
    setting = settingService.getSetting();
  } catch {
    return { deleted: 0, backupPath: null };
  }

  const days = Number(setting.dataRetentionDays);
  if (!days) return { deleted: 0, backupPath: null };

  const campaigns = db
    .prepare(
      `SELECT campaign_id, category, message, total_recipients, delivered_count,
              failed_count, status, sent_by, sent_on
       FROM message_history
       WHERE status != 'SENDING'
         AND sent_on < datetime('now', ?)`,
    )
    .all(`-${days} days`);

  if (campaigns.length === 0) return { deleted: 0, backupPath: null };

  const ids = campaigns.map((c) => c.campaign_id);
  const details = db
    .prepare(
      `SELECT campaign_id, recipient, message_id, status, updated_at, group_id
       FROM delivery_detail
       WHERE campaign_id IN (${ids.map(() => "?").join(",")})`,
    )
    .all(...ids);

  const dir = getBackupDir();
  fs.mkdirSync(dir, { recursive: true });
  const backupPath = path.join(dir, `cleanup_${todayIst()}.csv`);

  const campaignCsv = toCsv(
    [
      "Campaign ID",
      "Category",
      "Message",
      "Recipients",
      "Delivered",
      "Failed",
      "Status",
      "Sent By",
      "Sent On",
    ],
    campaigns.map((c) => [
      c.campaign_id,
      c.category,
      c.message,
      c.total_recipients,
      c.delivered_count ?? 0,
      c.failed_count ?? 0,
      c.status,
      c.sent_by,
      c.sent_on,
    ]),
  );
  const detailCsv = toCsv(
    ["Campaign ID", "Recipient", "Message ID", "Status", "Updated At", "Group ID"],
    details.map((d) => [
      d.campaign_id,
      d.recipient,
      d.message_id,
      d.status,
      d.updated_at,
      d.group_id,
    ]),
  );

  // Backup first. A failed write must not delete anything.
  fs.writeFileSync(
    backupPath,
    `${campaignCsv}\r\n\r\nDelivery detail\r\n${detailCsv}`,
    "utf8",
  );

  const deleted = deleteOld(ids);
  console.log(`[Cleanup] deleted ${deleted} campaign(s), backup ${backupPath}`);
  return { deleted, backupPath };
}
