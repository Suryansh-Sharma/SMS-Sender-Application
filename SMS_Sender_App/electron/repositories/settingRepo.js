import { db } from "../db/db.js";
import { safeStorage } from "electron";
export const settingRepo = {
  saveSettings: ({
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
  }) => {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("OS encryption is not available on this system.");
    }
    // Empty means keep the key already saved. The first save still needs a key.
    const encryptedKey = smsApiKey
      ? safeStorage.encryptString(smsApiKey).toString("base64")
      : null;
    if (!encryptedKey) {
      const existing = db.prepare(`SELECT smsApiKey FROM app_setting WHERE id = 1`).get();
      if (!existing?.smsApiKey) {
        throw new Error("SMS API Key is required.");
      }
    }

    return db
      .prepare(
        `
        INSERT INTO app_setting (
          id,
          smsApiKey,
          senderId,
          smsUrl,
          orgName,
          orgPhone,
          orgEmail,
          orgAddress,
          dailySmsLimit,
          appVersion,
          settingsLastUpdatedOn,
          settingsLastUpdatedBy
        )
        VALUES (
          1,
          ?, ?, ?, ?, ?, ?, ?, ?, ?,
          CURRENT_TIMESTAMP,
          ?

        )ON CONFLICT(id) DO UPDATE SET
          smsApiKey = COALESCE(excluded.smsApiKey, app_setting.smsApiKey),
          senderId  = excluded.senderId,
          smsUrl = excluded.smsUrl,
          orgName = excluded.orgName,
          orgPhone = excluded.orgPhone,
          orgEmail = excluded.orgEmail,
          orgAddress = excluded.orgAddress,
          dailySmsLimit = excluded.dailySmsLimit,
          appVersion = excluded.appVersion,
          settingsLastUpdatedOn = CURRENT_TIMESTAMP,
          settingsLastUpdatedBy = excluded.settingsLastUpdatedBy

      `,
      )
      .run(
        encryptedKey,
        senderId,
        smsUrl,
        orgName,
        orgPhone,
        orgEmail,
        orgAddress,
        dailySmsLimit,
        appVersion,
        settingsLastUpdatedBy,
      );
  },
  saveRetentionDays: (days) => {
    const result = db
      .prepare(`UPDATE app_setting SET dataRetentionDays = ? WHERE id = 1`)
      .run(days);
    if (result.changes === 0) {
      throw new Error("Save the SMS settings first.");
    }
    return result;
  },

  markDailySummarySent: (day) => {
    return db
      .prepare(
        `UPDATE app_setting SET telegramLastDailySummaryOn = ? WHERE id = 1`,
      )
      .run(day);
  },

  // botToken: a new token to encrypt and save, or null to keep the saved one.
  saveTelegramSettings: ({
    botToken,
    chatId,
    enabled,
    dailySummaryEnabled,
    dailySummaryTime,
    updatedBy,
  }) => {
    let encryptedToken = null;
    if (botToken) {
      if (!safeStorage.isEncryptionAvailable()) {
        throw new Error("OS encryption is not available on this system.");
      }
      encryptedToken = safeStorage.encryptString(botToken).toString("base64");
    }

    const result = db
      .prepare(
        `
        UPDATE app_setting SET
          telegramBotToken = COALESCE(@encryptedToken, telegramBotToken),
          telegramChatId = @chatId,
          telegramEnabled = @enabled,
          telegramDailySummaryEnabled = @dailySummaryEnabled,
          telegramDailySummaryTime = @dailySummaryTime,
          settingsLastUpdatedOn = CURRENT_TIMESTAMP,
          settingsLastUpdatedBy = @updatedBy
        WHERE id = 1
      `,
      )
      .run({
        encryptedToken,
        chatId: chatId ?? null,
        enabled: enabled ? 1 : 0,
        dailySummaryEnabled: dailySummaryEnabled ? 1 : 0,
        dailySummaryTime: dailySummaryTime || "21:00",
        updatedBy: updatedBy ?? null,
      });

    if (result.changes === 0) {
      throw new Error("Save the SMS settings first.");
    }
    return result;
  },

  getSettings: () => {
    const row = db.prepare(`SELECT * FROM app_setting WHERE id=1`).get();
    if (!row) return null;
    if (row.smsApiKey) {
      const buffer = Buffer.from(row.smsApiKey, "base64");
      row.smsApiKey = safeStorage.decryptString(buffer);
    }
    if (row.telegramBotToken) {
      const buffer = Buffer.from(row.telegramBotToken, "base64");
      row.telegramBotToken = safeStorage.decryptString(buffer);
    }
    return row;
  },
};
