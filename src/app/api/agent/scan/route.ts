import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { seedInboxIfEmpty } from "@/lib/agents/gmail";
import {
  proposeCancellationsForStale,
  seedSubscriptionsIfEmpty,
} from "@/lib/agents/subscriptions";

export const runtime = "nodejs";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  await Promise.all([
    seedInboxIfEmpty(supabase, user.id),
    seedSubscriptionsIfEmpty(supabase, user.id),
  ]);

  const queued = await proposeCancellationsForStale(supabase, user.id, 30);

  return NextResponse.json({ queued });
}
