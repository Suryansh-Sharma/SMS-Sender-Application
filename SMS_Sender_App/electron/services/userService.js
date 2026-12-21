import { userRepo } from "../repositories/userRepo.js";
import { hashPassword, verifyPassword } from "../utils/password.js";

export const userService = {
  login: async (name, password) => {
    const user = userRepo.findByUsername(name);
    if (!user) throw new Error("User not found");
    if (!verifyPassword(password, user.password)) {
      throw new Error("Invalid Password");
    }
    if (!String(user.password).startsWith("scrypt$")) {
      userRepo.updatePasswordHash(user.name, hashPassword(password));
    }
    delete user.password;
    return user;
  },
  getAll: async () => {
    return userRepo.getAll();
  },
  createNewUser: async (payload) => {
    const { name } = payload;

    if (!name) {
      throw new Error("Name is required");
    }

    return userRepo.createNewUser(payload);
  },
  resetPassword: async (payload) => {
    const { username } = payload;
    if (!username) {
      throw new Error("Username is required");
    }
    return userRepo.resetUserPassword(payload);
  },
  updatePassword: async (payload) => {
    const { username, password, newPassword } = payload;
    if (!username) {
      throw new Error("Username is required");
    }
    if (!password) {
      throw new Error("Password is required");
    }
    if (!newPassword) {
      throw new Error("New Password is required");
    }
    return userRepo.updateCurrentPassword(payload);
  },
};
