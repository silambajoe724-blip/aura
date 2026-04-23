"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Radar, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function ScanButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            setNote(null);
            const res = await fetch("/api/agent/scan", { method: "POST" });
            if (!res.ok) {
              setNote("Scan failed.");
              return;
            }
            const json = (await res.json()) as { queued: number };
            setNote(
              json.queued > 0
                ? `Queued ${json.queued} new action${json.queued === 1 ? "" : "s"}.`
                : "All clear — nothing new to do.",
            );
            router.refresh();
          });
        }}
        className={cn(
          "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5",
          "glass text-sm text-white/80 hover:text-white hover:border-white/20",
          "transition-colors disabled:opacity-60",
        )}
      >
        {pending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Radar className="h-3.5 w-3.5" />
        )}
        Scan
      </button>
      {note ? <span className="text-xs text-white/50">{note}</span> : null}
    </div>
  );
}
