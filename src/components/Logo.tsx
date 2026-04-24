import { cn } from "@/lib/utils";

export function Logo({ className, size = "default" }: { className?: string; size?: "sm" | "default" | "lg" }) {
  const sizes = {
    sm: { outer: "h-5 w-5", inner: "inset-[2px]", text: "text-sm" },
    default: { outer: "h-7 w-7", inner: "inset-[3px]", text: "text-lg" },
    lg: { outer: "h-10 w-10", inner: "inset-[4px]", text: "text-2xl" },
  };
  const s = sizes[size];

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className={cn("relative", s.outer)}>
        {/* Geometric hexagon-inspired mark */}
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none">
          <defs>
            <linearGradient id="nexus-grad" x1="0" y1="0" x2="32" y2="32">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="50%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          {/* Outer hexagon */}
          <path
            d="M16 2 L28 9 L28 23 L16 30 L4 23 L4 9 Z"
            stroke="url(#nexus-grad)"
            strokeWidth="2"
            fill="none"
          />
          {/* Inner connecting nodes */}
          <circle cx="16" cy="10" r="2" fill="url(#nexus-grad)" />
          <circle cx="22" cy="20" r="2" fill="url(#nexus-grad)" />
          <circle cx="10" cy="20" r="2" fill="url(#nexus-grad)" />
          {/* Connecting lines */}
          <line x1="16" y1="10" x2="22" y2="20" stroke="url(#nexus-grad)" strokeWidth="1.2" opacity="0.6" />
          <line x1="22" y1="20" x2="10" y2="20" stroke="url(#nexus-grad)" strokeWidth="1.2" opacity="0.6" />
          <line x1="10" y1="20" x2="16" y2="10" stroke="url(#nexus-grad)" strokeWidth="1.2" opacity="0.6" />
        </svg>
      </div>
      <span className={cn("font-semibold tracking-tight text-white", s.text)}>
        Nexus
      </span>
    </div>
  );
}
