# Client delivery plan

**Goal:** ship one NPS Communication Manager installer to a PC that still runs SMS Sender Pro 1.0.0.

WhatsApp stays out of this delivery. SMS Sender Pro data is not copied.

## Why this is a new install

SMS Sender Pro and NPS Communication Manager are different Windows apps.

| | SMS Sender Pro | NPS Communication Manager |
|---|---|---|
| App ID | `com.smssenderpro.app` | `com.nps.communicationmanager` |
| Data folder | `%APPDATA%\SMS Sender Pro` | `%APPDATA%\NPS Communication Manager` |
| Auto-update | No | Yes, after this install |

Installing the new app does not upgrade SMS Sender Pro. The client starts with a fresh database, the default admin, and templates seeded from `src/data/Sms_Template.json`.

## What this delivery includes

1. Excel/CSV contact import ignores header spaces and capital letters.
2. SMS templates live in SQLite. An admin can replace them from a CSV or Excel file.
3. Phase 2 reporting, backups, logging, password hashing, role checks, and auto-update.

## First launch

1. Install NPS Communication Manager.
2. Sign in and change the password if asked.
3. Save App Setting.
4. Import the school's DLT templates if the seed list is not enough.
5. Send a small test campaign.

Do not expect SMS Sender Pro users, settings, or history to appear.

## Later updates

After the client is on NPS Communication Manager, later versions can auto-update that app. That path does not apply to SMS Sender Pro.
