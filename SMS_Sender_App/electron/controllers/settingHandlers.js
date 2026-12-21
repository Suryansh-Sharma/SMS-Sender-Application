import { ipcMain, shell } from "electron";
import { settingService } from "../services/settingService.js";
import { requireAdmin } from "../session.js";

export const settingHandler = () => {
  ipcMain.handle("setting:saveSetting", async (_, payload) => {
    try {
      requireAdmin();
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
      requireAdmin();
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
      requireAdmin();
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

  ipcMain.handle("telegram:findChats", async (_, payload) => {
    try {
      requireAdmin();
      const chats = await settingService.findTelegramChats(payload || {});
      return { success: true, data: chats };
    } catch (error) {
      console.error("[Telegram] find chats failed:", error?.message);
      return {
        success: false,
        message:
          error instanceof Error ? error.message : "Could not find a chat ID.",
      };
    }
  });

  ipcMain.handle("telegram:openChatIdPage", async (_, payload) => {
    try {
      requireAdmin();
      const token = settingService.resolveTelegramToken(payload?.botToken);
      await shell.openExternal(
        `https://api.telegram.org/bot${token}/getUpdates`,
      );
      return { success: true };
    } catch (error) {
      console.error("[Telegram] open chat ID page failed:", error?.message);
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Could not open the chat ID page.",
      };
    }
  });

  ipcMain.handle("telegram:testConnection", async (_, payload) => {
    try {
      requireAdmin();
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
