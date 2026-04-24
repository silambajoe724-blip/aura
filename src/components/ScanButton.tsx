"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Radar, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function ScanButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            const res = await fetch("/api/agent/scan", { method: "POST" });
            if (!res.ok) {
              toast.error("Scan failed", {
                description: "Check your connection and try again.",
              });
              return;
            }
            const json = (await res.json()) as { queued: number };
            if (json.queued > 0) {
              toast.success(
                `Queued ${json.queued} new action${json.queued === 1 ? "" : "s"}`,
                { description: "Review them below and one-tap to approve." },
              );
            } else {
              toast("All clear", { description: "Nothing new to do." });
            }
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
    </div>
  );
}
