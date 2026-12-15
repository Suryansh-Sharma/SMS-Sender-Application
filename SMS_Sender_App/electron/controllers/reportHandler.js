import { BrowserWindow, dialog, ipcMain } from "electron";
import fs from "fs";
import { reportService } from "../services/reportService.js";

// Asks where to save, then writes the file. Returns what the page should show.
const saveCsv = async (event, defaultName, buildCsv) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: defaultName,
    filters: [{ name: "CSV", extensions: ["csv"] }],
  });

  if (canceled || !filePath) {
    return { success: false, canceled: true };
  }
  fs.writeFileSync(filePath, buildCsv(), "utf8");
  return { success: true, filePath };
};

export const reportHandler = () => {
  ipcMain.handle("report:exportAllCampaigns", async (event) => {
    try {
      const today = new Date().toLocaleDateString("en-CA"); // 2026-12-15
      return await saveCsv(
        event,
        `campaigns_${today}.csv`,
        reportService.buildAllCampaignsCsv,
      );
    } catch (error) {
      return { success: false, message: error.message };
    }
  });

  ipcMain.handle(
    "report:exportCampaignDetail",
    async (event, { campaignId }) => {
      try {
        return await saveCsv(
          event,
          `campaign_id_${campaignId}.csv`,
          () => reportService.buildCampaignDetailCsv(campaignId),
        );
      } catch (error) {
        return { success: false, message: error.message };
      }
    },
  );
};
