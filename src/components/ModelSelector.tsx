"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Cpu } from "lucide-react";
import { MODELS } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  value: string;
  onChange: (model: string) => void;
  compact?: boolean;
}

export function ModelSelector({ value, onChange, compact }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = MODELS.find((m) => m.id === value) ?? MODELS[0];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs",
          "text-white/60 hover:text-white/80 hover:bg-white/5 transition-colors",
          compact && "px-2 py-1",
        )}
      >
        <Cpu className="h-3.5 w-3.5" />
        <span className="truncate max-w-[120px]">{selected.label}</span>
        <ChevronDown className={cn("h-3 w-3 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 mb-1 z-50 w-64 rounded-xl glass-strong border border-white/10 p-1.5 shadow-xl">
          {MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onChange(m.id);
                setOpen(false);
              }}
              className={cn(
                "w-full flex flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors",
                m.id === value
                  ? "bg-white/10 text-white"
                  : "text-white/70 hover:bg-white/5 hover:text-white",
              )}
            >
              <span className="text-sm font-medium">{m.label}</span>
              <span className="text-xs text-white/40">{m.description}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
