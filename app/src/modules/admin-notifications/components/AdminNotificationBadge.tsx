"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

interface Props {
  count: number;
  variant?: "compact" | "regular";
  decorative?: boolean;
  className?: string;
}

export default function AdminNotificationBadge({ count, variant = "regular", decorative = false, className = "" }: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(() => {
    if (!ref.current) return;
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(ref.current, { scale: 0.7, duration: 0.25, ease: "back.out(2)" });
    });
  }, { dependencies: [count] });

  if (count <= 0) return null;

  return (
    <span
      ref={ref}
      {...(decorative ? { "aria-hidden": true } : { role: "status", "aria-label": `${count} unread notifications` })}
      className={`inline-flex items-center justify-center rounded-full bg-primary font-semibold tabular-nums text-primary-foreground ${
        variant === "compact" ? "h-4 min-w-4 px-1 text-[10px]" : "h-6 min-w-6 px-2 text-xs"
      } ${className}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}