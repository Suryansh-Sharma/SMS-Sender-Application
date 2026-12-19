import { settingRepo } from "../repositories/settingRepo.js";
import { telegramService } from "./telegramService.js";

const TOKEN_PATTERN = /^\d+:[A-Za-z0-9_-]{30,}$/;
const CHAT_ID_PATTERN = /^-?\d+$/;

// The token is only kept in the main process; never send it to the renderer.
const hideTelegramToken = (setting) => {
  const { telegramBotToken, ...rest } = setting;
  return { ...rest, telegramBotTokenSet: !!telegramBotToken };
};

export const settingService = {
  saveSetting: (payload) => {
    const {
      smsApiKey,
      senderId,
      smsUrl,
      orgName,
      orgPhone,
      orgEmail,
      orgAddress,
      dailySmsLimit,
      appVersion,
      settingsLastUpdatedBy,
    } = payload;

    if (!smsApiKey?.trim()) {
      throw new Error("SMS API Key is required.");
    }

    if (!senderId?.trim()) {
      throw new Error("Sender ID is required.");
    }

    if (!orgName?.trim()) {
      throw new Error("Organization name is required.");
    }

    if (orgEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orgEmail)) {
      throw new Error("Invalid organization email.");
    }

    if (orgPhone && !/^\d{10}$/.test(orgPhone)) {
      throw new Error("Organization phone must be 10 digits.");
    }

    if (dailySmsLimit && Number(dailySmsLimit) <= 0) {
      throw new Error("Daily SMS limit must be greater than 0.");
    }

    if (senderId && senderId.length > 15) {
      throw new Error("Sender ID is too long.");
    }
    return settingRepo.saveSettings({
      smsApiKey: smsApiKey.trim(),
      senderId: senderId.trim(),
      smsUrl: smsUrl.trim(),
      orgName: orgName.trim(),
      orgPhone: orgPhone?.trim() || null,
      orgEmail: orgEmail?.trim() || null,
      orgAddress: orgAddress?.trim() || null,
      dailySmsLimit: Number(dailySmsLimit) || 5000,
      appVersion: appVersion?.trim() || "1.0.0",
      settingsLastUpdatedBy: settingsLastUpdatedBy || "SYSTEM",
    });
  },

  saveTelegramSetting: ({
    botToken,
    chatId,
    enabled,
    dailySummaryEnabled,
    dailySummaryTime,
    updatedBy,
  }) => {
    const token = botToken?.trim() || null;
    const chat = chatId?.trim() || null;
    const summaryTime = dailySummaryTime?.trim() || "21:00";

    if (token && !TOKEN_PATTERN.test(token)) {
      throw new Error("Bot token looks invalid. Copy it again from @BotFather.");
    }
    if (chat && !CHAT_ID_PATTERN.test(chat)) {
      throw new Error("Chat ID must be a number (group IDs start with -).");
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(summaryTime)) {
      throw new Error("Daily summary time must be HH:MM.");
    }
    if (enabled || dailySummaryEnabled) {
      const hasToken = token || settingRepo.getSettings()?.telegramBotToken;
      if (!hasToken) throw new Error("Bot token is required to enable reports.");
      if (!chat) throw new Error("Chat ID is required to enable reports.");
    }

    settingRepo.saveTelegramSettings({
      botToken: token,
      chatId: chat,
      enabled: !!enabled,
      dailySummaryEnabled: !!dailySummaryEnabled,
      dailySummaryTime: summaryTime,
      updatedBy: updatedBy || "SYSTEM",
    });
  },

  markDailySummarySent: (day) => {
    settingRepo.markDailySummarySent(day);
  },

  // An empty token means "test with the saved one".
  testTelegram: async ({ botToken, chatId }) => {
    const token = botToken?.trim() || settingRepo.getSettings()?.telegramBotToken;
    const chat = chatId?.trim();
    if (!token) throw new Error("Enter the bot token first.");
    if (!chat) throw new Error("Enter the chat ID first.");
    if (!CHAT_ID_PATTERN.test(chat)) {
      throw new Error("Chat ID must be a number (group IDs start with -).");
    }
    await telegramService.testConnection(token, chat);
  },

  saveRetentionDays: (days) => {
    const allowed = [0, 30, 60, 90, 180, 365];
    const value = Number(days);
    if (!allowed.includes(value)) {
      throw new Error("Choose a retention period from the list.");
    }
    settingRepo.saveRetentionDays(value);
  },

  // For the renderer: same as getSetting, without the Telegram token.
  getSettingForUi: () => hideTelegramToken(settingService.getSetting()),

  getSetting: () => {
    const setting = settingRepo.getSettings();
    if (!setting) {
      throw new Error("Setting is not present");
    }
    return setting;
  },
};
