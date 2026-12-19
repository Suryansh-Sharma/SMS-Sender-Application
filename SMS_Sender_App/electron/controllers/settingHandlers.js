import { ipcMain } from "electron";
import { settingService } from "../services/settingService.js";

export const settingHandler = () => {
  ipcMain.handle("setting:saveSetting", async (_, payload) => {
    try {
      const setting = settingService.saveSetting(payload);
      return { success: true, data: setting };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error ? error.message : "Unable to save settings.",
      };
    }
  });
  ipcMain.handle("settings:getSettings", async () => {
    try {
      const setting = settingService.getSettingForUi();
      return {
        success: true,
        data: setting,
      };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error ? error.message : "Unable to fetch settings.",
      };
    }
  });

  ipcMain.handle("setting:saveTelegram", async (_, payload) => {
    try {
      settingService.saveTelegramSetting(payload);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to save Telegram settings.",
      };
    }
  });

  ipcMain.handle("setting:saveRetention", async (_, days) => {
    try {
      settingService.saveRetentionDays(days);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to save retention setting.",
      };
    }
  });

  ipcMain.handle("telegram:testConnection", async (_, payload) => {
    try {
      await settingService.testTelegram(payload);
      return { success: true };
    } catch (error) {
      console.error("[Telegram] test failed:", error?.message);
      return {
        success: false,
        message:
          error instanceof Error ? error.message : "Telegram test failed.",
      };
    }
  });
};
