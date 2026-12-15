import { Drawer, Table, Tag, message } from "antd";
import { useEffect, useState } from "react";
import { messageHistoryApi } from "../service/MessageApiService";
import type { DeliveryDetail, MessageHistory } from "../types/messageHistory";
import { formatUtcAsIst } from "../utils/date";

const statusTagColor = (status: string) => {
  if (status === "DELIVRD") return "green";
  if (status === "PENDING" || status === "AWAITED-DLR") return "gold";
  return "red";
};

const RecipientTable = ({ campaignId }: { campaignId: string }) => {
  const [rows, setRows] = useState<DeliveryDetail[]>([]);
  const [isLoading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    messageHistoryApi
      .getDeliveryDetail(campaignId)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) message.error("Failed to load recipients.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [campaignId]);

  const statuses = [...new Set(rows.map((r) => r.status))];

  return (
    <Table
      rowKey="recipient"
      size="small"
      loading={isLoading}
      dataSource={rows}
      pagination={{ pageSize: 20, showSizeChanger: false }}
      columns={[
        { title: "Recipient", dataIndex: "recipient", key: "recipient" },
        {
          title: "Status",
          dataIndex: "status",
          key: "status",
          filters: statuses.map((s) => ({ text: s, value: s })),
          onFilter: (value, record) => record.status === value,
          render: (value: string) => (
            <Tag color={statusTagColor(value)}>{value}</Tag>
          ),
        },
        {
          title: "Updated At",
          dataIndex: "updated_at",
          key: "updatedAt",
          render: (value: string | null) =>
            value ? formatUtcAsIst(value) : "—",
        },
      ]}
    />
  );
};

type Props = {
  campaign: MessageHistory | null;
  onClose: () => void;
};

export const DeliveryDetailDrawer = ({ campaign, onClose }: Props) => (
  <Drawer
    title={campaign ? `Recipients: ${campaign.campaign_id}` : "Recipients"}
    open={campaign !== null}
    onClose={onClose}
    size="large"
  >
    {campaign && (
      <RecipientTable
        key={campaign.campaign_id}
        campaignId={campaign.campaign_id}
      />
    )}
  </Drawer>
);
