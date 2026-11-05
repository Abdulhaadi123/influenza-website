"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { EarlyAccessButton } from "@/components/EarlyAccess";
import { prefersReducedMotion } from "@/lib/motion";
import { INFLUENCER, LOOKS } from "@/lib/site";

gsap.registerPlugin(ScrollTrigger);

/** A thing's place in its group's entrance. The CSS (.hero-line, .hero-after, .hero-orb, .hero-chip) reads it as a delay. */
const at = (i: number) => ({ "--i": i }) as CSSProperties;

/**
 * Chapter 1: the influencer, full height, with the brand's orbs around her.
 * Layers sit at different depths ([data-depth]) and drift against the pointer;
 * scrolling pushes them apart before the next chapter.
 *
 * The entrance (lines rising, photo and orbs arriving) is plain CSS in globals.css, so the first picture is
 * on screen with the first frame instead of waiting for the scripts to load. The scripts here only do the
 * scroll-driven part, which is not needed until someone scrolls.
 *
 * Layout: the side-by-side version (words left, photo right) needs a screen that is both wide and landscape,
 * which is the `wide` variant (globals.css). Phones, portrait tablets and narrow windows get the stacked one:
 * the photo on top, the words over its lower edge.
 */
export default function Hero() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const reduce = prefersReducedMotion();
    const ctx = gsap.context(() => {
      gsap
        .timeline({ scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: 0.6 } })
        .to(".hero-photo-wrap", { scale: 1.1, yPercent: -5, ease: "none", duration: 1 }, 0)
        .to(".hero-word", { xPercent: -16, ease: "none", duration: 1 }, 0)
        .to(".hero-orb-a", { y: -220, ease: "none", duration: 1 }, 0)
        .to(".hero-orb-b", { y: -120, ease: "none", duration: 1 }, 0)
        .to(".hero-orb-c", { y: -320, ease: "none", duration: 1 }, 0)
        .to(".hero-chips", { y: -90, opacity: 0, ease: "power1.in", duration: 0.5 }, 0.25)
        .to(".hero-copy", { opacity: 0, y: -50, ease: "power1.in", duration: 0.4 }, 0.55);
    }, root);

    // Depth on pointer move (desktop only).
    let detach = () => {};
    if (!reduce && window.matchMedia("(hover: hover)").matches && root.current) {
      const layers = gsap.utils.toArray<HTMLElement>("[data-depth]", root.current).map((el) => ({
        depth: Number(el.dataset.depth),
        x: gsap.quickTo(el, "x", { duration: 1.4, ease: "power3" }),
        y: gsap.quickTo(el, "y", { duration: 1.4, ease: "power3" }),
      }));
      const move = (e: PointerEvent) => {
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        layers.forEach((l) => {
          l.x(nx * l.depth);
          l.y(ny * l.depth);
        });
      };
      window.addEventListener("pointermove", move);
      detach = () => window.removeEventListener("pointermove", move);
    }
    return () => {
      detach();
      ctx.revert();
    };
  }, []);

  return (
    <section ref={root} id="top" aria-labelledby="hero-title" className="relative h-[200vh]">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* the name, enormous and outlined, behind everything */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[38svh] select-none wide:top-auto wide:bottom-[-3vw]">
          <p className="hero-word whitespace-nowrap pl-[2vw] text-[30vw] font-semibold leading-none tracking-[-0.06em] text-outline wide:text-[22vw]">
            influenza
          </p>
        </div>

        <div
          aria-hidden="true"
          className="absolute left-1/2 top-[8svh] h-[90vmin] w-[90vmin] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(196_95_248/0.42),rgb(39_21_203/0.18)_55%,transparent)] blur-3xl wide:left-auto wide:right-[2vw] wide:top-[4svh] wide:translate-x-0"
        />

        {/* the influencer */}
        <div
          data-depth="14"
          className="absolute inset-x-0 top-0 mx-auto h-[78svh] w-full max-w-[600px] wide:inset-x-auto wide:right-[7vw] wide:top-[-3svh] wide:h-[112svh] wide:w-auto wide:max-w-none"
        >
          <div className="hero-photo-wrap h-full">
            <img
              src="img/hero-neon.webp"
              alt={`${INFLUENCER}, an AI influencer, in a black suit with glowing lapels in a neon-lit studio`}
              width={1086}
              height={1588}
              fetchPriority="high"
              decoding="async"
              className="hero-photo mask-portrait h-full w-full object-cover object-top wide:w-auto"
            />
          </div>
        </div>

        {/* the app's 3D orbs */}
        <div data-depth="-50" className="absolute left-[4vw] top-[9svh] wide:left-[42vw] wide:top-[7svh]">
          <div className="hero-orb hero-orb-c" style={at(0)}>
            <img src="img/orb-blob.webp" alt="" width={402} height={402} fetchPriority="low" className="float w-[22vw] max-w-[200px] wide:w-[11vw]" />
          </div>
        </div>
        <div data-depth="70" className="absolute right-[5vw] top-[50svh] wide:right-[3vw] wide:top-[58svh]">
          <div className="hero-orb hero-orb-b" style={at(1)}>
            <img
              src="img/orb-iris.webp"
              alt=""
              width={336}
              height={336}
              fetchPriority="low"
              className="float w-[20vw] max-w-[220px] wide:w-[10vw]"
              style={{ animationDelay: "-2.5s" }}
            />
          </div>
        </div>
        <div data-depth="110" className="absolute right-[38vw] top-[22svh] hidden wide:block">
          <div className="hero-orb hero-orb-a" style={at(2)}>
            <img src="img/orb-sphere.webp" alt="" width={402} height={402} fetchPriority="low" className="float w-[4.5vw]" style={{ animationDelay: "-4s" }} />
          </div>
        </div>

        {/* what the app tells you, as it happens */}
        <div className="hero-chips pointer-events-none absolute inset-0" aria-hidden="true">
          <div data-depth="40" className="absolute right-[4vw] top-[17svh] wide:right-[3vw] wide:top-[37svh]">
            <div className="hero-chip glass flex items-center gap-3 rounded-2xl py-2 pl-2 pr-4 md:py-2.5 md:pl-2.5 md:pr-5" style={at(0)}>
              <img src={LOOKS[0].thumb} alt="" width={320} height={468} fetchPriority="low" className="h-9 w-9 rounded-xl object-cover object-top md:h-11 md:w-11" />
              <div>
                <p className="text-[0.8rem] font-medium md:text-sm">{INFLUENCER}</p>
                <p className="text-xs text-faint">AI influencer</p>
              </div>
            </div>
          </div>
          <div data-depth="60" className="absolute right-[3vw] top-[22svh] hidden wide:block">
            <div className="hero-chip glass flex items-center gap-3 rounded-2xl py-2.5 pl-2.5 pr-5" style={at(1)}>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-orchid to-cobalt">
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white">
                  <path d="M8 5.5v13l11-6.5z" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-medium">Product video</p>
                <p className="text-xs text-faint">Ready</p>
              </div>
            </div>
          </div>
          <div data-depth="30" className="absolute bottom-[16svh] right-[27vw] hidden wide:block">
            <div className="hero-chip glass flex items-center gap-3 rounded-2xl py-2.5 pl-2.5 pr-5" style={at(2)}>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="#f6a6fe" strokeWidth="2" strokeLinecap="round">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-medium">Motion copy</p>
                <p className="text-xs text-faint">Saved to the gallery</p>
              </div>
            </div>
          </div>
        </div>

        {/* words */}
        <div className="hero-copy absolute inset-x-0 bottom-0 z-10 wide:inset-y-0 wide:flex wide:items-center">
          <div className="mx-auto w-full max-w-[1600px] bg-gradient-to-t from-night from-40% via-night/80 to-transparent px-5 pb-8 pt-28 md:px-12 wide:bg-none wide:px-16 wide:pb-0 wide:pt-0">
            <h1
              id="hero-title"
              className="text-[clamp(2.4rem,10.4vw,4.4rem)] font-semibold leading-[0.92] tracking-[-0.05em] [text-shadow:0_4px_40px_rgb(7_6_28/0.55)] wide:text-[clamp(4.4rem,7.6vw,9.8rem)]"
            >
              <span className="block overflow-hidden whitespace-nowrap pb-[0.06em]">
                <span className="hero-line block" style={at(0)}>
                  AI influencers,
                </span>
              </span>
              <span className="block overflow-hidden whitespace-nowrap pb-[0.06em]">
                <span className="hero-line block" style={at(1)}>
                  made by you.
                </span>
              </span>
            </h1>
            <p
              className="hero-after mt-4 max-w-[34ch] text-base leading-relaxed text-dim md:mt-5 md:text-xl wide:mt-8 wide:max-w-[min(34ch,34vw)]"
              style={at(0)}
            >
              Create an influencer, star them in product videos and bring them to life with motion.
            </p>
            <div className="hero-after mt-6 flex flex-wrap items-center gap-3 md:mt-8 wide:mt-10" style={at(1)}>
              <EarlyAccessButton className="btn-primary">Get early access</EarlyAccessButton>
              <a href="#create" className="btn-quiet">
                See how it works
              </a>
            </div>
            <p className="hero-after mt-4 text-sm text-faint wide:mt-6" style={at(2)}>
              Coming soon to Google Play and the App Store
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
