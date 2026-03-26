import { createClient } from "@libsql/client";

let client;

/**
 * Returns a singleton Turso client.
 * Same database as the bot — reads/writes are shared.
 */
export function getDb() {
  if (!client) {
    client = createClient({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
  }
  return client;
}
