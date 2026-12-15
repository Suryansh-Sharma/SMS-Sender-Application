import { messageHistoryRepo } from "../repositories/messageHistoryRepo.js";
import { settingService } from "./settingService.js";
import { dlrService } from "./dlrService.js";
import { telegramService } from "./telegramService.js";

const CATCHUP_DAYS = 7;
const DELAY_MS = 1000; // space out SpringEdge requests

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const telegramReady = (s) =>
  !!(s.telegramEnabled && s.telegramBotToken && s.telegramChatId);

/**
 * On app start, refresh delivery reports for recent campaigns that are not
 * final yet. Sends one Telegram update per campaign, only when its delivered
 * count changed, so restarting the app doesn't spam the chat.
 */
export async function runDlrCatchup() {
  let setting;
  try {
    setting = settingService.getSetting();
  } catch {
    return; // fresh install: no settings yet
  }
  if (!setting.smsApiKey || !setting.smsUrl) return;

  const campaigns = messageHistoryRepo.getPendingDlrCampaigns(CATCHUP_DAYS);
  if (campaigns.length === 0) return;

  console.log(`[DLR catch-up] ${campaigns.length} campaign(s) to refresh`);
  let done = 0;

  for (const c of campaigns) {
    try {
      const before = c.delivered_count ?? 0;
      const counts = await dlrService.refreshCampaign(
        c.campaign_id,
        c.springedge_group_id,
      );

      if (telegramReady(setting) && counts.delivered !== before) {
        try {
          await telegramService.sendDeliveryUpdate(setting, c, counts);
        } catch (err) {
          console.error(`[DLR catch-up] Telegram ${c.campaign_id}:`, err.message);
        }
      }
    } catch (err) {
      console.error(`[DLR catch-up] ${c.campaign_id}:`, err.message); // keep going
    }

    done++;
    console.log(`[DLR catch-up] ${done}/${campaigns.length} done`);
    if (done < campaigns.length) await sleep(DELAY_MS);
  }
}
