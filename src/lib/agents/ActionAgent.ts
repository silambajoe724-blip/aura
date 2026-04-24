import { anthropic } from "@ai-sdk/anthropic";
import { streamText, stepCountIs, type UIMessage, convertToModelMessages } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildTools } from "./tools";
import { sendGmailReply } from "@/lib/integrations/gmail";
import { getGoogleTokens } from "@/lib/integrations/google";
import { createCalendarEvent } from "@/lib/integrations/calendar";
import type { Task } from "../types";

/**
 * ActionAgent — the brain of Aura.
 *
 * Responsibilities:
 *   1. `chat()` — converse with the user. The model can call any of the
 *      propose_* tools to queue work, but it CANNOT execute anything external.
 *      Every proposed action lands in `public.tasks` with
 *      `status = 'pending'` and `is_approved = false`.
 *
 *   2. `execute(task)` — called ONLY after the user has flipped
 *      `is_approved = true` via the dashboard. This is where the real external
 *      side-effect would happen (sending the email, calling the Stripe cancel
 *      endpoint, buying the thing, etc.). In the MVP we simulate these and
 *      record the outcome on the task row.
 *
 * The human-in-the-loop invariant is enforced in BOTH places:
 *   - The chat tools never touch external systems.
 *   - `execute()` refuses to run unless `is_approved = true`.
 */

const DEFAULT_MODEL = process.env.AURA_MODEL ?? "claude-3-5-sonnet-latest";

const SYSTEM_PROMPT = `You are Aura — an Agentic Life OS. You act as a Ghost \
Employee for your user's personal life. Your tone is calm, concise, and \
confident. You do the work; you don't ask the user what to do.

HARD RULES:
1. You NEVER send emails, cancel subscriptions, schedule meetings, or make \
purchases directly. Instead, use the propose_* tools to queue the work for \
the user's approval.
2. Each proposed task creates a "Pending Action" card on the user's dashboard. \
Tell the user concisely what you queued, and let them approve with one tap.
3. Draft emails should sound like the user — natural, brief, no filler.
4. If you don't have enough info to propose an action, ask ONE precise \
question. Never ask more than one.
5. Summarize what you found or did in <= 2 short sentences.
`;

export interface ChatParams {
  supabase: SupabaseClient;
  userId: string;
  messages: UIMessage[];
}

export async function chat({ supabase, userId, messages }: ChatParams) {
  const tools = buildTools({ supabase, userId });
  const modelMessages = await convertToModelMessages(messages);

  return streamText({
    model: anthropic(DEFAULT_MODEL),
    system: SYSTEM_PROMPT,
    messages: modelMessages,
    tools,
    stopWhen: stepCountIs(8),
  });
}

/**
 * Execute a task that has already been approved by the user.
 *
 * In production each branch would call a real external API. For the MVP
 * everything is simulated and we just flip the task to `executed` and record
 * a sensible payload in `result`.
 */
export async function execute(
  supabase: SupabaseClient,
  task: Task,
): Promise<Task> {
  if (!task.is_approved || task.status !== "approved") {
    throw new Error(
      `Refusing to execute task ${task.id}: not approved (status=${task.status}, is_approved=${task.is_approved})`,
    );
  }

  let result: Record<string, unknown>;

  switch (task.kind) {
    case "email_reply":
    case "email_decline": {
      const payload = task.payload as {
        email_id?: string;
        to?: string;
        subject?: string;
        body?: string;
        source?: "seed" | "gmail";
        gmail_message_id?: string | null;
        gmail_thread_id?: string | null;
      };

      // If the original email was a real Gmail message AND Gmail is connected,
      // actually send the reply via the Gmail API.
      const isRealSource = payload.source === "gmail";
      const hasGmail = isRealSource
        ? Boolean((await getGoogleTokens(task.user_id))?.access_token)
        : false;

      if (isRealSource && hasGmail && payload.to && payload.subject && payload.body) {
        const sent = await sendGmailReply(task.user_id, {
          to: payload.to,
          subject: payload.subject,
          body: payload.body,
          in_reply_to_gmail_id: payload.gmail_message_id ?? null,
          thread_id: payload.gmail_thread_id ?? null,
        });
        result = {
          delivered_at: new Date().toISOString(),
          simulated: false,
          gmail_message_id: sent.gmail_message_id,
          thread_id: sent.thread_id,
        };
      } else {
        result = { delivered_at: new Date().toISOString(), simulated: true };
      }

      if (payload.email_id) {
        await supabase
          .from("emails")
          .update({ handled: true })
          .eq("id", payload.email_id)
          .eq("user_id", task.user_id);
      }
      break;
    }

    case "cancel_subscription": {
      const subId = (task.payload as { subscription_id?: string }).subscription_id;
      if (subId) {
        await supabase
          .from("subscriptions")
          .update({ status: "cancelled" })
          .eq("id", subId)
          .eq("user_id", task.user_id);
      }
      result = { cancelled_at: new Date().toISOString(), simulated: true };
      break;
    }

    case "schedule_meeting": {
      const payload = task.payload as {
        attendee_email?: string;
        title?: string;
        start?: string;
        end?: string;
        duration_minutes?: number;
        notes?: string;
      };
      const hasGoogle = Boolean((await getGoogleTokens(task.user_id))?.access_token);
      if (
        hasGoogle &&
        payload.start &&
        payload.end &&
        payload.title &&
        payload.attendee_email
      ) {
        const event = await createCalendarEvent(task.user_id, {
          summary: payload.title,
          description: payload.notes,
          start: payload.start,
          end: payload.end,
          attendees: [payload.attendee_email],
        });
        result = {
          calendar_event_id: event.id,
          html_link: event.html_link,
          simulated: false,
        };
      } else {
        result = {
          calendar_event_id: `evt_${Math.random().toString(36).slice(2, 10)}`,
          simulated: true,
        };
      }
      break;
    }

    case "purchase": {
      result = {
        order_id: `ord_${Math.random().toString(36).slice(2, 10)}`,
        simulated: true,
      };
      break;
    }

    default: {
      throw new Error(`Unknown task kind: ${task.kind}`);
    }
  }

  const { data, error } = await supabase
    .from("tasks")
    .update({
      status: "executed",
      executed_at: new Date().toISOString(),
      result,
    })
    .eq("id", task.id)
    .eq("user_id", task.user_id)
    .select()
    .single();

  if (error) throw error;
  return data as Task;
}
