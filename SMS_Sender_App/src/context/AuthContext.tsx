import { useEffect, useState, type ReactNode } from "react";
import { AppSettingApiService } from "../service/AppSettingApiService";
import { AuthApiService } from "../service/AuthApiService";
import type { AppSettingResponse } from "../types/appSetting";
import { AuthContext, type User } from "./authContext";

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [appSetting, setAppSetting] = useState<AppSettingResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const checkIsAppSettingPresent = async () => {
    try {
      const res = await AppSettingApiService.getApplicationSetting();
      if (!res.success || !res.data) {
        setAppSetting(null);
        return;
      }
      const data = res.data;
      const isSetupComplete = !!(data.smsApiKeySet && data.senderId && data.orgName);
      if (!isSetupComplete) {
        setAppSetting(null);
        return;
      }
      setAppSetting(data);
    } catch (error) {
      console.log(error);
      setAppSetting(null);
    }
  };

  useEffect(() => {
    const initializeApp = async () => {
      try {
        localStorage.removeItem("user");
        const savedUser = await AuthApiService.getSession();
        if (savedUser) setUser(savedUser);
        await checkIsAppSettingPresent();
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };
    initializeApp();
  }, []);

  const login = (userData: User) => {
    setUser(userData);
  };

  const logout = () => {
    AuthApiService.logout().catch((error) => console.log(error));
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, appSetting }}>
      {children}
    </AuthContext.Provider>
  );
};
