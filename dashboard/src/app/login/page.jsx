"use client";

import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function LoginPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") router.push("/dashboard");
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-[#e8ff47] font-mono text-sm animate-pulse">loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="mb-10 text-center">
          <div className="inline-block border-2 border-[#e8ff47] px-4 py-2 mb-4">
            <span className="font-mono text-3xl font-bold text-[#e8ff47]">BOB</span>
          </div>
          <p className="text-zinc-500 font-mono text-xs uppercase tracking-widest">
            Slack Bot Dashboard
          </p>
        </div>

        {/* Card */}
        <div className="border border-zinc-800 bg-zinc-950 p-8">
          <h1 className="text-white font-mono text-lg font-bold mb-2">Sign in</h1>
          <p className="text-zinc-500 font-mono text-xs mb-8">
            Log in with your Slack workspace to access the dashboard.
            Only workspace admins and owners can access controls.
          </p>

          <button
            onClick={() => signIn("slack", { callbackUrl: "/dashboard" })}
            className="w-full bg-[#e8ff47] text-black font-mono font-bold py-3 px-6 text-sm uppercase tracking-widest hover:bg-yellow-300 transition-colors"
          >
            Continue with Slack
          </button>
        </div>

        <p className="text-center text-zinc-700 font-mono text-xs mt-6">
          bob doesn't judge. much.
        </p>
      </div>
    </div>
  );
}
