import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createPlaidLinkToken, isPlaidConfigured } from "@/lib/integrations/plaid";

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
    const link_token = await createPlaidLinkToken(user.id);
    return NextResponse.json({ link_token });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "link_token_failed", message },
      { status: 500 },
    );
  }
}
