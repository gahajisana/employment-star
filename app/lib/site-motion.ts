import { useEffect } from "react";

export const reducedMotion = () =>
  typeof window === "undefined" ||
  !("IntersectionObserver" in window) ||
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Site-wide motion, mounted once in the layout:
 * - `[data-reveal]` fades up when it scrolls into view (stagger with `--d`).
 * Content stays visible without JS and with reduced motion.
 */
export function useSiteMotion() {
  useEffect(() => {
    if (reducedMotion()) return;
    const root = document.documentElement;
    root.classList.add("reveal-ready");

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const scan = () =>
      document
        .querySelectorAll("[data-reveal]:not(.is-visible)")
        .forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      root.classList.remove("reveal-ready");
    };
  }, []);
}
