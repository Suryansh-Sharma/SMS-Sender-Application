import { SaveOutlined, SendOutlined } from "@ant-design/icons";
import { Button, Card, Form, Input, Switch, TimePicker, message } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useState } from "react";
import { AppSettingApiService } from "../service/AppSettingApiService";
import type { AppSettingResponse } from "../types/appSetting";

type Props = {
  setting: AppSettingResponse;
  updatedBy?: string;
};

type FormValues = {
  botToken?: string;
  chatId?: string;
  enabled: boolean;
  dailySummaryEnabled: boolean;
  dailySummaryTime: Dayjs;
};

function TelegramSettingsCard({ setting, updatedBy }: Props) {
  const [form] = Form.useForm<FormValues>();
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [tokenSaved, setTokenSaved] = useState(setting.telegramBotTokenSet);

  useEffect(() => {
    form.setFieldsValue({
      botToken: "",
      chatId: setting.telegramChatId ?? "",
      enabled: !!setting.telegramEnabled,
      dailySummaryEnabled: !!setting.telegramDailySummaryEnabled,
      dailySummaryTime: dayjs(
        `2000-01-01T${setting.telegramDailySummaryTime || "21:00"}:00`,
      ),
    });
  }, [setting, form]);

  const handleTest = async () => {
    const { botToken, chatId } = form.getFieldsValue();
    setTesting(true);
    try {
      await AppSettingApiService.testTelegramConnection({ botToken, chatId });
      message.success("Test message sent. Check Telegram.");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Telegram test failed.");
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (values: FormValues) => {
    setSaving(true);
    try {
      await AppSettingApiService.saveTelegramSetting({
        botToken: values.botToken,
        chatId: values.chatId,
        enabled: values.enabled,
        dailySummaryEnabled: values.dailySummaryEnabled,
        dailySummaryTime: values.dailySummaryTime.format("HH:mm"),
        updatedBy,
      });
      if (values.botToken?.trim()) setTokenSaved(true);
      form.setFieldValue("botToken", "");
      message.success("Telegram settings saved.");
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Unable to save Telegram settings.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="rounded-3xl shadow-xl border-0">
      <div className="flex items-center gap-2 mb-4">
        <SendOutlined className="text-sky-500 text-base" />
        <span className="font-semibold text-slate-700 text-sm uppercase tracking-wide">
          Telegram Notifications
        </span>
      </div>

      <Form form={form} layout="vertical" onFinish={handleSave} requiredMark="optional">
        <Form.Item
          name="botToken"
          label="Bot Token"
          extra={
            tokenSaved
              ? "A token is saved. Leave empty to keep it."
              : "Create a bot with @BotFather in Telegram and paste its token."
          }
        >
          <Input.Password
            placeholder={tokenSaved ? "•••••••• (saved)" : "123456789:AA..."}
            size="large"
            className="rounded-xl"
            autoComplete="off"
          />
        </Form.Item>

        <Form.Item
          name="chatId"
          label="Chat ID"
          extra="Your user or group chat ID. Group IDs start with -."
          rules={[{ pattern: /^-?\d+$/, message: "Chat ID must be a number." }]}
        >
          <Input placeholder="e.g. 1294785942" size="large" className="rounded-xl" />
        </Form.Item>

        <Form.Item
          name="enabled"
          label="Send report after every campaign"
          valuePropName="checked"
        >
          <Switch />
        </Form.Item>

        <Form.Item
          name="dailySummaryEnabled"
          label="Send a daily summary"
          valuePropName="checked"
        >
          <Switch />
        </Form.Item>

        <Form.Item
          name="dailySummaryTime"
          label="Daily summary time"
          extra="Local time. If the app was closed then, the summary is sent the next time it opens."
          rules={[{ required: true, message: "Pick a time." }]}
        >
          <TimePicker format="HH:mm" size="large" className="rounded-xl w-full" needConfirm={false} />
        </Form.Item>

        <div className="flex gap-3 justify-end">
          <Button
            size="large"
            icon={<SendOutlined />}
            loading={testing}
            disabled={saving}
            onClick={handleTest}
            className="h-11 rounded-xl px-6"
          >
            Test Connection
          </Button>
          <Button
            type="primary"
            size="large"
            htmlType="submit"
            icon={<SaveOutlined />}
            loading={saving}
            disabled={testing}
            className="h-11 rounded-xl px-8"
          >
            Save Telegram Settings
          </Button>
        </div>
      </Form>
    </Card>
  );
}

export default TelegramSettingsCard;
