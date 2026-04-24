import { NextResponse } from "next/server";
import type { UIMessage } from "ai";
import { createClient } from "@/lib/supabase/server";
import { chat } from "@/lib/agents/NexusAgent";
import type { AgentMode } from "@/lib/types";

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
    model?: string;
    agentMode?: AgentMode;
    conversationId?: string;
  };

  const messages = body.messages ?? [];
  const model = body.model ?? "claude-3-5-sonnet-latest";
  const agentMode = body.agentMode ?? "general";
  const conversationId = body.conversationId;

  // Load custom instructions
  const { data: prefs } = await supabase
    .from("user_preferences")
    .select("custom_instructions")
    .eq("user_id", user.id)
    .single();

  // Auto-generate title from first user message
  if (conversationId && messages.length <= 2) {
    const firstUserMsg = messages.find((m) => m.role === "user");
    if (firstUserMsg) {
      const rawText = firstUserMsg.parts
        ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
        .map((p) => p.text)
        .join("") ?? "";
      const title = rawText.slice(0, 80) || "New Chat";
      await supabase
        .from("conversations")
        .update({ title, updated_at: new Date().toISOString() })
        .eq("id", conversationId)
        .eq("user_id", user.id);
    }
  } else if (conversationId) {
    await supabase
      .from("conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId)
      .eq("user_id", user.id);
  }

  const result = await chat({
    userId: user.id,
    messages,
    model,
    agentMode,
    customInstructions: prefs?.custom_instructions,
  });

  return result.toUIMessageStreamResponse();
}
