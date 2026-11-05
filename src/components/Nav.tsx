"use client";

import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Logo } from "@/components/Logo";
import { EarlyAccessButton } from "@/components/EarlyAccess";

const LINKS = [
  ["Features", "#create"],
  ["Inside the app", "#app"],
  ["Credit packs", "#packs"],
  ["Questions", "#faq"],
] as const;

/**
 * The logo is always there. Section links and the call to action join it
 * once the film is over, so the opening chapters play without chrome.
 * Below 1024px (phones, portrait tablets) the links live in a menu under the bar: four links and the button do
 * not fit one line any narrower.
 */
export default function Nav() {
  const [afterFilm, setAfterFilm] = useState(false);
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: "#after-film",
      start: "top 85%",
      onEnter: () => setAfterFilm(true),
      onLeaveBack: () => {
        setAfterFilm(false);
        setMenu(false);
      },
    });
    setAfterFilm(st.progress > 0 || window.scrollY > st.start);
    return () => st.kill();
  }, []);

  // The menu closes on Escape, and when the window grows into the layout that shows the links in the bar.
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        toggle.current?.focus();
      }
    };
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => {
      if (wide.matches) setMenu(false);
    };
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [menu]);

  const shown = afterFilm ? "visible opacity-100" : "invisible opacity-0";

  return (
    <>
      {/* a tap anywhere outside the menu closes it; a sibling of the header, since the header's blur would trap a fixed child */}
      {menu && <div aria-hidden="true" className="fixed inset-0 z-40 lg:hidden" onClick={() => setMenu(false)} />}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color] duration-500 ${
          afterFilm ? "border-b border-white/5 bg-night/70 backdrop-blur-xl" : "border-b border-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 md:px-12">
          <a href="#top" aria-label="Influenza AI, back to the top" className="-my-2 flex items-center py-2">
            <Logo />
          </a>
          <nav
            aria-label="Sections"
            className={`hidden items-center gap-8 text-sm text-dim transition-[opacity,visibility] duration-500 lg:flex ${shown}`}
          >
            {LINKS.map(([label, href]) => (
              <a key={href} className="whitespace-nowrap transition-colors hover:text-ink" href={href}>
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1.5">
            <EarlyAccessButton
              className={`whitespace-nowrap rounded-full border border-lavender/40 px-4 py-2.5 text-sm transition-[opacity,visibility,background-color] duration-500 hover:bg-lavender/10 ${shown}`}
            >
              Get early access
            </EarlyAccessButton>
            <button
              ref={toggle}
              type="button"
              aria-expanded={menu}
              aria-controls="mobile-menu"
              aria-label={menu ? "Close menu" : "Open menu"}
              onClick={() => setMenu((open) => !open)}
              className={`grid h-11 w-11 place-items-center rounded-full text-ink transition-[opacity,visibility,background-color] duration-500 hover:bg-white/10 lg:hidden ${shown}`}
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                {menu ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </button>
          </div>
        </div>
        <nav id="mobile-menu" aria-label="Sections" hidden={!menu} className="border-t border-white/10 bg-night/95 px-5 pb-3 pt-1 md:px-12 lg:hidden">
          <ul>
            {LINKS.map(([label, href]) => (
              <li key={href}>
                <a
                  href={href}
                  onClick={() => setMenu(false)}
                  className="flex min-h-12 items-center text-lg text-dim transition-colors hover:text-ink"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
    </>
  );
}
