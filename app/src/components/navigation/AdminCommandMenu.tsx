"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Search } from "lucide-react";
import { ADMIN_NAVIGATION } from "./admin-navigation";

let scrollLocks = 0;

/** Native modal <dialog>: focus containment and an inert background come from the browser. */
export function Modal({ label, onClose, children }: {
  label: string; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    opener.current ??= document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    if (scrollLocks++ === 0) document.documentElement.style.overflow = "hidden";
    return () => {
      if (--scrollLocks === 0) document.documentElement.style.overflow = "";
      opener.current?.focus();
    };
  }, []);

  return (
    <motion.dialog
      ref={ref}
      aria-label={label}
      initial="closed" animate="open" exit="closed"
      variants={{ open: { opacity: 1 }, closed: { opacity: 1, transition: { duration: 0.2 } } }}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClose={onClose}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-foreground backdrop:bg-transparent"
    >
      <motion.div
        aria-hidden
        onClick={onClose}
        variants={{ open: { opacity: 1 }, closed: { opacity: 0 } }}
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
      />
      {children}
    </motion.dialog>
  );
}

const DESTINATIONS = ADMIN_NAVIGATION.flatMap((g) =>
  g.items.map((i) => ({
    ...i,
    group: g.label,
    haystack: `${i.title} ${i.keywords.join(" ")} ${g.label}`.toLowerCase(),
  })),
);

function Highlight({ text, tokens }: { text: string; tokens: string[] }) {
  if (!tokens.length) return <>{text}</>;
  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return (
    <>
      {text.split(new RegExp(`(${escaped.join("|")})`, "gi")).map((part, i) =>
        i % 2 ? <mark key={i} className="bg-transparent font-semibold text-primary">{part}</mark> : part,
      )}
    </>
  );
}

export function AdminCommandMenu({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const id = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const rank = (title: string) => (title.toLowerCase().startsWith(tokens[0] ?? "") ? 0 : 1);
  const results = DESTINATIONS
    .filter((d) => tokens.every((t) => d.haystack.includes(t)))
    .sort((a, b) => rank(a.title) - rank(b.title));
  const optionId = (i: number) => `${id}-option-${i}`;

  useEffect(() => {
    document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, id]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.nativeEvent.isComposing || !results.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      router.push(results[active].href);
      onClose();
    }
  }

  return (
    <Modal label="Search navigation" onClose={onClose}>
      <motion.div
        variants={{
          open: { opacity: 1, scale: 1, y: 0 },
          closed: { opacity: 0, scale: 0.97, y: -8 },
        }}
        transition={{ duration: 0.18 }}
        className="relative mx-auto mt-[12dvh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border px-4 focus-within:border-primary">
          <Search aria-hidden className="size-4 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-label="Search destinations"
            aria-expanded
            aria-autocomplete="list"
            aria-controls={`${id}-list`}
            aria-activedescendant={results.length ? optionId(active) : undefined}
            placeholder="Search pages"
            className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
          />
          <button type="button" onClick={onClose} aria-label="Close search"
            className="rounded border border-border px-1.5 py-1 text-xs text-muted-foreground">
            Esc
          </button>
        </div>

        <div id={`${id}-list`} role="listbox" aria-label="Destinations"
          className="max-h-[min(22rem,50dvh)] overflow-y-auto overscroll-contain p-2">
          {results.map((d, i) => (
            <Link
              key={d.href}
              id={optionId(i)}
              href={d.href}
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
              onClick={onClose}
              onMouseMove={() => setActive(i)}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm aria-selected:bg-accent"
            >
              <d.icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate"><Highlight text={d.title} tokens={tokens} /></span>
              <span className="hidden text-xs text-muted-foreground sm:block">{d.group}</span>
            </Link>
          ))}
        </div>

        <p role="status" className={results.length ? "sr-only" : "px-4 pb-6 text-center text-sm text-muted-foreground"}>
          {results.length ? `${results.length} results` : "No pages match. Try a different word."}
        </p>
        <div aria-hidden className="hidden gap-4 border-t border-border px-4 py-2 text-xs text-muted-foreground sm:flex">
          <span><kbd>↑</kbd> <kbd>↓</kbd> to move</span>
          <span><kbd>Enter</kbd> to open</span>
          <span><kbd>Esc</kbd> to close</span>
        </div>
      </motion.div>
    </Modal>
  );
}