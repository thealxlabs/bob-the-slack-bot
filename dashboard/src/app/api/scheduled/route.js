import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route.js";
import { getDb } from "../../../lib/db.js";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM scheduled_posts WHERE workspace_id = ? ORDER BY created_at DESC",
    args: [session.teamId],
  });

  return NextResponse.json({ posts: result.rows });
}

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { channelId, type, cronExpr } = await request.json();

  if (!channelId || !type || !cronExpr) {
    return NextResponse.json({ error: "channelId, type, and cronExpr required" }, { status: 400 });
  }

  const VALID_TYPES = ["meme", "joke", "weather", "github"];
  if (!VALID_TYPES.includes(type)) {
    return NextResponse.json({ error: `type must be one of: ${VALID_TYPES.join(", ")}` }, { status: 400 });
  }

  const db = getDb();
  const result = await db.execute({
    sql: `INSERT INTO scheduled_posts (workspace_id, channel_id, type, cron_expr)
          VALUES (?, ?, ?, ?)`,
    args: [session.teamId, channelId, type, cronExpr],
  });

  return NextResponse.json({ success: true, id: Number(result.lastInsertRowid) });
}

export async function PATCH(request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, enabled } = await request.json();

  if (!id || typeof enabled !== "boolean") {
    return NextResponse.json({ error: "id and enabled required" }, { status: 400 });
  }

  const db = getDb();

  // Verify this post belongs to this workspace
  const check = await db.execute({
    sql: "SELECT workspace_id FROM scheduled_posts WHERE id = ?",
    args: [id],
  });

  if (check.rows[0]?.workspace_id !== session.teamId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db.execute({
    sql: "UPDATE scheduled_posts SET enabled = ? WHERE id = ?",
    args: [enabled ? 1 : 0, id],
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await request.json();
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const db = getDb();

  const check = await db.execute({
    sql: "SELECT workspace_id FROM scheduled_posts WHERE id = ?",
    args: [id],
  });

  if (check.rows[0]?.workspace_id !== session.teamId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db.execute({ sql: "DELETE FROM scheduled_posts WHERE id = ?", args: [id] });

  return NextResponse.json({ success: true });
}
