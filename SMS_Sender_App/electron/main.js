// First import: routes console.* to %APPDATA%/<app>/logs/main.log
import log from "./logger.js";

import { app, BrowserWindow } from "electron";
import path from "path";
import { fileURLToPath } from "url";

import { registerUserHandlers } from "./controllers/registerUserHandlers.js";
import { registerMessageHistoryHandlers } from "./controllers/messageHistoryHandler.js";

import { intAdmin } from "./db/initAdmin.js";
import { messageHistoryRepo } from "./repositories/messageHistoryRepo.js";
import { statsHandler } from "./controllers/statsHandler.js";
import { settingHandler } from "./controllers/settingHandlers.js";
import { smsHandler } from "./controllers/smsHandler.js";
import { reportHandler } from "./controllers/reportHandler.js";
import { backupHandler } from "./controllers/backupHandler.js";
import { logHandler } from "./controllers/logHandler.js";
import { runDailyBackup } from "./services/backupService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.setName("SMS Sender Pro");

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
    icon: path.join(__dirname, "../build/icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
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
    reportHandler();
    backupHandler();
    logHandler();

    // create app window
    createWindow();

    // Fire-and-forget: once-per-day online backup (keeps last 7).
    runDailyBackup().catch((err) =>
      console.error("Daily backup failed:", err),
    );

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
