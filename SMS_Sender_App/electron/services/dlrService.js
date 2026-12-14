import { httpPost, withRetry } from "../utils/http.js";
import { settingService } from "./settingService.js";
import { deliveryDetailRepo } from "../repositories/deliveryDetailRepo.js";
import { messageHistoryRepo } from "../repositories/messageHistoryRepo.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// SpringEdge sends IST ("2026-12-12 18:27:11"); the DB stores UTC.
const istToUtc = (s) =>
  new Date(`${s.replace(" ", "T")}+05:30`)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");

const toRow = (r) => {
  const pending = /^\d+$/.test(String(r.UpdatedTime));
  return {
    recipient: String(r.Recipient).slice(-10),
    message_id: r.id ?? null,
    status: pending ? "PENDING" : r.status,
    updated_at: pending ? null : istToUtc(r.UpdatedTime),
  };
};

export const dlrService = {
  // Returns { total, delivered, pending, failed }
  refreshCampaign: async (campaignId, fallbackGroupId) => {
    const setting = settingService.getSetting();

    let groups = deliveryDetailRepo.getGroupIds(campaignId);
    if (groups.length === 0 && fallbackGroupId) {
      groups = [String(fallbackGroupId)];
    }

    for (const groupId of groups) {
      const body = await withRetry(() =>
        httpPost(`${setting.smsUrl}/api/status/group`, {
          apikey: setting.smsApiKey,
          messagegid: groupId,
          format: "json",
        }),
      );
      const parsed = JSON.parse(body);

      if (parsed.error) {
        throw new Error(parsed.error);
      }
      const records = Array.isArray(parsed) ? parsed : [parsed];
      deliveryDetailRepo.upsertStatuses(campaignId, records.map(toRow));
      await sleep(500);
    }
    const counts = deliveryDetailRepo.getCounts(campaignId);
    messageHistoryRepo.updateDelivery({
      campaign_id: campaignId,
      delivered_count: counts.delivered,
    });
    if (counts.pending === 0 && counts.total > 0)
      messageHistoryRepo.markDlrFinal(campaignId);
    return counts;
  },
};
