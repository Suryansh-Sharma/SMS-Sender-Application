export const AppInfoApiService = {
  getVersion: async () => {
    const res = await window.api.getAppVersion();
    if (!res.success || !res.data) {
      throw new Error(res.message || "Unable to read the app version.");
    }
    return res.data;
  },
};
