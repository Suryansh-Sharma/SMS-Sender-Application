# Changelog

## 1.2.0

Client delivery build.

- Contact import accepts Excel or CSV and ignores header spaces and capital letters
- SMS templates are stored in the local database and can be replaced by an admin CSV import
- First launch seeds templates from `Sms_Template.json`
- SMS Sender Pro data is not imported

## 1.1.0

Phase 2 milestone 1, SMS delivery tracking and production safety.

- Per-recipient delivery rows, delivery report UI, and CSV export
- Telegram campaign report (bot token stays off the settings screen)
- SQLite WAL mode, daily database backup, and Backup / Restore
- Main-process log file, crash handlers, and a UI error boundary
- Close warning while an SMS campaign is still sending
- One product name (`NPS Communication Manager`) for the window, navbar, and About page
- About page shows the installed version from the main process
