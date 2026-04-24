"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, Send, Loader2, Mic, MicOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useVoiceInput } from "@/lib/useVoiceInput";

const SUGGESTIONS = [
  "Summarize my inbox",
  "Cancel subscriptions I haven't used in 30 days",
  "Find me the cheapest Sony WH-1000XM5 online",
  "Schedule 30 min with jess@acme.com next week",
];

export function CommandBar() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({ api: "/api/agent/chat" }),
    onFinish: () => {
      // A proposal may have been queued — refresh server components.
      router.refresh();
    },
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const busy = status === "submitted" || status === "streaming";

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    sendMessage({ text: trimmed });
    setInput("");
  }

  const voice = useVoiceInput({
    onTranscript: (text, isFinal) => {
      setInput(text);
      if (isFinal && text.trim()) submit(text);
    },
  });

  const lastAssistant = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");
  const lastAssistantText = lastAssistant?.parts
    .filter((p) => p.type === "text")
    .map((p) => (p as { text: string }).text)
    .join("");

  return (
    <div className="relative">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className={cn(
          "glass-strong aura-ring rounded-2xl",
          "flex items-center gap-3 px-4 py-3",
          "focus-within:border-white/20",
        )}
      >
        <Sparkles className="h-4 w-4 text-violet-300 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={voice.listening ? "Listening…" : "Tell Aura what to handle… (⌘K)"}
          className="flex-1 bg-transparent text-[15px] text-white placeholder:text-white/40 focus:outline-none"
          disabled={busy}
        />
        {voice.supported ? (
          <button
            type="button"
            onClick={voice.toggle}
            disabled={busy}
            aria-label={voice.listening ? "Stop listening" : "Start voice command"}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
              voice.listening
                ? "bg-red-400/20 text-red-300 ring-1 ring-red-400/40 animate-pulse"
                : "bg-white/[0.04] text-white/60 hover:bg-white/[0.08] hover:text-white",
              "disabled:opacity-40",
            )}
          >
            {voice.listening ? (
              <MicOff className="h-3.5 w-3.5" />
            ) : (
              <Mic className="h-3.5 w-3.5" />
            )}
          </button>
        ) : null}
        <button
          type="submit"
          disabled={!input.trim() || busy}
          className={cn(
            "inline-flex h-8 w-8 items-center justify-center rounded-lg",
            "bg-white text-black",
            "disabled:opacity-40 disabled:bg-white/10 disabled:text-white",
            "transition-colors",
          )}
          aria-label="Send"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
        </button>
      </form>

      {messages.length === 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => submit(s)}
              className="glass rounded-full px-3 py-1.5 text-xs text-white/70 hover:text-white hover:border-white/20 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      ) : null}

      <AnimatePresence>
        {lastAssistantText ? (
          <motion.div
            key={lastAssistant?.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="glass mt-3 rounded-xl px-4 py-3 text-sm text-white/80 leading-relaxed"
          >
            {lastAssistantText}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
