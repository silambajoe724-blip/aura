import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import { streamText, stepCountIs, type UIMessage, convertToModelMessages } from "ai";
import { getSystemPrompt } from "./prompts";
import { buildTools } from "./tools";
import type { AgentMode } from "../types";

export interface ChatParams {
  userId: string;
  messages: UIMessage[];
  model: string;
  agentMode: AgentMode;
  customInstructions?: string | null;
}

function resolveModel(modelId: string) {
  if (modelId.startsWith("gpt-")) {
    return openai(modelId);
  }
  return anthropic(modelId);
}

export async function chat({
  userId,
  messages,
  model,
  agentMode,
  customInstructions,
}: ChatParams) {
  const systemPrompt = getSystemPrompt(agentMode, customInstructions);
  const tools = buildTools({ userId, agentMode });
  const modelMessages = await convertToModelMessages(messages);

  return streamText({
    model: resolveModel(model),
    system: systemPrompt,
    messages: modelMessages,
    tools,
    stopWhen: stepCountIs(12),
  });
}
