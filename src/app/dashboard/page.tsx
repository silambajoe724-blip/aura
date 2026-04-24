import { redirect } from "next/navigation";
import { CommandBar } from "@/components/CommandBar";
import { GlassCard } from "@/components/GlassCard";
import { Logo } from "@/components/Logo";
import { PendingActionCard } from "@/components/PendingActionCard";
import { ScanButton } from "@/components/ScanButton";
import { SignOutButton } from "@/components/SignOutButton";
import { SubscriptionList } from "@/components/SubscriptionList";
import { GmailStatus } from "@/components/GmailStatus";
import { BankStatus } from "@/components/BankStatus";
import { CalendarUpcoming } from "@/components/CalendarUpcoming";
import { OnboardingChecklist } from "@/components/OnboardingChecklist";
import { WelcomeModal } from "@/components/WelcomeModal";
import { seedOrSyncInbox } from "@/lib/agents/gmail";
import { seedOrSyncSubscriptions } from "@/lib/agents/subscriptions";
import { listUpcomingEvents, type CalendarEvent } from "@/lib/integrations/calendar";
import { isPlaidConfigured } from "@/lib/integrations/plaid";
import { createClient } from "@/lib/supabase/server";
import type { Subscription, Task, UserIntegration } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard · Aura",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // First-login seeding / incremental Gmail sync (idempotent).
  await Promise.all([
    seedOrSyncInbox(supabase, user.id),
    seedOrSyncSubscriptions(supabase, user.id),
  ]);

  const [
    pendingRes,
    subsRes,
    inboxCountRes,
    integrationRes,
    plaidItemsRes,
    executedCountRes,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("amount_cents", { ascending: false })
      .limit(20),
    supabase
      .from("emails")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("handled", false),
    supabase
      .from("user_integrations")
      .select("user_id, provider, provider_account_email, last_synced_at")
      .eq("user_id", user.id)
      .eq("provider", "google")
      .maybeSingle(),
    supabase
      .from("plaid_items")
      .select("item_id, institution_name, last_synced_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "executed"),
  ]);

  const pending = (pendingRes.data ?? []) as Task[];
  const subs = (subsRes.data ?? []) as Subscription[];
  const inboxCount = inboxCountRes.count ?? 0;
  const integration = (integrationRes.data ?? null) as UserIntegration | null;
  const plaidItems = (plaidItemsRes.data ?? []) as Array<{
    item_id: string;
    institution_name: string | null;
    last_synced_at: string | null;
  }>;
  const plaidConfigured = isPlaidConfigured();
  const executedCount = executedCountRes.count ?? 0;

  // Calendar is best-effort: if the user hasn't connected Google (or the
  // API hiccups), render the "not connected" state rather than fail the page.
  let calendarEvents: CalendarEvent[] | null = null;
  try {
    calendarEvents = await listUpcomingEvents(user.id, 6);
  } catch (err) {
    console.error("[dashboard] calendar fetch failed", err);
  }

  const monthlySpend = subs.reduce((total, s) => {
    switch (s.billing_cycle) {
      case "monthly":
        return total + s.amount_cents;
      case "yearly":
        return total + Math.round(s.amount_cents / 12);
      case "quarterly":
        return total + Math.round(s.amount_cents / 3);
      case "weekly":
        return total + Math.round(s.amount_cents * 4.33);
      default:
        return total;
    }
  }, 0);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-5 sm:px-6 sm:py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Logo />
        <div className="flex items-center gap-2">
          <ScanButton />
          <SignOutButton />
        </div>
      </header>

      <WelcomeModal />

      <section className="mt-8">
        <OnboardingChecklist
          steps={[
            {
              id: "gmail",
              title: "Connect Gmail",
              description: "Let Aura read and reply to emails on your behalf.",
              completed: Boolean(integration),
              anchor: "#gmail",
            },
            {
              id: "bank",
              title: "Link your bank",
              description: plaidConfigured
                ? "Detect real recurring charges automatically."
                : "Coming soon — admin needs to configure Plaid.",
              completed: plaidItems.length > 0,
              disabled: !plaidConfigured,
              anchor: "#bank",
            },
            {
              id: "first_approve",
              title: "Approve your first action",
              description:
                "Click Scan or tell Aura what to do — then tap Approve on a card.",
              completed: executedCount > 0,
            },
          ]}
        />
      </section>

      <section className="mt-8 sm:mt-10">
        <p className="text-xs uppercase tracking-[0.22em] text-white/40">
          Command
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          Good to see you.
        </h1>
        <p className="mt-1 text-sm text-white/50">
          Tell me what to handle, or approve what I&apos;ve already queued up.
        </p>
        <div className="mt-6">
          <CommandBar />
        </div>
      </section>

      <section className="mt-10 grid grid-cols-1 gap-5 sm:mt-12 sm:gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-medium text-white/80">
              Pending Actions
            </h2>
            <span className="text-xs text-white/40">
              {pending.length} waiting on you
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-3">
            {pending.length === 0 ? (
              <GlassCard className="text-center">
                <p className="text-sm text-white/70">Zero-noise.</p>
                <p className="mt-1 text-xs text-white/40">
                  Nothing needs your approval right now.
                </p>
              </GlassCard>
            ) : (
              pending.map((t) => <PendingActionCard key={t.id} task={t} />)
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <GlassCard>
            <p className="text-xs uppercase tracking-[0.18em] text-white/40">
              Inbox
            </p>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {inboxCount}
            </p>
            <p className="mt-1 text-xs text-white/50">unhandled</p>
          </GlassCard>

          <GlassCard>
            <p className="text-xs uppercase tracking-[0.18em] text-white/40">
              Monthly spend
            </p>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD",
              }).format(monthlySpend / 100)}
            </p>
            <p className="mt-1 text-xs text-white/50">
              across {subs.length} subscriptions
            </p>
          </GlassCard>

          <div id="gmail" className="scroll-mt-20">
            <GmailStatus
              connected={Boolean(integration)}
              account={integration?.provider_account_email ?? null}
              lastSyncedAt={integration?.last_synced_at ?? null}
            />
          </div>

          <div id="bank" className="scroll-mt-20">
            <BankStatus items={plaidItems} configured={plaidConfigured} />
          </div>

          <CalendarUpcoming
            connected={calendarEvents !== null}
            events={calendarEvents ?? []}
          />

          <GlassCard>
            <p className="mb-3 text-xs uppercase tracking-[0.18em] text-white/40">
              Subscriptions
            </p>
            <SubscriptionList subs={subs} />
          </GlassCard>
        </aside>
      </section>

      <footer className="mt-auto pt-16 pb-6 text-center text-xs text-white/30">
        Aura never acts without your permission.
      </footer>
    </div>
  );
}
