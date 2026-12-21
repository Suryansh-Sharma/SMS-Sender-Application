import fs from "fs";
import { BrowserWindow, dialog, ipcMain, shell } from "electron";
import {
  backupTo,
  getBackupDir,
  restoreFrom,
} from "../services/backupService.js";
import { requireAdmin } from "../session.js";

export const backupHandler = () => {
  ipcMain.handle("backup:backupNow", async (event) => {
    try {
      requireAdmin();
      const win = BrowserWindow.fromWebContents(event.sender);
      const today = new Date().toLocaleDateString("sv-SE", {
        timeZone: "Asia/Kolkata",
      });
      const { canceled, filePath } = await dialog.showSaveDialog(win, {
        defaultPath: `app_${today}.db`,
        filters: [{ name: "SQLite Database", extensions: ["db"] }],
      });

      if (canceled || !filePath) {
        return { success: false, canceled: true };
      }

      await backupTo(filePath);
      return { success: true, filePath };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error ? error.message : "Backup failed.",
      };
    }
  });

  ipcMain.handle("backup:restore", async (event) => {
    try {
      requireAdmin();
      const win = BrowserWindow.fromWebContents(event.sender);
      const { canceled, filePaths } = await dialog.showOpenDialog(win, {
        filters: [{ name: "SQLite Database", extensions: ["db"] }],
        properties: ["openFile"],
      });

      if (canceled || !filePaths?.[0]) {
        return { success: false, canceled: true };
      }

      const { response } = await dialog.showMessageBox(win, {
        type: "warning",
        buttons: ["Cancel", "Restore and Restart"],
        defaultId: 0,
        cancelId: 0,
        title: "Restore database",
        message:
          "This replaces the current database with the selected file and restarts the app. All data since that backup will be lost.",
        detail: filePaths[0],
      });

      if (response !== 1) {
        return { success: false, canceled: true };
      }

      // Does not return — process exits after relaunch is scheduled.
      restoreFrom(filePaths[0]);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error ? error.message : "Restore failed.",
      };
    }
  });

  ipcMain.handle("backup:openFolder", async () => {
    try {
      requireAdmin();
      const dir = getBackupDir();
      fs.mkdirSync(dir, { recursive: true });
      const result = await shell.openPath(dir);
      if (result) {
        // openPath returns a non-empty string on failure
        return { success: false, message: result };
      }
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Could not open backups folder.",
      };
    }
  });
};
