import { tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  findFreeSlots,
  listUpcomingEvents,
} from "@/lib/integrations/calendar";
import { getGoogleTokens } from "@/lib/integrations/google";

/**
 * Aura tools — the primitives the ActionAgent can call.
 *
 * SECURITY / HUMAN-IN-THE-LOOP:
 *   Any action that touches an external system (sending email, cancelling a
 *   subscription, purchasing) is NEVER executed directly. Instead the tool
 *   *proposes* the action by inserting a row into `public.tasks` with
 *   `status = 'pending'` and `is_approved = false`. The user must explicitly
 *   approve it from the dashboard before `executeTask` will run the external
 *   call. This invariant is enforced in the `approve` / `execute` route
 *   handlers as well as in `ActionAgent.execute`.
 */

export interface ToolContext {
  supabase: SupabaseClient;
  userId: string;
}

function fallbackStart(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return d;
}

export function buildTools(ctx: ToolContext) {
  const { supabase, userId } = ctx;

  return {
    list_pending_emails: tool({
      description:
        "List unhandled emails in the user's inbox. Returns up to 20 of the most recent.",
      inputSchema: z.object({
        priority: z
          .enum(["high", "medium", "low"])
          .optional()
          .describe("Optional priority filter."),
      }),
      execute: async ({ priority }) => {
        let query = supabase
          .from("emails")
          .select("id, from_name, from_email, subject, snippet, priority, created_at")
          .eq("user_id", userId)
          .eq("handled", false)
          .order("created_at", { ascending: false })
          .limit(20);
        if (priority) query = query.eq("priority", priority);
        const { data, error } = await query;
        if (error) throw error;
        return data ?? [];
      },
    }),

    propose_email_reply: tool({
      description:
        "Draft a reply to an email and queue it for the user's approval. This does NOT send the email.",
      inputSchema: z.object({
        email_id: z.string().uuid(),
        draft_subject: z.string(),
        draft_body: z.string(),
        reasoning: z.string().describe("Why this reply, in one sentence."),
      }),
      execute: async ({ email_id, draft_subject, draft_body, reasoning }) => {
        const { data: email, error: fetchErr } = await supabase
          .from("emails")
          .select("from_email, from_name, subject, source, external_id, thread_id")
          .eq("id", email_id)
          .eq("user_id", userId)
          .single();
        if (fetchErr) throw fetchErr;

        const { data, error } = await supabase
          .from("tasks")
          .insert({
            user_id: userId,
            kind: "email_reply",
            title: `Draft reply to ${email.from_name ?? email.from_email}`,
            description: reasoning,
            payload: {
              email_id,
              to: email.from_email,
              subject: draft_subject,
              body: draft_body,
              original_subject: email.subject,
              source: email.source,
              gmail_message_id: email.external_id,
              gmail_thread_id: email.thread_id,
            },
          })
          .select()
          .single();
        if (error) throw error;
        return { task_id: data.id, status: "pending_approval" };
      },
    }),

    propose_email_decline: tool({
      description:
        "Politely decline a low-priority email (e.g. cold outreach, salesman). Queues a decline draft for approval — nothing is sent.",
      inputSchema: z.object({
        email_id: z.string().uuid(),
        decline_body: z.string(),
      }),
      execute: async ({ email_id, decline_body }) => {
        const { data: email, error: fetchErr } = await supabase
          .from("emails")
          .select("from_email, from_name, subject, source, external_id, thread_id")
          .eq("id", email_id)
          .eq("user_id", userId)
          .single();
        if (fetchErr) throw fetchErr;

        const { data, error } = await supabase
          .from("tasks")
          .insert({
            user_id: userId,
            kind: "email_decline",
            title: `Decline: ${email.subject}`,
            description: `Polite decline to ${email.from_name ?? email.from_email}`,
            payload: {
              email_id,
              to: email.from_email,
              subject: `Re: ${email.subject}`,
              body: decline_body,
              source: email.source,
              gmail_message_id: email.external_id,
              gmail_thread_id: email.thread_id,
            },
          })
          .select()
          .single();
        if (error) throw error;
        return { task_id: data.id, status: "pending_approval" };
      },
    }),

    list_subscriptions: tool({
      description: "List the user's known recurring subscriptions.",
      inputSchema: z.object({
        stale_days: z
          .number()
          .int()
          .min(1)
          .max(365)
          .optional()
          .describe(
            "If provided, only return active subscriptions last used more than N days ago.",
          ),
      }),
      execute: async ({ stale_days }) => {
        let query = supabase
          .from("subscriptions")
          .select("id, name, amount_cents, currency, billing_cycle, last_used_at, status")
          .eq("user_id", userId)
          .eq("status", "active")
          .order("amount_cents", { ascending: false });
        if (stale_days) {
          const cutoff = new Date(
            Date.now() - stale_days * 86_400_000,
          ).toISOString();
          query = query.or(
            `last_used_at.is.null,last_used_at.lt.${cutoff}`,
          );
        }
        const { data, error } = await query;
        if (error) throw error;
        return data ?? [];
      },
    }),

    propose_cancel_subscription: tool({
      description:
        "Queue a subscription cancellation for the user's approval. This does NOT cancel anything until approved.",
      inputSchema: z.object({
        subscription_id: z.string().uuid(),
        reason: z.string(),
      }),
      execute: async ({ subscription_id, reason }) => {
        const { data: sub, error: fetchErr } = await supabase
          .from("subscriptions")
          .select("name, amount_cents, currency, last_used_at")
          .eq("id", subscription_id)
          .eq("user_id", userId)
          .single();
        if (fetchErr) throw fetchErr;

        const { data, error } = await supabase
          .from("tasks")
          .insert({
            user_id: userId,
            kind: "cancel_subscription",
            title: `Cancel ${sub.name}?`,
            description: reason,
            payload: {
              subscription_id,
              name: sub.name,
              amount_cents: sub.amount_cents,
              currency: sub.currency,
              last_used_at: sub.last_used_at,
            },
          })
          .select()
          .single();
        if (error) throw error;
        return { task_id: data.id, status: "pending_approval" };
      },
    }),

    list_calendar_events: tool({
      description:
        "List the user's upcoming Google Calendar events (next 10 by default). Returns null-safe empty array if Calendar is not connected.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(10),
      }),
      execute: async ({ limit }) => {
        const events = await listUpcomingEvents(userId, limit);
        if (!events) return { connected: false, events: [] };
        return { connected: true, events };
      },
    }),

    propose_meeting: tool({
      description:
        "Queue a calendar invite for approval. Finds a real free slot on Google Calendar if connected; otherwise picks tomorrow at 10am as a sensible default.",
      inputSchema: z.object({
        attendee_email: z.string().email(),
        title: z.string(),
        duration_minutes: z.number().int().min(15).max(240).default(30),
        notes: z.string().optional(),
        earliest: z
          .string()
          .optional()
          .describe("ISO datetime — earliest acceptable start. Defaults to now."),
        latest: z
          .string()
          .optional()
          .describe("ISO datetime — latest acceptable start. Defaults to +7d."),
      }),
      execute: async ({
        attendee_email,
        title,
        duration_minutes,
        notes,
        earliest,
        latest,
      }) => {
        const tokens = await getGoogleTokens(userId);
        let start: Date;
        let end: Date;
        let source: "calendar" | "default" = "default";

        if (tokens) {
          const slots = await findFreeSlots(userId, {
            duration_minutes,
            earliest,
            latest,
            working_hours: { start_hour: 9, end_hour: 18 },
          });
          const first = slots?.[0];
          if (first) {
            start = new Date(first.start);
            end = new Date(start.getTime() + duration_minutes * 60_000);
            source = "calendar";
          } else {
            start = fallbackStart();
            end = new Date(start.getTime() + duration_minutes * 60_000);
          }
        } else {
          start = fallbackStart();
          end = new Date(start.getTime() + duration_minutes * 60_000);
        }

        const { data, error } = await supabase
          .from("tasks")
          .insert({
            user_id: userId,
            kind: "schedule_meeting",
            title: `Meeting: ${title} with ${attendee_email}`,
            description: notes ?? null,
            payload: {
              attendee_email,
              title,
              start: start.toISOString(),
              end: end.toISOString(),
              duration_minutes,
              source,
            },
          })
          .select()
          .single();
        if (error) throw error;
        return {
          task_id: data.id,
          status: "pending_approval",
          proposed_start: start.toISOString(),
          slot_source: source,
        };
      },
    }),

    propose_purchase: tool({
      description:
        "Search retailers for the best price on a product and queue a purchase for approval.",
      inputSchema: z.object({
        product: z.string(),
        max_price_cents: z.number().int().positive().optional(),
      }),
      execute: async ({ product, max_price_cents }) => {
        // Simulated multi-retailer scan.
        const offers = [
          { retailer: "Amazon", price_cents: 24900, delivery_days: 2 },
          { retailer: "Best Buy", price_cents: 23500, delivery_days: 3 },
          { retailer: "B&H", price_cents: 22999, delivery_days: 4 },
        ];
        const best = offers.reduce((a, b) =>
          a.price_cents < b.price_cents ? a : b,
        );
        if (max_price_cents && best.price_cents > max_price_cents) {
          return { status: "no_match", best, max_price_cents };
        }

        const { data, error } = await supabase
          .from("tasks")
          .insert({
            user_id: userId,
            kind: "purchase",
            title: `Buy ${product} from ${best.retailer}`,
            description: `Best price across ${offers.length} retailers.`,
            payload: { product, best, offers },
          })
          .select()
          .single();
        if (error) throw error;
        return { task_id: data.id, status: "pending_approval" };
      },
    }),
  } as const;
}
