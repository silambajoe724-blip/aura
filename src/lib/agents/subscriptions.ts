import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isPlaidConfigured,
  listPlaidItems,
  syncPlaidSubscriptions,
} from "@/lib/integrations/plaid";

/**
 * Subscription tracker. If the user has linked a bank via Plaid we sync real
 * recurring charges; otherwise we fall back to a plausible seeded catalog so
 * the dashboard is never empty. Gmail receipt parsing is a future layer that
 * will complement Plaid for merchants that don't report cleanly.
 */

const DAY = 86_400_000;

function daysAgo(n: number): string {
  return new Date(Date.now() - n * DAY).toISOString();
}

const SEED_SUBSCRIPTIONS = [
  {
    name: "Disney+",
    amount_cents: 1399,
    currency: "USD",
    billing_cycle: "monthly" as const,
    last_used_at: daysAgo(62),
  },
  {
    name: "Spotify",
    amount_cents: 1099,
    currency: "USD",
    billing_cycle: "monthly" as const,
    last_used_at: daysAgo(2),
  },
  {
    name: "Figma",
    amount_cents: 1500,
    currency: "USD",
    billing_cycle: "monthly" as const,
    last_used_at: daysAgo(1),
  },
  {
    name: "Dropbox",
    amount_cents: 1199,
    currency: "USD",
    billing_cycle: "monthly" as const,
    last_used_at: daysAgo(95),
  },
  {
    name: "NYTimes",
    amount_cents: 499,
    currency: "USD",
    billing_cycle: "monthly" as const,
    last_used_at: daysAgo(10),
  },
];

export async function seedOrSyncSubscriptions(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  // Prefer real bank data when available. Plaid's recurring detection
  // surfaces actual monthly/annual charges from the user's transaction
  // history; we upsert those into `subscriptions` with source='plaid'.
  if (isPlaidConfigured()) {
    try {
      const items = await listPlaidItems(userId);
      if (items.length > 0) {
        await syncPlaidSubscriptions(userId);
        return;
      }
    } catch (err) {
      console.error("[subscriptions] plaid sync failed", err);
      // Fall through to seed so the dashboard still works.
    }
  }

  const { count, error } = await supabase
    .from("subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw error;
  if ((count ?? 0) > 0) return;

  const rows = SEED_SUBSCRIPTIONS.map((s) => ({
    ...s,
    user_id: userId,
    status: "active" as const,
    source: "seed" as const,
  }));
  const { error: insertErr } = await supabase.from("subscriptions").insert(rows);
  if (insertErr) throw insertErr;
}

// Keep the old export name as an alias for now so any stale imports still work.
export const seedSubscriptionsIfEmpty = seedOrSyncSubscriptions;

/**
 * Finds active subscriptions the user hasn't touched in `staleDays` days and
 * queues cancellation tasks for approval — one per stale sub. Idempotent:
 * won't queue a duplicate if a pending cancel task already exists.
 */
export async function proposeCancellationsForStale(
  supabase: SupabaseClient,
  userId: string,
  staleDays = 30,
): Promise<number> {
  const cutoff = new Date(Date.now() - staleDays * DAY).toISOString();

  const { data: subs, error } = await supabase
    .from("subscriptions")
    .select("id, name, amount_cents, currency, last_used_at")
    .eq("user_id", userId)
    .eq("status", "active")
    .or(`last_used_at.is.null,last_used_at.lt.${cutoff}`);
  if (error) throw error;
  if (!subs?.length) return 0;

  const { data: existing } = await supabase
    .from("tasks")
    .select("payload")
    .eq("user_id", userId)
    .eq("kind", "cancel_subscription")
    .eq("status", "pending");

  const alreadyQueued = new Set(
    (existing ?? []).map((t) => (t.payload as { subscription_id?: string }).subscription_id),
  );

  const rows = subs
    .filter((s) => !alreadyQueued.has(s.id))
    .map((s) => ({
      user_id: userId,
      kind: "cancel_subscription",
      title: `Cancel ${s.name}?`,
      description: `You haven't used ${s.name} in 30+ days.`,
      payload: {
        subscription_id: s.id,
        name: s.name,
        amount_cents: s.amount_cents,
        currency: s.currency,
        last_used_at: s.last_used_at,
      },
    }));

  if (!rows.length) return 0;
  const { error: insertErr } = await supabase.from("tasks").insert(rows);
  if (insertErr) throw insertErr;
  return rows.length;
}
