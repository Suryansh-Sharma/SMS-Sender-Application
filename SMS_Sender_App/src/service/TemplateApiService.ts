import type { SmsTemplate } from "../types/template";

export const TemplateApiService = {
  getTemplates: async (): Promise<SmsTemplate[]> => {
    const res = await window.api.getTemplates();
    if (!res.success) {
      throw new Error(res.message || "Unable to load templates.");
    }
    return res.data ?? [];
  },

  importTemplates: async (
    rows: Array<{
      id: string;
      category: string;
      title: string;
      message: string;
    }>,
  ) => {
    const res = await window.api.importTemplates(rows);
    if (!res.success) {
      throw new Error(res.message || "Unable to import templates.");
    }
    return res.data?.count ?? 0;
  },
};
