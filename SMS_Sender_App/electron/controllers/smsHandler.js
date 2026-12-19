import { ipcMain } from "electron";
import { deliveryDetailRepo } from "../repositories/deliveryDetailRepo.js";
import { messageHistoryRepo } from "../repositories/messageHistoryRepo.js";
import { dlrService } from "../services/dlrService.js";
import { settingService } from "../services/settingService.js";
import { telegramService } from "../services/telegramService.js";
import { httpGet, httpPost, withRetry } from "../utils/http.js";

export let isSending = false;

const CREDIT_CACHE_MS = 5 * 60_000;
let creditCache = { value: null, at: 0 };

export const smsHandler = () => {
  const FATAL_ERRORS = [
    "Invalid API Key",
    "Invalid Sender ID",
    "Invalid Template Match",
    "Insufficent", // SpringEdge's own spelling
    "Promo Time Exceeded",
    "Invalid Credentials or Inactive Account",
  ];
  const isFatal = (text) => FATAL_ERRORS.some((e) => String(text).includes(e));
  const failedRows = (list) =>
    list.map((recipient) => ({
      recipient,
      group_id: null,
      message_id: null,
      status: "FAILED",
    }));

  ipcMain.handle("sms:getCurrentCredit", async () => {
    try {
      if (
        creditCache.value !== null &&
        Date.now() - creditCache.at < CREDIT_CACHE_MS
      ) {
        return { success: true, data: creditCache.value };
      }

      const setting = settingService.getSetting();
      if (!setting.smsApiKey || !setting.smsUrl) {
        return {
          success: false,
          message: "SMS API key or URL is not configured.",
        };
      }

      const url = new URL(`${setting.smsUrl}/api/status/credit`);
      url.searchParams.set("apikey", setting.smsApiKey);

      const body = await withRetry(() => httpGet(url.toString()));
      const match = body.match(/<credits>([\d.]+)<\/credits>/);
      if (!match) {
        return {
          success: false,
          message: "Unexpected response from SMS provider.",
        };
      }

      const credits = parseFloat(match[1]);
      creditCache = { value: credits, at: Date.now() };
      return { success: true, data: credits };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to fetch SMS credit.",
      };
    }
  });

  ipcMain.handle(
    "sms:sendMessage",
    async (event, { recipients, message, category, sentBy, templateId }) => {
      isSending = true;
      try {
        const setting = settingService.getSetting();
        if (!setting.smsApiKey || !setting.smsUrl || !setting.senderId) {
          isSending = false;
          return {
            success: false,
            message: "SMS settings not fully configured.",
          };
        }

        const total = recipients.length;

        // Enforce daily SMS limit before sending anything.
        const todaySent = messageHistoryRepo.getTodaySentCount();
        const dailyLimit = setting.dailySmsLimit ?? 5000;
        if (todaySent + total > dailyLimit) {
          isSending = false;
          return {
            success: false,
            message: `Daily limit of ${dailyLimit} would be exceeded. Already sent ${todaySent} SMS today (${dailyLimit - todaySent} remaining).`,
          };
        }

        const campaignId = `CAMP-${Date.now()}`;
        messageHistoryRepo.createSending({
          campaign_id: campaignId,
          category,
          message,
          total_recipients: total,
          sent_by: sentBy,
        });

        let successCount = 0;
        let failedCount = 0;
        let firstGroupId = null;
        let fatalError = null;
        let stoppedAt = total;

        // SpringEdge hard limit: max 25 recipients per comma-separated request.
        // Inter-chunk delay keeps us under their 150 req/min rate limit.
        const CHUNK_SIZE = 25;
        const INTER_CHUNK_DELAY_MS = 450;
        for (let i = 0; i < total; i += CHUNK_SIZE) {
          const chunk = recipients.slice(i, i + CHUNK_SIZE);
          let rows;
          try {
            const payload = {
              apikey: setting.smsApiKey,
              sender: setting.senderId,
              to: chunk.join(","),
              message,
              format: "json",
            };
            if (templateId) {
              payload.dlttid = templateId; // Common SpringEdge parameter for DLT Template ID
              payload.dlt_template_id = templateId;
            }

            // No retry: after a timeout the SMS may already be sent, and
            // sending again would deliver (and charge) it twice.
            const body = await httpPost(
              `${setting.smsUrl}/api/web/send/`,
              payload,
            );

            let parsed = null;
            try {
              parsed = JSON.parse(body);
            } catch {
              // Never log the raw body — it may include provider payloads.
              console.error("[SMS] Non-JSON response");
            }

            if (parsed?.status === "AWAITED-DLR") {
              const groupId = String(parsed.groupID);
              const ids = String(parsed.MessageIDs ?? "")
                .split(",")
                .map((s) => s.trim());
              console.log(
                `[SMS] chunk ok status=${parsed.status} group=${groupId} ids=${ids.length}`,
              );
              rows = chunk.map((recipient, idx) => ({
                recipient,
                group_id: groupId,
                message_id: ids[idx] || null,
                status: "PENDING",
              }));
              successCount += chunk.length;
              firstGroupId ??= groupId;
            } else {
              console.error(
                "[SMS] Unexpected status:",
                parsed?.status ?? "(none)",
              );
              rows = failedRows(chunk);
              failedCount += chunk.length;
              const errText = parsed?.error ?? body;
              if (isFatal(errText)) {
                fatalError = errText;
                stoppedAt = i + chunk.length;
              }
            }
          } catch (err) {
            console.error(
              "[SMS] Request error:",
              err instanceof Error ? err.message : err,
            );
            rows = failedRows(chunk);
            failedCount += chunk.length;
            const errText = err.body ?? err.message;
            if (isFatal(errText)) {
              fatalError = errText;
              stoppedAt = i + chunk.length;
            }
          }
          deliveryDetailRepo.saveBatch(campaignId, rows);

          event.sender.send("sms:progress", {
            sent: Math.min(i + CHUNK_SIZE, total),
            total,
            successCount,
            failedCount,
          });

          if (fatalError) break;

          // Respect SpringEdge 150 req/min rate limit between chunks.
          if (i + CHUNK_SIZE < total) {
            await new Promise((res) => setTimeout(res, INTER_CHUNK_DELAY_MS));
          }
        }

        // Numbers after a fatal error were never sent; record them as failed.
        if (fatalError && stoppedAt < total) {
          const rest = recipients.slice(stoppedAt);
          deliveryDetailRepo.saveBatch(campaignId, failedRows(rest));
          failedCount += rest.length;
        }

        const campaignStatus =
          failedCount === 0
            ? "SENT"
            : successCount === 0
              ? "FAILED"
              : "PARTIAL";

        messageHistoryRepo.finishSending(campaignId, {
          total_token_used: successCount,
          failed_count: failedCount,
          status: campaignStatus,
          springedge_group_id: firstGroupId,
        });

        // Nothing was accepted, so there is no delivery report to wait for.
        if (successCount === 0) messageHistoryRepo.markDlrFinal(campaignId);

        if (
          setting.telegramEnabled &&
          setting.telegramBotToken &&
          setting.telegramChatId
        ) {
          try {
            await telegramService.sendCampaignReport(setting, {
              campaign_id: campaignId,
              category,
              message,
              sent_by: sentBy,
              total_recipients: total,
              total_token_used: successCount,
              failed_count: failedCount,
              status: campaignStatus,
              springedge_group_id: firstGroupId,
            });
          } catch (err) {
            console.error("[Telegram] report failed:", err.message);
          }
        }

        if (fatalError) {
          return {
            success: false,
            message: `${fatalError}: ${successCount} of ${total} sent.`,
          };
        }

        // A campaign where every chunk failed is a failure, not a success.
        if (campaignStatus === "FAILED") {
          return {
            success: false,
            message:
              "All messages failed to send. Check your API key and provider status.",
          };
        }

        return {
          success: true,
          data: {
            totalRecipients: total,
            successCount,
            failedCount,
            groupId: firstGroupId,
            campaignStatus,
          },
        };
      } catch (error) {
        return {
          success: false,
          message:
            error instanceof Error ? error.message : "Failed to send SMS.",
        };
      } finally {
        isSending = false;
      }
    },
  );

  ipcMain.handle(
    "sms:getDeliveryReport",
    async (_, { groupId, campaignId }) => {
      try {
        const counts = await dlrService.refreshCampaign(campaignId, groupId);
        return {
          success: true,
          data: { deliveredCount: counts.delivered, ...counts },
        };
      } catch (error) {
        return {
          success: false,
          message:
            error instanceof Error
              ? error.message
              : "Failed to fetch delivery report.",
        };
      }
    },
  );
};
