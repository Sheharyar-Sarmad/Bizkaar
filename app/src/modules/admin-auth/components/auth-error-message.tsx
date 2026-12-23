"use client";
import { motion } from "motion/react";
import { CircleAlert } from "lucide-react";

export interface AuthErrorMessageProps { message: string; title?: string }

export function AuthErrorMessage({ message, title = "Sign-in failed" }: AuthErrorMessageProps) {
  return (
    <motion.div role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}
      className="mb-4 flex gap-3 rounded-xl border border-destructive/30 bg-card p-4 text-left">
      <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-destructive" strokeWidth={1.75} />
      <div className="min-w-0 text-sm">
        <p className="font-semibold">{title}</p>
        <p className="mt-1 break-words text-muted-foreground">{message}</p>
      </div>
    </motion.div>
  );
}
