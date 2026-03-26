import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route.js";
import { getDb } from "../../../lib/db.js";
import { NextResponse } from "next/server";

export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get("page") ?? "1", 10);
  const limit = 25;
  const offset = (page - 1) * limit;

  const db = getDb();

  const [logs, countResult] = await Promise.all([
    db.execute({
      sql: `SELECT * FROM mod_logs WHERE workspace_id = ?
            ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      args: [session.teamId, limit, offset],
    }),
    db.execute({
      sql: "SELECT COUNT(*) as total FROM mod_logs WHERE workspace_id = ?",
      args: [session.teamId],
    }),
  ]);

  return NextResponse.json({
    logs: logs.rows,
    total: Number(countResult.rows[0].total),
    page,
    pages: Math.ceil(Number(countResult.rows[0].total) / limit),
  });
}
