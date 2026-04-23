"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

type Props = HTMLMotionProps<"div"> & {
  strong?: boolean;
};

export function GlassCard({ className, strong, children, ...rest }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className={cn(
        strong ? "glass-strong" : "glass",
        "rounded-2xl p-5",
        className,
      )}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
