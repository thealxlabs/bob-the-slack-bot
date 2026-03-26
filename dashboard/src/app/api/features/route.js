import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route.js";
import { getDb } from "../../../lib/db.js";
import { NextResponse } from "next/server";

const ALL_FEATURES = [
  { key: "bad_word_filter", label: "Bad Word Filter", description: "Auto-delete messages with bad words" },
  { key: "ai_chat", label: "AI Chat", description: "Allow /ask and @Bob mentions" },
  { key: "meme_posts", label: "Daily Memes", description: "Post a meme every day" },
  { key: "weather_posts", label: "Weather Posts", description: "Post daily weather updates" },
  { key: "github_digest", label: "GitHub Digest", description: "Weekly GitHub activity digest" },
  { key: "scheduled_jokes", label: "Daily Jokes", description: "Post a joke every morning" },
  { key: "reaction_triggers", label: "Reaction Triggers", description: "React-to-delete and react-to-pin" },
  { key: "roast_command", label: "Roast Command", description: "Allow /roast @user" },
];

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const result = await db.execute({
    sql: "SELECT feature, enabled FROM feature_flags WHERE workspace_id = ?",
    args: [session.teamId],
  });

  // Build a map of stored flags
  const stored = Object.fromEntries(result.rows.map((r) => [r.feature, r.enabled === 1]));

  // Merge with defaults (all on unless explicitly off)
  const features = ALL_FEATURES.map((f) => ({
    ...f,
    enabled: stored[f.key] ?? true,
  }));

  return NextResponse.json({ features });
}

export async function PATCH(request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { feature, enabled } = await request.json();

  if (!feature || typeof enabled !== "boolean") {
    return NextResponse.json({ error: "feature and enabled required" }, { status: 400 });
  }

  const db = getDb();
  await db.execute({
    sql: `INSERT INTO feature_flags (workspace_id, feature, enabled, updated_at)
          VALUES (?, ?, ?, unixepoch())
          ON CONFLICT(workspace_id, feature) DO UPDATE SET
            enabled = excluded.enabled,
            updated_at = unixepoch()`,
    args: [session.teamId, feature, enabled ? 1 : 0],
  });

  return NextResponse.json({ success: true });
}
