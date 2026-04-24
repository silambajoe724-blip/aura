"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import {
  usePlaidLink,
  type PlaidLinkOnSuccessMetadata,
} from "react-plaid-link";
import { Banknote, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export interface BankStatusProps {
  /** One card per linked institution. Empty means no bank connected. */
  items: Array<{
    item_id: string;
    institution_name: string | null;
    last_synced_at: string | null;
  }>;
  configured: boolean;
}

export function BankStatus({ items, configured }: BankStatusProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<"connect" | "sync" | "disconnect" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [linkToken, setLinkToken] = useState<string | null>(null);

  const onSuccess = useCallback(
    async (public_token: string, metadata: PlaidLinkOnSuccessMetadata) => {
      setBusy("connect");
      const res = await fetch("/api/integrations/plaid/exchange", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          public_token,
          institution: metadata.institution
            ? {
                institution_id: metadata.institution.institution_id,
                name: metadata.institution.name,
              }
            : undefined,
        }),
      });
      setBusy(null);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = body.message ?? "Link failed";
        setError(msg);
        toast.error("Bank link failed", { description: msg });
        return;
      }
      toast.success("Bank connected", {
        description: "Detecting recurring charges\u2026",
      });
      setLinkToken(null);
      router.refresh();
    },
    [router],
  );

  const { open, ready } = usePlaidLink({
    token: linkToken,
    onSuccess,
    onExit: () => {
      setLinkToken(null);
    },
  });

  async function connect() {
    setBusy("connect");
    setError(null);
    const res = await fetch("/api/integrations/plaid/link-token", {
      method: "POST",
    });
    if (!res.ok) {
      setBusy(null);
      const body = await res.json().catch(() => ({}));
      setError(body.message ?? "Couldn't start Plaid Link");
      return;
    }
    const { link_token } = (await res.json()) as { link_token: string };
    setLinkToken(link_token);
    // usePlaidLink only arms once the token is set; open on the next tick.
    setTimeout(() => {
      if (ready || true) open();
      setBusy(null);
    }, 50);
  }

  async function sync() {
    setBusy("sync");
    setError(null);
    const res = await fetch("/api/integrations/plaid/sync", { method: "POST" });
    setBusy(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = body.message ?? "Sync failed";
      setError(msg);
      toast.error("Bank sync failed", { description: msg });
      return;
    }
    toast.success("Subscriptions refreshed");
    router.refresh();
  }

  async function disconnectAll() {
    if (!confirm("Disconnect all linked banks? Detected subscriptions will be removed."))
      return;
    setBusy("disconnect");
    setError(null);
    const res = await fetch("/api/integrations/plaid/disconnect", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    setBusy(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = body.message ?? "Disconnect failed";
      setError(msg);
      toast.error("Bank disconnect failed", { description: msg });
      return;
    }
    toast("All banks disconnected");
    router.refresh();
  }

  if (!configured) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-xs uppercase tracking-[0.18em] text-white/40">Bank</p>
        <p className="mt-2 text-sm text-white/60">Not configured</p>
        <p className="mt-1 text-xs text-white/40">
          Set PLAID_CLIENT_ID and PLAID_SECRET in env to enable real subscription detection.
        </p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-xs uppercase tracking-[0.18em] text-white/40">Bank</p>
        <p className="mt-2 text-sm text-white">Not connected</p>
        <p className="mt-1 text-xs text-white/50">
          Link your bank so Aura can detect recurring charges automatically.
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
            <>
              <Banknote className="h-3.5 w-3.5" /> Connect bank
            </>
          )}
        </button>
        {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-white/40">Bank</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((it) => (
          <li key={it.item_id} className="flex items-center gap-2 text-sm text-white">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span className="truncate">{it.institution_name ?? "Bank"}</span>
            <span className="ml-auto text-[11px] text-white/40">
              {it.last_synced_at ? timeAgo(it.last_synced_at) : "never"}
            </span>
          </li>
        ))}
      </ul>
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
          onClick={connect}
          disabled={busy !== null}
          className="rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-1.5 text-[11px] text-white/60 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-60"
        >
          {busy === "connect" ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add bank"}
        </button>
        <button
          onClick={disconnectAll}
          disabled={busy !== null}
          className="rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-1.5 text-[11px] text-white/60 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-60"
        >
          {busy === "disconnect" ? <Loader2 className="h-3 w-3 animate-spin" /> : "Remove"}
        </button>
      </div>
      {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
    </div>
  );
}

function timeAgo(iso: string): string {
  const delta = Date.now() - new Date(iso).getTime();
  const m = Math.floor(delta / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
