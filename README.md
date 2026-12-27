# NPS Communication Manager

Windows desktop app for schools. Staff send bulk SMS notices, alerts, and parent messages through the **SpringEdge** SMS gateway. Campaign history stays on the computer. Internet is used to send SMS, check delivery, and send optional Telegram reports.

The installed product name is **NPS Communication Manager**. Older notes may still say SMS Sender Pulse.

![First-day setup: sign in, App Setting, Excel file, send SMS, then check delivery](SMS_Sender_App/setup-flow.png)

## What it does

- Send one campaign to many parents from an Excel or CSV file
- Use saved SMS templates, or type a custom message
- See who received the SMS, who is still pending, and who failed
- Export a campaign's recipient list as CSV
- Watch credits, today's sends, and the delivery rate for the last 7 days
- Give each staff member a login, with admin-only settings
- Optionally send a Telegram report after a campaign, and a daily summary
- Back up the local database, and remove campaigns older than the retention period

## Features

### Bulk SMS

Upload an Excel or CSV file. The phone column can be named `Mobile`, `Phone`, or `Contact`. Extra spaces and capital letters are ignored. A `Name` column is optional. Numbers must be 10-digit Indian mobile numbers. Duplicates and invalid numbers are skipped. If the phone column is missing, the import stops with an error.

The app checks the SpringEdge credit balance and the daily SMS limit before sending. Messages go out in batches, and the Send SMS screen shows progress.

### Templates

Saved templates cover common school messages, such as fee reminders, exam notices, events, and results. A template can include fields such as a name. Staff can also send a custom message. An admin can replace the template list from **App Setting** with a CSV or Excel file that has `id`, `category`, `title`, and `message`. The `id` must be the DLT template ID.

### Delivery and history

**Message History** lists every campaign. For each campaign you can:

- Refresh the delivery report from SpringEdge
- Open the recipient list and see each number's status
- Export that list as CSV

If the app was closed before delivery reports arrived, it catches up the next time it starts.

### Dashboard

The home screen shows campaign totals, SMS sent today, remaining credits, recent campaigns, and the delivery rate for the last 7 days. Charts cover daily and monthly usage, topics, categories, staff activity, peak days, and failures.

### Users and roles

| Role | Can do |
| --- | --- |
| **ADMIN** | Send SMS, view history, manage users, change app settings, back up or restore the database |
| **USER** | Send SMS, view history, and change their own password |

An admin creates each staff account. The new user must change the temporary password on first login. The app stays signed in after a restart until someone logs out.

### Telegram reports

Telegram is optional. An admin saves the bot token and chat ID in **App Setting**. After that, the app can send:

- A campaign report when a send finishes
- A daily summary, only on days when at least one campaign was sent

**Find chat ID** looks up chats that have already messaged the bot. A Telegram failure does not stop an SMS campaign.

### Backup and cleanup

The database is backed up once a day. The last 7 daily backups are kept. An admin can also back up now, restore a backup, or open the backups folder.

Campaigns older than the retention period are written to the backups folder, then removed. The default is 90 days. **Never** keeps every campaign.

### Updates

The installed app checks this GitHub repository for a newer release. If one is found, it downloads in the background and asks whether to restart. Choosing **Later** installs the update the next time the app quits. Development runs do not check for updates.

## Requirements

- Windows 10 or Windows 11, 64-bit
- A SpringEdge SMS account, with an API key and sender ID
- The DLT template ID for each saved template, if your gateway requires it
- Internet access while sending SMS or refreshing delivery

## Install and first setup

School staff should use the installer and `SETUP.html` supplied with the app. The GitHub repository is the source code, not the client handoff pack.

1. Run the Windows installer.
2. Open **NPS Communication Manager**.
3. Sign in with the admin account you were given.
4. Change the password if the app asks.
5. Open **App Setting** and save the school name, SpringEdge API key, sender ID, and gateway URL.
6. Send a small test campaign, then check **Message History**.

Telegram and extra staff accounts can wait until SMS sending works.

The database, backups, and logs stay in the Windows app-data folder for **NPS Communication Manager**:

| Item | Location |
| --- | --- |
| Database | `%APPDATA%\NPS Communication Manager\app.db` |
| Backups | `%APPDATA%\NPS Communication Manager\backups` |
| Logs | `%APPDATA%\NPS Communication Manager\logs` |

API keys and bot tokens are not written to the log file. After a key is saved, the settings screen does not show it again.

## Send a campaign

1. Prepare an Excel file with a phone column. Example:

| Mobile | Name |
| --- | --- |
| 9876543210 | Rahul |
| 9123456789 | Priya |

2. Open **Send SMS**.
3. Choose a template or write the message.
4. Upload the file and check the preview.
5. Confirm and send.
6. Open **Message History** and refresh delivery.

## For developers

The app source lives in `SMS_Sender_App`.

```bash
cd SMS_Sender_App
npm install
npm run dev
```

The first launch copies `src/data/Sms_Template.json` into the local database. After that, templates are read from SQLite. The packaged app still needs the JSON file for that first seed.

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite on port 5173, then Electron with DevTools |
| `npm start` | Electron against the built `dist/` folder |
| `npm run lint` | ESLint |
| `npm run build:win` | Windows x64 installer in `dist-installer/` |
| `npm run release` | Build the installer and publish a GitHub release |

`npm run release` needs a GitHub token in `GH_TOKEN` on the machine that publishes the release. electron-builder creates a draft release. Publish that draft on GitHub, or installed apps will not see the update. Do not put the token in the client installer, `SETUP.html`, or this README.

More detail:

- [App overview](SMS_Sender_App/docs/APP_OVERVIEW.md)
- [Changelog](SMS_Sender_App/CHANGELOG.md)
- [Client setup pack notes](SMS_Sender_App/SETUP.md)

## Technology

| Technology | Purpose |
| --- | --- |
| Electron | Windows desktop app |
| React 19, TypeScript, Vite 8 | User interface |
| Ant Design 6, Tailwind CSS 4 | Screens and layout |
| better-sqlite3 | Local database |
| SpringEdge | SMS gateway |
| Telegram Bot API | Optional reports |
| ApexCharts | Dashboard charts |
| electron-log | Local log file |
| electron-updater | GitHub release updates |
| electron-builder | Windows installer |

## Application information

| | |
| --- | --- |
| Application name | NPS Communication Manager |
| Version | 1.2.0 |
| App ID | `com.nps.communicationmanager` |
| Platform | Windows x64 |
| SMS provider | SpringEdge |
| Database | SQLite |
| License | Private / proprietary |

## Support

**Suryansh Sharma**  
[suryansh.sharma.dev@gmail.com](mailto:suryansh.sharma.dev@gmail.com)

If something goes wrong on a school PC, send the log file from the About page. Do not send API keys or bot tokens.

## License

Private and proprietary software. All rights reserved.

© 2026 Suryansh Sharma
