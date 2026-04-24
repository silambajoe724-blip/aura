import { google, type calendar_v3 } from "googleapis";
import { getAuthedGoogleClient } from "./google";

const DAY = 86_400_000;

/** An event shape safe to ship to the client. */
export interface CalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  attendees: string[];
  location: string | null;
  html_link: string | null;
  all_day: boolean;
}

export interface FreeSlot {
  start: string;
  end: string;
}

function normalizeEvent(e: calendar_v3.Schema$Event): CalendarEvent | null {
  if (!e.id) return null;
  const start = e.start?.dateTime ?? e.start?.date ?? null;
  const end = e.end?.dateTime ?? e.end?.date ?? null;
  if (!start || !end) return null;
  return {
    id: e.id,
    summary: e.summary ?? "(no title)",
    start,
    end,
    attendees: (e.attendees ?? [])
      .map((a) => a.email ?? "")
      .filter((s): s is string => Boolean(s)),
    location: e.location ?? null,
    html_link: e.htmlLink ?? null,
    all_day: Boolean(e.start?.date && !e.start?.dateTime),
  };
}

/**
 * Fetch the next `limit` events on the user's primary calendar starting now.
 * Returns `null` if the user hasn't connected Google (so callers can render
 * a "connect Calendar" empty state).
 */
export async function listUpcomingEvents(
  userId: string,
  limit = 10,
): Promise<CalendarEvent[] | null> {
  const auth = await getAuthedGoogleClient(userId);
  if (!auth) return null;

  const calendar = google.calendar({ version: "v3", auth });
  const res = await calendar.events.list({
    calendarId: "primary",
    timeMin: new Date().toISOString(),
    maxResults: limit,
    singleEvents: true,
    orderBy: "startTime",
  });
  return (res.data.items ?? [])
    .map(normalizeEvent)
    .filter((e): e is CalendarEvent => e !== null);
}

/**
 * Find contiguous free slots of at least `durationMinutes` minutes on the
 * user's primary calendar within the given window. Uses freebusy.query so
 * we don't have to paginate through recurring events ourselves.
 */
export async function findFreeSlots(
  userId: string,
  params: {
    duration_minutes: number;
    earliest?: string;
    latest?: string;
    /** Restrict to working hours in the user's local time. */
    working_hours?: { start_hour: number; end_hour: number };
  },
): Promise<FreeSlot[] | null> {
  const auth = await getAuthedGoogleClient(userId);
  if (!auth) return null;

  const now = Date.now();
  const earliest = params.earliest
    ? new Date(params.earliest).getTime()
    : now;
  const latest = params.latest
    ? new Date(params.latest).getTime()
    : now + 7 * DAY;

  const calendar = google.calendar({ version: "v3", auth });
  const res = await calendar.freebusy.query({
    requestBody: {
      timeMin: new Date(earliest).toISOString(),
      timeMax: new Date(latest).toISOString(),
      items: [{ id: "primary" }],
    },
  });

  const busy = (res.data.calendars?.primary?.busy ?? []).map((b) => ({
    start: new Date(b.start ?? "").getTime(),
    end: new Date(b.end ?? "").getTime(),
  }));

  // Merge busy intervals, then invert against [earliest, latest] to get free.
  busy.sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [];
  for (const b of busy) {
    const last = merged[merged.length - 1];
    if (last && b.start <= last.end) {
      last.end = Math.max(last.end, b.end);
    } else {
      merged.push({ ...b });
    }
  }

  const durationMs = params.duration_minutes * 60_000;
  const slots: FreeSlot[] = [];
  let cursor = earliest;
  for (const b of merged) {
    if (b.start - cursor >= durationMs) {
      slots.push({
        start: new Date(cursor).toISOString(),
        end: new Date(b.start).toISOString(),
      });
    }
    cursor = Math.max(cursor, b.end);
  }
  if (latest - cursor >= durationMs) {
    slots.push({
      start: new Date(cursor).toISOString(),
      end: new Date(latest).toISOString(),
    });
  }

  if (!params.working_hours) return slots;

  // Filter slots to working hours, splitting at day boundaries.
  const { start_hour, end_hour } = params.working_hours;
  const clipped: FreeSlot[] = [];
  for (const s of slots) {
    const startTs = new Date(s.start).getTime();
    const endTs = new Date(s.end).getTime();
    for (let t = startTs; t < endTs; ) {
      const d = new Date(t);
      const dayStart = new Date(d);
      dayStart.setHours(start_hour, 0, 0, 0);
      const dayEnd = new Date(d);
      dayEnd.setHours(end_hour, 0, 0, 0);
      const clipStart = Math.max(t, dayStart.getTime());
      const clipEnd = Math.min(endTs, dayEnd.getTime());
      if (clipEnd - clipStart >= durationMs) {
        clipped.push({
          start: new Date(clipStart).toISOString(),
          end: new Date(clipEnd).toISOString(),
        });
      }
      // Advance to next day.
      t = dayEnd.getTime() + 1;
      const next = new Date(t);
      next.setHours(0, 0, 0, 0);
      t = next.getTime() + DAY;
    }
  }
  return clipped;
}

/**
 * Create an event on the user's primary calendar. Returns the created event's
 * id + link. Sends email invites if attendees are provided.
 */
export async function createCalendarEvent(
  userId: string,
  params: {
    summary: string;
    description?: string;
    start: string;
    end: string;
    attendees?: string[];
    location?: string;
  },
): Promise<{ id: string; html_link: string | null }> {
  const auth = await getAuthedGoogleClient(userId);
  if (!auth) throw new Error("google_not_connected");

  const calendar = google.calendar({ version: "v3", auth });
  const shouldSend = Boolean(params.attendees?.length);
  const res = await calendar.events.insert({
    calendarId: "primary",
    sendUpdates: shouldSend ? "all" : "none",
    requestBody: {
      summary: params.summary,
      description: params.description,
      start: { dateTime: params.start },
      end: { dateTime: params.end },
      location: params.location,
      attendees: params.attendees?.map((email) => ({ email })),
    },
  });

  return {
    id: res.data.id ?? "",
    html_link: res.data.htmlLink ?? null,
  };
}
