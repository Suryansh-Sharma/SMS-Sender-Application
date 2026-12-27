import { ipcMain } from "electron";
import { requireAdmin, requireLogin } from "../session.js";
import { templateService } from "../services/templateService.js";

export const templateHandler = () => {
  ipcMain.handle("templates:getAll", async () => {
    try {
      requireLogin();
      return { success: true, data: templateService.getAll() };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error ? error.message : "Unable to load templates.",
      };
    }
  });

  ipcMain.handle("templates:import", async (_, rows) => {
    try {
      requireAdmin();
      const count = templateService.importTemplates(rows);
      return { success: true, data: { count } };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to import templates.",
      };
    }
  });
};
