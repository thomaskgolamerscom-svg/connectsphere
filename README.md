# ConnectSphere — Business Video Conferencing Platform

ConnectSphere is a full-stack business video conferencing platform featuring three distinct layers:

1. **Layer 1 — Administrator Meeting Creator & Dashboard (`/`)**: Authenticated administration console with global conferencing templates (Zoom, Microsoft Teams, Google Meet, VooV Meeting), custom branding, meeting creation, secure URL generation, registrations, and activity logs.
2. **Layer 2 — Meeting Invitation Page (`/meeting/:meetingId`)**: Branded invitation page displaying meeting schedule, organizer details, password check, and Join Meeting CTA with server-side Telegram event tracking.
3. **Layer 3 — Live Conferencing Room (`/room/:meetingId`)**: Dark corporate video conferencing environment powered by a native WebRTC peer-to-peer mesh (up to 5 participants), Socket.IO signaling, active speaker detection, live chat, raise-hand controls, real-time activity feed, and a 5-second participant registration modal with consent and locked invitee email.

---

## Project Structure

- `server.ts` — Express + Socket.IO + Vite full-stack server (port `3000`)
- `server/signaling.ts` — Authoritative Socket.IO room state & WebRTC offer/answer/ICE relay
- `server/telegramService.ts` — Server-side dual-group Telegram Bot API integration with deduplication & retries
- `src/shared/types.ts` — Shared TypeScript interfaces & validation boundaries
- `src/config/firebase.ts` — Client Firebase SDK initialization & structured error handler
- `src/config/templates.ts` — Conferencing template definitions (Zoom, Teams, Meet, VooV)
- `src/context/AuthContext.tsx` — Firebase Authentication provider
- `src/context/ThemeContext.tsx` — Global ThemeProvider persisted in Firestore
- `src/hooks/useWebRTCRoom.ts` — Native WebRTC mesh + Web Audio active speaker detection
- `src/components/admin/` — Administrator dashboard tabs
- `src/components/invitation/` — Layer 2 invitation view
- `src/components/room/` — Layer 3 conferencing room & registration modal
- `firestore.rules` & `firebase-blueprint.json` — Cloud Firestore security rules and schema blueprint

---

## Local Development Setup (Windows & Visual Studio Code)

### Prerequisites

- **Node.js 20+** (LTS recommended)
- **Visual Studio Code** (Windows, macOS, or Linux)
- A Firebase project configured in `firebase-applet-config.json` (with Google Sign-In enabled in Firebase Authentication and Cloud Firestore enabled)
- Optional: A Telegram Bot token and two group chat IDs for Telegram notifications

### 1. Install Dependencies

Open the project folder in Visual Studio Code and run in the integrated terminal (PowerShell, CMD, or Bash):

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the project root:

```powershell
Copy-Item .env.example .env
```

Fill in the server-side environment variables in `.env`:

```env
APP_URL="http://localhost:3000"

# Telegram Bot Integration (Server-Side Only)
TELEGRAM_BOT_TOKEN="your_botfather_token"
TELEGRAM_PRIMARY_CHAT_ID="-1001234567890"
TELEGRAM_SECONDARY_CHAT_ID="-1009876543210"

# Optional TURN server credentials for restrictive corporate NATs
TURN_URLS=""
TURN_USERNAME=""
TURN_CREDENTIAL=""
```

### 3. Run Development Server

```bash
npm run dev
```

Open `http://localhost:3000` in Chrome or Edge. (`localhost` is treated as a secure context by browsers, enabling camera and microphone access without self-signed certificates.)

### 4. Production Build & Start

```bash
npm run build
npm run start
```

---

## Telegram Bot Setup Guide

1. Message `@BotFather` on Telegram and run `/newbot` to obtain your `TELEGRAM_BOT_TOKEN`.
2. Create two Telegram groups (Primary Operations Group and Secondary Audit Group).
3. Add your bot as a member/administrator of both groups.
4. Retrieve each group's numeric chat ID (typically starting with `-100...`) and set `TELEGRAM_PRIMARY_CHAT_ID` and `TELEGRAM_SECONDARY_CHAT_ID` in `.env` (or AI Studio Secrets).
5. Use the **Telegram Config** tab in the ConnectSphere Administrator Dashboard to verify configuration status and send a test notification.

---

## Security Notes

- Telegram credentials (`TELEGRAM_BOT_TOKEN`, chat IDs) remain strictly on the Node.js server and are never bundled into frontend code.
- Firestore Security Rules (`firestore.rules`) enforce administrator authentication for administrative data, allow single-document lookup of meetings only by unpredictable ID, lock registration emails to the meeting's configured `inviteeEmail`, and require explicit participant consent before registration writes succeed.
- Always review and harden `firestore.rules` before deploying broadly.
