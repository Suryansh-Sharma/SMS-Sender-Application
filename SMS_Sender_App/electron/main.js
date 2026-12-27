// First import: routes console.* to %APPDATA%/<app>/logs/main.log
import log from "./logger.js";

import { app, BrowserWindow, dialog } from "electron";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { appHandler } from "./controllers/appHandler.js";
import { backupHandler } from "./controllers/backupHandler.js";
import { logHandler } from "./controllers/logHandler.js";
import { registerMessageHistoryHandlers } from "./controllers/messageHistoryHandler.js";
import { registerUserHandlers } from "./controllers/registerUserHandlers.js";
import { reportHandler } from "./controllers/reportHandler.js";
import { settingHandler } from "./controllers/settingHandlers.js";
import { isSending, smsHandler } from "./controllers/smsHandler.js";
import { statsHandler } from "./controllers/statsHandler.js";
import { templateHandler } from "./controllers/templateHandler.js";
import { intAdmin } from "./db/initAdmin.js";
import { restoreSession } from "./session.js";
import { messageHistoryRepo } from "./repositories/messageHistoryRepo.js";
import { runDailyBackup } from "./services/backupService.js";
import { runCleanup } from "./services/cleanupService.js";
import { checkDailySummary } from "./services/dailySummaryService.js";
import { startAutoUpdate } from "./services/updateService.js";
import { templateService } from "./services/templateService.js";
import { runDlrCatchup } from "./services/dlrCatchupService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { productName } = JSON.parse(
  readFileSync(path.join(__dirname, "../package.json"), "utf8"),
);
app.setName(productName);

process.on("uncaughtException", (err) => {
  log.error("uncaughtException:", err);
});

process.on("unhandledRejection", (reason) => {
  log.error("unhandledRejection:", reason);
});

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 1000,
    minHeight: 700,
    autoHideMenuBar: true,
    icon: path.join(__dirname, "../build/nps-bg-removed.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on("close", (event) => {
    if (!isSending) return;
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: "warning",
      buttons: ["Keep sending", "Close anyway"],
      defaultId: 0,
      cancelId: 0,
      message: "A campaign is still sending.",
      detail:
        "Closing now will stop it. Messages already sent will not be cancelled.",
    });
    if (choice === 0) event.preventDefault();
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(async () => {
  try {
    // init default admin
    await intAdmin();
    templateService.seedIfEmpty();
    restoreSession();

    // Campaigns still SENDING were cut off by a close or crash.
    const interrupted = messageHistoryRepo.markInterrupted();
    if (interrupted > 0) {
      console.log(`Marked ${interrupted} campaign(s) as INTERRUPTED`);
    }

    // register IPC handlers
    registerUserHandlers();
    registerMessageHistoryHandlers();
    statsHandler();
    settingHandler();
    smsHandler();
    templateHandler();
    reportHandler();
    backupHandler();
    logHandler();
    appHandler();

    // create app window
    createWindow();
    startAutoUpdate(() => mainWindow);

    // Fire-and-forget: once-per-day online backup (keeps last 7).
    runDailyBackup().catch((err) => console.error("Daily backup failed:", err));
    // Runs in the background (no await) so the window opens immediately.
    runDlrCatchup()
      .catch((err) => console.error("[DLR catch-up] failed:", err.message))
      .then(() => runCleanup())
      .then((result) => {
        if (result.deleted > 0) {
          mainWindow?.webContents.send("cleanup:done", result);
        }
      })
      .catch((err) => console.error("[Cleanup] failed:", err.message));

    checkDailySummary().catch((err) =>
      console.error("[Daily summary] failed:", err.message),
    );
    setInterval(() => {
      checkDailySummary().catch((err) =>
        console.error("[Daily summary] failed:", err.message),
      );
    }, 10 * 60_000);

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  } catch (err) {
    console.error("App startup failed:", err);
  }
});

// macOS behavior
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
