# NPS Communication Manager — Setup Guide

This guide is for the person installing the software on a Windows PC. Follow the steps in order. You do not need to install any other program, and you do not need to edit any code.

Keep this file, the installer, and the picture `setup-flow.png` in the same folder.

## What is in this folder

| File | What it is |
|---|---|
| Installer (`.exe`) | Installs NPS Communication Manager |
| `SETUP.md` | This guide |
| `setup-flow.png` | Picture of the first-day steps |

## Fill these in before sending this guide

Leave a line blank only if that item is not used. The person installing should type these values into the app. Do not write them in a chat if you can avoid it.

**First login**

- Admin username: `______________________________`
- Admin password: `______________________________`

**School**

- Organization name: `______________________________`
- Organization phone: `______________________________`
- Organization email: `______________________________`
- Organization address: `______________________________`

**SpringEdge SMS**

- SMS API key: `______________________________`
- Sender ID: `______________________________`
- SMS gateway URL: `______________________________`
- Daily SMS limit: `______________________________`

**Telegram reports (optional)**

- Bot token: `______________________________`
- Chat ID: `______________________________`

**Support**

- Name: Suryansh Sharma
- Email: `suryansh.sharma.dev@gmail.com`

## 1. Install the app

1. Copy this folder onto the PC.
2. Double-click the installer.
3. If Windows says **Windows protected your PC**, click **More info**, then **Run anyway**. This warning appears because the installer is not code-signed. It is expected for this copy.
4. Finish the installer and open **NPS Communication Manager** from the desktop or Start menu.
5. The app needs internet to send SMS and to check delivery.

## 2. Sign in

1. Type the admin username and password from the top of this guide.
2. Click **Login**.
3. If the app asks you to change the password, choose a new password of at least 8 characters, with one capital letter and one number. Keep that new password somewhere safe.
4. Closing the app keeps you signed in. Use **Logout** when you are finished, especially on a shared PC.

## 3. First-time setup

An admin must do this once. Until it is saved, other users cannot send SMS.

Open the picture `setup-flow.png` if you want to see the order of the steps.

1. Enter the organization name. Phone, email, and address are optional.
2. Paste the **SMS API key**.
3. Enter the **Sender ID**. This is the name parents see as the SMS sender.
4. Paste the **SMS gateway URL**.
5. Enter the **Daily SMS limit**. This is the most SMS the school may send in one day.
6. Click save.
7. Log out and sign in again if the app asks you to.

After the key is saved, the app does not show it again. If you open App Setting later and leave the key box empty, the saved key stays as it is.

## 4. Add staff users

1. Open **All Users**.
2. Create one account for each person who will send SMS.
3. Tell them their username and the temporary password shown by the app.
4. On first login they must change that password. **Cancel** on that screen logs them out. They cannot skip the password change.

## 5. Prepare the Excel file

1. Open Excel.
2. Put the phone numbers in a column named `mobile`. `Mobile`, `Phone`, or `Contact` also works.
3. Use 10-digit Indian mobile numbers.
4. Other columns, such as `Name`, can be used inside the message.
5. Save the file as `.xlsx` or `.csv`.

## 6. Send SMS

1. Click **Send SMS**.
2. Pick a template, or write the message.
3. Upload the Excel file.
4. Check the preview and the number of recipients.
5. Confirm and send. Do not close the app while it is sending.
6. Open **Message History** to see who received the SMS, who is still pending, and who failed.

The dashboard shows remaining SMS credits and recent campaigns.

## 7. Telegram reports (optional)

Skip this section if the school does not want Telegram messages.

1. In Telegram, open **@BotFather**, send `/newbot`, and copy the bot token. If the token is already written at the top of this guide, use that token.
2. Open the new bot and send `/start`. For a group, add the bot to the group and send any message there.
3. In the app, open **App Setting** and find **Telegram Notifications**.
4. Paste the bot token.
5. Click **Find chat ID**. The app fills the chat ID. If more than one chat appears, pick the one that should receive reports.
6. If Find chat ID finds nothing, send `/start` to the bot again and click the button once more.
7. Turn on **Send report after every campaign** and/or **Send a daily summary**.
8. Click **Test Connection**. A test message should arrive in Telegram.
9. Click **Save Telegram Settings**.

A day with no SMS does not send a daily summary. If the app was closed at the summary time, it sends the latest due summary the next time it opens.

## 8. Everyday use

- **Home** shows credits, campaigns, and reports.
- **Send SMS** sends a campaign.
- **Message History** shows delivery.
- **About** explains the app and has **Open log folder** if something goes wrong.
- An admin can open **App Setting** to change the school details, SMS settings, Telegram, backup, and how long old campaigns are kept.

## 9. Backup

The app keeps backups on this PC. An admin can also click backup in App Setting and save a copy somewhere safe, such as a USB drive.

Do not delete the app's data folder unless you have a backup. Campaign history is stored on this computer.

## If something goes wrong

1. Check that the PC is connected to the internet.
2. Check that the API key, sender ID, and gateway URL were typed exactly as given.
3. Open **About** and click **Open log folder**.
4. Send the log file to the support email above. The log does not contain the API key or the bot token.

Support: Suryansh Sharma, `suryansh.sharma.dev@gmail.com`
