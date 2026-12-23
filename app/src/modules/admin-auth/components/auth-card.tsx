"use client";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

export interface AuthCardProps {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  /** Change this (e.g. "form" | "loading" | "success") to cross-fade the body. */
  stateKey?: string;
}

export function AuthCard({ children, header, footer, stateKey = "default" }: AuthCardProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-md rounded-2xl border border-border bg-card/90 p-6 shadow-[inset_0_1px_0_rgb(255_255_255/0.8),0_1px_2px_rgb(15_23_42/0.05),0_24px_56px_-28px_rgb(15_23_42/0.22)] backdrop-blur-md sm:p-9"
    >
      {header}
      <div className={header ? "mt-8 min-h-28" : "min-h-28"}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={stateKey} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            {children}
          </motion.div>
        </AnimatePresence>
      </div>
      {footer && <div className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">{footer}</div>}
    </motion.section>
  );
}
