import { getDb } from "./db.js";

/**
 * All available feature flags with their default state.
 */
export const FEATURES = {
  BAD_WORD_FILTER:    "bad_word_filter",
  AI_CHAT:            "ai_chat",
  MEME_POSTS:         "meme_posts",
  WEATHER_POSTS:      "weather_posts",
  GITHUB_DIGEST:      "github_digest",
  SCHEDULED_JOKES:    "scheduled_jokes",
  REACTION_TRIGGERS:  "reaction_triggers",
  ROAST_COMMAND:      "roast_command",
};

/**
 * Checks if a feature is enabled for a workspace.
 * Defaults to true if not explicitly set.
 * @param {string} workspaceId
 * @param {string} feature
 * @returns {Promise<boolean>}
 */
export async function isEnabled(workspaceId, feature) {
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT enabled FROM feature_flags WHERE workspace_id = ? AND feature = ?",
    args: [workspaceId, feature],
  });

  // Default to enabled if no record exists
  if (!result.rows[0]) return true;
  return result.rows[0].enabled === 1;
}

/**
 * Sets a feature flag for a workspace.
 * @param {string} workspaceId
 * @param {string} feature
 * @param {boolean} enabled
 * @returns {Promise<void>}
 */
export async function setFeature(workspaceId, feature, enabled) {
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO feature_flags (workspace_id, feature, enabled, updated_at)
          VALUES (?, ?, ?, unixepoch())
          ON CONFLICT(workspace_id, feature) DO UPDATE SET
            enabled = excluded.enabled,
            updated_at = unixepoch()`,
    args: [workspaceId, feature, enabled ? 1 : 0],
  });
}

/**
 * Gets all feature flags for a workspace.
 * @param {string} workspaceId
 * @returns {Promise<Record<string, boolean>>}
 */
export async function getAllFeatures(workspaceId) {
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT feature, enabled FROM feature_flags WHERE workspace_id = ?",
    args: [workspaceId],
  });

  // Start with all features defaulting to true
  const flags = Object.fromEntries(
    Object.values(FEATURES).map((f) => [f, true])
  );

  // Override with stored values
  for (const row of result.rows) {
    flags[row.feature] = row.enabled === 1;
  }

  return flags;
}
