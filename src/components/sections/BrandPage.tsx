import type { CSSProperties, ReactNode } from "react";
import { Logo, LogoMark } from "@/components/Logo";
import Tilt from "@/components/Tilt";
import { EarlyAccessButton, StoreButtons } from "@/components/EarlyAccess";
import { CONTACT_EMAIL, FAQ, INFLUENCER, LOOKS, OPERATOR_NAME, PACKS, USE_CASES } from "@/lib/site";

/*
 * The brand page under the chapters: plain scrolling sections in the same
 * design system, revealed once by RevealOnScroll ([data-reveal]).
 * Every claim here is something the app or its server really does.
 */

const wrap = "mx-auto w-full max-w-[1600px] px-5 md:px-16";
const h2 = "text-[clamp(2.3rem,9vw,4rem)] font-semibold leading-[0.98] tracking-[-0.045em] md:text-[clamp(3.4rem,6vw,7.2rem)]";

export function Manifesto() {
  return (
    <section id="after-film" className="relative overflow-hidden py-[18vh] md:py-[24vh]">
      <img
        src="img/orb-iris.webp"
        alt=""
        aria-hidden="true"
        loading="lazy"
        width={336}
        height={336}
        className="float pointer-events-none absolute right-[-8vw] top-[8vh] w-[44vw] max-w-[620px] opacity-60 blur-[1px] md:right-[4vw] md:top-[2vh] md:w-[34vw] md:max-w-[520px]"
      />
      <div className={`relative ${wrap}`}>
        <h2
          data-reveal
          className="max-w-[12ch] text-[clamp(3rem,13vw,5rem)] font-semibold leading-[0.92] tracking-[-0.055em] md:text-[clamp(5rem,10vw,12rem)]"
        >
          Every brand deserves a face.
        </h2>
        <p data-reveal className="mt-8 max-w-[38ch] text-lg leading-relaxed text-dim md:ml-[45%] md:mt-12 md:text-2xl">
          Influenza AI gives you one you design yourself, then puts it to work in photos and videos.
        </p>
      </div>
    </section>
  );
}

export function UseCases() {
  return (
    <section id="made-for" className="py-[10vh]">
      <div className={wrap}>
        <h2 data-reveal className={h2}>
          Made for
        </h2>
        <ul className="mt-10 grid gap-5 md:mt-16 md:grid-cols-3 md:gap-6">
          {USE_CASES.map((u, i) => (
            <li key={u.title} data-reveal className={i === 1 ? "md:translate-y-16" : ""}>
              <div className="group relative aspect-[3/4] overflow-hidden rounded-[2rem] ring-1 ring-white/10">
                <img
                  src={u.src}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover object-top transition-transform duration-[1.2s] ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-night via-night/30 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 md:p-5 lg:p-8">
                  <h3 className="text-2xl font-semibold tracking-[-0.03em] md:text-xl lg:text-3xl">{u.title}</h3>
                  <p className="mt-2 max-w-[30ch] leading-relaxed text-dim md:text-sm lg:text-base">{u.body}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS = [
  {
    title: "Create your influencer",
    body: "Describe them in a sentence, or start from a reference photo and pick the features to match.",
  },
  {
    title: "Choose what they make",
    body: "A product video with your script and a voice you choose, or a clip that copies the moves from any video.",
  },
  {
    title: "Save or share",
    body: "Results land in your influencer's gallery. Close the app while a video renders; it is waiting when you come back.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="py-[16vh]">
      <div className={wrap}>
        <h2 data-reveal className={h2}>
          How it works
        </h2>
        <ol className="mt-12 grid gap-12 md:mt-20 md:grid-cols-3 md:gap-10">
          {STEPS.map((s, i) => (
            <li key={s.title} data-reveal className="border-t border-white/15 pt-6">
              <span
                aria-hidden="true"
                className="block text-[6rem] font-semibold leading-none tracking-[-0.05em] text-outline [-webkit-text-stroke-color:rgb(246_166_254/0.7)] md:text-[9rem]"
              >
                {i + 1}
              </span>
              <h3 className="mt-6 text-2xl font-medium tracking-[-0.025em] md:text-3xl">{s.title}</h3>
              <p className="mt-3 max-w-[34ch] leading-relaxed text-dim md:text-lg">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── Credit packs ──
   The packs are text in site.ts ("5,000", "$3.50"); the picture is worked out from them, so a change of price or
   size there changes the cards too: one orb per smallest-pack of credits, and the saving against the dearest rate. */

const num = (text: string) => Number(text.replace(/[^0-9.]/g, ""));

type Orb = [x: number, y: number, size: number]; // x, y: % of the box; size: % of the box's shorter side
const ORBS: Record<number, Orb[]> = {
  1: [[50, 52, 62]],
  2: [
    [36, 60, 54],
    [70, 34, 38],
  ],
  3: [
    [30, 64, 46],
    [66, 62, 40],
    [50, 28, 34],
  ],
  4: [
    [30, 66, 46],
    [64, 72, 38],
    [46, 34, 40],
    [77, 34, 26],
  ],
};
function orbsFor(n: number): Orb[] {
  const count = Math.min(Math.max(Math.round(n), 1), 6);
  return ORBS[count] ?? Array.from({ length: count }, (_, k): Orb => [18 + ((k * 61) % 66), 30 + ((k * 37) % 46), 40 - k * 3]);
}

export function Packs() {
  const smallest = Math.min(...PACKS.map((p) => num(p.credits)));
  const dearest = Math.max(...PACKS.map((p) => num(p.perThousand)));
  const last = PACKS.length - 1;
  return (
    <section id="packs" className="relative isolate overflow-hidden py-[12vh] md:py-[14vh]">
      <div aria-hidden="true" className="packs-glow" />
      <div className={wrap}>
        {/* three packs: the grid (globals.css) lets the largest one rise next to the heading */}
        <div className="packs-grid">
          <div className="packs-intro">
            <h2 data-reveal className={h2}>
              Credit packs
            </h2>
            <p data-reveal className="mt-5 max-w-[40ch] leading-relaxed text-dim md:text-xl">
              Buy credits once and spend them on images and videos. No subscription.
            </p>
          </div>
          {PACKS.map((p, i) => {
            const saving = Math.round((1 - num(p.perThousand) / dearest) * 1000) / 10;
            const orbs = orbsFor(num(p.credits) / smallest);
            return (
              <article
                key={p.credits}
                data-reveal
                className={`pack pack-${i}${i === last ? " pack-top" : ""}`}
                style={{ "--n": i } as CSSProperties}
              >
                <div className="pack-orbs" aria-hidden="true">
                  {orbs.map(([x, y, s], k) => (
                    <span key={k} className="pack-orb" style={{ "--x": `${x}%`, "--y": `${y}%`, "--s": s, "--k": k } as CSSProperties} />
                  ))}
                </div>
                <div className="relative mt-5">
                  <p className="pack-number">{p.credits}</p>
                  <p className="pack-credits">credits</p>
                  <div className="pack-foot">
                    <div>
                      <p className="pack-price">{p.price}</p>
                      <p className="pack-rate">{p.perThousand} per 1,000</p>
                    </div>
                    {saving > 0 && <p className="pack-save">{saving}% less per credit</p>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <div className="mt-12 grid gap-8 md:mt-16 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-16">
          <ul className="grid max-w-[1000px] gap-3 leading-relaxed text-dim md:grid-cols-2 md:gap-10">
            <li data-reveal>Credits are set aside when a generation starts, and given back if it fails or is blocked.</li>
            <li data-reveal>
              Bought inside the app, through your phone&rsquo;s store. Prices here are in US dollars; the store shows the price in your currency before you pay.
            </li>
          </ul>
          <div data-reveal>
            <EarlyAccessButton className="btn-primary">Get early access</EarlyAccessButton>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Privacy: four promises as one settings sheet ── */

const icon = (d: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    className="h-6 w-6 md:h-7 md:w-7"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {d}
  </svg>
);

const TRUST = [
  {
    title: "Your own account",
    body: "Sign up with your email and a password. Passwords are stored only as a secure hash, never as text.",
    state: "Hashed",
    icon: icon(
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
      </>,
    ),
  },
  {
    title: "Private files",
    body: "Uploads and results are kept in private storage, never on public links.",
    state: "Private",
    icon: icon(
      <>
        <rect x="4" y="10" width="16" height="11" rx="2.5" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>,
    ),
  },
  {
    title: "Checked content",
    body: "Prompts, uploads and results pass through automated moderation. What it blocks is not made.",
    state: "Moderated",
    icon: icon(
      <>
        <path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6L12 3Z" />
        <path d="m9 12 2 2 4-4" />
      </>,
    ),
  },
  {
    title: "Leave any time",
    body: "Delete your account in Settings, and your influencers, results and files are removed for good.",
    state: "Any time",
    icon: icon(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />),
  },
];

export function Trust() {
  return (
    <section id="privacy" className="relative py-[12vh] md:py-[14vh]">
      <div className={`${wrap} grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20`}>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 data-reveal className={h2}>
            Private by design.
          </h2>
          <div data-reveal className="mt-8">
            <a className="btn-quiet" href="/privacy/">
              Read the privacy policy
            </a>
          </div>
        </div>
        <div data-reveal className="trust-panel">
          <span
            aria-hidden="true"
            className="orb float pointer-events-none absolute -right-3 -top-6 z-10 h-14 w-14 md:-right-6 md:-top-9 md:h-20 md:w-20"
          />
          <ul>
            {TRUST.map((t) => (
              <li key={t.title} className="trust-row">
                <span className="trust-tile" aria-hidden="true">
                  {t.icon}
                </span>
                <div>
                  <h3 className="text-xl font-medium tracking-[-0.02em] md:text-2xl">{t.title}</h3>
                  <p className="mt-2 leading-relaxed text-dim md:text-lg">{t.body}</p>
                </div>
                <p className="trust-chip">{t.state}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ── Questions: the app's own shape, a prompt from you and a reply back ── */

export function Faq() {
  return (
    <section id="faq" className="relative py-[12vh] md:py-[14vh]">
      <div className={`${wrap} grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20`}>
        <div data-reveal className="lg:sticky lg:top-28 lg:self-start">
          <h2 className={h2}>Questions</h2>
          <p className="mt-5 max-w-[30ch] leading-relaxed text-dim md:text-lg">
            Something else? Write to{" "}
            <a className="text-lavender underline-offset-4 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </div>
        <div data-reveal className="faq-thread">
          {FAQ.map((f, i) => (
            <details key={f.q} className="faq-item" open={i === 0}>
              <summary className="faq-q">
                <span>{f.q}</span>
                <span aria-hidden="true" className="faq-plus">
                  +
                </span>
              </summary>
              <div className="faq-a">
                <span aria-hidden="true" className="faq-avatar">
                  <LogoMark className="h-3 w-auto text-ink" />
                </span>
                <p>{f.a}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── The closing call: the page's one lit panel ── */

export function GetApp() {
  return (
    <section id="get" className="relative py-[8vh] md:py-[12vh]">
      <div className={wrap}>
        <div data-reveal className="get-panel">
          <div aria-hidden="true" className="get-ripples" />
          <div className="relative grid items-center gap-10 px-6 pb-10 pt-8 md:px-12 md:py-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-8 lg:px-20 lg:py-20">
            <div className="relative z-10 order-2 lg:order-1">
              <LogoMark className="h-10 w-auto text-ink md:h-14" />
              <h2 className="mt-7 text-balance text-[clamp(3.1rem,14vw,5.2rem)] font-semibold leading-[0.9] tracking-[-0.06em] md:mt-9 md:text-[clamp(4.2rem,7.4vw,9.6rem)]">
                Be first in line.
              </h2>
              <p className="mt-6 max-w-[34ch] text-lg leading-relaxed text-dim md:text-xl">
                Influenza AI is in early testing. Pick your store, leave your email, and we will add you shortly.
              </p>
              <div className="mt-9">
                <StoreButtons />
              </div>
            </div>
            <div className="relative order-1 lg:order-2">
              {/* the chip and the orb are placed against the portrait itself, so they stay with it at every width */}
              <div className="relative mx-auto w-full max-w-[420px] lg:ml-auto lg:max-w-[500px]">
                <Tilt className="relative aspect-[3/4] max-h-[70svh] w-full">
                  <img
                    src={LOOKS[2].src}
                    alt={LOOKS[2].alt}
                    width={960}
                    height={1280}
                    loading="lazy"
                    className="h-full w-full rounded-[2rem] object-cover object-top shadow-[0_60px_140px_-40px_rgb(0_0_0/0.8)] ring-1 ring-white/20"
                  />
                </Tilt>
                <div
                  aria-hidden="true"
                  className="chip-dark pointer-events-none absolute bottom-[10%] right-2 flex items-center gap-3 whitespace-nowrap rounded-2xl py-2 pl-2 pr-4 md:-right-6"
                >
                  <img src={LOOKS[2].thumb} alt="" width={320} height={427} className="h-10 w-10 rounded-xl object-cover object-top" />
                  <div>
                    <p className="text-sm font-medium">{INFLUENCER}</p>
                    <p className="text-xs text-dim">AI influencer</p>
                  </div>
                </div>
                <img
                  src="img/orb-sphere.webp"
                  alt=""
                  aria-hidden="true"
                  width={402}
                  height={402}
                  loading="lazy"
                  decoding="async"
                  className="float pointer-events-none absolute -left-3 top-[12%] w-[22%] max-w-[130px] md:-left-10"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Footer ── */

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  // Every link is a 44 px tall target, the size a thumb can hit.
  const item = "inline-flex min-h-11 items-center text-left text-dim transition-colors hover:text-ink";
  return (
    <nav aria-label={title}>
      <h3 className="text-sm text-faint">{title}</h3>
      <ul className="mt-2">
        {links.map(([label, href]) => (
          <li key={label}>
            {href === "#early-access" ? (
              <EarlyAccessButton className={item}>
                <span className="link-u">{label}</span>
              </EarlyAccessButton>
            ) : (
              <a className={item} href={href}>
                <span className="link-u">{label}</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="relative overflow-hidden pt-16 md:pt-24">
      <div aria-hidden="true" className="footer-line" />
      <div className={`${wrap} grid gap-10 sm:grid-cols-2 md:grid-cols-[2fr_1fr_1fr_1fr]`}>
        <div>
          <Logo />
          <p className="mt-4 max-w-[32ch] text-sm leading-relaxed text-dim">
            Create AI influencers, produce product videos and bring them to life with motion.
          </p>
        </div>
        <FooterCol
          title="Product"
          links={[
            ["Create Influencer", "#create"],
            ["Product Videos", "#promote"],
            ["Motion Copy", "#motion"],
            ["Inside the app", "#app"],
            ["Credit packs", "#packs"],
          ]}
        />
        <FooterCol
          title="Help"
          links={[
            ["How it works", "#how"],
            ["Privacy and safety", "#privacy"],
            ["Questions", "#faq"],
            ["Support", "/support/"],
            ["Privacy Policy", "/privacy/"],
            ["Terms of Use", "/terms/"],
            ["Delete your account", "/delete-account/"],
          ]}
        />
        <FooterCol
          title="Contact"
          links={[
            [CONTACT_EMAIL, `mailto:${CONTACT_EMAIL}`],
            ["Early access", "#early-access"],
          ]}
        />
      </div>
      <div className={`${wrap} mt-14 flex flex-col gap-2 text-xs leading-relaxed text-faint`}>
        <p>© 2026 {OPERATOR_NAME}. Influenza AI is made by {OPERATOR_NAME}.</p>
        <p className="max-w-[110ch]">
          Images on this page are AI-generated. Google Play and Android are trademarks of Google LLC. iPhone and App Store are trademarks or service marks of Apple Inc.
        </p>
      </div>
      <p
        aria-hidden="true"
        className="footer-word mt-8 select-none whitespace-nowrap text-center text-[23vw] font-semibold leading-[0.8] tracking-[-0.065em]"
      >
        influenza
      </p>
    </footer>
  );
}
