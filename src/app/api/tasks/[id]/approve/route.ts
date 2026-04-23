import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { execute } from "@/lib/agents/ActionAgent";
import type { Task } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Flip to approved. RLS guarantees the user can only mutate their own rows,
  // but we also filter explicitly for defense-in-depth.
  const { data: approved, error: approveErr } = await supabase
    .from("tasks")
    .update({
      is_approved: true,
      status: "approved",
      approved_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("status", "pending")
    .select()
    .single();

  if (approveErr || !approved) {
    return NextResponse.json(
      { error: approveErr?.message ?? "not_found" },
      { status: 404 },
    );
  }

  try {
    const executed = await execute(supabase, approved as Task);
    return NextResponse.json({ task: executed });
  } catch (err) {
    const message = err instanceof Error ? err.message : "execute_failed";
    await supabase
      .from("tasks")
      .update({
        status: "failed",
        result: { error: message },
      })
      .eq("id", id)
      .eq("user_id", user.id);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
