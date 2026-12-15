import { messageHistoryRepo } from "../repositories/messageHistoryRepo.js";
import { deliveryDetailRepo } from "../repositories/deliveryDetailRepo.js";
import { toCsv } from "../utils/csv.js";

const toIst = (utc) =>
  utc
    ? new Date(`${utc.replace(" ", "T")}Z`).toLocaleString("sv-SE", {
        timeZone: "Asia/Kolkata",
      })
    : "";

export const reportService = {
  buildAllCampaignsCsv: () => {
    const headers = [
      "Campaign ID",
      "Category",
      "Message",
      "Total Recipients",
      "Delivered",
      "Failed",
      "Pending",
      "Status",
      "Sent By",
      "Sent On",
    ];

    const rows = messageHistoryRepo.getAllWithCounts().map((c) => {
      const hasDetail = c.detail_count > 0;

      const failed = hasDetail
        ? c.detail_count - c.delivered_count - c.pending_count
        : c.failed_count;

      const pending = hasDetail ? c.pending_count : "";

      return [
        c.campaign_id,
        c.category,
        c.message.slice(0, 100),
        c.total_recipients,
        c.delivered_count,
        failed,
        pending,
        c.status,
        c.sent_by,
        toIst(c.sent_on),
      ];
    });

    return toCsv(headers, rows);
  },

  buildCampaignDetailCsv: (campaignId) => {
    const headers = ["Recipient", "Message ID", "Status", "Updated At"];

    const rows = deliveryDetailRepo
      .getByCampaign(campaignId)
      .map((d) => [d.recipient, d.message_id, d.status, toIst(d.updated_at)]);

    return toCsv(headers, rows);
  },
};
