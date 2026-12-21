import { LinkOutlined, SaveOutlined, SearchOutlined, SendOutlined } from "@ant-design/icons";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Steps,
  Switch,
  TimePicker,
  message,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useState } from "react";
import { AppSettingApiService } from "../service/AppSettingApiService";
import type { AppSettingResponse, TelegramChat } from "../types/appSetting";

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
  const [finding, setFinding] = useState(false);
  const [opening, setOpening] = useState(false);
  const [tokenSaved, setTokenSaved] = useState(setting.telegramBotTokenSet);
  const [chats, setChats] = useState<TelegramChat[]>([]);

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

  const tokenFromForm = () => form.getFieldValue("botToken") as string | undefined;

  const handleFindChats = async () => {
    setFinding(true);
    try {
      const found = await AppSettingApiService.findTelegramChats(tokenFromForm());
      setChats(found);
      if (found.length === 1) {
        form.setFieldValue("chatId", found[0].id);
        message.success(`Chat ID filled: ${found[0].title}`);
      } else if (found.length === 0) {
        message.warning(
          "No chat yet. Open the bot in Telegram, send /start, then try again.",
        );
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not find a chat ID.");
    } finally {
      setFinding(false);
    }
  };

  const handleOpenChatIdPage = async () => {
    setOpening(true);
    try {
      await AppSettingApiService.openTelegramChatIdPage(tokenFromForm());
      message.info(
        'In the page that opens, find "chat" and copy the number next to "id".',
      );
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Could not open the chat ID page.",
      );
    } finally {
      setOpening(false);
    }
  };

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

      <Steps
        direction="vertical"
        size="small"
        current={-1}
        className="mb-4"
        items={[
          {
            title: "Create a bot",
            description:
              "In Telegram, open @BotFather, send /newbot, and copy the token it gives you.",
          },
          {
            title: "Message the bot",
            description:
              "Open your new bot and send /start. For a group, add the bot and send any message in that group.",
          },
          {
            title: "Find the chat ID",
            description:
              "Paste the token below, then click Find chat ID. The app fills it in. You can also open the chat ID page and copy the number yourself.",
          },
          {
            title: "Test and save",
            description:
              "Turn on the reports you want, click Test Connection, then Save Telegram Settings.",
          },
        ]}
      />

      <Form form={form} layout="vertical" onFinish={handleSave} requiredMark="optional">
        <Form.Item
          name="botToken"
          label="Bot Token"
          extra={
            tokenSaved
              ? "A token is saved. Leave empty to keep it."
              : "Paste the token from @BotFather. It looks like 123456789:AA..."
          }
        >
          <Input.Password
            placeholder={tokenSaved ? "•••••••• (saved)" : "123456789:AA..."}
            size="large"
            className="rounded-xl"
            autoComplete="off"
          />
        </Form.Item>

        <div className="flex flex-wrap gap-3 mb-4">
          <Button
            size="large"
            icon={<SearchOutlined />}
            loading={finding}
            onClick={handleFindChats}
            className="h-11 rounded-xl"
          >
            Find chat ID
          </Button>
          <Button
            size="large"
            icon={<LinkOutlined />}
            loading={opening}
            onClick={handleOpenChatIdPage}
            className="h-11 rounded-xl"
          >
            Open chat ID page
          </Button>
        </div>

        {chats.length > 1 && (
          <Alert
            className="mb-4"
            type="info"
            showIcon
            message="More than one chat messaged this bot. Pick the one that should receive reports."
            description={
              <div className="flex flex-col gap-2 mt-2">
                {chats.map((chat) => (
                  <Button
                    key={chat.id}
                    onClick={() => {
                      form.setFieldValue("chatId", chat.id);
                      message.success(`Chat ID set to ${chat.id}`);
                    }}
                  >
                    {chat.title} ({chat.type}) — {chat.id}
                  </Button>
                ))}
              </div>
            }
          />
        )}

        <Form.Item
          name="chatId"
          label="Chat ID"
          extra="Filled by Find chat ID. A personal chat is a positive number. A group ID starts with -."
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
          extra="Local time. A day with no campaigns sends nothing. If the app was closed, the latest due summary is sent the next time it opens."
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
