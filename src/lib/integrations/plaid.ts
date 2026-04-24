import {
  Configuration,
  CountryCode,
  PlaidApi,
  PlaidEnvironments,
  Products,
  RecurringTransactionFrequency,
  type TransactionsRecurringGetRequest,
} from "plaid";
import { createAdminClient } from "@/lib/supabase/admin";

const PLAID_ENV = (process.env.PLAID_ENV ?? "sandbox") as keyof typeof PlaidEnvironments;
const PLAID_CLIENT_ID = process.env.PLAID_CLIENT_ID;
const PLAID_SECRET = process.env.PLAID_SECRET;

export function isPlaidConfigured(): boolean {
  return Boolean(PLAID_CLIENT_ID && PLAID_SECRET);
}

let cachedClient: PlaidApi | null = null;

export function getPlaidClient(): PlaidApi {
  if (cachedClient) return cachedClient;
  if (!PLAID_CLIENT_ID || !PLAID_SECRET) {
    throw new Error("Plaid not configured: PLAID_CLIENT_ID / PLAID_SECRET missing");
  }
  const basePath = PlaidEnvironments[PLAID_ENV];
  if (!basePath) {
    throw new Error(`Unknown PLAID_ENV: ${PLAID_ENV}`);
  }
  const config = new Configuration({
    basePath,
    baseOptions: {
      headers: {
        "PLAID-CLIENT-ID": PLAID_CLIENT_ID,
        "PLAID-SECRET": PLAID_SECRET,
      },
    },
  });
  cachedClient = new PlaidApi(config);
  return cachedClient;
}

/**
 * Create a Plaid Link token for a user. The browser uses this to render the
 * bank-picker UI. Short-lived (30 min).
 */
export async function createPlaidLinkToken(userId: string): Promise<string> {
  const client = getPlaidClient();
  const res = await client.linkTokenCreate({
    user: { client_user_id: userId },
    client_name: "Aura",
    products: [Products.Transactions],
    country_codes: [CountryCode.Us, CountryCode.Gb, CountryCode.Ca],
    language: "en",
  });
  return res.data.link_token;
}

/**
 * Exchange a short-lived public_token (from the Link flow) for a permanent
 * access_token and persist the Item so we can fetch transactions later.
 */
export async function exchangePublicToken(
  userId: string,
  publicToken: string,
  institution?: { id: string; name: string },
): Promise<{ item_id: string }> {
  const client = getPlaidClient();
  const exchange = await client.itemPublicTokenExchange({
    public_token: publicToken,
  });
  const item_id = exchange.data.item_id;
  const access_token = exchange.data.access_token;

  const admin = createAdminClient();
  const { error } = await admin.from("plaid_items").upsert(
    {
      item_id,
      user_id: userId,
      access_token,
      institution_id: institution?.id ?? null,
      institution_name: institution?.name ?? null,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "item_id" },
  );
  if (error) throw error;

  return { item_id };
}

type PlaidItemRow = {
  item_id: string;
  user_id: string;
  access_token: string;
  institution_name: string | null;
  last_synced_at: string | null;
};

export async function listPlaidItems(userId: string): Promise<PlaidItemRow[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("plaid_items")
    .select("item_id, user_id, access_token, institution_name, last_synced_at")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? []) as unknown as PlaidItemRow[];
}

/**
 * Disconnect a Plaid Item: revoke the access token with Plaid, delete our
 * stored row, and wipe any subscriptions we detected from it.
 */
export async function disconnectPlaidItem(
  userId: string,
  itemId: string,
): Promise<void> {
  const client = getPlaidClient();
  const admin = createAdminClient();

  const { data: row, error: fetchErr } = await admin
    .from("plaid_items")
    .select("access_token")
    .eq("item_id", itemId)
    .eq("user_id", userId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!row) return;

  try {
    await client.itemRemove({
      access_token: (row as { access_token: string }).access_token,
    });
  } catch {
    // Plaid sometimes 400s on already-revoked items. Proceed to cleanup.
  }

  await admin
    .from("subscriptions")
    .delete()
    .eq("user_id", userId)
    .eq("plaid_item_id", itemId);

  await admin
    .from("plaid_items")
    .delete()
    .eq("item_id", itemId)
    .eq("user_id", userId);
}

export type DetectedSubscription = {
  external_id: string;
  name: string;
  merchant_name: string | null;
  amount_cents: number;
  currency: string;
  billing_cycle: "monthly" | "yearly" | "weekly" | "quarterly";
  last_used_at: string | null;
  first_charged_at: string | null;
  next_charge_at: string | null;
  category: string | null;
};

function mapFrequency(
  frequency: RecurringTransactionFrequency,
): "monthly" | "yearly" | "weekly" | "quarterly" {
  switch (frequency) {
    case RecurringTransactionFrequency.Weekly:
    case RecurringTransactionFrequency.Biweekly:
      return "weekly";
    case RecurringTransactionFrequency.SemiMonthly:
    case RecurringTransactionFrequency.Monthly:
      return "monthly";
    case RecurringTransactionFrequency.Annually:
      return "yearly";
    default:
      // UNKNOWN falls back to monthly; good-enough default for MVP.
      return "monthly";
  }
}

/**
 * Pull recurring transaction streams from Plaid for every linked Item and
 * upsert them into the subscriptions table. Uses Plaid's server-side
 * recurring detection, which is already quite good — we don't need our
 * own pattern-matching.
 */
export async function syncPlaidSubscriptions(
  userId: string,
): Promise<{ detected: number }> {
  const client = getPlaidClient();
  const admin = createAdminClient();
  const items = await listPlaidItems(userId);
  if (items.length === 0) return { detected: 0 };

  let detected = 0;

  for (const item of items) {
    const req: TransactionsRecurringGetRequest = {
      access_token: item.access_token,
    };
    const res = await client.transactionsRecurringGet(req);
    const outflows = res.data.outflow_streams ?? [];

    const rows = outflows
      .filter((s) => s.is_active)
      .map((s) => {
        const cycle = mapFrequency(s.frequency);
        const avgUsd = Math.abs(s.average_amount?.amount ?? 0);
        const amount_cents = Math.round(avgUsd * 100);
        const name = s.merchant_name ?? s.description ?? "Recurring charge";
        return {
          user_id: userId,
          plaid_item_id: item.item_id,
          source: "plaid" as const,
          external_id: s.stream_id,
          name,
          merchant_name: s.merchant_name ?? null,
          amount_cents,
          currency: s.average_amount?.iso_currency_code ?? "USD",
          billing_cycle: cycle,
          status: "active" as const,
          last_used_at: s.last_date ?? null,
          first_charged_at: s.first_date ?? null,
          next_charge_at: s.predicted_next_date ?? null,
          category: s.personal_finance_category?.primary ?? null,
        };
      });

    if (rows.length > 0) {
      const { error } = await admin
        .from("subscriptions")
        .upsert(rows as never, {
          onConflict: "user_id,source,external_id",
        });
      if (error) throw error;
      detected += rows.length;
    }

    await admin
      .from("plaid_items")
      .update({ last_synced_at: new Date().toISOString() } as never)
      .eq("item_id", item.item_id);
  }

  return { detected };
}
