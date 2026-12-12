import { ipcMain } from "electron";
import { settingService } from "../services/settingService.js";
import { messageHistoryRepo } from "../repositories/messageHistoryRepo.js";
import { httpGet, httpPost, withRetry } from "../utils/http.js";
import { deliveryDetailRepo } from "../repositories/deliveryDetailRepo.js";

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

      return { success: true, data: parseFloat(match[1]) };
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
      try {
        const setting = settingService.getSetting();
        if (!setting.smsApiKey || !setting.smsUrl || !setting.senderId) {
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

            const body = await withRetry(() =>
              httpPost(`${setting.smsUrl}/api/web/send/`, payload),
            );

            console.log("[SMS] API raw response:", body);

            let parsed = null;
            try {
              parsed = JSON.parse(body);
            } catch {
              console.error("[SMS] Non-JSON response");
            }

            console.log("[SMS] Parsed response:", parsed);

            if (parsed?.status === "AWAITED-DLR") {
              const groupId = String(parsed.groupID);
              const ids = String(parsed.MessageIDs ?? "")
                .split(",")
                .map((s) => s.trim());
              rows = chunk.map((recipient, idx) => ({
                recipient,
                group_id: groupId,
                message_id: ids[idx] || null,
                status: "PENDING",
              }));
              successCount += chunk.length;
              firstGroupId ??= groupId;
            } else {
              console.error("[SMS] Unexpected status:", parsed?.status, parsed);
              rows = failedRows(chunk);
              failedCount += chunk.length;
              const errText = parsed?.error ?? body;
              if (isFatal(errText)) {
                fatalError = errText;
                stoppedAt = i + chunk.length;
              }
            }
          } catch (err) {
            console.error("[SMS] Request error after retries:", err);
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
      }
    },
  );

  ipcMain.handle(
    "sms:getDeliveryReport",
    async (_, { groupId, campaignId }) => {
      try {
        const setting = settingService.getSetting();
        if (!setting.smsApiKey || !setting.smsUrl) {
          return { success: false, message: "SMS settings not configured." };
        }

        const url = new URL(`${setting.smsUrl}/api/report/delivery/`);
        url.searchParams.set("apikey", setting.smsApiKey);
        url.searchParams.set("groupid", groupId);
        url.searchParams.set("format", "json");

        const body = await withRetry(() => httpGet(url.toString()));
        console.log("[DLR] Raw response:", body);

        let records;
        try {
          const parsed = JSON.parse(body);
          records = Array.isArray(parsed) ? parsed : (parsed.report ?? []);
        } catch {
          return {
            success: false,
            message: "Unexpected delivery report response.",
          };
        }

        // SpringEdge confirmed status value is "DELIVRD" (not "DELIVERED").
        // Response shape: [{ id, Recipient, status, UpdatedTime }]
        const deliveredCount = records.filter(
          (r) => r.status === "DELIVRD",
        ).length;

        if (campaignId) {
          messageHistoryRepo.updateDelivery({
            campaign_id: campaignId,
            delivered_count: deliveredCount,
          });
        }

        return { success: true, data: { deliveredCount } };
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
