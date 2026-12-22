import {
  CloudUploadOutlined,
  DatabaseOutlined,
  FileTextOutlined,
  GithubOutlined,
  MailOutlined,
  MessageOutlined,
  SafetyCertificateOutlined,
  SendOutlined,
  SettingOutlined,
  TeamOutlined,
  ThunderboltFilled,
} from "@ant-design/icons";
import { Button, Card, Tag, message } from "antd";
import { useEffect, useState } from "react";
import aboutSetup from "../assets/about-setup.png";
import { APP_NAME } from "../constants/app";
import { AppInfoApiService } from "../service/AppInfoApiService";

const FEATURES = [
  {
    icon: <SendOutlined />,
    title: "Bulk SMS",
    desc: "Upload an Excel or CSV file and send one campaign to many parents.",
    tint: "#dbeafe",
    color: "#1d4ed8",
  },
  {
    icon: <MessageOutlined />,
    title: "Delivery status",
    desc: "Message History shows who received the SMS, who is pending, and who failed.",
    tint: "#fce7f3",
    color: "#be185d",
  },
  {
    icon: <ThunderboltFilled />,
    title: "Dashboard",
    desc: "Credits, campaigns sent today, and the delivery rate for the last 7 days.",
    tint: "#e0e7ff",
    color: "#4338ca",
  },
  {
    icon: <TeamOutlined />,
    title: "Users and roles",
    desc: "An admin creates users. A new user changes the temporary password on first login.",
    tint: "#dcfce7",
    color: "#15803d",
  },
  {
    icon: <SettingOutlined />,
    title: "Telegram reports",
    desc: "Optional campaign reports and a daily summary, set up from App Setting.",
    tint: "#e0f2fe",
    color: "#0369a1",
  },
  {
    icon: <CloudUploadOutlined />,
    title: "Backup and cleanup",
    desc: "The database is backed up on this PC. Old campaigns can be exported, then removed.",
    tint: "#fef3c7",
    color: "#b45309",
  },
  {
    icon: <DatabaseOutlined />,
    title: "Stored on this computer",
    desc: "History stays in a local database. Internet is used to send SMS and fetch delivery.",
    tint: "#f1f5f9",
    color: "#334155",
  },
  {
    icon: <SafetyCertificateOutlined />,
    title: "Login required",
    desc: "Passwords are hashed. The SMS key and Telegram token are not shown again after save.",
    tint: "#ede9fe",
    color: "#6d28d9",
  },
];

export default function AboutPage() {
  const [openingLogs, setOpeningLogs] = useState(false);
  const [version, setVersion] = useState("…");

  useEffect(() => {
    AppInfoApiService.getVersion()
      .then(setVersion)
      .catch(() => setVersion("unknown"));
  }, []);

  const handleOpenLogFolder = async () => {
    setOpeningLogs(true);
    try {
      const res = await window.api.openLogFolder();
      if (!res.success) {
        throw new Error(res.message || "Could not open log folder.");
      }
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Could not open log folder.",
      );
    } finally {
      setOpeningLogs(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50" style={{ textAlign: "left" }}>
      <section
        className="px-6 py-14 text-white"
        style={{
          background: "linear-gradient(135deg, #1d4ed8 0%, #2563eb 55%, #0ea5e9 100%)",
          textAlign: "center",
        }}
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-3xl shadow-lg">
          <ThunderboltFilled />
        </div>
        <h1
          className="mt-5 mb-0 font-bold tracking-tight text-white"
          style={{ fontSize: 36, lineHeight: 1.15 }}
        >
          {APP_NAME}
        </h1>
        <p
          className="text-base leading-7 text-blue-50"
          style={{
            maxWidth: 560,
            margin: "12px auto 0",
            textAlign: "center",
          }}
        >
          School notices, alerts, and parent SMS, sent from this computer. Set
          the app up once, then staff can send campaigns without changing any
          files.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Tag color="blue">Version {version}</Tag>
          <Tag>Windows</Tag>
          <Tag>SpringEdge SMS</Tag>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-6xl flex-col px-6 py-10" style={{ gap: 40 }}>
        <section>
          <h2 className="mb-1 text-2xl font-semibold text-slate-800">
            First day on a new PC
          </h2>
          <p className="mb-4 text-sm text-slate-500">
            Follow the drawing from left to right. Telegram and staff accounts
            can wait until SMS sending works.
          </p>
          <Card
            className="overflow-hidden rounded-3xl border-0 shadow-sm"
            styles={{ body: { padding: 12 } }}
          >
            <img
              src={aboutSetup}
              alt="Setup flow: sign in, App Setting, Excel file, send SMS, then check delivery"
              className="block h-auto w-full rounded-2xl"
            />
          </Card>
        </section>

        <section>
          <h2 className="mb-1 text-2xl font-semibold text-slate-800">
            What the app does
          </h2>
          <p className="mb-4 text-sm text-slate-500">
            The screens used every day, and the admin tools behind them.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => (
              <Card
                key={feature.title}
                hoverable
                className="rounded-2xl border-0 shadow-sm"
                styles={{ body: { padding: 20 } }}
              >
                <div
                  className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl text-lg"
                  style={{ background: feature.tint, color: feature.color }}
                >
                  {feature.icon}
                </div>
                <div className="font-semibold text-slate-800">{feature.title}</div>
                <div className="mt-1 text-sm leading-6 text-slate-500">
                  {feature.desc}
                </div>
              </Card>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Card className="rounded-3xl border-0 shadow-sm" styles={{ body: { padding: 28 } }}>
            <h2 className="m-0 text-xl font-semibold text-slate-800">Support</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              For setup or a problem on this PC, contact the developer.
            </p>
            <div className="mt-5 flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white">
                S
              </div>
              <div>
                <div className="font-semibold text-slate-800">Suryansh Sharma</div>
                <a
                  href="mailto:suryansh.sharma.dev@gmail.com"
                  className="mt-1 inline-flex items-center gap-2 text-sm text-blue-600"
                >
                  <MailOutlined />
                  suryansh.sharma.dev@gmail.com
                </a>
              </div>
            </div>
            <a
              href="https://github.com/Suryansh-Sharma/SMS-Sender-Application"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 text-sm text-slate-600"
            >
              <GithubOutlined />
              Project on GitHub
            </a>
          </Card>

          <Card className="rounded-3xl border-0 shadow-sm" styles={{ body: { padding: 28 } }}>
            <h2 className="m-0 text-xl font-semibold text-slate-800">
              If something goes wrong
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Logs stay on this computer. API keys and bot tokens are never
              written there. Send the log file if you ask for help.
            </p>
            <Button
              className="mt-5 rounded-xl"
              icon={<FileTextOutlined />}
              loading={openingLogs}
              onClick={handleOpenLogFolder}
              size="large"
            >
              Open log folder
            </Button>
          </Card>
        </section>

        <p className="pb-2 text-xs text-slate-400" style={{ textAlign: "center" }}>
          {APP_NAME} · Version {version} · © 2026 Suryansh Sharma
        </p>
      </div>
    </div>
  );
}
