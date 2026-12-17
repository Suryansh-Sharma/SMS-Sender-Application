import fs from "fs";
import path from "path";
import { ipcMain, shell } from "electron";
import log from "../logger.js";

export const logHandler = () => {
  ipcMain.handle("logs:openFolder", async () => {
    try {
      const file = log.transports.file.getFile();
      const dir = path.dirname(file.path);
      fs.mkdirSync(dir, { recursive: true });
      const result = await shell.openPath(dir);
      if (result) {
        return { success: false, message: result };
      }
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Could not open log folder.",
      };
    }
  });
};
