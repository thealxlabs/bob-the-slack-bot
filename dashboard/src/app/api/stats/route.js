import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route.js";
import { getDb } from "../../../lib/db.js";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const workspaceId = session.teamId;

  const [commandCounts, todayCount, totalWarnings, totalBans, recentActivity] = await Promise.all([
    db.execute({
      sql: `SELECT command, COUNT(*) as count FROM command_stats
            WHERE workspace_id = ? GROUP BY command ORDER BY count DESC LIMIT 10`,
      args: [workspaceId],
    }),
    db.execute({
      sql: `SELECT COUNT(*) as count FROM command_stats
            WHERE workspace_id = ? AND created_at >= unixepoch('now', 'start of day')`,
      args: [workspaceId],
    }),
    db.execute({
      sql: "SELECT COUNT(*) as count FROM warnings WHERE workspace_id = ?",
      args: [workspaceId],
    }),
    db.execute({
      sql: "SELECT COUNT(*) as count FROM bans WHERE workspace_id = ?",
      args: [workspaceId],
    }),
    // Last 7 days activity
    db.execute({
      sql: `SELECT date(created_at, 'unixepoch') as day, COUNT(*) as count
            FROM command_stats WHERE workspace_id = ?
            AND created_at >= unixepoch('now', '-7 days')
            GROUP BY day ORDER BY day ASC`,
      args: [workspaceId],
    }),
  ]);

  return NextResponse.json({
    commandCounts: commandCounts.rows.map((r) => ({
      command: r.command,
      count: Number(r.count),
    })),
    todayCount: Number(todayCount.rows[0].count),
    totalWarnings: Number(totalWarnings.rows[0].count),
    totalBans: Number(totalBans.rows[0].count),
    recentActivity: recentActivity.rows.map((r) => ({
      day: r.day,
      count: Number(r.count),
    })),
  });
}
