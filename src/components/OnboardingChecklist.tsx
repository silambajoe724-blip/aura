"use client";

import { useState, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, ChevronRight, Circle, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface OnboardingStep {
  id: "gmail" | "bank" | "first_approve";
  title: string;
  description: string;
  completed: boolean;
  disabled?: boolean;
  anchor?: string;
}

export interface OnboardingChecklistProps {
  steps: OnboardingStep[];
}

const DISMISS_KEY = "aura:onboarding_dismissed_v1";

export function OnboardingChecklist({ steps }: OnboardingChecklistProps) {
  const dismissed = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(DISMISS_KEY) === "1",
    () => false,
  );
  const [locallyDismissed, setLocallyDismissed] = useState(false);

  const remaining = steps.filter((s) => !s.completed).length;
  const total = steps.length;
  const done = total - remaining;

  if (dismissed || locallyDismissed || remaining === 0) return null;

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setLocallyDismissed(true);
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className={cn(
          "relative overflow-hidden rounded-2xl border border-white/10",
          "bg-gradient-to-br from-white/[0.06] to-white/[0.015] p-5",
          "backdrop-blur-xl",
        )}
      >
        <button
          onClick={dismiss}
          aria-label="Dismiss onboarding"
          className="absolute right-3 top-3 rounded-md p-1 text-white/30 hover:bg-white/5 hover:text-white/70 transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-white/50">
              Getting started
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-white">
              {done} of {total} — let Aura off the leash
            </h2>
          </div>
          <div className="ml-auto text-xs text-white/40">
            {Math.round((done / total) * 100)}%
          </div>
        </div>

        {/* progress bar */}
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/5">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(done / total) * 100}%` }}
            transition={{ duration: 0.5 }}
            className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400"
          />
        </div>

        <ul className="mt-4 space-y-2">
          {steps.map((s) => (
            <li key={s.id}>
              <a
                href={s.anchor ?? `#${s.id}`}
                className={cn(
                  "group flex items-center gap-3 rounded-lg border border-white/5 p-3",
                  "transition-colors",
                  s.completed
                    ? "bg-white/[0.015] text-white/50"
                    : s.disabled
                      ? "bg-white/[0.015] text-white/40"
                      : "bg-white/[0.02] text-white hover:bg-white/[0.05]",
                )}
              >
                {s.completed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-white/30" />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "truncate text-sm",
                      s.completed && "line-through",
                    )}
                  >
                    {s.title}
                  </p>
                  {!s.completed ? (
                    <p className="mt-0.5 truncate text-[11px] text-white/40">
                      {s.description}
                    </p>
                  ) : null}
                </div>
                {!s.completed ? (
                  <ChevronRight className="h-4 w-4 shrink-0 text-white/30 transition-transform group-hover:translate-x-0.5" />
                ) : null}
              </a>
            </li>
          ))}
        </ul>
      </motion.div>
    </AnimatePresence>
  );
}
