import { db } from "../db/db.js";

export const deliveryDetailRepo = {
  // rows:[{recipient,group_id,message_id,status}]
  saveBatch: (campaignId, rows) => {
    const stmt = db.prepare(`INSERT INTO delivery_detail
            (campaign_id, recipient, group_id, message_id, status)
            VALUES(@campaignId, @recipient, @group_id, @message_id, @status)`);
    const insertAll = db.transaction((list) => {
      for (const r of list) {
        stmt.run({ campaignId: campaignId, ...r });
      }
    });

    insertAll(rows);
  },

  // records:[{recipient, message_id, status, updated_at}]
  upsertStatuses: (campaignId, records) => {
    const stmt =
      db.prepare(`INSERT INTO delivery_detail (campaign_id,recipient, message_id, status, updated_at)
        VALUES(@campaignId, @recipient, @message_id, @status, @updated_at )
        ON CONFLICT(campaign_id, recipient) DO UPDATE SET
        status = excluded.status,
        updated_at = excluded.updated_at,
        message_id = COALESCE(excluded.message_id, message_id)`);
    const insertAll = db.transaction((list) => {
      for (const r of list) {
        stmt.run({ campaignId: campaignId, ...r });
      }
    });

    insertAll(records);
  },

  getByCampaign: (campaignId) => {
    return db
      .prepare(
        `SELECT recipient, group_id, message_id, status, updated_at
        FROM delivery_detail WHERE campaign_id = ? ORDER BY recipient`,
      )
      .all(campaignId);
  },

  getGroupIds: (campaignId) => {
    return db
      .prepare(
        `SELECT DISTINCT group_id FROM delivery_detail
        WHERE campaign_id = ? AND group_id IS NOT NULL`,
      )
      .all(campaignId)
      .map((r) => r.group_id);
  },

  getCounts: (campaignId) => {
    const row = db
      .prepare(
        `SELECT COUNT(*) AS total,
        SUM(CASE WHEN status = 'DELIVRD' THEN 1 ELSE 0 END) AS delivered,
        SUM(CASE WHEN status IN ('PENDING', 'AWAITED-DLR') THEN 1 ELSE 0 END) AS pending
        FROM delivery_detail
        WHERE campaign_id = ?`,
      )
      .get(campaignId);

    const total = row.total;
    const delivered = row.delivered ?? 0;
    const pending = row.pending ?? 0;
    return { total, delivered, pending, failed: total - delivered - pending };
  },
};
