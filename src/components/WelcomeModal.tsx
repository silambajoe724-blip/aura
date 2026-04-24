"use client";

import { useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Mail, Banknote, CalendarClock, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

const KEY = "aura:welcomed_v1";

const CARDS = [
  {
    icon: Sparkles,
    title: "Aura proposes, you approve",
    body: "Aura drafts emails, finds meeting times, cancels dead subscriptions. Nothing leaves your accounts without your one-tap approval.",
  },
  {
    icon: Mail,
    title: "Real inbox, real replies",
    body: "Connect Gmail and Aura reads only what it needs. Drafts sound like you — never filler, never \"Best regards\".",
  },
  {
    icon: Banknote,
    title: "Actually save money",
    body: "Link your bank and Aura surfaces every recurring charge. It flags what you've stopped using so you cancel them in one tap.",
  },
  {
    icon: CalendarClock,
    title: "Book meetings instantly",
    body: "\"Find 30 min with Alice next week\" — Aura checks your calendar, proposes a real slot, sends the invite.",
  },
];

export function WelcomeModal() {
  const hasSeen = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(KEY) === "1",
    () => true, // SSR: assume seen to avoid flash + hydration mismatch.
  );
  const [closed, setClosed] = useState(false);
  const [step, setStep] = useState(0);
  const open = !hasSeen && !closed;

  function close() {
    localStorage.setItem(KEY, "1");
    setClosed(true);
  }

  const card = CARDS[step];
  const Icon = card.icon;

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={close}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className={cn(
              "relative w-full max-w-md overflow-hidden rounded-2xl",
              "border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02]",
              "p-6 backdrop-blur-2xl",
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={close}
              aria-label="Close"
              className="absolute right-3 top-3 rounded-md p-1.5 text-white/40 hover:bg-white/5 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>

            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.22 }}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400/20 to-cyan-400/20 ring-1 ring-white/10">
                  <Icon className="h-5 w-5 text-emerald-300" />
                </div>
                <h2 className="mt-5 text-xl font-semibold text-white">
                  {card.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-white/70">
                  {card.body}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex items-center gap-2">
              {CARDS.map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-colors",
                    i === step ? "bg-white/70" : "bg-white/15",
                  )}
                />
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between">
              <button
                onClick={close}
                className="text-xs text-white/40 hover:text-white/70 transition-colors"
              >
                Skip
              </button>
              <button
                onClick={() => {
                  if (step < CARDS.length - 1) setStep(step + 1);
                  else close();
                }}
                className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-white/90 transition-colors"
              >
                {step < CARDS.length - 1 ? "Next" : "Let's go"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
