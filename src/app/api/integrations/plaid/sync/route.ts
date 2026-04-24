import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isPlaidConfigured,
  syncPlaidSubscriptions,
} from "@/lib/integrations/plaid";

export async function POST() {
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
  try {
    const result = await syncPlaidSubscriptions(user.id);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "sync_failed", message },
      { status: 500 },
    );
  }
}
