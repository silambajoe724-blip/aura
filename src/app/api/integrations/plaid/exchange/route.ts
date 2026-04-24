import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  exchangePublicToken,
  isPlaidConfigured,
  syncPlaidSubscriptions,
} from "@/lib/integrations/plaid";

export async function POST(request: Request) {
  if (!isPlaidConfigured()) {
    return NextResponse.json(
      { error: "plaid_not_configured" },
      { status: 503 },
    );
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: {
    public_token?: string;
    institution?: { institution_id: string; name: string };
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  if (!body.public_token) {
    return NextResponse.json({ error: "missing_public_token" }, { status: 400 });
  }

  try {
    const { item_id } = await exchangePublicToken(
      user.id,
      body.public_token,
      body.institution
        ? { id: body.institution.institution_id, name: body.institution.name }
        : undefined,
    );
    // Best-effort initial sync — don't block the link flow on it.
    try {
      await syncPlaidSubscriptions(user.id);
    } catch {
      // Recurring streams require some transaction history; Plaid sandbox
      // sometimes returns PRODUCT_NOT_READY for a few seconds. Ignore;
      // the dashboard will retry on next Sync click.
    }
    return NextResponse.json({ ok: true, item_id });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "exchange_failed", message },
      { status: 500 },
    );
  }
}
