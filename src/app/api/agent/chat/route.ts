import { NextResponse } from "next/server";
import type { UIMessage } from "ai";
import { createClient } from "@/lib/supabase/server";
import { chat } from "@/lib/agents/ActionAgent";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    messages?: UIMessage[];
  };
  const messages = body.messages ?? [];

  const result = await chat({ supabase, userId: user.id, messages });
  return result.toUIMessageStreamResponse();
}
