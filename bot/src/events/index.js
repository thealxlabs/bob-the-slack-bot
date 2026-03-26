import { mentionReply } from "../lib/groq.js";
import { containsBadWord, getBadWords, issueWarning, getWarnCount, getWarnThreshold, getLogChannel, logModAction } from "../lib/mod.js";
import { isEnabled, FEATURES } from "../lib/features.js";

/**
 * Registers all event listeners with the Slack Bolt app.
 * @param {import("@slack/bolt").App} app
 */
export function registerEvents(app) {
  // @Bob mention → AI reply
  app.event("app_mention", async ({ event, client, say }) => {
    const workspaceId = event.team ?? "";

    if (!(await isEnabled(workspaceId, FEATURES.AI_CHAT))) return;

    // Strip the bot mention from the message text
    const text = event.text.replace(/<@[A-Z0-9]+>/g, "").trim();
    if (!text) {
      return say({ thread_ts: event.ts, text: "yeah? what do you need." });
    }

    try {
      const userInfo = await client.users.info({ user: event.user });
      const username = userInfo.user?.display_name || userInfo.user?.name || "someone";

      const reply = await mentionReply(text, username);

      await say({ thread_ts: event.ts, text: reply });
    } catch (err) {
      console.error("app_mention error:", err);
      await say({ thread_ts: event.ts, text: "brain empty. try again." });
    }
  });

  // Message events — bad word filter
  app.event("message", async ({ event, client }) => {
    // Skip bot messages, edits, deletes
    if (event.subtype || event.bot_id || !event.text) return;

    const workspaceId = event.team ?? "";

    if (!(await isEnabled(workspaceId, FEATURES.BAD_WORD_FILTER))) return;

    const badWords = await getBadWords(workspaceId);
    if (!containsBadWord(event.text, badWords)) return;

    try {
      // Delete the message
      await client.chat.delete({
        channel: event.channel,
        ts: event.ts,
      });

      // Issue a warning
      const { warnCount } = await issueWarning({
        workspaceId,
        userId: event.user,
        moderatorId: "BOB_AUTO",
        reason: "Automated: bad word filter triggered",
        channelId: event.channel,
      });

      const threshold = await getWarnThreshold(workspaceId);

      // DM the user
      try {
        const dm = await client.conversations.open({ users: event.user });
        await client.chat.postMessage({
          channel: dm.channel.id,
          text: `🚫 Your message was removed for violating community guidelines.\nThis is warning #${warnCount}/${threshold}.`,
        });
      } catch {
        // DM failed silently
      }

      // Post to mod log channel
      const logChannelId = await getLogChannel(workspaceId);
      if (logChannelId) {
        await client.chat.postMessage({
          channel: logChannelId,
          text: `🚫 *Auto-mod:* Deleted message from <@${event.user}> in <#${event.channel}>\n*Warn count:* ${warnCount}/${threshold}`,
        });
      }

      // Auto-timeout at threshold — log it (actual Slack timeout requires admin API)
      if (warnCount >= threshold) {
        await logModAction({
          workspaceId,
          action: "THRESHOLD_REACHED",
          moderatorId: "BOB_AUTO",
          targetUserId: event.user,
          channelId: event.channel,
          reason: `Reached ${threshold} warnings`,
        });

        if (logChannelId) {
          await client.chat.postMessage({
            channel: logChannelId,
            text: `⛔ <@${event.user}> has reached the warning threshold (${threshold}). Manual action may be required.`,
          });
        }
      }
    } catch (err) {
      // Delete might fail if bot lacks permissions — log but don't crash
      console.error("Bad word filter error:", err.message);
    }
  });

  // Reaction events
  app.event("reaction_added", async ({ event, client }) => {
    const { reaction, item, user } = event;

    // 🗑️ — delete own message
    if (reaction === "wastebasket" && item.type === "message") {
      try {
        const msgInfo = await client.conversations.history({
          channel: item.channel,
          latest: item.ts,
          inclusive: true,
          limit: 1,
        });

        const message = msgInfo.messages?.[0];
        if (!message) return;

        // Only allow deleting own messages
        if (message.user !== user) return;

        await client.chat.delete({ channel: item.channel, ts: item.ts });
      } catch (err) {
        console.error("Reaction delete error:", err.message);
      }
    }

    // 📌 — pin message
    if (reaction === "pushpin" && item.type === "message") {
      try {
        await client.pins.add({ channel: item.channel, timestamp: item.ts });
      } catch (err) {
        // Already pinned or no permission — ignore
      }
    }

    // 🔥 — react back with fire (easter egg)
    if (reaction === "fire" && item.type === "message") {
      try {
        await client.reactions.add({ channel: item.channel, timestamp: item.ts, name: "fire" });
      } catch {
        // Already reacted — ignore
      }
    }
  });
}
