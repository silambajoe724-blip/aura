import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncRecentInbox } from "@/lib/integrations/gmail";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const result = await syncRecentInbox(user.id);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "sync_failed";
    return NextResponse.json({ error: "sync_failed", message }, { status: 500 });
  }
}
