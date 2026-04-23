"use client";

import { motion } from "framer-motion";
import type { Subscription } from "@/lib/types";
import { formatCurrency, relativeTime } from "@/lib/utils";

export function SubscriptionList({ subs }: { subs: Subscription[] }) {
  if (!subs.length) {
    return (
      <p className="text-sm text-white/50">
        No active subscriptions tracked yet.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-white/5">
      {subs.map((s, i) => (
        <motion.li
          key={s.id}
          initial={{ opacity: 0, x: -4 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.03 }}
          className="flex items-center justify-between py-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{s.name}</p>
            <p className="text-xs text-white/40">
              last used {relativeTime(s.last_used_at)} · {s.billing_cycle}
            </p>
          </div>
          <p className="shrink-0 text-sm tabular-nums text-white/70">
            {formatCurrency(s.amount_cents, s.currency)}
          </p>
        </motion.li>
      ))}
    </ul>
  );
}
