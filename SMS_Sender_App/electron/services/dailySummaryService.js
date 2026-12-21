import { settingService } from "./settingService.js";
import { telegramService } from "./telegramService.js";

const localDate = (d) => d.toLocaleDateString("en-CA"); // "2026-12-08"
const localHHMM = (d) => d.toTimeString().slice(0, 5); // "21:05"

export async function checkDailySummary() {
  let setting;
  try {
    setting = settingService.getSetting();
  } catch {
    return;
  }
  if (
    !setting.telegramDailySummaryEnabled ||
    !setting.telegramBotToken ||
    !setting.telegramChatId
  ) {
    return;
  }
  const now = new Date();
  const summaryTime = setting.telegramDailySummaryTime || "21:00";
  const dueDay =
    localHHMM(now) >= summaryTime
      ? localDate(now)
      : localDate(new Date(Date.now() - 86_400_000));
  if (setting.telegramLastDailySummaryOn >= dueDay) {
    return;
  }
  const sent = await telegramService.sendDailySummary(setting, dueDay);
  if (sent) {
    settingService.markDailySummarySent(dueDay);
  }
}
