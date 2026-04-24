import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  disconnectPlaidItem,
  isPlaidConfigured,
  listPlaidItems,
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

  let body: { item_id?: string } = {};
  try {
    body = await request.json();
  } catch {
    // Allow bodyless disconnect-all.
  }

  try {
    if (body.item_id) {
      await disconnectPlaidItem(user.id, body.item_id);
    } else {
      const items = await listPlaidItems(user.id);
      for (const item of items) {
        await disconnectPlaidItem(user.id, item.item_id);
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "disconnect_failed", message },
      { status: 500 },
    );
  }
}
