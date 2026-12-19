import { DatabaseOutlined, SaveOutlined } from "@ant-design/icons";
import { Button, Card, Select, message } from "antd";
import { useState } from "react";
import { AppSettingApiService } from "../service/AppSettingApiService";

const OPTIONS = [
  { value: 30, label: "30 days" },
  { value: 60, label: "60 days" },
  { value: 90, label: "90 days" },
  { value: 180, label: "180 days" },
  { value: 365, label: "365 days" },
  { value: 0, label: "Never" },
];

function DataManagementCard({ days }: { days: number | null }) {
  const [value, setValue] = useState(days ?? 90);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await AppSettingApiService.saveRetentionDays(value);
      message.success("Retention setting saved. Cleanup runs on the next app start.");
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Unable to save retention setting.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="rounded-3xl shadow-xl border-0">
      <div className="flex items-center gap-2 mb-4">
        <DatabaseOutlined className="text-slate-500 text-base" />
        <span className="font-semibold text-slate-700 text-sm uppercase tracking-wide">
          Data Management
        </span>
      </div>
      <p className="text-sm text-slate-500 mb-4">
        Campaigns older than this are written to the backups folder, then removed.
        Never keeps everything.
      </p>
      <div className="flex gap-3 items-center">
        <Select
          size="large"
          className="w-48"
          value={value}
          options={OPTIONS}
          onChange={setValue}
        />
        <Button
          type="primary"
          size="large"
          icon={<SaveOutlined />}
          loading={saving}
          onClick={handleSave}
          className="h-11 rounded-xl px-6"
        >
          Save
        </Button>
      </div>
    </Card>
  );
}

export default DataManagementCard;
