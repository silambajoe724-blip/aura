import type { SupabaseClient } from "@supabase/supabase-js";
import { getGoogleTokens } from "@/lib/integrations/google";
import { syncRecentInbox } from "@/lib/integrations/gmail";

/**
 * Email provider logic — dispatches between the real Gmail integration (when
 * the user has connected Google OAuth) and a seeded demo inbox otherwise.
 */

const SEED_EMAILS = [
  {
    from_email: "amanda@contoso.co",
    from_name: "Amanda Chen",
    subject: "Follow-up on Q3 deck",
    snippet:
      "Hey — did you get a chance to look at the revised deck I sent Friday? Happy to walk through it whenever works.",
    priority: "high" as const,
  },
  {
    from_email: "noreply@disneyplus.com",
    from_name: "Disney+",
    subject: "Your renewal is coming up",
    snippet:
      "Your Disney+ subscription will renew on the 1st for $13.99. No action required to continue.",
    priority: "low" as const,
  },
  {
    from_email: "rob@saleshub.io",
    from_name: "Rob from SalesHub",
    subject: "15 minutes next week?",
    snippet:
      "Hi — I'd love to show you what we're building at SalesHub. Can I grab 15 minutes next Tuesday or Wednesday?",
    priority: "low" as const,
  },
  {
    from_email: "jess@acme.com",
    from_name: "Jess Patel",
    subject: "Lunch Thursday?",
    snippet:
      "Free Thursday around 12:30? I'll be near your office. Thinking the ramen place on 5th.",
    priority: "medium" as const,
  },
  {
    from_email: "receipts@stripe.com",
    from_name: "Stripe",
    subject: "Your invoice from Figma",
    snippet:
      "Amount due: $15.00. Paid automatically on card ending 4242. Thank you for your business.",
    priority: "low" as const,
  },
  {
    from_email: "boss@yourcompany.com",
    from_name: "Priya Ramesh",
    subject: "Quick sync tomorrow?",
    snippet:
      "Can we do 30 min tomorrow morning? Want to align on the launch timeline before the board call.",
    priority: "high" as const,
  },
];

/**
 * On first render: if the user has Gmail connected, trigger a lightweight
 * sync (best-effort). Otherwise seed a demo inbox so the dashboard isn't
 * empty. Idempotent — safe to call on every page load.
 */
export async function seedOrSyncInbox(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  let hasGoogle = false;
  try {
    const tokens = await getGoogleTokens(userId);
    hasGoogle = Boolean(tokens?.access_token);
  } catch {
    hasGoogle = false;
  }

  if (hasGoogle) {
    try {
      await syncRecentInbox(userId, 20);
    } catch (err) {
      console.error("syncRecentInbox failed", err);
    }
    return;
  }

  const { count } = await supabase
    .from("emails")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if ((count ?? 0) > 0) return;

  const rows = SEED_EMAILS.map((e) => ({
    ...e,
    user_id: userId,
    handled: false,
    source: "seed" as const,
  }));
  await supabase.from("emails").insert(rows);
}
