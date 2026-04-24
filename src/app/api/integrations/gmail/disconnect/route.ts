import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("user_integrations")
    .delete()
    .eq("user_id", user.id)
    .eq("provider", "google");
  if (error) {
    return NextResponse.json({ error: "disconnect_failed", message: error.message }, { status: 500 });
  }
  // Also clear any real-gmail-sourced emails so the UI doesn't show stale data.
  const { error: emailErr } = await admin
    .from("emails")
    .delete()
    .eq("user_id", user.id)
    .eq("source", "gmail");
  if (emailErr) {
    return NextResponse.json({ error: "disconnect_failed", message: emailErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
