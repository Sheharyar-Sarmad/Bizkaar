"use client";
import { motion } from "motion/react";
import { CircleCheck } from "lucide-react";

export interface AuthSuccessProps { title?: string; message?: string }

export function AuthSuccess({ title = "You're signed in", message = "Taking you to the admin dashboard." }: AuthSuccessProps) {
  return (
    <div role="status" className="flex min-h-28 flex-col items-center justify-center text-center">
      <motion.span initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25 }}
        className="rounded-full bg-primary/10 p-3 text-primary">
        <CircleCheck aria-hidden className="size-7" strokeWidth={1.75} />
      </motion.span>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
