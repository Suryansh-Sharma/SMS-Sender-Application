# NPS Communication Manager

Windows desktop app that schools use to send bulk SMS (notices, alerts, reports, parent communication) through the **SpringEdge** SMS gateway. The window title, navbar, and About page all use the package `productName`.

> Diagram version: [app-overview.excalidraw](app-overview.excalidraw)

## App info

| | |
|---|---|
| Product name | NPS Communication Manager |
| Version | 1.2.0 |
| App ID | `com.nps.communicationmanager` |
| Author | Suryansh Sharma |
| Platform | Windows x64 (NSIS installer, desktop + start-menu shortcut) |
| Stack | Electron 41 · React 19 · TypeScript · Vite 8 · Ant Design 6 · Tailwind 4 · react-router 7 |
| Local DB | SQLite via `better-sqlite3` → `<userData>/app.db` |
| Other libs | ApexCharts (reports), xlsx (Excel import) |

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on :5173 + Electron with DevTools |
| `npm start` | Run Electron against the built `dist/` |
| `npm run lint` | ESLint |
| `npm run build:win` | `vite build` + electron-builder → `dist-installer/` |

> `src/data/Sms_Template.json` is the first-run seed. After that, templates live in SQLite.

---

## 1. Architecture

```mermaid
flowchart LR
  subgraph R["Renderer (React UI)"]
    Pages["Pages"] --> Svc["API services<br/>src/service/*"]
  end
  subgraph P["Preload bridge"]
    Pre["preload.js<br/>contextBridge → window.api"]
  end
  subgraph M["Main process (Node/Electron)"]
    Ctrl["Controllers<br/>ipcMain.handle"] --> S["Services"] --> Repo["Repositories (SQL)"] --> DB[("app.db<br/>SQLite")]
    Ctrl -. smsHandler .-> SE["SpringEdge API"]
  end
  Svc -- "window.api.*" --> Pre -- "ipcRenderer.invoke" --> Ctrl
  Ctrl -. "sms:progress event" .-> Pre -.-> Pages
```

| Layer | Location | Responsibility |
|---|---|---|
| Entry | `src/main.tsx` | `HashRouter` + `AuthProvider` |
| Auth state | `src/context/AuthContext.tsx` | Keeps the logged-in user in `localStorage` and checks whether app settings are complete |
| Routing / gatekeeper | `src/App.tsx` | Forces password change or setup when needed, and guards routes by role |
| Pages | `src/pages/*` | Login, Dashboard, SendMessage, MessageHistory, AllUsers, AppSetup, PassChange, About, Navbar |
| Components | `src/component/*` | CardComponent, ActionCard, TemplateCard, ReportsComponent (ApexCharts), AddUserModal, LoadingComponent |
| API services | `src/service/*` | Thin wrappers around `window.api.*` |
| Preload | `electron/preload.js` | Exposes `window.api` (`contextIsolation: true`, `nodeIntegration: false`) |
| Main | `electron/main.js` | `initAdmin()` → register IPC handlers → create a 1200×800 window |
| Controllers | `electron/controllers/*` | IPC handlers: user, message history, stats, settings, sms |
| Services | `electron/services/*` | Validation / business rules |
| Repositories | `electron/repositories/*` | SQL via prepared statements |
| DB | `electron/db/db.js` | Opens `app.db` and creates tables if they don't exist |

---

## 2. Startup & access flow

```mermaid
flowchart TD
  A([Launch app]) --> B["initAdmin(): if users table is empty → create default ADMIN"]
  B --> C["Register IPC handlers + create window"]
  C --> D["AuthProvider: restore user from localStorage<br/>+ fetch app_setting"]
  D --> E{Logged in?}
  E -- no --> L["LoginPage<br/>user:login"] --> F
  E -- yes --> F{change_password == 1?}
  F -- yes --> PC["PassChangePage<br/>user:updatePassword"]
  F -- no --> G{"Setup complete?<br/>smsApiKey + senderId + orgName"}
  G -- no --> AS["AppSetupPage<br/>setting:saveSetting"]
  G -- yes --> H["Navbar + Dashboard"]
```

- When an admin creates a new user (or resets a password), the account gets a default password and `change_password = 1`, so the user must set a new password on first login.

---

## 3. Send bulk SMS flow

```mermaid
sequenceDiagram
  actor U as User
  participant R as SendMessage.tsx
  participant M as smsHandler.js (main)
  participant SE as SpringEdge
  participant DB as SQLite

  U->>R: Pick template (category auto-set) / type message
  U->>R: Fill {variables}, upload Excel
  R->>R: Validate ^[6-9]\d{9}$, dedupe, count segments
  R->>M: sms:getCurrentCredit
  M->>SE: GET /api/status/credit
  SE-->>R: credits (error if not enough)
  U->>R: Confirm
  R->>M: sms:sendMessage
  M->>DB: today's sent count
  M->>M: Check daily limit
  loop every 25 numbers (450 ms gap, retry ×3)
    M->>SE: POST /api/web/send/
    SE-->>M: status AWAITED-DLR → success
    M-->>R: sms:progress
  end
  M->>DB: INSERT message_history (SENT / PARTIAL / FAILED)
  M-->>R: result → success / partial modal
```

**Rules applied**

| Step | Rule |
|---|---|
| Excel import | First sheet. Phone column `mobile` / `phone` / `contact`, any capital letters, extra spaces ignored. `Name` is optional. Missing phone column is an error |
| Number validation | Strip non-digits, must match `^[6-9]\d{9}$`, duplicates removed. Invalid numbers are skipped with a warning |
| Segments | GSM-7: 160 chars (153 per part when multipart) · Unicode: 70 (67 per part) |
| Credits needed | `recipients × segments`, checked against SpringEdge balance |
| Daily limit | `todaySent + recipients ≤ dailySmsLimit` (default 5000) |
| Batching | 25 numbers per request, 450 ms between requests (≤150 req/min) |
| Network | 30 s timeout, 3 retries with 2 s / 4 s / 6 s backoff |
| DLT | `templateId` sent as `dlttid` / `dlt_template_id` |
| Campaign status | `SENT` (0 failed) · `FAILED` (0 success) · otherwise `PARTIAL` |

---

## 4. Delivery report

1. **Message History** page lists campaigns (`message-history:getPaginated`, paginated and sortable).
2. The user checks delivery for a campaign → `sms:getDeliveryReport({ groupId, campaignId })`.
3. Main calls `GET /api/report/delivery/?groupid=…&format=json`.
4. Counts records with `status === "DELIVRD"`.
5. Updates `message_history.delivered_count`.

---

## 5. Pages, routes & roles

| Route | Page | Access |
|---|---|---|
| `/login` | LoginPage | Logged-out only |
| `/` | MainPage (Dashboard) | USER, ADMIN |
| `/send-msg` | SendMessage | USER, ADMIN |
| `/msg-history` | MessageHistoryPage | USER, ADMIN |
| `/about` | AboutPage | USER, ADMIN |
| `/all-users` | AllUsersPage | ADMIN |
| `/app-setting` | AppSetupPage | ADMIN |
| *(forced)* | PassChangePage | when `change_password = 1` |
| *(forced)* | AppSetupPage | when settings are incomplete |

**Dashboard:** Total campaigns · Total SMS sent · SMS sent today · SMS credits · Recent activity, plus 10 reports: SMS by day, Monthly usage, Weekly topics, Monthly topics, Top categories, User activity, Top users, Peak usage days, Failure trend, Delivery.

**Admin:** create users, reset passwords, edit app settings.

---

## 6. Database schema (`app.db`)

### `users`
| Column | Notes |
|---|---|
| `id` | PK, autoincrement |
| `name` | Login username |
| `password` | Plain text |
| `role` | `USER` (default) / `ADMIN` |
| `is_active` | 0 / 1 |
| `change_password` | 1 = must change on next login |
| `joined_on` | datetime |

### `message_history`
| Column | Notes |
|---|---|
| `id` | PK |
| `campaign_id` | `CAMP-<timestamp>` |
| `category`, `message` | |
| `total_recipients` | |
| `total_token_used` | Numbers accepted by the gateway |
| `failed_count` | |
| `delivered_count` | Filled from delivery report |
| `status` | `SENT` / `PARTIAL` / `FAILED` |
| `springedge_group_id` | Used to fetch the delivery report |
| `sent_on`, `sent_by` | |

### `app_setting` (single row, `id = 1`)
`smsApiKey`, `senderId`, `smsUrl`, `orgName`, `orgPhone`, `orgEmail`, `orgAddress`, `dailySmsLimit` (5000), `appVersion`, `appInstalledOn`, `settingsLastUpdatedOn`, `settingsLastUpdatedBy`

---

## 7. IPC channels (`window.api`)

| Area | Channels |
|---|---|
| Users | `user:login`, `user:getAll`, `user:createNewUser`, `user:resetPassword`, `user:updatePassword` |
| Settings | `settings:getSettings`, `setting:saveSetting` |
| SMS | `sms:getCurrentCredit`, `sms:sendMessage`, `sms:getDeliveryReport`, `sms:progress` (event) |
| Templates | `templates:getAll`, `templates:import` (admin) |
| History | `message-history:getPaginated` |
| Stats | `stats:getDashboardStats`, `getRecentMessages`, `getMostActiveUsers`, `getMonthlyUserActivity`, `getMonthlyTopicTrends`, `getWeeklyTopicTrends`, `getTopicFrequency`, `getDailyUsage`, `getMonthlyUsage`, `getPeakUsageDays`, `getDeliveryOverview`, `getFailureTrend`, `getTopCommunicationCategory` |

---

## 8. Notes & things to watch

- Passwords are stored and compared in plain text. The default admin and default user passwords are hard-coded in `initAdmin.js` / `userRepo.js`.
- The session is just the user object in `localStorage`. Role checks happen only in the React router, and IPC handlers don't verify the caller.
- Templates are stored in `sms_templates`. `src/data/Sms_Template.json` is copied in only when that table is empty.
- `app.setName` uses `productName` from `package.json` (`NPS Communication Manager`). That is also the `%APPDATA%` folder. A database created under the old name `SMS Sender Pro` is not opened automatically.
- The window icon is `build/nps-bg-removed.ico`.
- `App.tsx` calls `getCurrentSmsCredit()` in a `useEffect` with no dependency array, so it runs on every render.
- The credit and delivery-report GET requests put the API key in the URL query string.
