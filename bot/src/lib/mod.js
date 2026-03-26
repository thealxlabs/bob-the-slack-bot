import { getDb } from "./db.js";

/** Default bad words list — workspace can override via settings */
const DEFAULT_BAD_WORDS = [
  "slur1", "slur2", // replace with actual list
];

/**
 * Returns the bad word list for a workspace.
 * Falls back to defaults if not configured.
 * @param {string} workspaceId
 * @returns {Promise<string[]>}
 */
export async function getBadWords(workspaceId) {
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT bad_words FROM workspace_settings WHERE workspace_id = ?",
    args: [workspaceId],
  });

  if (result.rows[0]?.bad_words) {
    return JSON.parse(result.rows[0].bad_words);
  }

  return DEFAULT_BAD_WORDS;
}

/**
 * Checks if a message contains bad words.
 * @param {string} text
 * @param {string[]} badWords
 * @returns {boolean}
 */
export function containsBadWord(text, badWords) {
  const lower = text.toLowerCase();
  return badWords.some((word) => lower.includes(word.toLowerCase()));
}

/**
 * Issues a warning to a user and logs it.
 * @param {Object} params
 * @param {string} params.workspaceId
 * @param {string} params.userId - User being warned
 * @param {string} params.moderatorId - Who issued the warn (or "BOB_AUTO")
 * @param {string} params.reason
 * @param {string} params.channelId
 * @returns {Promise<{warnCount: number}>}
 */
export async function issueWarning({ workspaceId, userId, moderatorId, reason, channelId }) {
  const db = getDb();

  await db.execute({
    sql: `INSERT INTO warnings (workspace_id, user_id, moderator_id, reason, channel_id)
          VALUES (?, ?, ?, ?, ?)`,
    args: [workspaceId, userId, moderatorId, reason, channelId],
  });

  await logModAction({
    workspaceId,
    action: "WARN",
    moderatorId,
    targetUserId: userId,
    channelId,
    reason,
  });

  const countResult = await db.execute({
    sql: "SELECT COUNT(*) as count FROM warnings WHERE workspace_id = ? AND user_id = ?",
    args: [workspaceId, userId],
  });

  return { warnCount: Number(countResult.rows[0].count) };
}

/**
 * Gets warning count for a user.
 * @param {string} workspaceId
 * @param {string} userId
 * @returns {Promise<number>}
 */
export async function getWarnCount(workspaceId, userId) {
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT COUNT(*) as count FROM warnings WHERE workspace_id = ? AND user_id = ?",
    args: [workspaceId, userId],
  });
  return Number(result.rows[0].count);
}

/**
 * Gets full warning history for a user.
 * @param {string} workspaceId
 * @param {string} userId
 * @returns {Promise<Array>}
 */
export async function getWarnHistory(workspaceId, userId) {
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT * FROM warnings WHERE workspace_id = ? AND user_id = ?
          ORDER BY created_at DESC LIMIT 50`,
    args: [workspaceId, userId],
  });
  return result.rows;
}

/**
 * Records a ban in the database.
 * @param {Object} params
 * @param {string} params.workspaceId
 * @param {string} params.userId
 * @param {string} params.moderatorId
 * @param {string} params.reason
 * @returns {Promise<void>}
 */
export async function recordBan({ workspaceId, userId, moderatorId, reason }) {
  const db = getDb();

  await db.execute({
    sql: `INSERT OR REPLACE INTO bans (workspace_id, user_id, moderator_id, reason)
          VALUES (?, ?, ?, ?)`,
    args: [workspaceId, userId, moderatorId, reason],
  });

  await logModAction({
    workspaceId,
    action: "BAN",
    moderatorId,
    targetUserId: userId,
    reason,
  });
}

/**
 * Writes a moderation action to the log table.
 * @param {Object} params
 */
export async function logModAction({ workspaceId, action, moderatorId, targetUserId, channelId, reason, metadata }) {
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO mod_logs (workspace_id, action, moderator_id, target_user_id, channel_id, reason, metadata)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      workspaceId,
      action,
      moderatorId ?? null,
      targetUserId ?? null,
      channelId ?? null,
      reason ?? null,
      metadata ? JSON.stringify(metadata) : null,
    ],
  });
}

/**
 * Gets the warn threshold for a workspace.
 * @param {string} workspaceId
 * @returns {Promise<number>}
 */
export async function getWarnThreshold(workspaceId) {
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT warn_threshold FROM workspace_settings WHERE workspace_id = ?",
    args: [workspaceId],
  });
  return result.rows[0]?.warn_threshold ?? 3;
}

/**
 * Gets the configured mod log channel for a workspace.
 * @param {string} workspaceId
 * @returns {Promise<string|null>}
 */
export async function getLogChannel(workspaceId) {
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT log_channel_id FROM workspace_settings WHERE workspace_id = ?",
    args: [workspaceId],
  });
  return result.rows[0]?.log_channel_id ?? process.env.LOG_CHANNEL_ID ?? null;
}
