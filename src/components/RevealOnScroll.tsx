"use client";

import { useEffect } from "react";

/**
 * Brand-page reveals: every [data-reveal] gets .in the first time its top climbs above the bottom 10% of the screen.
 *
 * An IntersectionObserver rather than one ScrollTrigger per element: there are about thirty of them, and every
 * ScrollTrigger is measured on each refresh and checked on each scroll tick for as long as the page lives.
 * Something already above the screen (a reload mid-page, a jump to an anchor) is revealed at once.
 * Nothing waits for pictures: every image on the page sits in a box with a fixed shape, so a picture arriving
 * never moves anything.
 */
export default function RevealOnScroll() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const reached = entry.isIntersecting || (entry.rootBounds !== null && entry.boundingClientRect.top < entry.rootBounds.bottom);
          if (!reached) continue;
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
