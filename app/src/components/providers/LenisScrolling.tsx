"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/**
 * BIZKAAR - LENIS SMOOTH SCROLLING
 *
 * Subtle, document-level smooth scrolling for the application shell.
 *
 * Behavior:
 * - Lenis runs only while the user has NOT requested reduced motion. When
 *   `prefers-reduced-motion: reduce` matches, no instance exists and the
 *   browser scrolls natively. The preference is tracked live.
 * - Nested scrollable elements (tables, lists, textareas) scroll natively.
 * - Dialogs, menus, listboxes and anything marked `data-lenis-prevent`
 *   are excluded from smoothing.
 * - Anchor links (`#id`) are handled by Lenis.
 * - Touch scrolling stays native (no syncTouch).
 *
 * The component renders nothing, so it cannot cause hydration mismatches.
 * Lenis is created and destroyed inside an effect, which keeps it safe under
 * React Strict Mode's mount/unmount/mount cycle.
 */

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Elements whose scrolling must always stay native.
 * Add `data-lenis-prevent` to any custom scroll surface not covered here.
 */
const NATIVE_SCROLL_SELECTOR = [
  "[data-lenis-prevent]",
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[role="combobox"]',
  "[data-radix-popper-content-wrapper]",
].join(",");

function createLenis(): Lenis {
  return new Lenis({
    // Official built-in requestAnimationFrame loop; destroy() stops it.
    autoRaf: true,

    // Lenis manages a responsive but gentle ease (higher = snappier).
    lerp: 0.14,
    wheelMultiplier: 1,
    smoothWheel: true,

    // Leave touch devices on native momentum scrolling.
    syncTouch: false,

    // Nested scrollable elements scroll natively.
    allowNestedScroll: true,

    // In-page #anchor links.
    anchors: true,
    stopInertiaOnNavigate: true,

    prevent: (node) => node.closest(NATIVE_SCROLL_SELECTOR) !== null,
  });
}

export function LenisScrolling(): null {
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    let lenis: Lenis | null = null;

    const sync = (): void => {
      if (query.matches) {
        lenis?.destroy();
        lenis = null;
        return;
      }

      lenis ??= createLenis();
    };

    sync();
    query.addEventListener("change", sync);

    return () => {
      query.removeEventListener("change", sync);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  return null;
}