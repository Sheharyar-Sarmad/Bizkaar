"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type SyntheticEvent,
} from "react";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  AnimatePresence,
  MotionConfig,
  motion,
} from "framer-motion";

import {
  ChevronDown,
  CircleUserRound,
  LogOut,
  Menu,
  PanelLeftClose,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

import {
  ADMIN_NAVIGATION,
  ADMIN_ROUTES,
  isRouteActive,
} from "./admin-navigation";

import {
  AdminCommandMenu,
  Modal,
} from "./AdminCommandMenu";

import AdminNotificationDropdown from
  "@/modules/admin-notifications/components/AdminNotificationDropdown";

export const SIDEBAR_COOKIE = "bizkaar-admin-sidebar";

export interface AdminIdentity {
  name: string;
  email: string;
  role?: string;
  avatarUrl?: string;
}

export interface AdminSidebarProps {
  admin: AdminIdentity;
  logo: string | StaticImageData;
  logoMark?: string | StaticImageData;
  defaultCollapsed?: boolean;
}

const DEFAULT_ROLE = "Platform Administrator";

const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const ICON_BUTTON =
  `grid size-10 shrink-0 place-items-center rounded-lg
  text-muted-foreground transition-colors
  hover:bg-accent hover:text-foreground
  active:scale-95 motion-reduce:transform-none ${FOCUS}`;

const SCROLLBAR =
  "min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-2 [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-thumb:hover]:bg-muted-foreground/50";

type Overlay = "drawer" | "search" | null;

function useModifierKey() {
  const [modifier, setModifier] = useState("Ctrl ");

  useEffect(() => {
    setModifier(
      /Mac|iPhone|iPad/.test(navigator.userAgent)
        ? "⌘"
        : "Ctrl ",
    );
  }, []);

  return modifier;
}

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "BA"
  );
}

function SidebarBrand({
  logo,
  logoMark,
  collapsed = false,
  mobile = false,
}: {
  logo: string | StaticImageData;
  logoMark?: string | StaticImageData;
  collapsed?: boolean;
  mobile?: boolean;
}) {
  const displayedLogo = collapsed && !mobile
    ? logoMark ?? logo
    : logo;

  return (
    <Link
      href={ADMIN_ROUTES.dashboard}
      aria-label="Bizkaar dashboard"
      className={`group flex min-w-0 items-center rounded-lg
        ${collapsed && !mobile ? "justify-center" : "gap-2.5"}
        ${FOCUS}`}
    >
      <Image
        src={displayedLogo}
        alt=""
        width={44}
        height={44}
        priority
        className="size-10 shrink-0 object-contain"
      />

      {(!collapsed || mobile) && (
        <span
          className="truncate font-[family-name:var(--font-bricolage)]
            text-[25px] font-bold leading-none tracking-[-0.055em]
            text-foreground"
        >
          Bizkaar
        </span>
      )}
    </Link>
  );
}

function AccountMenu({
  admin,
  collapsed,
  onSignOut,
}: {
  admin: AdminIdentity;
  collapsed: boolean;
  onSignOut: () => Promise<void>;
}) {
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        rootRef.current &&
        !rootRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleSignOut() {
    if (signingOut) return;

    setSigningOut(true);
    setError(null);

    try {
      await onSignOut();
    } catch {
      setError("Sign out failed. Please try again.");
      setSigningOut(false);
    }
  }

  return (
    <div
      ref={rootRef}
      className="relative shrink-0 border-t border-border bg-card"
    >
      <button
        type="button"
        disabled={signingOut}
        aria-label={collapsed ? `Account: ${admin.name}` : undefined}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          setError(null);
          setOpen((previous) => !previous);
        }}
        className={`flex min-h-[68px] w-full items-center
          gap-3 px-3 py-3 text-left transition-colors
          hover:bg-accent/60 disabled:cursor-wait
          ${collapsed ? "justify-center" : ""}
          ${FOCUS}`}
      >
        {admin.avatarUrl ? (
          <Image
            src={admin.avatarUrl}
            alt=""
            width={38}
            height={38}
            unoptimized
            className="size-[38px] shrink-0 rounded-full
              border border-border object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="grid size-[38px] shrink-0 place-items-center
              rounded-full border border-primary/15
              bg-primary/10 text-xs font-semibold text-primary"
          >
            {getInitials(admin.name)}
          </span>
        )}

        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {admin.name}
              </span>

              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {admin.role ?? DEFAULT_ROLE}
              </span>
            </span>

            <ChevronDown
              aria-hidden
              className={`size-4 shrink-0 text-muted-foreground
                transition-transform ${open ? "rotate-180" : ""}`}
            />
          </>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="group"
            aria-label="Account menu"
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className={`absolute bottom-[calc(100%+8px)] z-[70]
              w-[248px] overflow-hidden rounded-xl
              border border-border bg-card p-1.5
              shadow-[0_12px_40px_-12px_rgb(0_0_0/0.18)]
              ${collapsed ? "left-[calc(100%+8px)]" : "left-2"}`}
          >
            <div className="border-b border-border px-3 py-3">
              <p className="truncate text-sm font-semibold">
                {admin.name}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {admin.email}
              </p>
              <span className="mt-2 inline-flex items-center gap-1.5
                rounded-md bg-primary/10 px-2 py-1 text-[10px]
                font-semibold uppercase tracking-wide text-primary">
                <ShieldCheck aria-hidden className="size-3" />
                {admin.role ?? DEFAULT_ROLE}
              </span>
            </div>

            <div className="py-1">
              <Link
                href={ADMIN_ROUTES.dashboard}
                onClick={() => setOpen(false)}
                className={`flex min-h-10 items-center gap-3
                  rounded-lg px-3 text-sm text-muted-foreground
                  transition-colors hover:bg-accent hover:text-foreground
                  ${FOCUS}`}
              >
                <CircleUserRound aria-hidden className="size-4" />
                Dashboard
              </Link>

              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                className={`flex min-h-10 w-full items-center gap-3
                  rounded-lg px-3 text-sm font-medium
                  text-destructive transition-colors
                  hover:bg-destructive/10 disabled:opacity-60
                  ${FOCUS}`}
              >
                <LogOut aria-hidden className="size-4" />

                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>

            {error && (
              <p role="alert" className="border-t border-border px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SidebarBody({
  admin,
  collapsed = false,
  onSearch,
  onNavigate,
  onSignOut,
}: {
  admin: AdminIdentity;
  collapsed?: boolean;
  onSearch: () => void;
  onNavigate?: () => void;
  onSignOut: () => Promise<void>;
}) {
  const pathname = usePathname();
  const indicatorId = useId();
  const modifier = useModifierKey();

  const [tip, setTip] = useState<{
    label: string;
    top: number;
  } | null>(null);

  const tooltip = (label: string) => {
    if (!collapsed) return {};

    // SyntheticEvent covers both mouse and focus events.
    const show = (event: SyntheticEvent<HTMLElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();

      setTip({
        label,
        top: rect.top + rect.height / 2,
      });
    };

    return {
      onMouseEnter: show,
      onMouseLeave: () => setTip(null),
      onFocus: show,
      onBlur: () => setTip(null),
    };
  };

  return (
    <>
      <div className="shrink-0 px-3 pb-2">
        <button
          type="button"
          onClick={() => {
            setTip(null);
            onSearch();
          }}
          aria-label={`Search pages, ${modifier}K`}
          aria-keyshortcuts="Control+K Meta+K"
          {...tooltip(`Search (${modifier}K)`)}
          className={`flex h-10 w-full items-center gap-3
            rounded-lg border border-border bg-background/70 px-3
            text-sm text-muted-foreground transition-colors
            hover:border-primary/25 hover:bg-accent hover:text-foreground
            ${FOCUS}`}
        >
          <Search aria-hidden className="size-4 shrink-0" />

          {!collapsed && (
            <>
              <span className="flex-1 text-left">Search</span>

              <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px]">
                {modifier}K
              </kbd>
            </>
          )}
        </button>
      </div>

      <motion.nav
        layoutScroll
        aria-label="Platform administration"
        onScroll={() => setTip(null)}
        className={SCROLLBAR}
      >
        {ADMIN_NAVIGATION.map((group, index) => (
          <section
            key={group.label}
            className={
              index
                ? collapsed
                  ? "mt-3 border-t border-border pt-3"
                  : "mt-6"
                : ""
            }
          >
            <h2
              className={
                collapsed
                  ? "sr-only"
                  : "mb-2 truncate px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"
              }
            >
              {group.label}
            </h2>

            <ul className="space-y-1">
              {group.items.map((item) => {
                const active = isRouteActive(pathname, item);

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => {
                        setTip(null);
                        onNavigate?.();
                      }}
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed ? item.title : undefined}
                      {...tooltip(item.title)}
                      className={`relative isolate flex h-10 items-center
                        gap-3 rounded-lg px-3 text-sm
                        transition-colors motion-reduce:transition-none
                        ${FOCUS}
                        ${
                          active
                            ? "font-semibold text-foreground"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        }
                        ${collapsed ? "justify-center" : ""}`}
                    >
                      {active && (
                        <motion.span
                          aria-hidden
                          layoutId={indicatorId}
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 40,
                          }}
                          className="absolute inset-0 -z-10 rounded-lg bg-primary/10"
                        >
                          <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary" />
                        </motion.span>
                      )}

                      <item.icon
                        aria-hidden
                        className={`size-[18px] shrink-0 ${
                          active ? "text-primary" : ""
                        }`}
                      />

                      {!collapsed && (
                        <span className="truncate">{item.title}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </motion.nav>

      <AccountMenu
        admin={admin}
        collapsed={collapsed}
        onSignOut={onSignOut}
      />

      {collapsed && tip && (
        <div
          aria-hidden
          style={{ top: tip.top }}
          className="pointer-events-none fixed left-[76px] z-[80]
            -translate-y-1/2 whitespace-nowrap rounded-md
            bg-foreground px-2.5 py-1.5 text-xs font-medium
            text-background shadow-lg"
        >
          {tip.label}
        </div>
      )}
    </>
  );
}

export default function AdminSidebar({
  admin,
  logo,
  logoMark,
  defaultCollapsed = false,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [signingOut, setSigningOut] = useState(false);

  const close = useCallback((which: Exclude<Overlay, null>) => {
    setOverlay((current) => current === which ? null : current);
  }, []);

  useEffect(() => {
    setOverlay(null);
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.shiftKey ||
        event.repeat ||
        event.key.toLowerCase() !== "k"
      ) {
        return;
      }

      const target = event.target;

      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest("input, textarea, select, [role='combobox']"))
      ) {
        return;
      }

      event.preventDefault();
      setOverlay("search");
    };

    const desktop = window.matchMedia("(min-width: 1024px)");

    const handleResize = () => {
      if (desktop.matches) {
        setOverlay((current) =>
          current === "drawer" ? null : current,
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    desktop.addEventListener("change", handleResize);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      desktop.removeEventListener("change", handleResize);
    };
  }, []);

  function toggleSidebar() {
    const next = !collapsed;

    setCollapsed(next);

    document.cookie =
      `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; ` +
      "path=/; max-age=31536000; samesite=lax";
  }

  async function handleSignOut() {
    if (signingOut) return;

    setSigningOut(true);

    try {
      const response = await fetch("/api/v1/admin/auth/sign-out", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Unable to sign out.");
      }

      setOverlay(null);
      router.replace("/admin/sign-in");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      {/* Desktop sidebar */}
      <aside
        aria-label="Admin sidebar"
        className={`sticky top-0 z-30 hidden h-dvh shrink-0 flex-col
          border-r border-border bg-card/95 text-foreground
          backdrop-blur-xl transition-[width] duration-300
          ease-out motion-reduce:transition-none lg:flex
          ${collapsed ? "w-[72px]" : "w-64"}`}
      >
        <div
          className={`flex h-[68px] shrink-0 items-center
            border-b border-border px-3
            ${collapsed ? "justify-center" : "justify-between"}`}
        >
          <SidebarBrand
            logo={logo}
            logoMark={logoMark}
            collapsed={collapsed}
          />

          {!collapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              className={ICON_BUTTON}
              aria-expanded
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose aria-hidden className="size-[18px]" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex shrink-0 justify-center py-2">
            <button
              type="button"
              onClick={toggleSidebar}
              className={ICON_BUTTON}
              aria-expanded={false}
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftClose
                aria-hidden
                className="size-[18px] rotate-180"
              />
            </button>
          </div>
        )}

        <SidebarBody
          admin={admin}
          collapsed={collapsed}
          onSearch={() => setOverlay("search")}
          onSignOut={handleSignOut}
        />
      </aside>

      {/* Mobile navigation bar */}
      <header
        className="sticky top-0 z-40 flex h-14 shrink-0
          items-center justify-between gap-2 border-b border-border
          bg-card/95 px-3 backdrop-blur-xl lg:hidden"
      >
        <button
          type="button"
          onClick={() => setOverlay("drawer")}
          className={ICON_BUTTON}
          aria-label="Open navigation"
          aria-haspopup="dialog"
          aria-expanded={overlay === "drawer"}
        >
          <Menu aria-hidden className="size-5" />
        </button>

        <SidebarBrand logo={logo} mobile />

        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setOverlay("search")}
            className={ICON_BUTTON}
            aria-label="Search pages"
          >
            <Search aria-hidden className="size-5" />
          </button>

          <AdminNotificationDropdown />
        </div>
      </header>

      {/* Mobile drawer and command menu */}
      <AnimatePresence>
        {overlay === "drawer" && (
          <Modal
            key="drawer"
            label="Admin navigation"
            onClose={() => close("drawer")}
          >
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{
                type: "tween",
                duration: 0.24,
                ease: "easeOut",
              }}
              className="relative flex h-full w-[min(19rem,85vw)]
                flex-col border-r border-border bg-card shadow-xl"
            >
              <div
                className="flex h-[68px] shrink-0 items-center
                  justify-between border-b border-border px-3"
              >
                <SidebarBrand logo={logo} mobile />

                <button
                  type="button"
                  onClick={() => close("drawer")}
                  className={ICON_BUTTON}
                  aria-label="Close navigation"
                >
                  <X aria-hidden className="size-5" />
                </button>
              </div>

              <SidebarBody
                admin={admin}
                onSearch={() => setOverlay("search")}
                onNavigate={() => close("drawer")}
                onSignOut={handleSignOut}
              />
            </motion.div>
          </Modal>
        )}

        {overlay === "search" && (
          <AdminCommandMenu
            key="search"
            onClose={() => close("search")}
          />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}