"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useRef, useState } from "react";
import { Send, Loader2, ArrowDown, Copy, Check } from "lucide-react";
import { ModelSelector } from "./ModelSelector";
import { AgentModeSelector } from "./AgentModeSelector";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { cn } from "@/lib/utils";
import type { AgentMode } from "@/lib/types";
import { TEMPLATES } from "@/lib/types";

interface Props {
  conversationId?: string;
}

export function ChatView({ conversationId }: Props) {
  const [model, setModel] = useState("claude-3-5-sonnet-latest");
  const [agentMode, setAgentMode] = useState<AgentMode>("general");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [input, setInput] = useState("");

  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/agent/chat",
      body: { model, agentMode, conversationId },
    }),
  });

  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, autoScroll]);

  function handleScroll() {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    setAutoScroll(scrollHeight - scrollTop - clientHeight < 100);
  }

  function submit() {
    const text = input.trim();
    if (!text || busy) return;
    sendMessage({ text });
    setInput("");
    setAutoScroll(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function useTemplate(prompt: string, mode: AgentMode) {
    setAgentMode(mode);
    setInput(prompt);
    inputRef.current?.focus();
  }

  const isEmpty = messages.length === 0;

  return (
    <div className="flex flex-1 flex-col h-full relative">
      {/* Messages area */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto"
      >
        {isEmpty ? (
          <EmptyState onUseTemplate={useTemplate} />
        ) : (
          <div className="max-w-3xl mx-auto px-4 py-8">
            {messages.map((msg) => {
              const text = msg.parts
                ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
                .map((p) => p.text)
                .join("") ?? "";

              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="mb-6 flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-md bg-blue-600/20 border border-blue-500/20 px-4 py-3">
                      <p className="text-[15px] text-white/90 whitespace-pre-wrap">{text}</p>
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="mb-6 group">
                  <div className="flex items-start gap-3">
                    <div className="mt-1 h-7 w-7 rounded-lg bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-white/10 flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 32 32" className="w-4 h-4" fill="none">
                        <path d="M16 2 L28 9 L28 23 L16 30 L4 23 L4 9 Z" stroke="url(#nexus-grad)" strokeWidth="2" fill="none" />
                        <defs>
                          <linearGradient id="nexus-grad" x1="0" y1="0" x2="32" y2="32">
                            <stop offset="0%" stopColor="#3b82f6" />
                            <stop offset="50%" stopColor="#06b6d4" />
                            <stop offset="100%" stopColor="#8b5cf6" />
                          </linearGradient>
                        </defs>
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      {text ? (
                        <MarkdownRenderer content={text} />
                      ) : busy ? (
                        <div className="flex items-center gap-1.5 py-2">
                          <span className="typing-dot h-2 w-2 rounded-full bg-blue-400" />
                          <span className="typing-dot h-2 w-2 rounded-full bg-blue-400" />
                          <span className="typing-dot h-2 w-2 rounded-full bg-blue-400" />
                        </div>
                      ) : null}
                      {text && (
                        <div className="mt-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => copyToClipboard(text, msg.id)}
                            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-white/40 hover:text-white/70 hover:bg-white/5 transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {busy && messages[messages.length - 1]?.role === "user" && (
              <div className="mb-6">
                <div className="flex items-start gap-3">
                  <div className="mt-1 h-7 w-7 rounded-lg bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-white/10 flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 32 32" className="w-4 h-4" fill="none">
                      <path d="M16 2 L28 9 L28 23 L16 30 L4 23 L4 9 Z" stroke="#3b82f6" strokeWidth="2" fill="none" />
                    </svg>
                  </div>
                  <div className="flex items-center gap-1.5 py-2">
                    <span className="typing-dot h-2 w-2 rounded-full bg-blue-400" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-blue-400" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-blue-400" />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Scroll-to-bottom button */}
      {!autoScroll && (
        <button
          onClick={() => {
            setAutoScroll(true);
            scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
          }}
          className="absolute bottom-32 left-1/2 -translate-x-1/2 z-10 rounded-full bg-white/10 border border-white/10 p-2 text-white/60 hover:text-white hover:bg-white/20 transition-colors"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      )}

      {/* Input area */}
      <div className="border-t border-white/5 bg-black/20 px-4 py-3">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-2 mb-2 overflow-x-auto">
            <AgentModeSelector value={agentMode} onChange={setAgentMode} />
          </div>
          <div className="glass-strong nexus-ring rounded-2xl">
            <div className="flex items-end gap-2 px-4 py-3">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Nexus anything..."
                rows={1}
                className={cn(
                  "flex-1 bg-transparent text-[15px] text-white",
                  "placeholder:text-white/35 focus:outline-none resize-none",
                  "max-h-40 min-h-[24px]",
                )}
                style={{
                  height: "auto",
                  overflow: "hidden",
                }}
                onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = "auto";
                  target.style.height = `${Math.min(target.scrollHeight, 160)}px`;
                }}
                disabled={busy}
              />
              <button
                onClick={submit}
                disabled={!input.trim() || busy}
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-xl shrink-0",
                  "bg-blue-600 text-white",
                  "disabled:opacity-30 disabled:bg-white/10",
                  "hover:bg-blue-500 transition-colors",
                )}
                aria-label="Send"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
            <div className="flex items-center justify-between px-4 pb-2">
              <ModelSelector value={model} onChange={setModel} compact />
              <span className="text-[10px] text-white/20">
                Shift+Enter for new line
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState({
  onUseTemplate,
}: {
  onUseTemplate: (prompt: string, mode: AgentMode) => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6">
      <div className="mb-8">
        <svg viewBox="0 0 32 32" className="w-16 h-16 opacity-20" fill="none">
          <path
            d="M16 2 L28 9 L28 23 L16 30 L4 23 L4 9 Z"
            stroke="url(#nexus-grad-empty)"
            strokeWidth="1.5"
            fill="none"
          />
          <circle cx="16" cy="10" r="2" fill="url(#nexus-grad-empty)" />
          <circle cx="22" cy="20" r="2" fill="url(#nexus-grad-empty)" />
          <circle cx="10" cy="20" r="2" fill="url(#nexus-grad-empty)" />
          <line x1="16" y1="10" x2="22" y2="20" stroke="url(#nexus-grad-empty)" strokeWidth="1" opacity="0.5" />
          <line x1="22" y1="20" x2="10" y2="20" stroke="url(#nexus-grad-empty)" strokeWidth="1" opacity="0.5" />
          <line x1="10" y1="20" x2="16" y2="10" stroke="url(#nexus-grad-empty)" strokeWidth="1" opacity="0.5" />
          <defs>
            <linearGradient id="nexus-grad-empty" x1="0" y1="0" x2="32" y2="32">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="50%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      <h2 className="text-2xl font-semibold text-white/80 mb-2">
        What can I help with?
      </h2>
      <p className="text-sm text-white/40 mb-10 text-center max-w-md">
        Research, code, write, analyze, brainstorm — pick a mode and model, then ask anything.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-w-2xl w-full">
        {TEMPLATES.slice(0, 6).map((t) => (
          <button
            key={t.id}
            onClick={() => onUseTemplate(t.prompt, t.mode)}
            className={cn(
              "flex flex-col items-start gap-1.5 rounded-xl p-3.5 text-left",
              "glass hover:bg-white/6 hover:border-white/12 transition-all",
            )}
          >
            <span className="text-sm font-medium text-white/70">{t.title}</span>
            <span className="text-xs text-white/35 line-clamp-2">
              {t.prompt.slice(0, 60)}...
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
