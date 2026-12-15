import {
  DownloadOutlined,
  MessageOutlined,
  SyncOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import {
  Button,
  Card,
  Col,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import { useEffect, useState } from "react";
import { DeliveryDetailDrawer } from "../component/DeliveryDetailDrawer";
import { LoadingComponent } from "../component/LoadingComponent";
import { messageHistoryApi } from "../service/MessageApiService";
import type { PaginationResponse } from "../types/common";
import type { MessageHistory } from "../types/messageHistory";
import { formatUtcAsIst } from "../utils/date";

const { Title, Text } = Typography;

const MessageHistoryPage = () => {
  const [isLoading, setLoading] = useState<boolean>(true);

  const [result, setResult] =
    useState<PaginationResponse<MessageHistory> | null>(null);

  const [page, setPage] = useState<number>(1);

  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("DESC");
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<MessageHistory | null>(null);
  // "ALL" or a campaign ID while its CSV is being saved.
  const [exportingId, setExportingId] = useState<string | null>(null);

  const fetchData = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);

      const res = await messageHistoryApi.getHistory(
        page,
        10,
        "sent_on",
        sortOrder,
      );

      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, sortOrder]);

  // Interrupted campaigns have no group ID of their own, but their rows do.
  const canRefresh = (record: MessageHistory) =>
    record.dlr_final !== 1 &&
    record.status !== "SENDING" &&
    (record.springedge_group_id !== null || record.detail_count > 0);

  const handleRefreshDelivery = async (record: MessageHistory) => {
    setRefreshingId(record.campaign_id);
    try {
      const res = await window.api.getDeliveryReport({
        groupId: record.springedge_group_id,
        campaignId: record.campaign_id,
      });
      if (res.success && res.data) {
        const { delivered, pending, failed } = res.data;
        message.success(
          `Delivered: ${delivered}, Pending: ${pending}, Failed: ${failed}`,
        );
        await fetchData(false);
      } else {
        message.error(res.message ?? "Failed to fetch delivery report.");
      }
    } finally {
      setRefreshingId(null);
    }
  };

  const handleExport = async (campaignId?: string) => {
    setExportingId(campaignId ?? "ALL");
    try {
      const res = campaignId
        ? await window.api.exportCampaignDetail(campaignId)
        : await window.api.exportAllCampaigns();
      if (res.success) {
        message.success(`Saved to ${res.filePath}`);
      } else if (!res.canceled) {
        message.error(res.message ?? "Failed to export CSV.");
      }
    } finally {
      setExportingId(null);
    }
  };

  const statusColor: Record<string, string> = {
    SENT: "green",
    PARTIAL: "orange",
    FAILED: "red",
    SENDING: "blue",
    INTERRUPTED: "volcano",
  };

  // failed_count only covers numbers rejected while sending; with recipient
  // rows we can also count the ones the delivery report says failed.
  const getFailed = (record: MessageHistory) =>
    record.detail_count > 0
      ? record.detail_count - record.delivered_count - record.pending_count
      : record.failed_count;

  const columns = [
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      render: (value: string) => (
        <Tag
          color="purple"
          style={{
            borderRadius: 999,
            paddingInline: 12,
            paddingBlock: 4,
          }}
        >
          {value}
        </Tag>
      ),
    },

    {
      title: "Message",
      dataIndex: "message",
      key: "message",
      width: 240,
      ellipsis: true,
      render: (value: string) => <Text style={{ maxWidth: 350 }}>{value}</Text>,
    },

    {
      title: "Recipients",
      dataIndex: "total_recipients",
      key: "totalRecipients",
      sorter: true,
      render: (value: number) => <Text strong>{value}</Text>,
    },

    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (value: string) => <Tag color={statusColor[value]}>{value}</Tag>,
    },

    {
      title: "Delivered",
      key: "delivered",
      render: (_: unknown, record: MessageHistory) => (
        <Text strong>
          {record.delivered_count} / {record.total_recipients}
        </Text>
      ),
    },

    {
      title: "Pending",
      key: "pending",
      render: (_: unknown, record: MessageHistory) =>
        record.detail_count > 0 ? record.pending_count : "—",
    },

    {
      title: "Failed",
      key: "failedCount",
      render: (_: unknown, record: MessageHistory) => {
        const failed = getFailed(record);
        return (
          <Tag
            color={failed > 0 ? "red" : "green"}
            style={{ borderRadius: 999 }}
          >
            {failed}
          </Tag>
        );
      },
    },

    {
      title: "Report",
      dataIndex: "dlr_final",
      key: "dlrFinal",
      render: (value: number) => (
        <Tag color={value === 1 ? "green" : "gold"}>
          {value === 1 ? "Final" : "Pending"}
        </Tag>
      ),
    },

    {
      title: "Tokens",
      dataIndex: "total_token_used",
      key: "totalTokenUsed",
    },

    {
      title: "Sent By",
      dataIndex: "sent_by",
      key: "sentBy",
      render: (value: string) => <Text strong>{value}</Text>,
    },

    {
      title: "Sent On",
      dataIndex: "sent_on",
      key: "sentOn",
      render: (value: string) => formatUtcAsIst(value),
    },

    {
      title: "Actions",
      key: "actions",
      render: (_: unknown, record: MessageHistory) => (
        <Space>
          <Tooltip title="Refresh delivery report">
            <Button
              aria-label="Refresh delivery report"
              icon={<SyncOutlined />}
              loading={refreshingId === record.campaign_id}
              disabled={
                !canRefresh(record) ||
                (refreshingId !== null && refreshingId !== record.campaign_id)
              }
              onClick={() => handleRefreshDelivery(record)}
            />
          </Tooltip>
          <Tooltip title="View recipients">
            <Button
              aria-label="View recipients"
              icon={<TeamOutlined />}
              disabled={record.detail_count === 0}
              onClick={() => setSelected(record)}
            />
          </Tooltip>
          <Tooltip title="Export recipients as CSV">
            <Button
              aria-label="Export recipients as CSV"
              icon={<DownloadOutlined />}
              loading={exportingId === record.campaign_id}
              disabled={record.detail_count === 0 || exportingId !== null}
              onClick={() => handleExport(record.campaign_id)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  if (isLoading) {
    return <LoadingComponent text="Loading message history" />;
  }

  return (
    <div
      style={{
        padding: 24,
        minHeight: "100vh",
        background: "linear-gradient(to bottom, #f8fafc, #eef2ff)",
      }}
    >
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ marginBottom: 4 }}>
          Message History
        </Title>

        <Text type="secondary">
          View all school SMS campaigns and delivery analytics
        </Text>
      </div>

      {/* Stats */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={8}>
          <Card bordered={false}>
            <Statistic
              title="Total Campaigns"
              value={result?.pagination.total || 0}
              prefix={<MessageOutlined />}
            />
          </Card>
        </Col>

        {/* <Col xs={24} md={8}>
          <Card bordered={false}>
            <Statistic
              title="Total Recipients"
              value={totalRecipients}
              prefix={<TeamOutlined />}
            />
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card bordered={false}>
            <Statistic
              title="Failed Messages"
              value={totalFailed}
              prefix={<WarningOutlined />}
            />
          </Card>
        </Col> */}
      </Row>

      {/* Table Section */}
      <Card
        bordered={false}
        style={{
          borderRadius: 20,
          boxShadow: "0 10px 30px rgba(0,0,0,0.05)",
        }}
      >
        {/* Filters */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 16,
            marginBottom: 20,
            flexWrap: "wrap",
          }}
        >
          <Space>
            <Select
              size="large"
              value={sortOrder}
              onChange={(value) => setSortOrder(value)}
              options={[
                {
                  label: "Newest First",
                  value: "DESC",
                },
                {
                  label: "Oldest First",
                  value: "ASC",
                },
              ]}
              style={{ width: 180 }}
            />
          </Space>

          <Button
            size="large"
            icon={<DownloadOutlined />}
            loading={exportingId === "ALL"}
            disabled={exportingId !== null || !result?.pagination.total}
            onClick={() => handleExport()}
          >
            Export All
          </Button>
        </div>

        {/* Table */}
        <Table
          rowKey="id"
          columns={columns}
          dataSource={result?.data}
          scroll={{ x: 1500 }}
          pagination={{
            current: page,
            pageSize: 10,
            total: result?.pagination.total,
            showSizeChanger: false,
            onChange: (p) => setPage(p),
          }}
        />
      </Card>

      <DeliveryDetailDrawer
        campaign={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
};

export default MessageHistoryPage;
