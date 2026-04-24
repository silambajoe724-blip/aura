export type TaskKind =
  | "email_reply"
  | "email_decline"
  | "cancel_subscription"
  | "schedule_meeting"
  | "purchase";

export type TaskStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "executed"
  | "failed";

export interface Task {
  id: string;
  user_id: string;
  kind: TaskKind;
  title: string;
  description: string | null;
  payload: Record<string, unknown>;
  status: TaskStatus;
  is_approved: boolean;
  result: Record<string, unknown> | null;
  created_at: string;
  approved_at: string | null;
  executed_at: string | null;
}

export interface Subscription {
  id: string;
  user_id: string;
  name: string;
  amount_cents: number;
  currency: string;
  billing_cycle: "monthly" | "yearly" | "weekly" | "quarterly";
  last_used_at: string | null;
  status: "active" | "cancelled";
  created_at: string;
}

export interface Email {
  id: string;
  user_id: string;
  from_email: string;
  from_name: string | null;
  subject: string;
  snippet: string;
  priority: "high" | "medium" | "low";
  handled: boolean;
  source: "seed" | "gmail";
  external_id: string | null;
  thread_id: string | null;
  internal_date: string | null;
  created_at: string;
}

export interface UserIntegration {
  user_id: string;
  provider: "google";
  provider_account_email: string | null;
  last_synced_at: string | null;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  energy_level: number;
  created_at: string;
}
