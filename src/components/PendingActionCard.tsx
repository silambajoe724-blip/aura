"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Mail,
  MailX,
  CreditCard,
  CalendarCheck,
  ShoppingCart,
  Check,
  X,
  Loader2,
} from "lucide-react";
import type { Task, TaskKind } from "@/lib/types";
import { cn, formatCurrency, relativeTime } from "@/lib/utils";

const ICONS: Record<TaskKind, React.ComponentType<{ className?: string }>> = {
  email_reply: Mail,
  email_decline: MailX,
  cancel_subscription: CreditCard,
  schedule_meeting: CalendarCheck,
  purchase: ShoppingCart,
};

function preview(task: Task): string | null {
  const p = task.payload as Record<string, unknown>;
  switch (task.kind) {
    case "email_reply":
    case "email_decline":
      return typeof p.body === "string" ? p.body : null;
    case "cancel_subscription": {
      const amount = typeof p.amount_cents === "number" ? p.amount_cents : 0;
      const currency = typeof p.currency === "string" ? p.currency : "USD";
      const last = typeof p.last_used_at === "string" ? p.last_used_at : null;
      return `${formatCurrency(amount, currency)}/mo · last used ${relativeTime(last)}`;
    }
    case "schedule_meeting": {
      const start = typeof p.start === "string" ? new Date(p.start) : null;
      return start ? `Proposed: ${start.toLocaleString()}` : null;
    }
    case "purchase": {
      const best = p.best as { retailer?: string; price_cents?: number; delivery_days?: number } | undefined;
      if (!best) return null;
      return `${best.retailer} · ${formatCurrency(best.price_cents ?? 0)} · ${best.delivery_days}d delivery`;
    }
  }
}

export function PendingActionCard({ task }: { task: Task }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [gone, setGone] = useState<"approve" | "reject" | null>(null);
  const Icon = ICONS[task.kind];
  const description = task.description ?? preview(task);
  const bodyPreview = preview(task);

  async function act(action: "approve" | "reject") {
    setBusy(action);
    try {
      const res = await fetch(`/api/tasks/${task.id}/${action}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error(await res.text());
      // Light haptic on mobile if supported.
      try {
        navigator.vibrate?.(action === "approve" ? [8, 20, 12] : 6);
      } catch {
        // Ignore — not all browsers implement the Vibration API.
      }
      if (action === "approve") {
        toast.success("Done.", { description: task.title });
      } else {
        toast("Dismissed.", { description: task.title });
      }
      setGone(action);
      setTimeout(() => router.refresh(), 260);
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong", {
        description:
          err instanceof Error ? err.message : "Please try again in a moment.",
      });
      setBusy(null);
    }
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={
        gone === "approve"
          ? { opacity: 0, x: 40, scale: 0.96 }
          : gone === "reject"
            ? { opacity: 0, x: -32, scale: 0.98 }
            : { opacity: 1, x: 0, y: 0, scale: 1 }
      }
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
      className={cn(
        "glass rounded-2xl p-5",
        "hover:border-white/15 transition-colors",
      )}
    >
      <div className="flex items-start gap-4">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10">
          <Icon className="h-5 w-5 text-violet-200" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-[15px] font-medium text-white truncate">
              {task.title}
            </h3>
            <span className="shrink-0 text-xs text-white/40">
              {relativeTime(task.created_at)}
            </span>
          </div>

          {description ? (
            <p className="mt-1 text-sm text-white/60 line-clamp-2">
              {description}
            </p>
          ) : null}

          {bodyPreview &&
          (task.kind === "email_reply" || task.kind === "email_decline") ? (
            <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-white/5 bg-black/30 p-3 text-[13px] leading-relaxed text-white/75 font-sans">
              {bodyPreview}
            </pre>
          ) : null}

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => act("approve")}
              disabled={busy !== null}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5",
                "bg-white text-black text-sm font-medium",
                "hover:bg-white/90 disabled:opacity-60",
                "transition-colors",
              )}
            >
              {busy === "approve" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Approve
            </button>
            <button
              type="button"
              onClick={() => act("reject")}
              disabled={busy !== null}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5",
                "text-white/70 text-sm",
                "hover:bg-white/5 disabled:opacity-60",
                "transition-colors",
              )}
            >
              {busy === "reject" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <X className="h-3.5 w-3.5" />
              )}
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
