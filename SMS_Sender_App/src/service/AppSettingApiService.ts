import type {
  AppSettingApiResponse,
  AppSettingPayload,
  TelegramChat,
  TelegramSettingPayload,
  TelegramTestPayload,
  ValidatedSettingResponse,
} from "../types/appSetting";

export const AppSettingApiService = {
  saveSettings: async (payload: AppSettingPayload) => {
    const res = await window.api.saveApplicationSetting(payload);

    if (!res.success) {
      throw new Error(res.message || "Unable to save settings.");
    }

    return res.data;
  },
  saveTelegramSetting: async (payload: TelegramSettingPayload) => {
    const res = await window.api.saveTelegramSetting(payload);
    if (!res.success) {
      throw new Error(res.message || "Unable to save Telegram settings.");
    }
  },
  testTelegramConnection: async (payload: TelegramTestPayload) => {
    const res = await window.api.testTelegramConnection(payload);
    if (!res.success) {
      throw new Error(res.message || "Telegram test failed.");
    }
  },
  findTelegramChats: async (botToken?: string): Promise<TelegramChat[]> => {
    const res = await window.api.findTelegramChats({ botToken });
    if (!res.success) {
      throw new Error(res.message || "Could not find a chat ID.");
    }
    return res.data ?? [];
  },
  openTelegramChatIdPage: async (botToken?: string) => {
    const res = await window.api.openTelegramChatIdPage({ botToken });
    if (!res.success) {
      throw new Error(res.message || "Could not open the chat ID page.");
    }
  },
  saveRetentionDays: async (days: number) => {
    const res = await window.api.saveRetentionDays(days);
    if (!res.success) {
      throw new Error(res.message || "Unable to save retention setting.");
    }
  },
  getApplicationSetting: async (): Promise<AppSettingApiResponse> => {
    return await window.api.getApplicationSetting();
  },
  getValidatedSmsConfig: async (): Promise<ValidatedSettingResponse> => {
    const setting: AppSettingApiResponse =
      await window.api.getApplicationSetting();
    if (!setting.success) {
      throw new Error("Unable to get setting, Please Contact Admin.");
    }
    if (!setting.data?.smsApiKeySet) {
      throw new Error("Sms Api Key Missing, Please Contact Admin.");
    }
    if (!setting.data?.senderId) {
      throw new Error("Sms Sender Id is Missing, Please Contact Admin.");
    }
    if (!setting.data?.smsUrl) {
      throw new Error("Sms Url is Missing, Please Contact Admin.");
    }
    return {
      senderId: setting.data.senderId,
      smsUrl: setting.data.smsUrl,
    };
  },
};
