import { app, ipcMain } from "electron";

export const appHandler = () => {
  ipcMain.handle("app:getVersion", () => {
    return { success: true, data: app.getVersion() };
  });
};
