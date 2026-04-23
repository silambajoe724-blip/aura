import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Simulated subscription tracker. In production this would plug into a bank
 * aggregator (Plaid, Teller) and email receipt parser. For the MVP we seed
 * a plausible catalog on first login.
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

export async function seedSubscriptionsIfEmpty(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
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
  }));
  const { error: insertErr } = await supabase.from("subscriptions").insert(rows);
  if (insertErr) throw insertErr;
}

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
