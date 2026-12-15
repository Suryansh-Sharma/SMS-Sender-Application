import { db } from "../db/db.js";
const allowedSortFields = [
  "sent_on",
  "failed_count",
  "total_recipients",
  "category",
];
export const messageHistoryRepo = {
  save: ({
    campaign_id,
    category,
    message,
    total_recipients,
    total_token_used,
    failed_count,
    status,
    springedge_group_id,
    sent_by,
  }) => {
    return db
      .prepare(
        `
      INSERT INTO message_history
        (campaign_id, category, message, total_recipients, total_token_used, failed_count, status, springedge_group_id, sent_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      )
      .run(
        campaign_id,
        category,
        message,
        total_recipients,
        total_token_used,
        failed_count,
        status,
        springedge_group_id ?? null,
        sent_by ?? null,
      );
  },

  getTodaySentCount: () => {
    return db
      .prepare(
        `SELECT COALESCE(SUM(total_recipients), 0) as total
       FROM message_history
       WHERE date(sent_on, 'localtime') = date('now', 'localtime')`,
      )
      .get().total;
  },

  updateDelivery: ({ campaign_id, delivered_count }) => {
    return db
      .prepare(
        `UPDATE message_history SET delivered_count = ? WHERE campaign_id = ?`,
      )
      .run(delivered_count, campaign_id);
  },

  getPaginated: ({
    page = 1,
    limit = 10,
    sortBy = "sent_on",
    sortOrder = "DESC",
  }) => {
    const offset = (page - 1) * limit;

    // Validate Sort Field.
    if (!allowedSortFields.includes(sortBy)) {
      sortBy = "sent_on";
    }

    // Validate Sort Order.
    sortOrder = sortOrder.toUpperCase() === "ASC" ? "ASC" : "DESC";

    // Fetch Data.
    const query = `
      SELECT m.*,
        (SELECT COUNT(*) FROM delivery_detail d
          WHERE d.campaign_id = m.campaign_id) AS detail_count,
        (SELECT COUNT(*) FROM delivery_detail d
          WHERE d.campaign_id = m.campaign_id
            AND d.status IN ('PENDING', 'AWAITED-DLR')) AS pending_count
      FROM message_history m
      ORDER BY m.${sortBy} ${sortOrder}
      LIMIT ? OFFSET ?
    `;
    const data = db.prepare(query).all(limit, offset);

    // Total Count.
    const total = db
      .prepare(`SELECT COUNT(*) as count FROM message_history`)
      .get().count;

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  createSending: ({
    campaign_id,
    category,
    message,
    total_recipients,
    sent_by,
  }) => {
    return db
      .prepare(
        `INSERT INTO message_history
        (campaign_id, category, message, total_recipients, status, sent_by)
        VALUES (?, ?, ?, ?, 'SENDING', ?)`,
      )
      .run(campaign_id, category, message, total_recipients, sent_by ?? null);
  },

  finishSending: (
    campaignId,
    { total_token_used, failed_count, status, springedge_group_id },
  ) => {
    const res = db
      .prepare(
        `UPDATE message_history
        SET total_token_used = ?, failed_count = ?, status = ?, springedge_group_id = ?
        WHERE campaign_id = ?`,
      )
      .run(
        total_token_used,
        failed_count,
        status,
        springedge_group_id ?? null,
        campaignId,
      );
    if (res.changes === 0) {
      console.warn("[finishSending] no row updated for", campaignId);
    }
    return res;
  },

  markInterrupted: () => {
    return db
      .prepare(
        `UPDATE message_history SET status = 'INTERRUPTED' WHERE status = 'SENDING'`,
      )
      .run().changes;
  },

  markDlrFinal: (campaignId) => {
    return db
      .prepare(`UPDATE message_history SET dlr_final = 1 WHERE campaign_id = ?`)
      .run(campaignId);
  },

  getPendingDlrCampaigns: (days) => {
    return db
      .prepare(
        `SELECT * FROM message_history
    WHERE dlr_final = 0
  AND status != 'SENDING'
  AND sent_on >= datetime('now', ?)
  AND (
    springedge_group_id IS NOT NULL
    OR EXISTS (SELECT 1 FROM delivery_detail d
               WHERE d.campaign_id = message_history.campaign_id
                 AND d.group_id IS NOT NULL)
  )
    ORDER BY sent_on`,
      )
      .all(`-${days} days`);
  },

  getAllWithCounts: () => {
    return db
      .prepare(
        `SELECT m.*,
        (SELECT COUNT(*) FROM delivery_detail d
          WHERE d.campaign_id = m.campaign_id) AS detail_count,
        (SELECT COUNT(*) FROM delivery_detail d
          WHERE d.campaign_id = m.campaign_id
            AND d.status IN ('PENDING', 'AWAITED-DLR')) AS pending_count
      FROM message_history m
      ORDER BY m.sent_on DESC`,
      )
      .all();
  },
};
