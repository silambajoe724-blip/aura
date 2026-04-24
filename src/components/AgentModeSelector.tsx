"use client";

import {
  Sparkles,
  Search,
  Code2,
  PenTool,
  BarChart3,
  Lightbulb,
} from "lucide-react";
import { AGENT_MODES, type AgentMode } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  Search,
  Code2,
  PenTool,
  BarChart3,
  Lightbulb,
};

interface Props {
  value: AgentMode;
  onChange: (mode: AgentMode) => void;
}

export function AgentModeSelector({ value, onChange }: Props) {
  return (
    <div className="flex items-center gap-1">
      {AGENT_MODES.map((mode) => {
        const Icon = ICONS[mode.icon] ?? Sparkles;
        const active = mode.id === value;
        return (
          <button
            key={mode.id}
            type="button"
            onClick={() => onChange(mode.id)}
            title={mode.description}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-all",
              active
                ? "bg-white/10 text-white border border-white/15"
                : "text-white/50 hover:text-white/70 hover:bg-white/5",
            )}
          >
            <Icon className={cn("h-3.5 w-3.5", active && mode.color)} />
            <span className="hidden sm:inline">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
}
