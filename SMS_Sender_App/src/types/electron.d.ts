import type {
  AppSettingPayload,
  SimpleResult,
  TelegramChatsResult,
  TelegramSettingPayload,
  TelegramTestPayload,
} from "./appSetting";
import type {
  CreateUserPayload,
  CreateUserResponse,
  LoginResponse,
  ResetPasswordPayload,
  ResetPasswordResponse,
  UpdatePasswordPayload,
  UpdatePasswordResponse,
  User,
} from "./auth";

import type { PaginationResponse } from "./common";

import type { DeliveryDetail, MessageHistory } from "./messageHistory";

import type {
  DashboardStatsResponse,
  DeliveryOverviewResponse,
  DeliveryRateResponse,
  FailureTrendResponse,
  MonthlyTopicTrendResponse,
  MonthlyUsageResponse,
  MonthlyUserActivityResponse,
  MostActiveUserResponse,
  PeakUsageDayResponse,
  TopCommunicationCategoryResponse,
  TopicFrequencyResponse,
  WeeklyTopicTrendResponse,
} from "./stats";

export {};

type ExportResult = {
  success: boolean;
  canceled?: boolean;
  filePath?: string;
  message?: string;
};

declare global {
  interface Window {
    api: {
      // Auth
      login: (data: {
        username: string;
        password: string;
      }) => Promise<LoginResponse>;

      // Users
      getAll: () => Promise<User[]>;

      createNewUser: (
        payload: CreateUserPayload,
      ) => Promise<CreateUserResponse>;

      resetPassword: (
        payload: ResetPasswordPayload,
      ) => Promise<ResetPasswordResponse>;

      updatePassword: (
        payload: UpdatePasswordPayload,
      ) => Promise<UpdatePasswordResponse>;

      // Message History
      getMessageHistoryPaginated: (
        page: number,
        limit: number,
        sortBy?: string,
        sortOrder?: string,
      ) => Promise<PaginationResponse<MessageHistory>>;

      // Dashboard
      getDashboardStats: () => Promise<DashboardStatsResponse>;

      getRecentMessages: () => Promise<MessageHistory[]>;

      getMostActiveUsers: () => Promise<MostActiveUserResponse[]>;

      getMonthlyUserActivity: () => Promise<MonthlyUserActivityResponse[]>;

      getMonthlyTopicTrends: () => Promise<MonthlyTopicTrendResponse[]>;

      getWeeklyTopicTrends: () => Promise<WeeklyTopicTrendResponse[]>;

      getTopicFrequency: () => Promise<TopicFrequencyResponse[]>;

      getDailyUsage: () => Promise<
        {
          date: string;
          total: number;
        }[]
      >;

      getMonthlyUsage: () => Promise<MonthlyUsageResponse[]>;

      getPeakUsageDays: () => Promise<PeakUsageDayResponse[]>;

      getDeliveryRate: () => Promise<DeliveryRateResponse>;

      getDeliveryOverview: () => Promise<DeliveryOverviewResponse>;

      getFailureTrend: () => Promise<FailureTrendResponse[]>;

      getTopCommunicationCategory: () => Promise<TopCommunicationCategoryResponse>;
      saveApplicationSetting: (
        payload: AppSettingPayload,
      ) => Promise<AppSettingApiResponse>;
      getApplicationSetting: () => Promise<AppSettingApiResponse>;
      saveTelegramSetting: (
        payload: TelegramSettingPayload,
      ) => Promise<SimpleResult>;
      testTelegramConnection: (
        payload: TelegramTestPayload,
      ) => Promise<SimpleResult>;
      findTelegramChats: (payload: {
        botToken?: string;
      }) => Promise<TelegramChatsResult>;
      openTelegramChatIdPage: (payload: {
        botToken?: string;
      }) => Promise<SimpleResult>;
      getCurrentSmsCredit: () => Promise<{
        success: boolean;
        data?: number;
        message?: string;
      }>;
      sendSms: (payload: {
        recipients: string[];
        message: string;
        category: string;
        sentBy: string;
        templateId?: string;
      }) => Promise<{
        success: boolean;
        message?: string;
        data?: {
          totalRecipients: number;
          successCount: number;
          failedCount: number;
          groupId: string | null;
          campaignStatus: "SENT" | "PARTIAL" | "FAILED";
        };
      }>;
      onSmsProgress: (
        callback: (data: {
          sent: number;
          total: number;
          successCount: number;
          failedCount: number;
        }) => void,
      ) => void;
      offSmsProgress: () => void;
      getDeliveryReport: (payload: {
        groupId: string | null;
        campaignId: string;
      }) => Promise<{
        success: boolean;
        data?: {
          deliveredCount: number;
          total: number;
          delivered: number;
          pending: number;
          failed: number;
        };
        message?: string;
      }>;
      getDeliveryDetail: (campaignId: string) => Promise<DeliveryDetail[]>;

      // Reports
      exportAllCampaigns: () => Promise<ExportResult>;
      exportCampaignDetail: (campaignId: string) => Promise<ExportResult>;

      // Backup / restore
      backupNow: () => Promise<ExportResult>;
      restoreDatabase: () => Promise<ExportResult>;
      openBackupsFolder: () => Promise<SimpleResult>;

      // Logs
      openLogFolder: () => Promise<SimpleResult>;

      getAppVersion: () => Promise<{
        success: boolean;
        data?: string;
        message?: string;
      }>;

      saveRetentionDays: (days: number) => Promise<SimpleResult>;
      onCleanupDone: (
        callback: (data: {
          deleted: number;
          backupPath: string | null;
        }) => void,
      ) => void;
      offCleanupDone: () => void;

      getSession: () => Promise<{ success: boolean; user: User | null }>;
      logout: () => Promise<{ success: boolean }>;

      getTemplates: () => Promise<{
        success: boolean;
        data?: Array<{
          id: string;
          category: string;
          title: string;
          message: string;
          variables?: string[];
        }>;
        message?: string;
      }>;
      importTemplates: (
        rows: Array<{
          id: string;
          category: string;
          title: string;
          message: string;
        }>,
      ) => Promise<{
        success: boolean;
        data?: { count: number };
        message?: string;
      }>;
    };
  }
}
