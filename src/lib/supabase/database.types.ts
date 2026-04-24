// Minimal Database type for Supabase client generics. Hand-written (not
// generated) to keep the toolchain small. Tables map 1:1 to migrations in
// supabase/migrations.

interface ProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  energy_level: number;
  created_at: string;
}

interface SubscriptionRow {
  id: string;
  user_id: string;
  name: string;
  amount_cents: number;
  currency: string;
  billing_cycle: "monthly" | "yearly" | "weekly" | "quarterly";
  last_used_at: string | null;
  status: "active" | "cancelled";
  source: "seed" | "plaid" | "gmail" | "manual";
  external_id: string | null;
  plaid_item_id: string | null;
  merchant_name: string | null;
  category: string | null;
  first_charged_at: string | null;
  next_charge_at: string | null;
  created_at: string;
}

interface PlaidItemRow {
  item_id: string;
  user_id: string;
  access_token: string;
  institution_id: string | null;
  institution_name: string | null;
  cursor: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

interface EmailRow {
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

interface TaskRow {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  description: string | null;
  payload: Record<string, unknown>;
  status: "pending" | "approved" | "rejected" | "executed" | "failed";
  is_approved: boolean;
  result: Record<string, unknown> | null;
  external_reference: string | null;
  created_at: string;
  approved_at: string | null;
  executed_at: string | null;
}

interface UserIntegrationRow {
  user_id: string;
  provider: "google";
  provider_user_id: string | null;
  provider_account_email: string | null;
  access_token: string | null;
  refresh_token: string | null;
  token_expires_at: string | null;
  scope: string | null;
  last_synced_at: string | null;
  sync_cursor: string | null;
  created_at: string;
  updated_at: string;
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: Partial<ProfileRow> & { id: string };
        Update: Partial<ProfileRow>;
        Relationships: [];
      };
      subscriptions: {
        Row: SubscriptionRow;
        Insert: Partial<SubscriptionRow> & { user_id: string; name: string };
        Update: Partial<SubscriptionRow>;
        Relationships: [];
      };
      emails: {
        Row: EmailRow;
        Insert: Partial<EmailRow> & {
          user_id: string;
          from_email: string;
          subject: string;
          snippet: string;
        };
        Update: Partial<EmailRow>;
        Relationships: [];
      };
      tasks: {
        Row: TaskRow;
        Insert: Partial<TaskRow> & {
          user_id: string;
          kind: string;
          title: string;
        };
        Update: Partial<TaskRow>;
        Relationships: [];
      };
      user_integrations: {
        Row: UserIntegrationRow;
        Insert: Partial<UserIntegrationRow> & {
          user_id: string;
          provider: "google";
        };
        Update: Partial<UserIntegrationRow>;
        Relationships: [];
      };
      plaid_items: {
        Row: PlaidItemRow;
        Insert: Partial<PlaidItemRow> & {
          item_id: string;
          user_id: string;
          access_token: string;
        };
        Update: Partial<PlaidItemRow>;
        Relationships: [];
      };
    };
    Views: Record<
      string,
      {
        Row: Record<string, unknown>;
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      }
    >;
    Functions: Record<
      string,
      {
        Args: Record<string, unknown>;
        Returns: unknown;
      }
    >;
    Enums: Record<string, string>;
    CompositeTypes: Record<string, Record<string, unknown>>;
  };
};
