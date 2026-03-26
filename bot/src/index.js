import "dotenv/config";
import { App } from "@slack/bolt";
import { initDb } from "./lib/db.js";
import { registerCommands } from "./commands/index.js";
import { registerEvents } from "./events/index.js";
import { registerCronJobs } from "./cron/index.js";

const PORT = parseInt(process.env.BOT_PORT ?? "3000", 10);

const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  signingSecret: process.env.SLACK_SIGNING_SECRET,
  // Using Socket Mode for Railway (persistent connection)
  socketMode: true,
  appToken: process.env.SLACK_APP_TOKEN,
});

async function main() {
  // Init database schema
  await initDb();

  // Register all commands, events, cron jobs
  registerCommands(app);
  registerEvents(app);
  registerCronJobs(app);

  // Start the app
  await app.start(PORT);

  console.log(`
⚡ Bob is online
   Port: ${PORT}
   Mode: Socket Mode (persistent connection)
  `);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
