"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/calendar",
].join(" ");

export interface GmailStatusProps {
  connected: boolean;
  account: string | null;
  lastSyncedAt: string | null;
}

export function GmailStatus({ connected, account, lastSyncedAt }: GmailStatusProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<"sync" | "connect" | "disconnect" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function connect() {
    setBusy("connect");
    setError(null);
    const supabase = createClient();
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ??
      (typeof window !== "undefined" ? window.location.origin : "");
    const { data, error } = await supabase.auth.linkIdentity({
      provider: "google",
      options: {
        redirectTo: `${origin}/auth/callback?next=/dashboard`,
        scopes: GOOGLE_SCOPES,
        queryParams: { access_type: "offline", prompt: "consent" },
      },
    });
    if (error) {
      setBusy(null);
      setError(error.message);
      return;
    }
    if (data?.url) window.location.assign(data.url);
  }

  async function sync() {
    setBusy("sync");
    setError(null);
    const res = await fetch("/api/integrations/gmail/sync", { method: "POST" });
    setBusy(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = body.message ?? "Sync failed";
      setError(msg);
      toast.error("Gmail sync failed", { description: msg });
      return;
    }
    toast.success("Gmail inbox synced");
    router.refresh();
  }

  async function disconnect() {
    if (!confirm("Disconnect Gmail? Real synced messages will be removed.")) return;
    setBusy("disconnect");
    setError(null);
    const res = await fetch("/api/integrations/gmail/disconnect", { method: "POST" });
    setBusy(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = body.message ?? "Disconnect failed";
      setError(msg);
      toast.error("Gmail disconnect failed", { description: msg });
      return;
    }
    toast("Gmail disconnected");
    router.refresh();
  }

  if (!connected) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-xs uppercase tracking-[0.18em] text-white/40">
          Gmail
        </p>
        <p className="mt-2 text-sm text-white">Not connected</p>
        <p className="mt-1 text-xs text-white/50">
          Connect your inbox to let Aura read, draft, and reply on your behalf.
        </p>
        <button
          onClick={connect}
          disabled={busy !== null}
          className={cn(
            "mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg",
            "bg-white py-2 text-xs font-medium text-black",
            "hover:bg-white/90 disabled:opacity-60 transition-colors",
          )}
        >
          {busy === "connect" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            "Connect Gmail"
          )}
        </button>
        {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
      </div>
    );
  }

  const lastLabel = lastSyncedAt ? timeAgo(lastSyncedAt) : "never";

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-white/40">Gmail</p>
      <div className="mt-2 flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
        <p className="truncate text-sm text-white">{account ?? "Connected"}</p>
      </div>
      <p className="mt-1 text-xs text-white/40">last synced {lastLabel}</p>
      <div className="mt-3 flex gap-2">
        <button
          onClick={sync}
          disabled={busy !== null}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg",
            "border border-white/10 bg-white/[0.04] py-1.5 text-xs text-white",
            "hover:bg-white/10 disabled:opacity-60 transition-colors",
          )}
        >
          {busy === "sync" ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <>
              <RefreshCw className="h-3 w-3" /> Sync now
            </>
          )}
        </button>
        <button
          onClick={disconnect}
          disabled={busy !== null}
          className="rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-1.5 text-[11px] text-white/60 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-60"
        >
          {busy === "disconnect" ? <Loader2 className="h-3 w-3 animate-spin" /> : "Disconnect"}
        </button>
      </div>
      {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}
