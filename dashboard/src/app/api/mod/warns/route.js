import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/route.js";
import { getDb } from "../../../../lib/db.js";
import { NextResponse } from "next/server";

// GET /api/mod/warns?userId=U123
export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");

  const db = getDb();

  if (userId) {
    // Specific user's warn history
    const result = await db.execute({
      sql: `SELECT * FROM warnings WHERE workspace_id = ? AND user_id = ?
            ORDER BY created_at DESC`,
      args: [session.teamId, userId],
    });
    return NextResponse.json({ warnings: result.rows, count: result.rows.length });
  }

  // Top warned users
  const result = await db.execute({
    sql: `SELECT user_id, COUNT(*) as count FROM warnings
          WHERE workspace_id = ?
          GROUP BY user_id ORDER BY count DESC LIMIT 20`,
    args: [session.teamId],
  });

  return NextResponse.json({ users: result.rows });
}

// POST /api/mod/warns — issue a warning from dashboard
export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { userId, reason } = body;

  if (!userId || !reason) {
    return NextResponse.json({ error: "userId and reason required" }, { status: 400 });
  }

  const db = getDb();

  await db.execute({
    sql: `INSERT INTO warnings (workspace_id, user_id, moderator_id, reason, channel_id)
          VALUES (?, ?, ?, ?, 'dashboard')`,
    args: [session.teamId, userId, session.slackUserId, reason],
  });

  await db.execute({
    sql: `INSERT INTO mod_logs (workspace_id, action, moderator_id, target_user_id, reason)
          VALUES (?, 'WARN', ?, ?, ?)`,
    args: [session.teamId, session.slackUserId, userId, reason],
  });

  const countResult = await db.execute({
    sql: "SELECT COUNT(*) as count FROM warnings WHERE workspace_id = ? AND user_id = ?",
    args: [session.teamId, userId],
  });

  return NextResponse.json({ success: true, warnCount: Number(countResult.rows[0].count) });
}
