import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative h-6 w-6">
        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-violet-400 via-cyan-300 to-fuchsia-400 blur-[2px] opacity-80" />
        <div className="absolute inset-[3px] rounded-full bg-black/80" />
      </div>
      <span className="font-semibold tracking-tight text-white">Aura</span>
    </div>
  );
}
