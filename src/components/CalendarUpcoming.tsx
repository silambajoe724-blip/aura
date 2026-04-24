import { Calendar } from "lucide-react";
import type { CalendarEvent } from "@/lib/integrations/calendar";

export interface CalendarUpcomingProps {
  connected: boolean;
  events: CalendarEvent[];
}

function formatRange(start: string, end: string, allDay: boolean): string {
  if (allDay) {
    const d = new Date(start);
    return d.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }
  const s = new Date(start);
  const e = new Date(end);
  const datePart = s.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const startTime = s.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const endTime = e.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} · ${startTime}–${endTime}`;
}

export function CalendarUpcoming({ connected, events }: CalendarUpcomingProps) {
  if (!connected) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-xs uppercase tracking-[0.18em] text-white/40">Calendar</p>
        <p className="mt-2 text-sm text-white/60">Not connected</p>
        <p className="mt-1 text-xs text-white/40">
          Connect Google to let Aura see your schedule and book time for you.
        </p>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-xs uppercase tracking-[0.18em] text-white/40">Calendar</p>
        <div className="mt-3 flex items-center gap-2 text-sm text-white/60">
          <Calendar className="h-4 w-4" />
          Nothing on the calendar
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-white/40">Up next</p>
      <ul className="mt-2 space-y-2">
        {events.slice(0, 4).map((e) => (
          <li key={e.id} className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5">
            <p className="truncate text-sm font-medium text-white">{e.summary}</p>
            <p className="mt-0.5 text-[11px] text-white/50">
              {formatRange(e.start, e.end, e.all_day)}
            </p>
            {e.attendees.length > 0 ? (
              <p className="mt-0.5 truncate text-[11px] text-white/40">
                with {e.attendees.slice(0, 3).join(", ")}
                {e.attendees.length > 3 ? ` +${e.attendees.length - 3}` : ""}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
