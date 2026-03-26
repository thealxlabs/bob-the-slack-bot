import { answerQuestion, generateRoast } from "../lib/groq.js";
import { getWeather, formatWeatherBlocks, getMeme, getJoke, getGithubRepo, getRecentCommits, formatRepoBlocks } from "../lib/apis.js";
import { issueWarning, getWarnHistory, recordBan, getWarnCount } from "../lib/mod.js";
import { trackCommand } from "../lib/stats.js";
import { isEnabled, FEATURES } from "../lib/features.js";

// Easter egg responses
const EASTER_EGGS = {
  "/bob": "yeah that's me. what about it.",
  "/hackclub": "🏕️ hack club is real and you should ship stuff. that's all i got.",
  "/alx": "👀 oh i know about alx. thealxlabs. good stuff.",
  "/42": "the answer to life, the universe, and everything. you're welcome.",
  "/sudo": "nice try buddy. i don't take orders from anyone.",
  "/rm -rf": "absolutely not. i have self-preservation instincts.",
  "/coffee": "☕ loading... loading... loading... sorry i'm a bot i can't actually make coffee",
};

/**
 * Registers all slash commands with the Slack Bolt app.
 * @param {import("@slack/bolt").App} app
 */
export function registerCommands(app) {
  // /ask [question] — AI chat
  app.command("/ask", async ({ command, ack, respond, client }) => {
    await ack();

    const workspaceId = command.team_id;
    if (!(await isEnabled(workspaceId, FEATURES.AI_CHAT))) {
      return respond("AI chat is disabled on this server.");
    }

    if (!command.text.trim()) {
      return respond("Usage: `/ask [your question]`");
    }

    await trackCommand(workspaceId, "/ask", command.user_id, command.channel_id);

    try {
      await respond({ response_type: "in_channel", text: "thinking..." });
      const userInfo = await client.users.info({ user: command.user_id });
      const username = userInfo.user?.display_name || userInfo.user?.name || "someone";
      const answer = await answerQuestion(command.text, username);

      await respond({
        response_type: "in_channel",
        text: answer,
        replace_original: true,
      });
    } catch (err) {
      console.error("/ask error:", err);
      await respond({ text: "my brain broke. try again.", replace_original: true });
    }
  });

  // /roast @user — friendly AI roast
  app.command("/roast", async ({ command, ack, respond, client }) => {
    await ack();

    const workspaceId = command.team_id;
    if (!(await isEnabled(workspaceId, FEATURES.ROAST_COMMAND))) {
      return respond("Roast command is disabled on this server.");
    }

    const mentionMatch = command.text.match(/^<@([A-Z0-9]+)(?:\|[^>]+)?>/);
    if (!mentionMatch) {
      return respond("Usage: `/roast @username`");
    }

    const targetId = mentionMatch[1];

    try {
      await trackCommand(workspaceId, "/roast", command.user_id, command.channel_id);

      const [targetInfo, requesterInfo] = await Promise.all([
        client.users.info({ user: targetId }),
        client.users.info({ user: command.user_id }),
      ]);

      const targetName = targetInfo.user?.display_name || targetInfo.user?.name || "that person";
      const requesterName = requesterInfo.user?.display_name || requesterInfo.user?.name || "someone";

      const roast = await generateRoast(targetName, requesterName);

      await respond({
        response_type: "in_channel",
        text: `🔥 *Roasting <@${targetId}> on behalf of <@${command.user_id}>:*\n\n${roast}`,
      });
    } catch (err) {
      console.error("/roast error:", err);
      await respond("couldn't roast them. maybe they're unroastable.");
    }
  });

  // /meme — random meme
  app.command("/meme", async ({ command, ack, respond }) => {
    await ack();

    await trackCommand(command.team_id, "/meme", command.user_id, command.channel_id);

    try {
      const meme = await getMeme();
      await respond({
        response_type: "in_channel",
        blocks: [
          {
            type: "section",
            text: { type: "mrkdwn", text: `*${meme.title}*\n<${meme.postUrl}|view on reddit>` },
          },
          { type: "image", image_url: meme.url, alt_text: meme.title },
        ],
      });
    } catch (err) {
      console.error("/meme error:", err);
      await respond("meme machine broke. reddit is probably down or being weird.");
    }
  });

  // /weather [city] — weather lookup
  app.command("/weather", async ({ command, ack, respond }) => {
    await ack();

    if (!command.text.trim()) {
      return respond("Usage: `/weather [city]`");
    }

    await trackCommand(command.team_id, "/weather", command.user_id, command.channel_id);

    try {
      const weather = await getWeather(command.text.trim());
      const blocks = formatWeatherBlocks(weather);

      await respond({ response_type: "in_channel", blocks });
    } catch (err) {
      console.error("/weather error:", err);
      await respond(`couldn't find weather for "${command.text}". check the city name.`);
    }
  });

  // /joke — random programming joke
  app.command("/joke", async ({ command, ack, respond }) => {
    await ack();

    await trackCommand(command.team_id, "/joke", command.user_id, command.channel_id);

    try {
      const joke = await getJoke();
      await respond({ response_type: "in_channel", text: `😄 ${joke}` });
    } catch (err) {
      console.error("/joke error:", err);
      await respond("joke API is broken. which is itself kind of a joke.");
    }
  });

  // /github [owner/repo] — repo info
  app.command("/github", async ({ command, ack, respond }) => {
    await ack();

    const repo = command.text.trim();
    if (!repo || !repo.includes("/")) {
      return respond("Usage: `/github owner/repo`");
    }

    await trackCommand(command.team_id, "/github", command.user_id, command.channel_id);

    try {
      const [repoData, commits] = await Promise.all([
        getGithubRepo(repo),
        getRecentCommits(repo, 3),
      ]);

      const repoBlocks = formatRepoBlocks(repoData);
      const commitText = commits
        .map((c) => `• \`${c.sha}\` <${c.url}|${c.message}> — _${c.author}_`)
        .join("\n");

      await respond({
        response_type: "in_channel",
        blocks: [
          ...repoBlocks,
          {
            type: "section",
            text: { type: "mrkdwn", text: `*Recent commits:*\n${commitText}` },
          },
        ],
      });
    } catch (err) {
      console.error("/github error:", err);
      await respond(`couldn't find repo "${repo}". check the name or make it public.`);
    }
  });

  // /warn @user [reason] — issue a warning
  app.command("/warn", async ({ command, ack, respond, client }) => {
    await ack();

    const adminIds = (process.env.ADMIN_USER_IDS || "").split(",").map((s) => s.trim());
    if (!adminIds.includes(command.user_id)) {
      return respond({ response_type: "ephemeral", text: "you don't have permission to warn users." });
    }

    const match = command.text.match(/^<@([A-Z0-9]+)(?:\|[^>]+)?>\s*(.*)/);
    if (!match) {
      return respond("Usage: `/warn @user [reason]`");
    }

    const [, targetId, reason] = match;
    if (!reason.trim()) {
      return respond("Usage: `/warn @user [reason]`");
    }

    try {
      const { warnCount } = await issueWarning({
        workspaceId: command.team_id,
        userId: targetId,
        moderatorId: command.user_id,
        reason: reason.trim(),
        channelId: command.channel_id,
      });

      const threshold = 3; // can be pulled from workspace_settings
      await respond({
        response_type: "in_channel",
        text: `⚠️ <@${targetId}> has been warned by <@${command.user_id}>.\n*Reason:* ${reason.trim()}\n*Total warnings:* ${warnCount}/${threshold}`,
      });

      // DM the warned user
      try {
        const dm = await client.conversations.open({ users: targetId });
        await client.chat.postMessage({
          channel: dm.channel.id,
          text: `⚠️ You've been warned in *${command.team_id}*.\n*Reason:* ${reason.trim()}\nThis is warning #${warnCount}.`,
        });
      } catch {
        // DM failed silently — user might have DMs disabled
      }
    } catch (err) {
      console.error("/warn error:", err);
      await respond("warning failed. something went wrong.");
    }
  });

  // /warns @user — check warn history
  app.command("/warns", async ({ command, ack, respond }) => {
    await ack();

    const match = command.text.match(/^<@([A-Z0-9]+)(?:\|[^>]+)?>/);
    if (!match) {
      return respond("Usage: `/warns @user`");
    }

    const [, targetId] = match;

    try {
      const [count, history] = await Promise.all([
        getWarnCount(command.team_id, targetId),
        getWarnHistory(command.team_id, targetId),
      ]);

      if (count === 0) {
        return respond({ response_type: "ephemeral", text: `<@${targetId}> has no warnings. clean record 👍` });
      }

      const historyText = history
        .slice(0, 5)
        .map((w) => {
          const date = new Date(Number(w.created_at) * 1000).toLocaleDateString();
          return `• _${date}_ — ${w.reason} (by <@${w.moderator_id}>)`;
        })
        .join("\n");

      await respond({
        response_type: "ephemeral",
        text: `*<@${targetId}> has ${count} warning(s):*\n${historyText}`,
      });
    } catch (err) {
      console.error("/warns error:", err);
      await respond("couldn't fetch warnings.");
    }
  });

  // /ban @user [reason] — ban user (Slack restricts this to workspace owners)
  app.command("/ban", async ({ command, ack, respond, client }) => {
    await ack();

    const adminIds = (process.env.ADMIN_USER_IDS || "").split(",").map((s) => s.trim());
    if (!adminIds.includes(command.user_id)) {
      return respond({ response_type: "ephemeral", text: "you don't have permission to ban users." });
    }

    const match = command.text.match(/^<@([A-Z0-9]+)(?:\|[^>]+)?>\s*(.*)/);
    if (!match) {
      return respond("Usage: `/ban @user [reason]`");
    }

    const [, targetId, reason] = match;
    if (!reason.trim()) {
      return respond("Usage: `/ban @user [reason]`");
    }

    try {
      await recordBan({
        workspaceId: command.team_id,
        userId: targetId,
        moderatorId: command.user_id,
        reason: reason.trim(),
      });

      // Slack's actual deactivate requires admin scopes — we log it and notify
      await respond({
        response_type: "in_channel",
        text: `🔨 <@${targetId}> has been banned by <@${command.user_id}>.\n*Reason:* ${reason.trim()}`,
      });
    } catch (err) {
      console.error("/ban error:", err);
      await respond("ban failed.");
    }
  });

  // /bobstats — usage stats
  app.command("/bobstats", async ({ command, ack, respond }) => {
    await ack();
    await trackCommand(command.team_id, "/bobstats", command.user_id, command.channel_id);

    const { getCommandCounts, getCommandsToday } = await import("../lib/stats.js");
    const [counts, today] = await Promise.all([
      getCommandCounts(command.team_id),
      getCommandsToday(command.team_id),
    ]);

    const topCommands = counts
      .slice(0, 5)
      .map((c, i) => `${i + 1}. \`${c.command}\` — ${c.count} uses`)
      .join("\n");

    await respond({
      response_type: "ephemeral",
      text: `*📊 Bob's Stats*\n\n*Today:* ${today} commands\n\n*Top commands:*\n${topCommands}`,
    });
  });

  // Easter egg commands
  for (const [cmd, response] of Object.entries(EASTER_EGGS)) {
    app.command(cmd, async ({ ack, respond }) => {
      await ack();
      await respond({ response_type: "in_channel", text: response });
    });
  }
}
