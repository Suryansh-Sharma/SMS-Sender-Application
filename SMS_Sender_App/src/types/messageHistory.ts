export type MessageHistory = {
  id: number;
  campaign_id: string;
  category: string;
  message: string;
  total_recipients: number;
  total_token_used: number;
  failed_count: number;
  delivered_count: number;
  status: "SENDING" | "SENT" | "PARTIAL" | "FAILED" | "INTERRUPTED";
  springedge_group_id: string | null;
  sent_on: string;
  sent_by: string;
  dlr_final: number;
  detail_count: number;
  pending_count: number;
};

export type DeliveryDetail = {
  recipient: string;
  group_id: string | null;
  message_id: string | null;
  status: string;
  updated_at: string | null;
};
