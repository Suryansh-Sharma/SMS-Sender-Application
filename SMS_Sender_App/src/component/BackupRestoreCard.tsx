import {
  CloudDownloadOutlined,
  CloudUploadOutlined,
  DatabaseOutlined,
  FolderOpenOutlined,
} from "@ant-design/icons";
import { Button, Card, Space, Typography, message } from "antd";
import { useState } from "react";

const { Text } = Typography;

function BackupRestoreCard() {
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [opening, setOpening] = useState(false);

  const handleBackupNow = async () => {
    setBackingUp(true);
    try {
      const res = await window.api.backupNow();
      if (res.canceled) return;
      if (!res.success) {
        throw new Error(res.message || "Backup failed.");
      }
      message.success(
        res.filePath
          ? `Backup saved to ${res.filePath}`
          : "Backup saved.",
      );
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Backup failed.");
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      const res = await window.api.restoreDatabase();
      if (res.canceled) return;
      if (!res.success) {
        throw new Error(res.message || "Restore failed.");
      }
      // App relaunches on success; this is a fallback if exit is delayed.
      message.success("Database restored. Restarting…");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Restore failed.");
    } finally {
      setRestoring(false);
    }
  };

  const handleOpenFolder = async () => {
    setOpening(true);
    try {
      const res = await window.api.openBackupsFolder();
      if (!res.success) {
        throw new Error(res.message || "Could not open backups folder.");
      }
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Could not open backups folder.",
      );
    } finally {
      setOpening(false);
    }
  };

  const busy = backingUp || restoring || opening;

  return (
    <Card className="rounded-3xl shadow-xl border-0 mt-6">
      <div className="flex items-center gap-2 mb-2">
        <DatabaseOutlined className="text-amber-500 text-base" />
        <span className="font-semibold text-slate-700 text-sm uppercase tracking-wide">
          Backup &amp; Restore
        </span>
      </div>
      <Text type="secondary" className="block mb-4 text-sm">
        Automatic daily backups keep the last 7 days. Use these controls for a
        manual copy or to restore from a previous file. Restore replaces the
        current database and restarts the app.
      </Text>

      <Space wrap size="middle">
        <Button
          type="primary"
          size="large"
          icon={<CloudUploadOutlined />}
          loading={backingUp}
          disabled={busy && !backingUp}
          onClick={handleBackupNow}
          className="h-11 rounded-xl px-6"
        >
          Backup now
        </Button>
        <Button
          danger
          size="large"
          icon={<CloudDownloadOutlined />}
          loading={restoring}
          disabled={busy && !restoring}
          onClick={handleRestore}
          className="h-11 rounded-xl px-6"
        >
          Restore…
        </Button>
        <Button
          size="large"
          icon={<FolderOpenOutlined />}
          loading={opening}
          disabled={busy && !opening}
          onClick={handleOpenFolder}
          className="h-11 rounded-xl px-6"
        >
          Open backups folder
        </Button>
      </Space>
    </Card>
  );
}

export default BackupRestoreCard;
