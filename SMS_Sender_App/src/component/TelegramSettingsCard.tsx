import { SaveOutlined, SendOutlined } from "@ant-design/icons";
import { Button, Card, Form, Input, Switch, message } from "antd";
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
      await AppSettingApiService.saveTelegramSetting({ ...values, updatedBy });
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
    <Card className="rounded-3xl shadow-xl border-0 mt-6">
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
