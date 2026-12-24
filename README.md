# HostelConnect — Offline LAN Hostel Communication & File Sharing

HostelConnect is a self-hosted, offline-first messaging and file-sharing web application for hostel students on a shared local Wi-Fi / LAN network **with no internet access**. One central computer runs the Node.js + Express + Socket.IO server backed by MySQL and local disk storage; students connect from mobile or laptop browsers using a single local URL (e.g., `http://192.168.1.100:5000`).

---

## Architecture & Tech Stack

- **Frontend (`frontend/`)**: React 18, Vite, JSX (no TypeScript), React Router DOM, Context API, Axios, Socket.IO Client, locally bundled Bootstrap 5 CSS, inline SVG icons, system font stack (zero CDNs / Google Fonts).
- **Backend (`backend/`)**: Node.js, Express.js (CommonJS), Socket.IO v4, Sequelize ORM + `sequelize-cli` migrations, `mysql2`, `express-session` (backed by MySQL `user_sessions`), `bcrypt`, `multer`, `express-validator`, `helmet`, `express-rate-limit`.
- **Database**: MySQL Community Server (`hostelconnect` database, 8 normalized InnoDB `utf8mb4` tables).
- **Storage**: Local filesystem (`storage/uploads/{images,documents,videos,other}/` and `storage/avatars/`). Files are never exposed as raw static files; every download/preview checks authentication and conversation membership.

### How Communication Works
- **REST (`/api/*`)**: Authentication, student directory, conversation list, cursor-paginated history, group management, multipart file uploads (with progress), authenticated downloads/previews, notifications, announcements, and admin operations.
- **Socket.IO (`/socket.io/*`)**: Reuses the Express session cookie for authentication. Enforces membership before joining `conv:<id>` rooms, persists every message to MySQL before broadcasting, tracks multi-tab/device presence, handles typing indicators, read receipts, and live notification pushes.
- **Development vs. Production**:
  - *Dev*: Vite runs on `:5173` and proxies `/api` and `/socket.io` (WebSocket) to Express on `:5000`.
  - *Prod (LAN)*: `npm run build` outputs `frontend/dist/`. Express serves static assets and SPA fallback from `0.0.0.0:5000` (never intercepting `/api/*` or `/socket.io/*`).

---

## Folder Structure

```text
HostelConnect/
├── backend/
│   ├── config/          # appConfig.js, database.js, session.js, socket.js
│   ├── controllers/     # auth, user, chat, group, file, notification, admin
│   ├── middleware/      # auth, admin, upload, validate, error
│   ├── migrations/      # sequelize-cli migrations (source of truth)
│   ├── models/          # 8 Sequelize models + index.js associations
│   ├── routes/          # Express route modules
│   ├── scripts/         # createAdmin.js (safe first-admin initializer)
│   ├── services/        # chat, file, presence, notification
│   ├── sockets/         # chatSocket.js, presenceSocket.js
│   ├── tests/           # unit.test.js, integration.test.js
│   ├── app.js           # Express app factory
│   └── server.js        # HTTP + Socket.IO server on 0.0.0.0:PORT
├── frontend/
│   ├── src/
│   │   ├── api/         # client.js + 7 domain service modules
│   │   ├── components/  # layout, chat, groups, notifications, common
│   │   ├── context/     # Auth, Socket, Notification, Theme
│   │   ├── pages/       # Login, Register, Dashboard, Directory, Files, Profile, Settings, Admin
│   │   ├── socket/      # Centralized Socket.IO singleton client
│   │   ├── styles/      # tokens.css (light/dark), app.css
│   │   └── utils/       # format.js
│   └── vite.config.js
├── storage/uploads/     # Local file storage (images, documents, videos, other)
├── .env.example
├── package.json
├── start-hostelconnect.bat
└── README.md
```

---

## Database Schema (`hostelconnect`)

| Table | Purpose |
| :--- | :--- |
| `users` | Accounts, bcrypt hashes, block/room, `role` (`student`/`admin`), `account_status` (`pending`/`active`/`deactivated`), `last_seen_at` |
| `conversations` | `private` (unique `direct_key`) and `group` (`is_official`) chats |
| `conversation_members` | Membership, group role, `last_read_message_id` for fast unread counts |
| `messages` | Text/file/image/video/system messages, replies (`reply_to_message_id`), soft delete (`is_deleted`), indexed by `(conversation_id, id)` |
| `attachments` | Local file metadata, UUID `stored_filename`, MIME type, byte size |
| `notifications` | Unread alerts (`private_message`, `group_message`, `file_shared`, `group_invite`, `announcement`) |
| `announcements` | Admin-published hostel notices |
| `user_sessions` | Server-side sessions (`sid`, `user_id`, `expires`, `data`) for instant revocation |

---

## Prerequisites

- **Node.js** 18+ (tested with Node 24)
- **MySQL Community Server** 8.0+ running locally

---

## Installation & Setup

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```

2. **Create `.env`**:
   Copy `.env.example` to `.env` and fill in your MySQL credentials and a long random `SESSION_SECRET`.
   > Keep `COOKIE_SECURE=false` when serving plain HTTP over a local LAN (`http://<ip>:5000`), otherwise browsers reject session cookies.

3. **Create the MySQL database**:
   ```sql
   CREATE DATABASE hostelconnect CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE hostelconnect_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

4. **Run database migrations**:
   ```bash
   npm run migrate
   ```

5. **Create the first admin account**:
   ```bash
   npm run create-admin
   ```
   Follow the interactive prompts (or set `ADMIN_FULL_NAME`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` in env).

---

## Running the App

### Development Mode (Hot Reload)
Run backend and frontend in two terminals:
```bash
npm run dev:backend
npm run dev:frontend
```
Open `http://localhost:5173`. Vite proxies `/api` and `/socket.io` to Express on `:5000`.

### Production / Hostel LAN Mode (Single URL)
Build the React app once and start the Express server (or double-click `start-hostelconnect.bat` on Windows):
```bash
npm run build
npm start
```
The terminal and **Admin Dashboard** display your LAN access URL, e.g.:
```text
HOSTELCONNECT IS RUNNING
  Local:   http://localhost:5000
  LAN (Wi-Fi): http://192.168.1.100:5000
```

---

## Local LAN Setup & Troubleshooting

1. **Find the server IPv4 address (Windows)**:
   Run `ipconfig` and read the `IPv4 Address` under your active Wi-Fi or Ethernet adapter.
2. **Allow port 5000 through Windows Firewall** (Admin PowerShell):
   ```powershell
   New-NetFirewallRule -DisplayName "HostelConnect LAN 5000" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow -Profile Private
   ```
   Make sure the hostel Wi-Fi network profile in Windows is set to **Private** (or add `Public` if required on a trusted offline LAN).
3. **Configure a stable IP address**:
   Reserve a static DHCP lease for the server computer's MAC address in the hostel router so the URL does not change after reboot.
4. **Router client isolation (AP isolation)**:
   If phones connect to Wi-Fi but cannot reach `http://<server-ip>:5000`, disable **Client Isolation / AP Isolation** in the router's wireless settings.
5. **Test from another device**:
   Connect a phone to the **same** Wi-Fi network, disable mobile data if needed, open a browser, and manually enter `http://<server-ip>:5000`.
6. **Port conflicts**:
   If port `5000` is busy, change `PORT=5001` in `.env`, update the firewall rule, and restart.

---

## Security Features

- `bcrypt` password hashing + `express-session` regeneration on login (prevents fixation).
- Instant session destruction + Socket.IO disconnect when an admin deactivates a user.
- Role-based access control (`student` / `admin`) and strict `conversation_members` checks on REST routes and Socket.IO events.
- File upload hardening: extension allowlist, MIME match, executable blocklist, **magic-byte signature validation**, UUID filenames, max size limit, and `path.resolve` traversal guards.
- `helmet` CSP restricted to `'self'` (no external origins), API/auth rate limiting, and per-socket message rate limiting.

---

## Testing

Run unit & security tests (no MySQL required):
```bash
npm test
```

Run full MySQL + REST + Socket.IO integration tests (after creating & migrating `hostelconnect_test`):
```powershell
$env:DB_NAME_TEST="hostelconnect_test"
$env:NODE_ENV="test"
npx --prefix backend sequelize-cli db:migrate
$env:RUN_DB_TESTS="true"
npm test
```

> **LAN verification note:** Multi-device LAN connectivity must be verified manually with real devices on your hostel Wi-Fi network after configuring the firewall and static IP.
