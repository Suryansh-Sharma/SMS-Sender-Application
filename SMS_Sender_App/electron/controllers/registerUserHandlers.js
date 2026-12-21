import { ipcMain } from "electron";
import { userService } from "../services/userService.js";
import {
  clearUser,
  getUser,
  requireAdmin,
  requireLogin,
  setUser,
} from "../session.js";

export const registerUserHandlers = () => {
  ipcMain.handle("user:login", async (_, { username, password }) => {
    try {
      const user = await userService.login(username, password);
      setUser(user);
      return { success: true, user };
    } catch (error) {
      return { success: false, message: error.message };
    }
  });
  ipcMain.handle("user:getAll", async (_) => {
    requireAdmin();
    return await userService.getAll();
  });
  ipcMain.handle("user:createNewUser", async (_, payload) => {
    try {
      requireAdmin();
      const user = await userService.createNewUser(payload);

      return {
        success: true,
        user,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  });
  ipcMain.handle("user:resetPassword", async (_, payload) => {
    try {
      requireAdmin();
      await userService.resetPassword(payload);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  });
  ipcMain.handle("user:updatePassword", async (_, payload) => {
    try {
      const current = requireLogin();
      if (payload?.username !== current.name) {
        throw new Error("Not allowed");
      }
      await userService.updatePassword(payload);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  });
  ipcMain.handle("user:getSession", async () => {
    return { success: true, user: getUser() };
  });
  ipcMain.handle("user:logout", async () => {
    clearUser();
    return { success: true };
  });
};
