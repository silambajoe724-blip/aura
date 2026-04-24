import { google } from "googleapis";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Google integration helpers — stores and retrieves OAuth tokens for a user's
 * connected Google account and returns an authed Gmail / Calendar client with
 * automatic refresh.
 *
 * Tokens are acquired via Supabase's Google OAuth provider with custom scopes
 * (see LoginForm + auth/callback). They are captured as `provider_token` and
 * `provider_refresh_token` on the session returned by exchangeCodeForSession.
 * The auth/callback route persists them into `user_integrations`.
 */

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/calendar",
].join(" ");

export interface GoogleTokenRow {
  user_id: string;
  provider_user_id: string | null;
  provider_account_email: string | null;
  access_token: string | null;
  refresh_token: string | null;
  token_expires_at: string | null;
  scope: string | null;
  last_synced_at: string | null;
}

export interface SaveTokensInput {
  user_id: string;
  provider_user_id?: string | null;
  provider_account_email?: string | null;
  access_token: string;
  refresh_token?: string | null;
  expires_in?: number | null;
  scope?: string | null;
}

export async function saveGoogleTokens(input: SaveTokensInput): Promise<void> {
  const admin = createAdminClient();
  const token_expires_at = input.expires_in
    ? new Date(Date.now() + input.expires_in * 1000).toISOString()
    : null;

  // Fetch any existing row so we don't overwrite refresh_token with null on
  // subsequent sign-ins (Google only returns refresh_token on the FIRST
  // consent; we need to keep the first one).
  const { data: existing } = await admin
    .from("user_integrations")
    .select("refresh_token")
    .eq("user_id", input.user_id)
    .eq("provider", "google")
    .maybeSingle();

  const refresh_token =
    input.refresh_token ??
    (existing as { refresh_token: string | null } | null)?.refresh_token ??
    null;

  const { error } = await admin.from("user_integrations").upsert(
    {
      user_id: input.user_id,
      provider: "google",
      provider_user_id: input.provider_user_id ?? null,
      provider_account_email: input.provider_account_email ?? null,
      access_token: input.access_token,
      refresh_token,
      token_expires_at,
      scope: input.scope ?? null,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "user_id,provider" },
  );
  if (error) throw error;
}

export async function getGoogleTokens(
  userId: string,
): Promise<GoogleTokenRow | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("user_integrations")
    .select(
      "user_id, provider_user_id, provider_account_email, access_token, refresh_token, token_expires_at, scope, last_synced_at",
    )
    .eq("user_id", userId)
    .eq("provider", "google")
    .maybeSingle();
  if (error) throw error;
  return (data as GoogleTokenRow | null) ?? null;
}

function googleOAuthClient() {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "Google OAuth not configured: set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET",
    );
  }
  return new google.auth.OAuth2(clientId, clientSecret);
}

/**
 * Returns an authed googleapis OAuth2 client for the given user. If the
 * stored access_token has expired (or will expire in the next 60s), refresh
 * it via the refresh_token and persist the new one.
 */
export async function getAuthedGoogleClient(userId: string) {
  const tokens = await getGoogleTokens(userId);
  if (!tokens || !tokens.access_token) return null;

  const client = googleOAuthClient();
  client.setCredentials({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token ?? undefined,
    expiry_date: tokens.token_expires_at
      ? new Date(tokens.token_expires_at).getTime()
      : undefined,
    scope: tokens.scope ?? undefined,
  });

  const expiresAt = tokens.token_expires_at
    ? new Date(tokens.token_expires_at).getTime()
    : 0;
  if (Date.now() > expiresAt - 60_000) {
    if (!tokens.refresh_token) return null;
    try {
      const { credentials } = await client.refreshAccessToken();
      if (credentials.access_token) {
        await saveGoogleTokens({
          user_id: userId,
          access_token: credentials.access_token,
          refresh_token: credentials.refresh_token ?? tokens.refresh_token,
          expires_in: credentials.expiry_date
            ? Math.max(0, Math.floor((credentials.expiry_date - Date.now()) / 1000))
            : null,
          scope: credentials.scope ?? tokens.scope,
        });
        client.setCredentials(credentials);
      }
    } catch {
      return null;
    }
  }

  return client;
}

export async function markSynced(userId: string): Promise<void> {
  const admin = createAdminClient();
  await admin
    .from("user_integrations")
    .update({ last_synced_at: new Date().toISOString() } as never)
    .eq("user_id", userId)
    .eq("provider", "google");
}
