import { createClient } from "@libsql/client";

/** @type {import("@libsql/client").Client} */
let db;

/**
 * Returns a singleton Turso database client.
 * Connection is reused across the process lifetime.
 */
export function getDb() {
  if (!db) {
    if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
      throw new Error("Missing TURSO_DATABASE_URL or TURSO_AUTH_TOKEN");
    }

    db = createClient({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
  }

  return db;
}

/**
 * Initializes all database tables if they don't exist.
 * Safe to call on every startup.
 */
export async function initDb() {
  const db = getDb();

  await db.batch([
    // Warnings issued to users
    `CREATE TABLE IF NOT EXISTS warnings (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id TEXT NOT NULL,
      user_id      TEXT NOT NULL,
      moderator_id TEXT NOT NULL,
      reason       TEXT NOT NULL,
      channel_id   TEXT NOT NULL,
      created_at   INTEGER NOT NULL DEFAULT (unixepoch())
    )`,

    // Mod action log (warns, bans, deletes, timeouts)
    `CREATE TABLE IF NOT EXISTS mod_logs (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id TEXT NOT NULL,
      action       TEXT NOT NULL,
      moderator_id TEXT,
      target_user_id TEXT,
      channel_id   TEXT,
      reason       TEXT,
      metadata     TEXT,
      created_at   INTEGER NOT NULL DEFAULT (unixepoch())
    )`,

    // Command usage stats
    `CREATE TABLE IF NOT EXISTS command_stats (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id TEXT NOT NULL,
      command      TEXT NOT NULL,
      user_id      TEXT NOT NULL,
      channel_id   TEXT,
      created_at   INTEGER NOT NULL DEFAULT (unixepoch())
    )`,

    // Per-workspace feature flags
    `CREATE TABLE IF NOT EXISTS feature_flags (
      workspace_id TEXT NOT NULL,
      feature      TEXT NOT NULL,
      enabled      INTEGER NOT NULL DEFAULT 1,
      updated_at   INTEGER NOT NULL DEFAULT (unixepoch()),
      PRIMARY KEY (workspace_id, feature)
    )`,

    // Scheduled posts config
    `CREATE TABLE IF NOT EXISTS scheduled_posts (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id TEXT NOT NULL,
      channel_id   TEXT NOT NULL,
      type         TEXT NOT NULL,
      cron_expr    TEXT NOT NULL,
      enabled      INTEGER NOT NULL DEFAULT 1,
      last_run_at  INTEGER,
      created_at   INTEGER NOT NULL DEFAULT (unixepoch())
    )`,

    // Banned users (soft ban tracking)
    `CREATE TABLE IF NOT EXISTS bans (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id TEXT NOT NULL,
      user_id      TEXT NOT NULL,
      moderator_id TEXT NOT NULL,
      reason       TEXT NOT NULL,
      created_at   INTEGER NOT NULL DEFAULT (unixepoch()),
      UNIQUE(workspace_id, user_id)
    )`,

    // Workspace settings (per-server config)
    `CREATE TABLE IF NOT EXISTS workspace_settings (
      workspace_id  TEXT PRIMARY KEY,
      log_channel_id TEXT,
      warn_threshold INTEGER NOT NULL DEFAULT 3,
      bad_words      TEXT,
      created_at     INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at     INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
  ]);

  console.log("✅ Database initialized");
}
