"use client";

import { ReactNode, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);
// Fallback-art tweens target elements that disappear once a chapter's film exists.
gsap.config({ nullTargetWarn: false });

/**
 * Lenis smooth scroll wired into GSAP's ticker so ScrollTrigger and Lenis
 * share one clock — the standard recipe for buttery scrub animations.
 * Skipped for people who ask their system for reduced motion: they get
 * native scrolling, and the scrubbed film still follows it.
 */
export default function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, anchors: true });

    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    // The early-access dialog (EarlyAccess.tsx) holds the page still while it is open.
    const pause = () => lenis.stop();
    const resume = () => lenis.start();
    window.addEventListener("ea:open", pause);
    window.addEventListener("ea:close", resume);

    return () => {
      window.removeEventListener("ea:open", pause);
      window.removeEventListener("ea:close", resume);
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
