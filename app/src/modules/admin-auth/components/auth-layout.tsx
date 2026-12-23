"use client";
import type { ReactNode } from "react";
import Image, { type StaticImageData } from "next/image";
import { MotionConfig, motion } from "motion/react";
import { Boxes, ChartNoAxesCombined, ShieldCheck, UsersRound, Wallet, Workflow, Building2 } from "lucide-react";

export interface AuthLayoutProps {
  children: ReactNode;
  footer?: ReactNode;
  /** Bizkaar logo, shown at the centre of the desktop operations map. */
  logoSrc?: string | StaticImageData;
}

// Positions match the SVG lines below (percentages of the map).
const nodes = [
  { icon: UsersRound, name: "People", pos: "left-[18%] top-[14%]" },
  { icon: Building2, name: "Customers", pos: "left-[82%] top-[14%]" },
  { icon: Boxes, name: "Inventory", pos: "left-[18%] top-[50%]" },
  { icon: Wallet, name: "Finance", pos: "left-[82%] top-[50%]" },
  { icon: ChartNoAxesCombined, name: "Analytics", pos: "left-[18%] top-[86%]" },
  { icon: Workflow, name: "Automation", pos: "left-[82%] top-[86%]" },
];

export function AuthLayout({ children, footer, logoSrc }: AuthLayoutProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-dvh bg-background font-[family-name:var(--font-dm-sans)] text-foreground lg:grid-cols-[minmax(0,1.15fr)_minmax(28rem,1fr)]">
        <aside className="hidden p-4 lg:flex">
          <div className="flex w-full flex-col justify-between gap-10 rounded-2xl border border-primary/15 bg-primary/5 p-10 xl:p-14">
            <div>
              <p className="max-w-lg text-balance font-[family-name:var(--font-bricolage)] text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
                One system for the whole business.
              </p>
              <p className="mt-4 max-w-md leading-7 text-muted-foreground">
                People, customers, stock and money, connected with analytics and automation.
              </p>
            </div>
            <div className="relative mx-auto aspect-[4/3] w-full max-w-xl">
              <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full text-primary/30">
                <motion.path
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.2 }}
                  d="M18 14H35V50H50M82 14H65V50H50M18 50H82M18 86H35V50M82 86H65V50"
                  fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke"
                />
              </svg>
              <div className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl border border-primary/30 bg-card p-3 shadow-lg">
                {logoSrc ? (
                  <Image src={logoSrc} alt="Bizkaar" width={56} height={56} className="max-h-14 w-auto max-w-14 object-contain" />
                ) : (
                  <Workflow aria-hidden className="size-7 text-primary" />
                )}
              </div>
              <ul aria-label="Connected business areas">
                {nodes.map(({ icon: Icon, name, pos }) => (
                  <li key={name} className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium shadow-sm ${pos}`}>
                    <Icon aria-hidden className="size-4 text-primary" strokeWidth={1.75} />
                    {name}
                  </li>
                ))}
              </ul>
            </div>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <ShieldCheck aria-hidden className="size-4 text-primary" strokeWidth={1.75} />
              For authorised Bizkaar staff only
            </p>
          </div>
        </aside>
        <div className="flex min-w-0 flex-col items-center px-4 py-6 sm:px-8">
          <div className="w-full max-w-md border-b border-border pb-4 lg:hidden">
            <p className="font-[family-name:var(--font-bricolage)] text-lg font-semibold">One system for the whole business.</p>
            <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden className="size-4 text-primary" /> For authorised Bizkaar staff only
            </p>
          </div>
          <main className="flex w-full flex-1 items-center justify-center py-8">{children}</main>
          {footer}
        </div>
      </div>
    </MotionConfig>
  );
}
