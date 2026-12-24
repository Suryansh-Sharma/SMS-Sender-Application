import { app, dialog } from "electron";
import electronUpdater from "electron-updater";
import log from "../logger.js";

const { autoUpdater } = electronUpdater;

export function startAutoUpdate(getWindow) {
  if (!app.isPackaged) {
    log.info("[Update] skipped outside the installed app");
    return;
  }

  autoUpdater.logger = log;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("checking-for-update", () => {
    log.info("[Update] checking GitHub for a newer version");
  });
  autoUpdater.on("update-available", (info) => {
    log.info("[Update] newer version found:", info.version);
  });
  autoUpdater.on("update-not-available", (info) => {
    log.info("[Update] already on the latest version:", info.version);
  });
  autoUpdater.on("error", (err) => {
    log.error("[Update] failed:", err?.message || err);
  });
  autoUpdater.on("update-downloaded", async (info) => {
    log.info("[Update] downloaded:", info.version);
    const win = getWindow();
    const choice = await dialog.showMessageBox(win ?? undefined, {
      type: "info",
      buttons: ["Restart now", "Later"],
      defaultId: 0,
      cancelId: 1,
      message: "Update ready, restart now?",
      detail: `Version ${info.version} is downloaded. Restart to install it.`,
    });
    if (choice.response === 0) {
      log.info("[Update] restarting to install", info.version);
      autoUpdater.quitAndInstall();
      return;
    }
    log.info("[Update] install postponed until the app quits");
  });

  log.info("[Update] starting check");
  autoUpdater.checkForUpdates().catch((err) => {
    log.error("[Update] check failed:", err?.message || err);
  });
}
