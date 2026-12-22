import { statsRepo } from "../repositories/statsRepo.js";
import { toCsv } from "../utils/csv.js";
import { reportService } from "./reportService.js";

const TIMEOUT_MS = 15_000;
const MAX_CAPTION = 1024; // Telegram's limit for a document caption
const MESSAGE_PREVIEW = 200; // characters of the SMS text shown in the report

const escapeHtml = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const nowIst = () =>
  new Date().toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" });

const preview = (text) => {
  const s = String(text ?? "");
  return s.length > MESSAGE_PREVIEW ? `${s.slice(0, MESSAGE_PREVIEW)}…` : s;
};

// Never log the URL: it contains the bot token.
async function callTelegram(token, method, body, isJson) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: isJson ? { "Content-Type": "application/json" } : undefined,
    body: isJson ? JSON.stringify(body) : body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  // A proxy or outage can return HTML instead of JSON.
  let json;
  try {
    json = await res.json();
  } catch {
    throw new Error(`Telegram returned an invalid response (HTTP ${res.status})`);
  }

  if (!json.ok) {
    throw new Error(json.description || `Telegram error (HTTP ${res.status})`);
  }
  return json.result;
}

const sendText = (token, chatId, html) =>
  callTelegram(
    token,
    "sendMessage",
    { chat_id: chatId, text: html, parse_mode: "HTML" },
    true,
  );

const sendFile = (token, chatId, csvString, filename, caption) => {
  const form = new FormData();
  form.append("chat_id", chatId);
  form.append("caption", caption.slice(0, MAX_CAPTION));
  form.append(
    "document",
    new Blob([csvString], { type: "text/csv" }),
    filename,
  );
  return callTelegram(token, "sendDocument", form, false);
};

export const telegramService = {
  testConnection: (token, chatId) =>
    sendText(token, chatId, "✅ NPS Communication Manager connected."),

  /**
   * Chats that have already messaged this bot. Telegram only returns recent
   * updates, so the person must send /start (or a group message) first.
   */
  findChats: async (token) => {
    const updates = await callTelegram(token, "getUpdates", {}, true);
    const chats = new Map();
    for (const update of updates || []) {
      const chat =
        update.message?.chat ||
        update.channel_post?.chat ||
        update.my_chat_member?.chat;
      if (chat?.id == null) continue;
      const id = String(chat.id);
      const title =
        chat.title ||
        [chat.first_name, chat.last_name].filter(Boolean).join(" ") ||
        chat.username ||
        id;
      chats.set(id, { id, title, type: chat.type || "chat" });
    }
    return [...chats.values()];
  },

  /**
   * Sent once after a campaign finishes.
   * campaign: { campaign_id, category, message, sent_by, total_recipients,
   *             total_token_used, failed_count, status, springedge_group_id }
   */
  sendCampaignReport: async (setting, campaign) => {
    const { telegramBotToken: token, telegramChatId: chatId } = setting;

    const lines = [
      "<b>📊 Campaign Report</b>",
      "",
      `<b>ID:</b> ${escapeHtml(campaign.campaign_id)}`,
      `<b>Category:</b> ${escapeHtml(campaign.category)}`,
      `<b>Sent by:</b> ${escapeHtml(campaign.sent_by || "—")}`,
      `<b>Time:</b> ${escapeHtml(nowIst())}`,
      `<b>Status:</b> ${escapeHtml(campaign.status)}`,
      "",
      `✅ Submitted: ${campaign.total_token_used}`,
      `❌ Failed: ${campaign.failed_count}`,
      `👥 Total: ${campaign.total_recipients}`,
    ];
    if (campaign.springedge_group_id) {
      lines.push(`<b>Group ID:</b> ${escapeHtml(campaign.springedge_group_id)}`);
    }
    lines.push("", `<b>Message:</b>\n${escapeHtml(preview(campaign.message))}`);

    await sendText(token, chatId, lines.join("\n"));

    const csv = reportService.buildCampaignDetailCsv(campaign.campaign_id);
    await sendFile(
      token,
      chatId,
      csv,
      `campaign_${campaign.campaign_id}.csv`,
      `Recipients for ${campaign.campaign_id}`,
    );
  },

  /**
   * Sent after a delivery-report refresh.
   * counts: { total, delivered, pending, failed } from deliveryDetailRepo.getCounts
   */
  sendDeliveryUpdate: async (setting, campaign, counts) => {
    const { telegramBotToken: token, telegramChatId: chatId } = setting;
    const isFinal = counts.pending === 0;

    const lines = [
      `<b>📬 Delivery Update${isFinal ? " (final)" : ""}</b>`,
      "",
      `<b>ID:</b> ${escapeHtml(campaign.campaign_id)}`,
      `<b>Category:</b> ${escapeHtml(campaign.category)}`,
      `<b>Time:</b> ${escapeHtml(nowIst())}`,
      "",
      `✅ Delivered: ${counts.delivered} / ${counts.total}`,
      `⏳ Pending: ${counts.pending}`,
      `❌ Failed: ${counts.failed}`,
    ];

    await sendText(token, chatId, lines.join("\n"));

    const csv = reportService.buildCampaignDetailCsv(campaign.campaign_id);
    await sendFile(
      token,
      chatId,
      csv,
      `delivery_${campaign.campaign_id}.csv`,
      `Delivery status for ${campaign.campaign_id}`,
    );
  },

  /** day is YYYY-MM-DD in local time. */
  sendDailySummary: async (setting, day) => {
    const { telegramBotToken: token, telegramChatId: chatId } = setting;
    const summary = statsRepo.getDailySummary(day);
    if (!summary.campaigns) {
      return false;
    }

    const lines = [
      `<b>📅 Daily Summary — ${escapeHtml(day)}</b>`,
      "",
      `📨 Campaigns: ${summary.campaigns}`,
      `👥 Recipients: ${summary.recipients}`,
      `✅ Delivered: ${summary.delivered}`,
      `❌ Failed: ${summary.failed}`,
    ];

    if (summary.byUser.length > 0) {
      lines.push("", "<b>By user</b>");
      for (const row of summary.byUser) {
        lines.push(
          `${escapeHtml(row.sentBy)}: ${row.campaigns} campaign(s), ${row.recipients} recipient(s)`,
        );
      }
    }

    await sendText(token, chatId, lines.join("\n"));

    const csv = toCsv(
      [
        "Campaign ID",
        "Category",
        "Recipients",
        "Delivered",
        "Failed",
        "Status",
        "Sent By",
        "Sent On",
      ],
      summary.campaignRows.map((c) => [
        c.campaign_id,
        c.category,
        c.total_recipients,
        c.delivered_count ?? 0,
        c.failed_count ?? 0,
        c.status,
        c.sent_by,
        c.sent_on,
      ]),
    );
    await sendFile(token, chatId, csv, `daily_${day}.csv`, `Campaigns on ${day}`);
    return true;
  },
};
