"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";

// ─── Sub-components ────────────────────────────────────────────────────────

function StatCard({ label, value, sub }) {
  return (
    <div className="border border-zinc-800 bg-zinc-950 p-5">
      <div className="text-zinc-500 font-mono text-xs uppercase tracking-widest mb-1">{label}</div>
      <div className="text-[#e8ff47] font-mono text-3xl font-bold">{value ?? "—"}</div>
      {sub && <div className="text-zinc-600 font-mono text-xs mt-1">{sub}</div>}
    </div>
  );
}

function SectionHeader({ children }) {
  return (
    <h2 className="text-white font-mono text-sm font-bold uppercase tracking-widest mb-4 flex items-center gap-2">
      <span className="inline-block w-2 h-2 bg-[#e8ff47]" />
      {children}
    </h2>
  );
}

function Toggle({ enabled, onChange, loading }) {
  return (
    <button
      onClick={() => onChange(!enabled)}
      disabled={loading}
      className={`relative w-10 h-5 transition-colors ${
        enabled ? "bg-[#e8ff47]" : "bg-zinc-700"
      } ${loading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
      aria-label="Toggle feature"
    >
      <span
        className={`absolute top-0.5 w-4 h-4 bg-black transition-transform ${
          enabled ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

// ─── Panels ────────────────────────────────────────────────────────────────

function StatsPanel({ teamId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then(setData);
  }, []);

  return (
    <section>
      <SectionHeader>Overview</SectionHeader>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard label="Commands today" value={data?.todayCount} />
        <StatCard label="Total warnings" value={data?.totalWarnings} />
        <StatCard label="Total bans" value={data?.totalBans} />
        <StatCard
          label="Top command"
          value={data?.commandCounts?.[0]?.command ?? "—"}
          sub={data?.commandCounts?.[0] ? `${data.commandCounts[0].count} uses` : null}
        />
      </div>

      {data?.commandCounts?.length > 0 && (
        <div className="border border-zinc-800 bg-zinc-950 p-5">
          <div className="text-zinc-500 font-mono text-xs uppercase tracking-widest mb-4">Command usage</div>
          <div className="space-y-2">
            {data.commandCounts.map((c) => {
              const max = data.commandCounts[0].count;
              const pct = Math.round((c.count / max) * 100);
              return (
                <div key={c.command} className="flex items-center gap-3">
                  <div className="font-mono text-xs text-zinc-400 w-28 shrink-0">{c.command}</div>
                  <div className="flex-1 bg-zinc-900 h-2">
                    <div
                      className="h-2 bg-[#e8ff47] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="font-mono text-xs text-zinc-500 w-10 text-right">{c.count}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function FeaturesPanel() {
  const [features, setFeatures] = useState([]);
  const [loading, setLoading] = useState({});

  useEffect(() => {
    fetch("/api/features")
      .then((r) => r.json())
      .then((d) => setFeatures(d.features ?? []));
  }, []);

  const toggle = useCallback(async (key, enabled) => {
    setLoading((prev) => ({ ...prev, [key]: true }));

    const res = await fetch("/api/features", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feature: key, enabled }),
    });

    if (res.ok) {
      setFeatures((prev) =>
        prev.map((f) => (f.key === key ? { ...f, enabled } : f))
      );
    }

    setLoading((prev) => ({ ...prev, [key]: false }));
  }, []);

  return (
    <section>
      <SectionHeader>Feature Toggles</SectionHeader>
      <div className="border border-zinc-800 bg-zinc-950 divide-y divide-zinc-800">
        {features.map((f) => (
          <div key={f.key} className="flex items-center justify-between px-5 py-4">
            <div>
              <div className="text-white font-mono text-sm">{f.label}</div>
              <div className="text-zinc-500 font-mono text-xs mt-0.5">{f.description}</div>
            </div>
            <Toggle
              enabled={f.enabled}
              onChange={(val) => toggle(f.key, val)}
              loading={!!loading[f.key]}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function ModLogsPanel() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);

  const fetchLogs = useCallback((p) => {
    fetch(`/api/mod/logs?page=${p}`)
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setPage(p);
      });
  }, []);

  useEffect(() => { fetchLogs(1); }, [fetchLogs]);

  const ACTION_COLORS = {
    WARN: "text-yellow-400",
    BAN: "text-red-400",
    THRESHOLD_REACHED: "text-orange-400",
    DELETE: "text-zinc-400",
  };

  return (
    <section>
      <SectionHeader>Mod Log</SectionHeader>
      <div className="border border-zinc-800 bg-zinc-950">
        <div className="overflow-x-auto">
          <table className="w-full font-mono text-xs">
            <thead>
              <tr className="border-b border-zinc-800">
                {["Action", "Target", "Moderator", "Reason", "Date"].map((h) => (
                  <th key={h} className="text-left text-zinc-500 uppercase tracking-widest px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900">
              {data?.logs?.map((log) => (
                <tr key={log.id} className="hover:bg-zinc-900 transition-colors">
                  <td className={`px-4 py-3 font-bold ${ACTION_COLORS[log.action] ?? "text-zinc-400"}`}>
                    {log.action}
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{log.target_user_id ?? "—"}</td>
                  <td className="px-4 py-3 text-zinc-400">{log.moderator_id ?? "BOB_AUTO"}</td>
                  <td className="px-4 py-3 text-zinc-500 max-w-xs truncate">{log.reason ?? "—"}</td>
                  <td className="px-4 py-3 text-zinc-600">
                    {new Date(Number(log.created_at) * 1000).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {!data?.logs?.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-zinc-600">
                    no logs yet. bob has been behaving.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {data?.pages > 1 && (
          <div className="flex items-center gap-2 px-4 py-3 border-t border-zinc-800">
            <button
              onClick={() => fetchLogs(page - 1)}
              disabled={page <= 1}
              className="font-mono text-xs text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
            >
              ← prev
            </button>
            <span className="font-mono text-xs text-zinc-600 mx-2">
              {page} / {data.pages}
            </span>
            <button
              onClick={() => fetchLogs(page + 1)}
              disabled={page >= data.pages}
              className="font-mono text-xs text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
            >
              next →
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function WarnPanel() {
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState(null); // "success" | "error" | null
  const [loading, setLoading] = useState(false);
  const [topWarned, setTopWarned] = useState([]);

  useEffect(() => {
    fetch("/api/mod/warns")
      .then((r) => r.json())
      .then((d) => setTopWarned(d.users ?? []));
  }, []);

  const submitWarn = async () => {
    if (!userId.trim() || !reason.trim()) return;
    setLoading(true);
    setStatus(null);

    const res = await fetch("/api/mod/warns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: userId.trim(), reason: reason.trim() }),
    });

    setLoading(false);
    if (res.ok) {
      setStatus("success");
      setUserId("");
      setReason("");
    } else {
      setStatus("error");
    }
  };

  return (
    <section>
      <SectionHeader>Warnings</SectionHeader>
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Issue warn */}
        <div className="border border-zinc-800 bg-zinc-950 p-5">
          <div className="text-zinc-400 font-mono text-xs uppercase tracking-widest mb-4">Issue Warning</div>
          <div className="space-y-3">
            <div>
              <label className="block text-zinc-500 font-mono text-xs mb-1">Slack User ID</label>
              <input
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="U1234567890"
                className="w-full bg-zinc-900 border border-zinc-700 text-white font-mono text-sm px-3 py-2 focus:outline-none focus:border-[#e8ff47]"
              />
            </div>
            <div>
              <label className="block text-zinc-500 font-mono text-xs mb-1">Reason</label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="spamming memes"
                className="w-full bg-zinc-900 border border-zinc-700 text-white font-mono text-sm px-3 py-2 focus:outline-none focus:border-[#e8ff47]"
              />
            </div>
            <button
              onClick={submitWarn}
              disabled={loading || !userId.trim() || !reason.trim()}
              className="w-full bg-[#e8ff47] text-black font-mono font-bold text-sm py-2 uppercase tracking-widest hover:bg-yellow-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? "sending..." : "Issue Warning"}
            </button>
            {status === "success" && (
              <p className="text-green-400 font-mono text-xs">Warning issued.</p>
            )}
            {status === "error" && (
              <p className="text-red-400 font-mono text-xs">Something went wrong.</p>
            )}
          </div>
        </div>

        {/* Top warned users */}
        <div className="border border-zinc-800 bg-zinc-950 p-5">
          <div className="text-zinc-400 font-mono text-xs uppercase tracking-widest mb-4">Most Warned</div>
          {topWarned.length === 0 ? (
            <p className="text-zinc-600 font-mono text-xs">everyone's behaving. for now.</p>
          ) : (
            <div className="space-y-2">
              {topWarned.slice(0, 8).map((u, i) => (
                <div key={u.user_id} className="flex items-center justify-between">
                  <div className="font-mono text-xs text-zinc-400">
                    <span className="text-zinc-600 mr-2">{i + 1}.</span>
                    {u.user_id}
                  </div>
                  <div className="font-mono text-xs text-yellow-400 font-bold">{u.count}x</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function ScheduledPanel() {
  const [posts, setPosts] = useState([]);
  const [form, setForm] = useState({ channelId: "", type: "meme", cronExpr: "0 9 * * *" });
  const [saving, setSaving] = useState(false);

  const fetchPosts = useCallback(() => {
    fetch("/api/scheduled")
      .then((r) => r.json())
      .then((d) => setPosts(d.posts ?? []));
  }, []);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const addPost = async () => {
    if (!form.channelId.trim()) return;
    setSaving(true);
    await fetch("/api/scheduled", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaving(false);
    setForm({ channelId: "", type: "meme", cronExpr: "0 9 * * *" });
    fetchPosts();
  };

  const togglePost = async (id, enabled) => {
    await fetch("/api/scheduled", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, enabled }),
    });
    fetchPosts();
  };

  const deletePost = async (id) => {
    await fetch("/api/scheduled", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    fetchPosts();
  };

  return (
    <section>
      <SectionHeader>Scheduled Posts</SectionHeader>
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Add form */}
        <div className="border border-zinc-800 bg-zinc-950 p-5">
          <div className="text-zinc-400 font-mono text-xs uppercase tracking-widest mb-4">New Scheduled Post</div>
          <div className="space-y-3">
            <div>
              <label className="block text-zinc-500 font-mono text-xs mb-1">Channel ID</label>
              <input
                value={form.channelId}
                onChange={(e) => setForm((f) => ({ ...f, channelId: e.target.value }))}
                placeholder="C1234567890"
                className="w-full bg-zinc-900 border border-zinc-700 text-white font-mono text-sm px-3 py-2 focus:outline-none focus:border-[#e8ff47]"
              />
            </div>
            <div>
              <label className="block text-zinc-500 font-mono text-xs mb-1">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                className="w-full bg-zinc-900 border border-zinc-700 text-white font-mono text-sm px-3 py-2 focus:outline-none focus:border-[#e8ff47]"
              >
                <option value="meme">Meme</option>
                <option value="joke">Joke</option>
                <option value="weather">Weather</option>
                <option value="github">GitHub Digest</option>
              </select>
            </div>
            <div>
              <label className="block text-zinc-500 font-mono text-xs mb-1">Cron Expression</label>
              <input
                value={form.cronExpr}
                onChange={(e) => setForm((f) => ({ ...f, cronExpr: e.target.value }))}
                placeholder="0 9 * * *"
                className="w-full bg-zinc-900 border border-zinc-700 text-white font-mono text-sm px-3 py-2 focus:outline-none focus:border-[#e8ff47]"
              />
              <p className="text-zinc-600 font-mono text-xs mt-1">e.g. 0 9 * * * = every day at 9am UTC</p>
            </div>
            <button
              onClick={addPost}
              disabled={saving || !form.channelId.trim()}
              className="w-full bg-[#e8ff47] text-black font-mono font-bold text-sm py-2 uppercase tracking-widest hover:bg-yellow-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {saving ? "adding..." : "Add Scheduled Post"}
            </button>
          </div>
        </div>

        {/* Existing posts */}
        <div className="border border-zinc-800 bg-zinc-950 p-5">
          <div className="text-zinc-400 font-mono text-xs uppercase tracking-widest mb-4">Active Posts</div>
          {posts.length === 0 ? (
            <p className="text-zinc-600 font-mono text-xs">no scheduled posts yet.</p>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <div key={post.id} className="flex items-center justify-between border border-zinc-800 px-3 py-2">
                  <div>
                    <div className="font-mono text-xs text-white capitalize">{post.type}</div>
                    <div className="font-mono text-xs text-zinc-500">{post.channel_id} · {post.cron_expr}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Toggle
                      enabled={post.enabled === 1}
                      onChange={(val) => togglePost(post.id, val)}
                      loading={false}
                    />
                    <button
                      onClick={() => deletePost(post.id)}
                      className="text-zinc-600 hover:text-red-400 font-mono text-xs transition-colors"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [tab, setTab] = useState("stats");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  if (status === "loading" || !session) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-[#e8ff47] font-mono text-sm animate-pulse">loading bob...</div>
      </div>
    );
  }

  const TABS = [
    { id: "stats", label: "Stats" },
    { id: "features", label: "Features" },
    { id: "warns", label: "Warnings" },
    { id: "logs", label: "Mod Logs" },
    { id: "scheduled", label: "Scheduled" },
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Header */}
      <header className="border-b border-zinc-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="border border-[#e8ff47] px-3 py-1">
            <span className="font-mono font-bold text-[#e8ff47]">BOB</span>
          </div>
          <div className="font-mono text-xs text-zinc-500 hidden sm:block">
            {session.teamName}
          </div>
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="font-mono text-xs text-zinc-500 hover:text-white transition-colors uppercase tracking-widest"
        >
          Sign out
        </button>
      </header>

      {/* Tab bar */}
      <div className="border-b border-zinc-800 px-6 flex gap-0 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`font-mono text-xs uppercase tracking-widest px-4 py-3 border-b-2 transition-colors whitespace-nowrap ${
              tab === t.id
                ? "border-[#e8ff47] text-[#e8ff47]"
                : "border-transparent text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-6 py-8 space-y-10">
        {tab === "stats" && <StatsPanel teamId={session.teamId} />}
        {tab === "features" && <FeaturesPanel />}
        {tab === "warns" && <WarnPanel />}
        {tab === "logs" && <ModLogsPanel />}
        {tab === "scheduled" && <ScheduledPanel />}
      </main>
    </div>
  );
}
