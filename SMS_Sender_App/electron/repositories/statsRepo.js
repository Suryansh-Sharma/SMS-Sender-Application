import { db } from "../db/db.js";

export const statsRepo = {
  getDashboardOverview: async () => {
    const totalMessageSent = db
      .prepare(
        `
      SELECT COUNT(*) as total
      FROM message_history
    `,
      )
      .get();

    const totalSmsSent = db
      .prepare(
        `
      SELECT
        SUM(total_recipients) as total
      FROM message_history
    `,
      )
      .get();

    const smsSentToday = db
      .prepare(
        `
      SELECT
        SUM(total_recipients) as total
      FROM message_history
      WHERE DATE(sent_on) = DATE('now')
    `,
      )
      .get();

    const failedSms = db
      .prepare(
        `
      SELECT
        SUM(failed_count) as total
      FROM message_history
    `,
      )
      .get();

    return {
      totalCampaigns: totalMessageSent.total || 0,

      totalSmsSent: totalSmsSent.total || 0,

      smsSentToday: smsSentToday.total || 0,

      failedSms: failedSms.total || 0,
    };
  },
  getRecentMessages: () => {
    return db
      .prepare(
        `
      SELECT
        id,
        category,
        message,
        total_recipients,
        failed_count,
        status,
        sent_on,
        sent_by
      FROM message_history
      ORDER BY sent_on DESC
      LIMIT 5
    `,
      )
      .all();
  },
  getMostActiveUsers: () => {
    return db
      .prepare(
        `
        SELECT
          sent_by,
          COUNT(*) as campaigns,
          SUM(total_recipients) as total_sms
        FROM message_history
        GROUP BY sent_by
        ORDER BY total_sms DESC
      `,
      )
      .all();
  },
  getMonthlyUserActivity: () => {
    return db
      .prepare(
        `
        SELECT
          strftime('%Y-%m', sent_on) as month,
          sent_by,
          COUNT(*) as total
        FROM message_history
        GROUP BY month, sent_by
        ORDER BY month
      `,
      )
      .all();
  },
  getMonthlyTopicTrends: () => {
    return db
      .prepare(
        `
        SELECT
          strftime('%Y-%m', sent_on) as month,
          category,
          COUNT(*) as total
        FROM message_history
        GROUP BY month, category
        ORDER BY month
      `,
      )
      .all();
  },
  getWeeklyTopicTrends: () => {
    return db
      .prepare(
        `
        SELECT
          strftime('%w', sent_on) as weekday,
          category,
          COUNT(*) as total
        FROM message_history
        GROUP BY weekday, category
        ORDER BY weekday
      `,
      )
      .all();
  },
  getTopicFrequency: () => {
    return db
      .prepare(
        `
        SELECT
          category,
          COUNT(*) as total
        FROM message_history
        GROUP BY category
        ORDER BY total DESC
      `,
      )
      .all();
  },
  getDailyUsage: () => {
    return db
      .prepare(
        `
        SELECT
          DATE(sent_on) as date,
          SUM(total_recipients) as total
        FROM message_history
        GROUP BY DATE(sent_on)
        ORDER BY date
      `,
      )
      .all();
  },
  getMonthlyUsage: () => {
    return db
      .prepare(
        `
        SELECT
          strftime('%Y-%m', sent_on) as month,
          SUM(total_recipients) as total
        FROM message_history
        GROUP BY month
        ORDER BY month
      `,
      )
      .all();
  },
  getPeakUsageDays: () => {
    return db
      .prepare(
        `
        SELECT
          strftime('%w', sent_on) as weekday,
          SUM(total_recipients) as total
        FROM message_history
        GROUP BY weekday
        ORDER BY total DESC
      `,
      )
      .all();
  },

  getDeliveryRate: (days) => {
    const detail = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN d.status = 'DELIVRD' THEN 1 ELSE 0 END) AS delivered
        FROM delivery_detail d
        JOIN message_history m ON m.campaign_id = d.campaign_id
        WHERE m.sent_on >= datetime('now', ?)
      `,
      )
      .get(`-${days} days`);

    if (detail.total > 0) {
      const delivered = detail.delivered ?? 0;
      return {
        delivered,
        total: detail.total,
        rate: Math.round((delivered / detail.total) * 1000) / 10,
      };
    }

    const legacy = db
      .prepare(
        `
        SELECT
          COALESCE(SUM(total_recipients), 0) AS total,
          COALESCE(SUM(failed_count), 0) AS failed
        FROM message_history
        WHERE sent_on >= datetime('now', ?)
      `,
      )
      .get(`-${days} days`);
    const delivered = Math.max(0, legacy.total - legacy.failed);
    return {
      delivered,
      total: legacy.total,
      rate: legacy.total ? Math.round((delivered / legacy.total) * 1000) / 10 : 0,
    };
  },

  getDeliveryOverview: () => {
    // Campaigns with per-recipient rows use those. Older campaigns fall back
    // to the send totals stored on message_history.
    const row = db
      .prepare(
        `
        SELECT
          COALESCE(SUM(
            CASE WHEN detail_count > 0 THEN delivered ELSE total_recipients - failed_count END
          ), 0) AS successSms,
          COALESCE(SUM(
            CASE WHEN detail_count > 0 THEN failed ELSE failed_count END
          ), 0) AS failedSms,
          COALESCE(SUM(total_recipients), 0) AS totalSms
        FROM (
          SELECT
            m.total_recipients,
            m.failed_count,
            (SELECT COUNT(*) FROM delivery_detail d WHERE d.campaign_id = m.campaign_id) AS detail_count,
            (SELECT COUNT(*) FROM delivery_detail d WHERE d.campaign_id = m.campaign_id AND d.status = 'DELIVRD') AS delivered,
            (SELECT COUNT(*) FROM delivery_detail d
              WHERE d.campaign_id = m.campaign_id
                AND d.status NOT IN ('DELIVRD', 'PENDING', 'AWAITED-DLR')) AS failed
          FROM message_history m
        )
      `,
      )
      .get();

    return {
      totalSms: row.totalSms || 0,
      failedSms: row.failedSms || 0,
      successSms: row.successSms || 0,
    };
  },
  getFailureTrend: () => {
    return db
      .prepare(
        `
        SELECT date, SUM(failed) AS failed
        FROM (
          SELECT
            DATE(m.sent_on) AS date,
            CASE
              WHEN EXISTS (SELECT 1 FROM delivery_detail d WHERE d.campaign_id = m.campaign_id)
              THEN (
                SELECT COUNT(*) FROM delivery_detail d
                WHERE d.campaign_id = m.campaign_id
                  AND d.status NOT IN ('DELIVRD', 'PENDING', 'AWAITED-DLR')
              )
              ELSE m.failed_count
            END AS failed
          FROM message_history m
        )
        GROUP BY date
        ORDER BY date
      `,
      )
      .all();
  },
  getTopCommunicationCategory: () => {
    return db
      .prepare(
        `
      SELECT
        category,
        COUNT(*) as total
      FROM message_history
      GROUP BY category
      ORDER BY total DESC
      LIMIT 1
    `,
      )
      .get();
  },

  // day is YYYY-MM-DD in local time. sent_on is stored in UTC.
  getDailySummary: (day) => {
    const totals = db
      .prepare(
        `
        SELECT
          COUNT(*) AS campaigns,
          COALESCE(SUM(total_recipients), 0) AS recipients,
          COALESCE(SUM(delivered_count), 0) AS delivered,
          COALESCE(SUM(failed_count), 0) AS failed
        FROM message_history
        WHERE date(sent_on, 'localtime') = ?
      `,
      )
      .get(day);

    const byUser = db
      .prepare(
        `
        SELECT
          COALESCE(sent_by, 'Unknown') AS sentBy,
          COUNT(*) AS campaigns,
          COALESCE(SUM(total_recipients), 0) AS recipients
        FROM message_history
        WHERE date(sent_on, 'localtime') = ?
        GROUP BY sent_by
        ORDER BY recipients DESC
      `,
      )
      .all(day);

    const campaigns = db
      .prepare(
        `
        SELECT campaign_id, category, total_recipients, delivered_count,
               failed_count, status, sent_by, sent_on
        FROM message_history
        WHERE date(sent_on, 'localtime') = ?
        ORDER BY sent_on
      `,
      )
      .all(day);

    return { ...totals, byUser, campaignRows: campaigns };
  },
};
