# Bob — Slack Bot

A feature-rich Slack bot for Hack Club with a Next.js control dashboard.

## Stack

| Layer | Tech |
|---|---|
| Bot runtime | Node.js + Slack Bolt (Socket Mode) |
| Bot hosting | Railway (always-on) |
| Dashboard | Next.js 14 App Router |
| Dashboard hosting | Vercel |
| Database | Turso (LibSQL) — shared between bot + dashboard |
| AI | Groq (`llama-3.3-70b-versatile`) |
| Auth | NextAuth.js + Slack OAuth |

---

## Bot Commands

| Command | What it does |
|---|---|
| `/ask [question]` | AI chat powered by Groq |
| `/roast @user` | AI-generated friendly roast |
| `/meme` | Random meme from Reddit |
| `/weather [city]` | Current weather |
| `/joke` | Random programming joke |
| `/github owner/repo` | Repo stats + recent commits |
| `/warn @user [reason]` | Issue a warning (admin only) |
| `/warns @user` | Check warn history |
| `/ban @user [reason]` | Ban a user (admin only) |
| `/bobstats` | Usage statistics |
| `/bob` | easter egg |
| `/hackclub` | easter egg |
| `/42` | easter egg |
| `/sudo` | easter egg |
| `/coffee` | easter egg |

**Reaction triggers:**
- 🗑️ on your own message → deletes it
- 📌 on any message → pins it
- 🔥 on any message → Bob reacts back

---

## Setup

### 1. Create a Slack App

1. Go to https://api.slack.com/apps → **Create New App** → **From scratch**
2. Name it **Bob**, pick your workspace

**Enable Socket Mode:**
- Settings → Socket Mode → Enable
- Generate an App-Level Token with `connections:write` scope
- Save as `SLACK_APP_TOKEN`

**OAuth & Permissions — Bot Token Scopes:**
```
app_mentions:read
channels:history
channels:read
chat:write
commands
groups:history
im:write
pins:write
reactions:read
reactions:write
users:read
```

**Slash Commands** (create each one pointing to your Railway URL):
```
/ask
/roast
/meme
/weather
/joke
/github
/warn
/warns
/ban
/bobstats
/bob
/hackclub
/42
/sudo
/coffee
/rm -rf
```

**Event Subscriptions → Subscribe to bot events:**
```
app_mention
message.channels
message.groups
reaction_added
```

3. Install the app to your workspace
4. Copy **Bot Token** (`xoxb-...`) → `SLACK_BOT_TOKEN`
5. Copy **Signing Secret** → `SLACK_SIGNING_SECRET`

---

### 2. Set Up Turso

```bash
# Install Turso CLI
curl -sSfL https://get.turso.tech/install.sh | bash

# Login
turso auth login

# Create database
turso db create bob

# Get connection URL
turso db show bob --url

# Create auth token
turso db tokens create bob
```

---

### 3. Get API Keys

- **Groq:** https://console.groq.com → Create API Key (free, no CC)
- **OpenWeatherMap:** https://openweathermap.org/api → Free tier, 1000 calls/day
- **GitHub:** https://github.com/settings/tokens → Fine-grained token, public repos only

---

### 4. Deploy the Bot to Railway

1. Push this repo to GitHub
2. Go to https://railway.app → New Project → Deploy from GitHub repo
3. Select the `bot/` directory (or set root dir to `bot`)
4. Add environment variables from `bot/.env.example`
5. Railway auto-deploys on push

---

### 5. Deploy Dashboard to Vercel

```bash
cd dashboard
npx vercel
```

Or connect the repo in the Vercel dashboard, set root directory to `dashboard/`.

**Environment variables** (from `dashboard/.env.example`):
- `NEXTAUTH_URL` — your Vercel domain (e.g. `https://bob-dashboard.vercel.app`)
- `NEXTAUTH_SECRET` — generate with `openssl rand -base64 32`
- `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` — from your Slack app's OAuth settings
- `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` — same as bot

**Slack OAuth for Dashboard:**
In your Slack app → OAuth & Permissions → Redirect URLs, add:
```
https://bob-dashboard.vercel.app/api/auth/callback/slack
```

---

### 6. Configure Bob

After deploying, run `/bobstats` in Slack to confirm Bob is alive.

Set your mod log channel and admin user IDs in Railway environment variables:
```
LOG_CHANNEL_ID=C...   # channel ID (right-click channel → Copy channel ID)
ADMIN_USER_IDS=U...,U...  # comma-separated Slack user IDs
```

---

## Dashboard

The dashboard lives at your Vercel domain. Log in with Slack OAuth.

| Tab | What you can do |
|---|---|
| Stats | Command usage, top commands, daily activity |
| Features | Toggle any feature on/off per workspace |
| Warnings | Issue warnings, view most warned users |
| Mod Logs | Full audit log of all moderation actions |
| Scheduled | Add/remove/toggle scheduled posts |

---

## Local Development

```bash
# Bot
cd bot
cp .env.example .env    # fill in your values
npm install
npm run dev

# Dashboard (separate terminal)
cd dashboard
cp .env.example .env.local
npm install
npm run dev             # runs on localhost:3000
```

---

## Project Structure

```
bob/
├── bot/
│   ├── src/
│   │   ├── index.js          # entry point
│   │   ├── commands/         # slash commands
│   │   ├── events/           # message + reaction handlers
│   │   ├── cron/             # scheduled jobs
│   │   └── lib/
│   │       ├── db.js         # Turso client + schema
│   │       ├── groq.js       # AI wrapper
│   │       ├── mod.js        # moderation utilities
│   │       ├── features.js   # feature flags
│   │       ├── stats.js      # command tracking
│   │       └── apis.js       # weather, GitHub, memes, jokes
│   ├── railway.json
│   └── package.json
│
└── dashboard/
    ├── src/app/
    │   ├── api/
    │   │   ├── auth/         # NextAuth
    │   │   ├── stats/        # GET stats
    │   │   ├── features/     # GET/PATCH feature flags
    │   │   ├── scheduled/    # CRUD scheduled posts
    │   │   └── mod/
    │   │       ├── logs/     # GET mod logs
    │   │       └── warns/    # GET/POST warnings
    │   ├── dashboard/        # main dashboard UI
    │   ├── login/            # login page
    │   └── layout.jsx
    ├── vercel.json
    └── package.json
```
