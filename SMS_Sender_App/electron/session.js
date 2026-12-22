import { app, safeStorage } from "electron";
import fs from "fs";
import path from "path";
import { userRepo } from "./repositories/userRepo.js";

let currentUser = null;

const sessionPath = () => path.join(app.getPath("userData"), "session.bin");

const publicUser = (user) => {
  const { password, ...rest } = user;
  return rest;
};

const saveSession = (username) => {
  if (!safeStorage.isEncryptionAvailable()) {
    console.error("[Session] OS encryption is not available. Login will not survive a restart.");
    return;
  }
  const encrypted = safeStorage.encryptString(username).toString("base64");
  fs.writeFileSync(sessionPath(), encrypted, "utf8");
};

const deleteSessionFile = () => {
  try {
    fs.unlinkSync(sessionPath());
  } catch (error) {
    if (error?.code !== "ENOENT") {
      console.error("[Session] could not clear saved login:", error.message);
    }
  }
};

export const setUser = (user) => {
  currentUser = user;
  if (user?.name) saveSession(user.name);
};

export const getUser = () => currentUser;

export const clearUser = () => {
  currentUser = null;
  deleteSessionFile();
};

export const restoreSession = () => {
  currentUser = null;
  if (!safeStorage.isEncryptionAvailable()) return null;
  let encrypted;
  try {
    encrypted = fs.readFileSync(sessionPath(), "utf8");
  } catch (error) {
    if (error?.code !== "ENOENT") {
      console.error("[Session] could not read saved login:", error.message);
    }
    return null;
  }

  try {
    const username = safeStorage.decryptString(Buffer.from(encrypted, "base64"));
    const user = userRepo.findByUsername(username);
    if (!user || user.is_active === 0) {
      deleteSessionFile();
      return null;
    }
    currentUser = publicUser(user);
    return currentUser;
  } catch (error) {
    console.error("[Session] saved login could not be restored:", error.message);
    deleteSessionFile();
    return null;
  }
};

export const requireLogin = () => {
  const user = getUser();
  if (!user) {
    throw new Error("Not allowed");
  }
  return user;
};

export const requireAdmin = () => {
  if (requireLogin().role !== "ADMIN") {
    throw new Error("Not allowed");
  }
};
