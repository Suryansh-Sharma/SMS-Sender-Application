import type {
  ResetPasswordPayload,
  ResetPasswordResponse,
  User,
} from "../types/auth";

export const AuthApiService = {
  login: async (username: string, password: string) => {
    const res = await window.api.login({ username, password });
    if (!res.success) {
      throw new Error(res.message || "Login Failed");
    }
    return res;
  },
  resetPassword: async (
    payload: ResetPasswordPayload,
  ): Promise<ResetPasswordResponse> => {
    const res = await window.api.resetPassword(payload);
    if (!res.success) {
      throw new Error(res.message || "Unable to reset password");
    }
    return res;
  },
  getSession: async (): Promise<User | null> => {
    const res = await window.api.getSession();
    return res.user ?? null;
  },
  logout: async () => {
    return await window.api.logout();
  },
};
