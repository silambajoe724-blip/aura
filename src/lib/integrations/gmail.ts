import { google, type gmail_v1 } from "googleapis";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthedGoogleClient, markSynced } from "./google";

/**
 * Gmail provider — syncs the most recent messages from a user's INBOX into
 * public.emails, and sends real messages on behalf of the user.
 */

export interface ParsedGmailMessage {
  external_id: string;
  thread_id: string | null;
  from_email: string;
  from_name: string | null;
  subject: string;
  snippet: string;
  priority: "high" | "medium" | "low";
  internal_date: string;
}

/** Sync up to `limit` recent inbox messages into public.emails. */
export async function syncRecentInbox(
  userId: string,
  limit = 25,
): Promise<{ synced: number; skipped: number }> {
  const client = await getAuthedGoogleClient(userId);
  if (!client) return { synced: 0, skipped: 0 };

  const gmail = google.gmail({ version: "v1", auth: client });
  const list = await gmail.users.messages.list({
    userId: "me",
    q: "in:inbox newer_than:30d",
    maxResults: limit,
  });

  const ids = (list.data.messages ?? []).map((m) => m.id).filter(Boolean) as string[];
  if (ids.length === 0) {
    await markSynced(userId);
    return { synced: 0, skipped: 0 };
  }

  const messages = await Promise.all(
    ids.map((id) =>
      gmail.users.messages.get({
        userId: "me",
        id,
        format: "metadata",
        metadataHeaders: ["From", "Subject", "Date", "To", "Importance"],
      }),
    ),
  );

  const parsed: ParsedGmailMessage[] = messages
    .map((r) => parseGmailMessage(r.data))
    .filter((m): m is ParsedGmailMessage => m !== null);

  const admin = createAdminClient();
  const rows = parsed.map((m) => ({
    user_id: userId,
    from_email: m.from_email,
    from_name: m.from_name,
    subject: m.subject,
    snippet: m.snippet,
    priority: m.priority,
    handled: false,
    source: "gmail" as const,
    external_id: m.external_id,
    thread_id: m.thread_id,
    internal_date: m.internal_date,
  }));

  const { error } = await admin
    .from("emails")
    .upsert(rows as never, { onConflict: "user_id,source,external_id", ignoreDuplicates: true });
  if (error) throw error;

  await markSynced(userId);
  return { synced: rows.length, skipped: 0 };
}

function parseGmailMessage(msg: gmail_v1.Schema$Message): ParsedGmailMessage | null {
  if (!msg.id) return null;
  const headers = new Map(
    (msg.payload?.headers ?? []).map((h) => [h.name?.toLowerCase() ?? "", h.value ?? ""]),
  );
  const fromHeader = headers.get("from") ?? "";
  const { email: from_email, name: from_name } = parseFromHeader(fromHeader);
  const subject = headers.get("subject") ?? "(no subject)";

  const labelIds = msg.labelIds ?? [];
  const importance = headers.get("importance")?.toLowerCase();
  const isImportant = labelIds.includes("IMPORTANT");
  const isPromo = labelIds.includes("CATEGORY_PROMOTIONS") || labelIds.includes("CATEGORY_UPDATES");
  let priority: "high" | "medium" | "low" = "medium";
  if (importance === "high" || isImportant) priority = "high";
  else if (importance === "low" || isPromo) priority = "low";

  const internal_date = msg.internalDate
    ? new Date(parseInt(msg.internalDate, 10)).toISOString()
    : new Date().toISOString();

  return {
    external_id: msg.id,
    thread_id: msg.threadId ?? null,
    from_email,
    from_name,
    subject,
    snippet: msg.snippet ?? "",
    priority,
    internal_date,
  };
}

function parseFromHeader(raw: string): { email: string; name: string | null } {
  // "Alice Example <alice@example.com>" or just "alice@example.com"
  const match = raw.match(/^\s*(?:"?([^"<]+)"?\s*)?<?([^<>\s]+@[^<>\s]+)>?\s*$/);
  if (match) {
    const name = (match[1] ?? "").trim() || null;
    const email = (match[2] ?? "").trim();
    return { email, name };
  }
  return { email: raw.trim(), name: null };
}

/**
 * Send a reply on behalf of the user via Gmail. Must only be called from the
 * execute() path after the task has been approved.
 */
export async function sendGmailReply(
  userId: string,
  params: {
    to: string;
    subject: string;
    body: string;
    in_reply_to_gmail_id?: string | null;
    thread_id?: string | null;
  },
): Promise<{ gmail_message_id: string; thread_id: string | null }> {
  const client = await getAuthedGoogleClient(userId);
  if (!client) throw new Error("Gmail not connected for user");

  const gmail = google.gmail({ version: "v1", auth: client });

  // Fetch the original to pick up Message-ID for threading, if available.
  let inReplyToHeader: string | null = null;
  if (params.in_reply_to_gmail_id) {
    try {
      const original = await gmail.users.messages.get({
        userId: "me",
        id: params.in_reply_to_gmail_id,
        format: "metadata",
        metadataHeaders: ["Message-ID"],
      });
      const headers = original.data.payload?.headers ?? [];
      inReplyToHeader =
        headers.find((h) => h.name?.toLowerCase() === "message-id")?.value ?? null;
    } catch {
      inReplyToHeader = null;
    }
  }

  const lines = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    "Content-Type: text/plain; charset=UTF-8",
    "MIME-Version: 1.0",
  ];
  if (inReplyToHeader) {
    lines.push(`In-Reply-To: ${inReplyToHeader}`);
    lines.push(`References: ${inReplyToHeader}`);
  }
  lines.push("", params.body);

  const rfc822 = lines.join("\r\n");
  const raw = Buffer.from(rfc822, "utf-8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const sent = await gmail.users.messages.send({
    userId: "me",
    requestBody: {
      raw,
      threadId: params.thread_id ?? undefined,
    },
  });

  return {
    gmail_message_id: sent.data.id ?? "unknown",
    thread_id: sent.data.threadId ?? params.thread_id ?? null,
  };
}
