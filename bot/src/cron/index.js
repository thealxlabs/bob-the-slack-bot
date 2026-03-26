import cron from "node-cron";
import { getMeme, getJoke, getWeather } from "../lib/apis.js";
import { isEnabled, FEATURES } from "../lib/features.js";
import { getDb } from "../lib/db.js";

/**
 * Posts a random meme to all configured channels.
 * @param {import("@slack/bolt").App} app
 * @param {string} channelId
 * @param {string} workspaceId
 */
async function postDailyMeme(app, channelId, workspaceId) {
  if (!(await isEnabled(workspaceId, FEATURES.MEME_POSTS))) return;

  try {
    const meme = await getMeme();
    await app.client.chat.postMessage({
      channel: channelId,
      text: `*📸 Daily Meme*\n${meme.title}`,
      blocks: [
        {
          type: "section",
          text: { type: "mrkdwn", text: `*📸 Daily Meme*\n${meme.title}` },
        },
        { type: "image", image_url: meme.url, alt_text: meme.title },
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: `<${meme.postUrl}|View on Reddit>` }],
        },
      ],
    });
  } catch (err) {
    console.error("Daily meme post error:", err.message);
  }
}

/**
 * Posts a daily joke.
 */
async function postDailyJoke(app, channelId, workspaceId) {
  if (!(await isEnabled(workspaceId, FEATURES.SCHEDULED_JOKES))) return;

  try {
    const joke = await getJoke();
    await app.client.chat.postMessage({
      channel: channelId,
      text: `😄 *Daily Joke*\n\n${joke}`,
    });
  } catch (err) {
    console.error("Daily joke post error:", err.message);
  }
}

/**
 * Gets scheduled post configs from the database and runs matching posts.
 * @param {import("@slack/bolt").App} app
 * @param {string} type
 */
async function runScheduledPosts(app, type) {
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM scheduled_posts WHERE type = ? AND enabled = 1",
    args: [type],
  });

  for (const post of result.rows) {
    switch (type) {
      case "meme":
        await postDailyMeme(app, post.channel_id, post.workspace_id);
        break;
      case "joke":
        await postDailyJoke(app, post.channel_id, post.workspace_id);
        break;
    }

    // Update last_run_at
    await db.execute({
      sql: "UPDATE scheduled_posts SET last_run_at = unixepoch() WHERE id = ?",
      args: [post.id],
    });
  }
}

/**
 * Registers all cron jobs.
 * @param {import("@slack/bolt").App} app
 */
export function registerCronJobs(app) {
  // Daily meme at 9am UTC
  cron.schedule("0 9 * * *", async () => {
    console.log("⏰ Running daily meme job");
    await runScheduledPosts(app, "meme");
  });

  // Daily joke at 8am UTC
  cron.schedule("0 8 * * *", async () => {
    console.log("⏰ Running daily joke job");
    await runScheduledPosts(app, "joke");
  });

  // Weekly GitHub digest on Mondays at 9am UTC
  cron.schedule("0 9 * * 1", async () => {
    console.log("⏰ Running weekly GitHub digest");
    await runScheduledPosts(app, "github");
  });

  console.log("✅ Cron jobs registered");
}
