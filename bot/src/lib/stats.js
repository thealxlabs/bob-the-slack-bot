import { getDb } from "./db.js";

/**
 * Records a command usage event.
 * @param {string} workspaceId
 * @param {string} command - e.g. "/ask", "/meme"
 * @param {string} userId
 * @param {string|null} channelId
 */
export async function trackCommand(workspaceId, command, userId, channelId = null) {
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO command_stats (workspace_id, command, user_id, channel_id)
          VALUES (?, ?, ?, ?)`,
    args: [workspaceId, command, userId, channelId],
  });
}

/**
 * Gets total command counts for a workspace.
 * @param {string} workspaceId
 * @returns {Promise<Array<{command: string, count: number}>>}
 */
export async function getCommandCounts(workspaceId) {
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT command, COUNT(*) as count FROM command_stats
          WHERE workspace_id = ?
          GROUP BY command ORDER BY count DESC`,
    args: [workspaceId],
  });
  return result.rows.map((r) => ({ command: r.command, count: Number(r.count) }));
}

/**
 * Gets total commands run today for a workspace.
 * @param {string} workspaceId
 * @returns {Promise<number>}
 */
export async function getCommandsToday(workspaceId) {
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT COUNT(*) as count FROM command_stats
          WHERE workspace_id = ? AND created_at >= unixepoch('now', 'start of day')`,
    args: [workspaceId],
  });
  return Number(result.rows[0].count);
}
