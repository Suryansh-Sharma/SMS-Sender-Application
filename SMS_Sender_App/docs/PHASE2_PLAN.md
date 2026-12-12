# Phase 2: Plan & Tickets

**Goal:** make every campaign traceable (per-recipient delivery status, CSV export, Telegram reports), then add WhatsApp as a second channel.

**Order:**
- **Part A: Reporting & delivery.** Uses only the existing SMS integration, no outside dependencies. Start now.
- **Part B: WhatsApp.** Blocked until the client and SpringEdge confirm WhatsApp access (see [B0](#b0-prerequisites-from-client--springedge)).

| Target | Tickets |
|---|---|
| **Milestone 1 (first release, ASAP)** | A1 – A6 |
| Milestone 2 | A7 – A9 |
| When WhatsApp access is ready | B1 – B4 |

---

## How to use this plan

Every ticket is marked with who writes each part:

| Mark | Meaning |
|---|---|
| 🧑 **You** | Write it yourself using the guide in the ticket. These are the parts worth learning: data modelling, SQL, API integration, async code. |
| 🤖 **AI** | Ask Claude to write it with the prompt in the ticket, then **read the whole diff** before merging. These are repetitive parts (forms, table columns, wiring the same pattern again). |
| 🤝 **Split** | The ticket has both. Do your part first, then the AI does the rest on top of it. |

**Rules so learning doesn't eat your time**
1. **Timebox.** Stuck for 30 min on a 🧑 part? Ask Claude for a *hint* ("what's wrong with this function?"), not the full solution. Stuck for 60 min? Ask for the solution, then type it yourself and make sure you understand every line.
2. **Read the existing code first.** Each guide names the file to copy the pattern from. Most of Phase 2 repeats patterns already in the app.
3. **Test each step before the next.** The guides end with a "Test" list. Don't move on until it passes.
4. **Write one line in your learning log after each ticket** (bottom of this file). Writing it down is what makes it stick.

### The app's layers (you'll touch these in every ticket)

```
React page  →  src/service/XApiService.ts  →  window.api.x()  (preload.js)
     →  ipcMain.handle("x:y")  (electron/controllers)
     →  xService  (electron/services: validation, rules)
     →  xRepo     (electron/repositories: SQL only)
     →  db (better-sqlite3)
```

When you add a new backend feature end to end, you touch these files in this order: **repo → service → controller → main.js (register) → preload.js → `src/types/electron.d.ts` → src/service → page.**

### better-sqlite3 quick reference

```js
db.prepare("SELECT * FROM t WHERE id = ?").get(id);       // one row or undefined
db.prepare("SELECT * FROM t").all();                       // array of rows
db.prepare("UPDATE t SET a = ? WHERE id = ?").run(a, id);  // { changes, lastInsertRowid }

// named parameters: pass an object, use @name in SQL
db.prepare("INSERT INTO t (a, b) VALUES (@a, @b)").run({ a: 1, b: 2 });

// transaction: everything inside succeeds together or rolls back together
const saveAll = db.transaction((rows) => {
  for (const r of rows) stmt.run(r);
});
saveAll(rows);
```

All calls are **synchronous** (no `await` needed). That's normal for better-sqlite3.

---

## Git workflow

```
main                       ← production, always stable
 └── develop               ← integration; every ticket merges here first
      ├── feature/A1-db-schema
      ├── feature/A2-per-recipient-tracking
      └── ...
```

**One-time setup**
```bash
git checkout main && git pull
git checkout -b develop
git push -u origin develop
```

**Every ticket**
```bash
git checkout develop && git pull
git checkout -b feature/<ticket>-<short-name>
# ...work, commit in small steps (one commit per working step is ideal)...
git push -u origin feature/<ticket>-<short-name>
# GitHub: open a PR feature/... → develop, read your own diff, merge
```

**Release**
```bash
git checkout main && git merge develop && git push
npm run build:win
```

**Commit prefixes:** `feat:` new feature · `fix:` bug fix · `refactor:` same behaviour, cleaner code · `chore:` config/deps · `docs:` docs only

---

## Dependency map

```mermaid
flowchart LR
  A1[A1 Schema] --> A2[A2 Per-recipient tracking]
  A2 --> A3[A3 Delivery report UI]
  A2 --> A4[A4 CSV export]
  A4 --> A5[A5 Telegram reports]
  A5 --> A6[A6 Startup DLR catch-up]
  A5 --> A7[A7 Daily summary]
  A4 --> A8[A8 Auto-cleanup]
  A2 --> A9[A9 Analytics]
  B0{{B0 Client + SpringEdge}} --> B1[B1 WA settings]
  B1 --> B2[B2 WA handler] --> B3[B3 Channel selector] --> B4[B4 WA history]
  A2 --> B2
```

---

## Design decisions (apply to all tickets)

1. **Desktop-safe: do the work now, catch up on next start.** Users can close the app at any moment, so never rely on `setTimeout`. Anything time-based (DLR refresh, daily summary) runs on the next app start if it was missed.
2. **Match delivery reports by phone number, not message ID.** SpringEdge's DLR returns `[{ id, Recipient, status, UpdatedTime }]`. The number is always there; whether the send response includes `MessageIDs` is **not verified yet**. Store `message_id` when you have it, but key updates on `(campaign_id, recipient)`.
3. **Pending vs final status.** `PENDING` and `AWAITED-DLR` are pending. Everything else (`DELIVRD`, `UNDLIVRD`, `FAILED`, `EXPIRED`, `REJECTD`…) is final. Confirm the real list in A2.
4. **Telegram is best-effort.** If it fails, log the error and carry on. Never fail a campaign because of Telegram, and cap the wait at about 15 s.
5. **Secrets.** Encrypt keys and tokens with `safeStorage` (the pattern already in `settingRepo.js`). Never log tokens or URLs containing `apikey`.
6. **One CSV helper.** `electron/utils/csv.js` is shared by export, Telegram and cleanup backups.

---

# Part A: Reporting & delivery (SMS)

## A1: Database schema migration

| | |
|---|---|
| **Who** | 🧑 **You** (all of it) |
| **Branch** | `feature/A1-db-schema` |
| **Effort** | 1–1.5 h |
| **Files** | `electron/db/db.js`, `electron/repositories/settingRepo.js` |
| **You learn** | Safe migrations, SQLite upserts |

### What to build
- `message_history.dlr_final INTEGER DEFAULT 0`
- `app_setting` columns: `telegramBotToken TEXT`, `telegramChatId TEXT`, `telegramEnabled INTEGER DEFAULT 0`, `telegramDailySummaryEnabled INTEGER DEFAULT 0`, `telegramDailySummaryTime TEXT DEFAULT '21:00'`, `telegramLastDailySummaryOn TEXT`, `dataRetentionDays INTEGER DEFAULT 90`
- New table `delivery_detail` + 2 indexes
- Fix `settingRepo.saveSettings` so it stops wiping columns

### Concepts (read first)
- **Why migrations must be re-runnable:** `db.js` runs on **every** app start. `CREATE TABLE IF NOT EXISTS` is safe to repeat. `ALTER TABLE ... ADD COLUMN` is not: the second time, SQLite throws `duplicate column name`. SQLite has no `ADD COLUMN IF NOT EXISTS`, so wrap it in try/catch. The file already does this for `delivered_count` (look at it).
- **Why `INSERT OR REPLACE` is dangerous:** it **deletes** the old row and inserts a new one. Any column not listed in the statement goes back to NULL/default. Once Telegram settings exist, saving the SMS settings form would erase them. An **upsert** updates only the columns you list:
  ```sql
  INSERT INTO app_setting (id, a, b) VALUES (1, ?, ?)
  ON CONFLICT(id) DO UPDATE SET a = excluded.a, b = excluded.b;
  ```
  `excluded.a` means "the value I tried to insert".

### Steps
1. In `db.js`, add a small helper below the table creation. Only ignore the "already exists" error; rethrow anything else:
   ```js
   const addColumn = (table, definition) => {
     try {
       db.prepare(`ALTER TABLE ${table} ADD COLUMN ${definition}`).run();
     } catch (err) {
       // TODO: if err.message does NOT include "duplicate column", rethrow it
     }
   };
   ```
2. Replace the existing `delivered_count` try/catch with `addColumn("message_history", "delivered_count INTEGER DEFAULT 0")`, then add `dlr_final` and the 7 `app_setting` columns the same way.
3. Create `delivery_detail`:
   ```sql
   CREATE TABLE IF NOT EXISTS delivery_detail (
     id          INTEGER PRIMARY KEY AUTOINCREMENT,
     campaign_id TEXT NOT NULL,
     recipient   TEXT NOT NULL,
     message_id  TEXT,
     status      TEXT DEFAULT 'PENDING',
     updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
   )
   ```
   Then two indexes, each in its own `db.prepare(...).run()`:
   ```sql
   CREATE INDEX IF NOT EXISTS idx_delivery_campaign ON delivery_detail(campaign_id)
   CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_recipient ON delivery_detail(campaign_id, recipient)
   ```
   The unique index guarantees one row per number per campaign. A2 relies on it.
4. In `settingRepo.saveSettings`, change `INSERT OR REPLACE INTO` to `INSERT INTO`, and after `VALUES (...)` add `ON CONFLICT(id) DO UPDATE SET` listing every column except `id` and `appInstalledOn` (keep the install date). `settingsLastUpdatedOn = CURRENT_TIMESTAMP` can be set directly.

### Pitfalls
- `db.prepare()` runs **one** statement. Don't put two `CREATE` statements in one string.
- Don't add a `FOREIGN KEY` to `delivery_detail`. `message_history.campaign_id` isn't `UNIQUE`, so SQLite rejects it.

### Test
- [ ] `npm run dev` with your existing `app.db`: starts, old campaigns still visible
- [ ] Restart a second time: still starts (proves the migrations re-run safely)
- [ ] Open `app.db` in [DB Browser for SQLite](https://sqlitebrowser.org/) (the path is printed as `DB Path:` in the terminal) and check the new columns and table exist
- [ ] Save the settings page, then confirm `appInstalledOn` didn't change

```bash
git commit -m "feat: add Phase 2 schema for delivery tracking, Telegram and retention"
```

---

## A2: Per-recipient delivery tracking

| | |
|---|---|
| **Who** | 🧑 **You** (all of it). This is the most important ticket to understand. |
| **Branch** | `feature/A2-per-recipient-tracking` |
| **Effort** | 3–4 h |
| **Files** | `electron/utils/http.js` (new), `electron/repositories/deliveryDetailRepo.js` (new), `electron/services/dlrService.js` (new), `electron/repositories/messageHistoryRepo.js`, `electron/controllers/smsHandler.js` |
| **You learn** | 1-to-many data modelling, transactions, upserts, reading real API responses, refactoring |

### Concepts
- **1-to-many:** one row in `message_history` (the campaign) has many rows in `delivery_detail` (one per phone number), linked by `campaign_id`.
- **Why a transaction:** if the app crashes between saving the campaign and saving its 500 recipient rows, you'd have a campaign with no recipients. Wrapping both in `db.transaction()` means both are saved or neither is.
- **Upsert on DLR:** using `INSERT ... ON CONFLICT(campaign_id, recipient) DO UPDATE` (made possible by A1's unique index) handles both cases: updating existing rows, and **backfilling** rows for old campaigns sent before this feature.

### Step 0: see the real data (do this first, 15 min)
Send a test campaign to 2–3 of your own numbers. `smsHandler.js` already logs `[SMS] API raw response` and `[DLR] Raw response`. Click Refresh in Message History after a minute. Copy both responses into this doc:

```
Send response:  <paste here>
DLR response:   <paste here>
Status values seen:  <e.g. DELIVRD, ...>
Recipient format in DLR:  <e.g. 919876543210 or 9876543210?>
```

You store numbers as 10 digits (`9876543210`). If the DLR returns `91…`, normalise with `String(r.Recipient).slice(-10)` before matching.

### Step 1: move the HTTP helpers out (refactor, 15 min)
Create `electron/utils/http.js` and **move** `httpGet`, `httpPost` and `withRetry` (plus the two constants) from `smsHandler.js` into it, adding `export` to each. Import them back in `smsHandler.js`. The app must behave exactly the same. Commit this on its own:
```bash
git commit -m "refactor: move HTTP helpers to utils/http.js"
```

### Step 2: `deliveryDetailRepo.js`
Follow the style of `messageHistoryRepo.js`:
```js
import { db } from "../db/db.js";

const PENDING = ["PENDING", "AWAITED-DLR"];

export const deliveryDetailRepo = {
  // rows: [{ recipient, message_id, status }]
  saveBatch: (campaignId, rows) => {
    // TODO: prepare one INSERT with @campaign_id, @recipient, @message_id, @status
    // TODO: db.transaction over rows, run it
  },

  // records: [{ recipient, status, updated_at }]
  upsertStatuses: (campaignId, records) => {
    // TODO: INSERT ... ON CONFLICT(campaign_id, recipient)
    //       DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at
    // TODO: run inside a transaction
  },

  getByCampaign: (campaignId) => {
    // TODO: SELECT recipient, message_id, status, updated_at ... ORDER BY recipient
  },

  getCounts: (campaignId) => {
    // TODO: one query returning { total, delivered, pending }
    //   SUM(CASE WHEN status = 'DELIVRD' THEN 1 ELSE 0 END) AS delivered
    //   SUM(CASE WHEN status IN ('PENDING','AWAITED-DLR') THEN 1 ELSE 0 END) AS pending
    // then return { ...row, failed: row.total - row.delivered - row.pending }
  },
};
```

### Step 3: `messageHistoryRepo.js` additions
- `saveWithRecipients(campaign, rows)`: a `db.transaction` that calls the existing `save(campaign)` and then `deliveryDetailRepo.saveBatch(campaign.campaign_id, rows)`.
- `markDlrFinal(campaignId)`: `UPDATE message_history SET dlr_final = 1 WHERE campaign_id = ?`
- `getPendingDlrCampaigns(days)`:
  ```sql
  SELECT * FROM message_history
  WHERE dlr_final = 0
    AND springedge_group_id IS NOT NULL
    AND sent_on >= datetime('now', ?)      -- pass `-${days} days`
  ORDER BY sent_on
  ```

### Step 4: change `sms:sendMessage` in `smsHandler.js`
1. Move `const campaignId = \`CAMP-${Date.now()}\`` to **before** the loop.
2. Add `const detailRows = [];` before the loop.
3. In each branch of the loop, push one row per number in `chunk`:
   - accepted (`AWAITED-DLR`): `{ recipient, message_id: null, status: "PENDING" }`
   - rejected status, non-JSON response, or caught error: `status: "FAILED"`
   - if Step 0 showed `MessageIDs` in the response, fill `message_id`. If not, leave it null.
4. Replace `messageHistoryRepo.save({...})` with `messageHistoryRepo.saveWithRecipients({...}, detailRows)`, using `campaignId`.

### Step 5: `dlrService.js`, the reusable DLR refresh
A6 will call this on startup, so it can't live inside the IPC handler.
```js
import { httpGet, withRetry } from "../utils/http.js";
import { settingService } from "./settingService.js";
import { deliveryDetailRepo } from "../repositories/deliveryDetailRepo.js";
import { messageHistoryRepo } from "../repositories/messageHistoryRepo.js";

export const dlrService = {
  // returns { total, delivered, failed, pending }
  refreshCampaign: async (campaignId, groupId) => {
    // 1. build the URL exactly like sms:getDeliveryReport does today
    // 2. fetch + JSON.parse (same Array.isArray / parsed.report handling)
    // 3. map records → { recipient: last 10 digits, status, updated_at: r.UpdatedTime }
    // 4. deliveryDetailRepo.upsertStatuses(campaignId, mapped)
    // 5. const counts = deliveryDetailRepo.getCounts(campaignId)
    // 6. messageHistoryRepo.updateDelivery({ campaign_id, delivered_count: counts.delivered })
    // 7. if counts.pending === 0 → messageHistoryRepo.markDlrFinal(campaignId)
    // 8. return counts
  },
};
```
Then make `sms:getDeliveryReport` a thin wrapper: call `dlrService.refreshCampaign(campaignId, groupId)` and return `{ success: true, data: { deliveredCount: counts.delivered, ...counts } }`. Keep `deliveredCount` so the current UI still works.

### Pitfalls
- Throw errors inside `dlrService` and let the IPC handler's existing try/catch turn them into `{ success: false }`.
- Don't log the full DLR URL: it contains the API key.

### Test
- [ ] Send to 3 numbers: `delivery_detail` has 3 `PENDING` rows with the right `campaign_id`
- [ ] Put one invalid-but-10-digit number in the Excel: its row ends up `FAILED` (or `UNDLIVRD` after DLR)
- [ ] Refresh DLR: rows change to `DELIVRD`, `delivered_count` matches, `dlr_final = 1` once none are pending
- [ ] Refresh an **old** campaign: rows get backfilled

```bash
git commit -m "feat: track delivery status per recipient"
```

---

## A3: Delivery report UI (Message History)

| | |
|---|---|
| **Who** | 🤝 **Split.** 🧑 You: backend + IPC wiring. 🤖 AI: table columns + Drawer UI. |
| **Branch** | `feature/A3-delivery-report-ui` |
| **Effort** | 2–3 h (you ~1.5 h) |
| **You learn** | Wiring one feature through all layers, correlated subqueries |

### 🧑 Your part: backend + wiring
1. **Bug fix:** in `messageHistoryRepo.js`, `allowedSortFields` has `"failed_counts"`; the column is `failed_count`.
2. **Pending count per campaign:** change the `getPaginated` query to add a **correlated subquery**, which runs once per campaign row:
   ```sql
   SELECT m.*,
     (SELECT COUNT(*) FROM delivery_detail d
       WHERE d.campaign_id = m.campaign_id
         AND d.status IN ('PENDING','AWAITED-DLR')) AS pending_count
   FROM message_history m
   ORDER BY m.${sortBy} ${sortOrder}
   LIMIT ? OFFSET ?
   ```
3. **New IPC `delivery:getByCampaign`**, following the layer order:
   - `messageHistoryService.getDeliveryDetail(campaignId)` → `deliveryDetailRepo.getByCampaign`
   - in `messageHistoryHandler.js`: `ipcMain.handle("delivery:getByCampaign", async (_, { campaignId }) => ...)`
   - `preload.js`: `getDeliveryDetail: (campaignId) => ipcRenderer.invoke("delivery:getByCampaign", { campaignId })`
   - `src/types/messageHistory.ts`: add `dlr_final`, `delivered_count`, `pending_count` to `MessageHistory`; add a `DeliveryDetail` type
   - `src/types/electron.d.ts`: declare `getDeliveryDetail`
   - `src/service/MessageApiService.ts`: add `getDeliveryDetail`
4. Check it from DevTools console (open automatically in dev): `await window.api.getDeliveryDetail("CAMP-...")` should print the rows.

### 🤖 AI part: prompt
> Implement the A3 UI part from `docs/PHASE2_PLAN.md`. The backend `window.api.getDeliveryDetail` and the `pending_count` / `dlr_final` / `delivered_count` fields already exist. In `MessageHistoryPage.tsx`: add Delivered `x / total`, Pending and DLR state (Final/Pending tag) columns; disable Refresh when `dlr_final = 1` or there's no group ID; add a "View recipients" button that opens an AntD Drawer with a table (recipient, status tag, updated at) and a status filter. Campaigns without detail rows should show aggregate counts only.

**Review the diff for:** no new IPC channels added (you already made them), types match yours, no `any`.

### Test
- [ ] Sort by Failed works (bug fixed)
- [ ] Drawer lists the right numbers; filter by status works
- [ ] Refresh disabled on finalised campaigns

```bash
git commit -m "feat: show per-recipient delivery report in message history"
```

---

## A4: CSV export

| | |
|---|---|
| **Who** | 🤝 **Split.** 🧑 You: `csv.js`, builders, IPC + save dialog. 🤖 AI: buttons on the page. |
| **Branch** | `feature/A4-csv-export` |
| **Effort** | 2 h (you ~1.5 h) |
| **You learn** | CSV escaping rules, Unicode/BOM, Electron native dialogs, file writing |

### Concepts
- **CSV escaping rules.** A field must be wrapped in double quotes if it contains a comma, a double quote, or a newline. Inside a quoted field, each `"` becomes `""`. Example: `He said "hi", ok` → `"He said ""hi"", ok"`.
- **BOM:** Excel assumes a CSV is in the old Windows encoding unless the file starts with the invisible character `﻿`. Without it, Hindi text shows as garbage.
- **Line endings:** use `\r\n` between rows (what Excel expects on Windows).

### 🧑 Your part
1. **`electron/utils/csv.js`**
   ```js
   const escapeField = (value) => {
     // TODO: null/undefined → ""
     // TODO: convert to string; if it contains , " \r or \n → wrap in quotes and double inner quotes
   };

   export const toCsv = (headers, rows) => {
     // TODO: "﻿" + each row (headers first) mapped with escapeField, joined by ","
     //       rows joined by "\r\n"
   };
   ```
2. **`electron/services/reportService.js`**, which returns strings (A5 and A8 reuse these):
   - `buildAllCampaignsCsv()`: query all campaigns with `pending_count` (reuse A3's subquery) → headers `Campaign ID, Category, Message, Total Recipients, Delivered, Failed, Pending, Status, Sent By, Sent On`. Cut the message to 100 chars.
   - `buildCampaignDetailCsv(campaignId)`: `deliveryDetailRepo.getByCampaign` → `Recipient, Message ID, Status, Updated At`
3. **`electron/controllers/reportHandler.js`**: two handlers, registered in `main.js`, exposed in `preload.js` + `electron.d.ts`:
   ```js
   import { BrowserWindow, dialog, ipcMain } from "electron";
   import fs from "fs";

   ipcMain.handle("report:exportCampaignDetail", async (event, { campaignId }) => {
     const win = BrowserWindow.fromWebContents(event.sender);
     const { canceled, filePath } = await dialog.showSaveDialog(win, {
       defaultPath: `${campaignId}.csv`,
       filters: [{ name: "CSV", extensions: ["csv"] }],
     });
     if (canceled || !filePath) return { success: false, canceled: true };
     // TODO: build csv, fs.writeFileSync(filePath, csv, "utf8"), return { success: true, filePath }
   });
   ```

### 🤖 AI part: prompt
> Implement the A4 UI part from `docs/PHASE2_PLAN.md`. `window.api.exportAllCampaigns()` and `window.api.exportCampaignDetail(campaignId)` already exist and return `{ success, canceled?, filePath? }`. Add an "Export All" button to the MessageHistoryPage header and an export icon button on each row. Show a success message with the file path; show nothing if canceled.

### Test
- [ ] A message containing a comma and `"quotes"` opens in Excel as one cell
- [ ] Hindi text displays correctly in Excel
- [ ] Cancelling the dialog does nothing

```bash
git commit -m "feat: export campaigns and recipient details as CSV"
```

---

## A5: Telegram reports

| | |
|---|---|
| **Who** | 🤝 **Split.** 🧑 You: `telegramService.js` + the hook in `smsHandler`. 🤖 AI: settings storage + settings UI. |
| **Branch** | `feature/A5-telegram-reports` |
| **Effort** | 4 h (you ~2 h) |
| **You learn** | `fetch`, JSON vs multipart requests, timeouts, isolating failures |

### Setup (10 min, before coding)
1. In Telegram, message **@BotFather** → `/newbot` → copy the token.
2. Send any message to your new bot (or add it to a group and send a message there).
3. Open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser → find `"chat":{"id": ...}`. That's your chat ID. Group IDs are negative (e.g. `-100123...`).

### Concepts
- Electron's Node has **`fetch`, `FormData`, `Blob`** built in, so no library is needed.
- **Text message:** POST JSON to `/sendMessage`.
- **File:** POST `FormData` to `/sendDocument`. **Don't set the `Content-Type` header yourself**; `fetch` adds it with the correct multipart boundary.
- **Timeout:** `fetch(url, { signal: AbortSignal.timeout(15000) })` aborts after 15 s.
- Telegram always returns `{ ok: true, result }` or `{ ok: false, description }`. Check `ok`.
- **HTML parse mode:** user text (category, message, names) must have `&`, `<` and `>` escaped, or Telegram rejects the message. Limits: message 4096 chars, caption 1024.

### 🧑 Your part: `electron/services/telegramService.js`
```js
const TIMEOUT_MS = 15_000;

const escapeHtml = (s) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function callTelegram(token, method, body, isJson) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: isJson ? { "Content-Type": "application/json" } : undefined,
    body: isJson ? JSON.stringify(body) : body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = await res.json();
  // TODO: if !json.ok throw new Error(json.description)
  return json.result;
}

const sendText = (token, chatId, html) =>
  callTelegram(token, "sendMessage", { chat_id: chatId, text: html, parse_mode: "HTML" }, true);

const sendFile = (token, chatId, csvString, filename, caption) => {
  const form = new FormData();
  form.append("chat_id", chatId);
  form.append("caption", caption);
  form.append("document", new Blob([csvString], { type: "text/csv" }), filename);
  return callTelegram(token, "sendDocument", form, false);
};

export const telegramService = {
  testConnection: (token, chatId) => sendText(token, chatId, "✅ NPS Communication Manager connected."),

  // campaign = the object you saved in smsHandler
  sendCampaignReport: async (setting, campaign) => {
    // TODO: build HTML lines: <b>📊 Campaign Report</b>, ID, category, sent by, time,
    //       submitted / failed / total, group ID (escapeHtml every user value)
    // TODO: sendText(...)
    // TODO: sendFile(...) with reportService.buildCampaignDetailCsv(campaign.campaign_id)
  },

  sendDeliveryUpdate: async (setting, campaign, counts) => {
    // TODO: <b>📬 Delivery Update</b> + delivered / failed / pending, then the updated CSV
  },
};
```
**Never `console.log` the URL or the token.** Log `err.message` only.

**Hook into `smsHandler.js`.** After `saveWithRecipients(...)` and before `return`:
```js
if (setting.telegramEnabled && setting.telegramBotToken && setting.telegramChatId) {
  try {
    await telegramService.sendCampaignReport(setting, campaignData);
  } catch (err) {
    console.error("[Telegram] report failed:", err.message); // never fail the campaign
  }
}
```

### 🤖 AI part: prompt
> Implement the A5 settings part from `docs/PHASE2_PLAN.md`. `telegramService.testConnection(token, chatId)` already exists. Add: `settingRepo.saveTelegramSettings` (UPDATE app_setting WHERE id=1, encrypt `telegramBotToken` with safeStorage like `smsApiKey`, and decrypt it in `getSettings`); `settingService` validation; IPC `setting:saveTelegram` and `telegram:testConnection` in `settingHandlers.js`, plus preload, `electron.d.ts` and `AppSettingApiService` additions; update `AppSettingResponse`; a "Telegram Notifications" section in `AppSetupPage.tsx` with Bot Token (password input, help "Create via @BotFather"), Chat ID, a Test Connection button and a "Send report after every campaign" switch. Leaving the token empty must keep the saved one.

**Review the diff for:** the token is encrypted before saving; it isn't logged; saving SMS settings doesn't touch the Telegram columns.

### Test
- [ ] Test Connection with the right ID → message arrives; wrong ID → clear error
- [ ] Send a campaign → summary + CSV arrive in Telegram
- [ ] Turn Wi-Fi off for Telegram only (or use a wrong token) → the campaign still succeeds, and the error appears in the terminal

```bash
git commit -m "feat: send campaign report and CSV to Telegram after each send"
```

---

## A6: Startup DLR catch-up

| | |
|---|---|
| **Who** | 🧑 **You** (all of it, small) |
| **Branch** | `feature/A6-startup-dlr-catchup` |
| **Effort** | 1 h |
| **Files** | `electron/services/dlrCatchupService.js` (new), `electron/main.js` |
| **You learn** | Background async work, fire-and-forget, rate limiting |

### Concepts
- **Fire-and-forget:** calling an async function **without `await`** lets the rest of `whenReady` continue (the window opens immediately). Always add `.catch(...)`, or an error becomes an unhandled rejection.
- **Rate limit with a sleep:** `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));` then `await sleep(1000)` between requests. This `setTimeout` is fine: it only spaces out requests while the app is running.

### Steps
```js
export async function runDlrCatchup() {
  const campaigns = messageHistoryRepo.getPendingDlrCampaigns(7);
  if (campaigns.length === 0) return;
  const setting = settingService.getSetting();
  let done = 0;

  for (const c of campaigns) {
    try {
      const before = c.delivered_count ?? 0;
      const counts = await dlrService.refreshCampaign(c.campaign_id, c.springedge_group_id);
      // TODO: only send a Telegram update if Telegram is enabled AND
      //       counts.delivered !== before (otherwise every restart spams the chat)
    } catch (err) {
      console.error(`[DLR catch-up] ${c.campaign_id}:`, err.message); // keep going
    }
    done++;
    console.log(`DLR catch-up: ${done}/${campaigns.length} campaigns updated`);
    await sleep(1000);
  }
}
```
In `main.js`, after `createWindow();`:
```js
runDlrCatchup().catch((err) => console.error("DLR catch-up failed:", err));
```
Settings may not exist yet (fresh install). `settingService.getSetting()` throws in that case, so put the `getSetting()` call inside a try and return early.

### Test
- [ ] Send a campaign, close the app immediately, wait 2 min, reopen → terminal shows catch-up, the campaign gets delivery data, Telegram gets one update
- [ ] Restart again → no duplicate Telegram message
- [ ] Fresh install (rename `app.db`) → no crash

```bash
git commit -m "feat: catch up pending delivery reports on app start"
```

**🎯 Milestone 1 checkpoint:** test A1–A6 together on `develop`, especially confirming a normal SMS campaign still works end to end. Then merge to `main` and build the installer.

---

## A7: Telegram daily summary

| | |
|---|---|
| **Who** | 🤝 **Split.** 🧑 You: the trigger logic. 🤖 AI: the summary query, message text, settings UI. |
| **Branch** | `feature/A7-telegram-daily-summary` |
| **Effort** | 2 h (you ~45 min) |
| **You learn** | Date logic that survives the app being closed |

### 🧑 Your part: `checkDailySummary()` in `electron/services/dailySummaryService.js`
**Logic:** work out *which day's* summary is due, then send it only if it hasn't been sent yet.
- If now is **at or after** the summary time → the due day is **today**.
- If now is **before** the summary time → the due day is **yesterday** (it covers the case where the app was closed at 21:00 last night).
- If `telegramLastDailySummaryOn >= dueDay` → already sent, stop.
- Otherwise send the summary for `dueDay`, then save `telegramLastDailySummaryOn = dueDay`.

```js
const localDate = (d) => d.toLocaleDateString("en-CA");   // "2026-12-08", local time
const localHHMM = (d) => d.toTimeString().slice(0, 5);     // "21:05"

export async function checkDailySummary() {
  // TODO: get settings (try/catch → return), return if summary disabled or Telegram not configured
  // TODO: compute dueDay using the rules above (yesterday = new Date(Date.now() - 86_400_000))
  // TODO: compare strings: "2026-12-07" < "2026-12-08" works because of the YYYY-MM-DD format
  // TODO: await telegramService.sendDailySummary(setting, dueDay); then save dueDay
}
```
In `main.js`: call it once after the window opens, and again every 10 minutes with `setInterval(() => checkDailySummary().catch(...), 10 * 60_000)`.

### 🤖 AI part: prompt
> Implement the A7 AI part from `docs/PHASE2_PLAN.md`. `checkDailySummary()` already exists and calls `telegramService.sendDailySummary(setting, day)` where day is `YYYY-MM-DD` local. Add `statsRepo.getDailySummary(day)` (campaigns, recipients, delivered, failed, per-user breakdown, filtering with `date(sent_on,'localtime') = ?`), `sendDailySummary` (HTML message + CSV of that day's campaigns via `toCsv`), `settingRepo.markDailySummarySent(day)`, and in AppSetupPage a "Daily summary" switch + TimePicker saved through the existing Telegram settings IPC.

### Test
- [ ] Set the time 2 min from now → summary arrives once, not again 10 min later
- [ ] Set the time in the past, close the app, reopen tomorrow morning → yesterday's summary arrives

---

## A8: Auto-cleanup with backup

| | |
|---|---|
| **Who** | 🤖 **AI** (it uses the same transaction + CSV skills you practised in A2/A4) |
| **Branch** | `feature/A8-auto-cleanup` |
| **Effort** | 1.5 h including review |

### 🤖 Prompt
> Implement A8 from `docs/PHASE2_PLAN.md`. New `electron/services/cleanupService.js` with `runCleanup()`: skip if `dataRetentionDays` is 0/null; find campaigns where `sent_on < datetime('now', '-N days')`; write their campaign rows and delivery_detail rows to `{userData}/backups/cleanup_YYYY-MM-DD.csv` using `toCsv` (create the folder); then delete delivery_detail rows and message_history rows in one `db.transaction`; return `{ deleted, backupPath }`. Run it in `main.js` after `runDlrCatchup()` finishes, and send the result to the renderer with `mainWindow.webContents.send("cleanup:done", result)` to show an AntD notification. Add a "Data Management" section in AppSetupPage with a dropdown 30/60/90/180/365/Never (0).

**Review the diff for:** backup is written **before** delete; delete is in a transaction; "Never" really skips; it runs after catch-up, not in parallel.

---

## A9: Analytics upgrade

| | |
|---|---|
| **Who** | 🤖 **AI** (charts and SQL aggregations similar to the existing 10 reports) |
| **Branch** | `feature/A9-analytics` |
| **Effort** | 2 h including review |

### 🤖 Prompt
> Implement A9 from `docs/PHASE2_PLAN.md`. Add `statsRepo.getDeliveryRate(days)` from `delivery_detail` and a "Delivery Rate (7 days)" card on MainPage. Update the "Delivery" and "Failure Trend" reports in ReportsComponent to use delivery_detail where rows exist (fall back to message_history aggregates for old campaigns). Fix `App.tsx`: the `useEffect` that calls `getCurrentSmsCredit()` has no dependency array; remove it or give it `[]`. Cache the SMS credit on the main process for 5 minutes.

**Review the diff for:** the existing reports still work for old data; no new chart library added.

---

# Part B: WhatsApp (after client + SpringEdge sign-off)

## B0: Prerequisites from client & SpringEdge

**Start this conversation now**, since replies can take days. No code.

**From the client**
- [ ] Do they want WhatsApp, and for which message types?
- [ ] Do they have a Meta-verified business and a dedicated WhatsApp Business number (not one used in the normal WhatsApp app)?
- [ ] Who pays for WhatsApp conversations? (Billing differs from SMS.)

**From SpringEdge**
- [ ] WhatsApp API key + `phone_number_id`; confirm the URL `https://wbs.springedge.com/v3/{phone_number_id}/messages` and `apikey` header auth
- [ ] Template approval process + list of approved templates (exact name, language code, number of parameters)
- [ ] Rate limits
- [ ] Is there a polling endpoint for WhatsApp delivery status, or webhook only?
- [ ] Is credit shared with SMS? Is there a balance API?
- [ ] Sample success response + sample errors (invalid key, number not on WhatsApp, template not found)

---

## B1: WhatsApp schema + settings

| | |
|---|---|
| **Who** | 🤖 **AI** (same pattern as the A5 settings work) |
| **Branch** | `feature/B1-whatsapp-settings` |
| **Effort** | 2 h including review |

### 🤖 Prompt
> Implement B1 from `docs/PHASE2_PLAN.md`. Migrations via `addColumn`: `app_setting.waApiKey`, `waPhoneNumberId`, `waBaseUrl DEFAULT 'https://wbs.springedge.com'`, `message_history.channel TEXT DEFAULT 'sms'`. Encrypt `waApiKey` with safeStorage. Relax `settingService` so SMS fields are required only if WhatsApp isn't configured, with error "Configure at least SMS or WhatsApp credentials". Update the `AuthContext` setup-complete check to `orgName && (smsComplete || waComplete)`. Add a collapsible "WhatsApp Configuration" section in AppSetupPage (API key, Phone Number ID with help text, Base URL under "Advanced"). Existing SMS-only installs must keep working.

**Review the diff for:** an SMS-only setup still saves; key encrypted; the upsert from A1 includes the new columns.

---

## B2: WhatsApp send handler

| | |
|---|---|
| **Who** | 🧑 **You** (a second API integration; compare it to the SMS one you know) |
| **Branch** | `feature/B2-whatsapp-handler` |
| **Effort** | 3–4 h |
| **Files** | `electron/controllers/whatsappHandler.js` (new), `electron/main.js`, `electron/preload.js`, `src/types/electron.d.ts`, `electron/repositories/messageHistoryRepo.js` |
| **You learn** | JSON APIs with header auth, per-item sending, telling retryable from permanent errors |

### SMS vs WhatsApp

| | SMS (today) | WhatsApp |
|--|-----|----------|
| Auth | `apikey` in form body | `apikey` HTTP **header** |
| Body | URL-encoded form | JSON |
| Per request | 25 numbers | **1** number |
| Number format | `9876543210` | `919876543210` |
| ID returned | `groupID` | `messages[0].id` (`wamid.…`) |
| Delivery status | DLR polling | webhook only (confirm in B0) |

### Request (Meta Cloud API format; confirm with B0)
```json
POST {waBaseUrl}/v3/{waPhoneNumberId}/messages
Headers: apikey: <key>, Content-Type: application/json
{
  "messaging_product": "whatsapp",
  "to": "919876543210",
  "type": "template",
  "template": {
    "name": "fee_reminder",
    "language": { "code": "en" },
    "components": [
      { "type": "body", "parameters": [ { "type": "text", "text": "Rahul" }, { "type": "text", "text": "15 Dec" } ] }
    ]
  }
}
```
Success → `{ "messages": [ { "id": "wamid.xxx" } ] }`. Errors (Meta style) → `{ "error": { "message": "...", "code": 131026 } }`.

### Steps
1. Skeleton, using `smsHandler.js` as the reference:
   ```js
   ipcMain.handle("whatsapp:sendMessage", async (event,
     { recipients, templateName, language, parameters, category, sentBy }) => {
     // 1. settings check: waApiKey, waPhoneNumberId, waBaseUrl → else { success:false, message }
     // 2. daily limit check: copy from smsHandler
     // 3. const campaignId = `CAMP-${Date.now()}`; const detailRows = [];
     // 4. for each recipient (index i):
     //      try sendOne(...) → push { recipient, message_id: wamid, status: "SENT" }
     //      catch → push { recipient, message_id: null, status: "FAILED" }, remember err.message
     //      event.sender.send("whatsapp:progress", { sent: i+1, total, successCount, failedCount })
     //      await sleep(500)
     // 5. saveWithRecipients({ ...campaign, channel: "whatsapp" }, detailRows), then markDlrFinal
     // 6. Telegram report (same try/catch as A5)
     // 7. return the same result shape as SMS
   });
   ```
2. `sendOne` with `fetch` + `AbortSignal.timeout(30000)`:
   - network error / timeout / HTTP 5xx → **retryable**: wrap with `withRetry`
   - HTTP 4xx (bad key, not on WhatsApp, template missing) → **permanent**: throw immediately and don't retry, because retrying won't fix it
3. `messageHistoryRepo.save`: add `channel` to the INSERT (default `'sms'` so SMS calls don't change).
4. Expose in `preload.js` (`sendWhatsApp`, `onWhatsAppProgress`, `offWhatsAppProgress`) and in `electron.d.ts`.

### Test (with SpringEdge credentials from B0)
- [ ] Send to your own number → message arrives, `delivery_detail` row has the `wamid`
- [ ] Wrong API key → clear error, nothing retried 3×
- [ ] A number without WhatsApp → that row `FAILED`, the others still sent

---

## B3: Channel selector on Send Message

| | |
|---|---|
| **Who** | 🤖 **AI** (UI) |
| **Branch** | `feature/B3-channel-selector` |
| **Effort** | 2 h including review |

### 🤖 Prompt
> Implement B3 from `docs/PHASE2_PLAN.md`. `window.api.sendWhatsApp` and the progress events exist. In SendMessage.tsx: show an AntD Segmented `[SMS] [WhatsApp]` only if both channels are configured (auto-select if only one). SMS mode stays exactly as today. WhatsApp mode: template name + language inputs + a dynamic list of ordered parameter inputs (`{{1}}, {{2}}`…), the same Excel import and validation, no credit check or segment count, the same progress modal. Add `src/service/WhatsAppApiService.ts` and `src/types/whatsapp.ts`.

**Review the diff for:** SMS mode is untouched (diff it carefully); no credit call in WhatsApp mode.

---

## B4: WhatsApp in history & analytics

| | |
|---|---|
| **Who** | 🤖 **AI** |
| **Branch** | `feature/B4-whatsapp-history-analytics` |
| **Effort** | 1.5 h including review |

### 🤖 Prompt
> Implement B4 from `docs/PHASE2_PLAN.md`. Add a Channel badge column (blue SMS, green WhatsApp) and an All/SMS/WhatsApp filter to MessageHistoryPage; `getPaginated` accepts a `channel` param (validated against a whitelist); hide Refresh DLR for WhatsApp rows; add a `Channel` column to both CSV exports; add an SMS vs WhatsApp breakdown chart on the dashboard, shown only if both are configured.

---

## Future (Phase 3)
- WhatsApp → SMS auto-fallback
- Webhook receiver for WhatsApp delivery status (needs a public URL: tunnel or small cloud relay)
- WhatsApp template management, session and media messages

---

## Summary

| # | Ticket | Who | Effort | Target |
|---|---|---|---|---|
| A1 | Schema migration | 🧑 You | 1–1.5 h | M1 |
| A2 | Per-recipient tracking | 🧑 You | 3–4 h | M1 |
| A3 | Delivery report UI | 🤝 You: backend · AI: UI | 2–3 h | M1 |
| A4 | CSV export | 🤝 You: csv + IPC · AI: buttons | 2 h | M1 |
| A5 | Telegram reports | 🤝 You: service · AI: settings | 4 h | M1 |
| A6 | Startup DLR catch-up | 🧑 You | 1 h | M1 |
| A7 | Daily summary | 🤝 You: trigger · AI: rest | 2 h | M2 |
| A8 | Auto-cleanup | 🤖 AI | 1.5 h | M2 |
| A9 | Analytics | 🤖 AI | 2 h | M2 |
| B0 | Client + SpringEdge questions | You (talk) | — | **start now** |
| B1 | WA settings | 🤖 AI | 2 h | after B0 |
| B2 | WA send handler | 🧑 You | 3–4 h | after B0 |
| B3 | Channel selector | 🤖 AI | 2 h | after B0 |
| B4 | WA history | 🤖 AI | 1.5 h | after B0 |

**Milestone 1:** A1–A6 ≈ 13–16 h, about 9 h of it written by you.

---

## Learning log

One line per ticket: the thing you'd explain to someone else.

| Ticket | What I learned |
|---|---|
| A1 | |
| A2 | |
| A3 | |
| A4 | |
| A5 | |
| A6 | |
| A7 | |
| B2 | |
