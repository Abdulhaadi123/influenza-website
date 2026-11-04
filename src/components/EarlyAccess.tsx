"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { APP_STORE_URL, CONTACT_EMAIL, EARLY_ACCESS_ENDPOINT, PLAY_STORE_URL } from "@/lib/site";

/**
 * The early-access form.
 *
 * One dialog for the whole page. Anything that says "get early access" (the store buttons, the nav, the hero,
 * the footer) opens it through `useEarlyAccess()`, or through `EarlyAccessButton` / `StoreButtons` from
 * server components, which are the same thing wrapped up. It posts to this site's own route
 * (app/api/early-access/route.ts), which emails the team and then the visitor.
 *
 * It is a native <dialog> opened with showModal(), so the page behind it is inert, Escape closes it, focus
 * stays inside it and goes back to what opened it. Smooth scrolling is paused while it is open
 * (SmoothScroll listens for the two events below).
 */

export type Platform = "android" | "ios";

const STORES = [
  { id: "android", name: "Google Play", device: "Android", url: PLAY_STORE_URL, liveLabel: "Get it on" },
  { id: "ios", name: "App Store", device: "iPhone", url: APP_STORE_URL, liveLabel: "Download on the" },
] as const;

type Reply = { ok?: boolean; confirmation?: boolean; error?: { message?: string } };
type Status = "idle" | "sending" | "done" | "error";

const OpenContext = createContext<(platform?: Platform) => void>(() => {});
export const useEarlyAccess = () => useContext(OpenContext);

const looksLikeIphone = () =>
  /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform));

const unavailable = `Early access is not open from this page right now. Please write to ${CONTACT_EMAIL}.`;

function messageFor(status: number, reply: Reply | null): string {
  if (reply?.error?.message) return reply.error.message;
  if (status === 404 || status === 405) return unavailable;
  return `Something went wrong. Please try again in a moment, or write to ${CONTACT_EMAIL}.`;
}

export default function EarlyAccessProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const emailField = useRef<HTMLInputElement>(null);

  const [platform, setPlatform] = useState<Platform>("android");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [trap, setTrap] = useState(""); // the hidden field: only a script fills it in
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(true);
  const [sentTo, setSentTo] = useState("");

  // After a request went through, the next time the dialog opens it starts empty again.
  const clearOnOpen = useRef(false);

  const open = useCallback((preferred?: Platform) => {
    const el = dialog.current;
    if (!el) return;
    setPlatform(preferred ?? (looksLikeIphone() ? "ios" : "android"));
    setStatus((s) => (s === "sending" ? s : "idle"));
    setMessage("");
    if (!el.open) {
      if (clearOnOpen.current) {
        clearOnOpen.current = false;
        setEmail("");
        setName("");
      }
      el.showModal();
      window.dispatchEvent(new Event("ea:open"));
    }
    requestAnimationFrame(() => emailField.current?.focus());
  }, []);

  const close = () => dialog.current?.close();

  // A link to #early-access (from an email, a store listing, a message) opens the form, whether it is what
  // the page was loaded with or a link followed on the page.
  useEffect(() => {
    const check = () => {
      if (window.location.hash === "#early-access") open();
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setMessage("");
    try {
      const res = await fetch(EARLY_ACCESS_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), name: name.trim() || undefined, platform, feedback_note: trap }),
      });
      let reply: Reply | null = null;
      try {
        reply = (await res.json()) as Reply;
      } catch {
        /* an answer that is not JSON is handled below */
      }
      if (res.ok && reply?.ok) {
        setSentTo(email.trim());
        setConfirmed(reply.confirmation !== false);
        clearOnOpen.current = true;
        setStatus("done");
        return;
      }
      setMessage(messageFor(res.status, reply));
      setStatus("error");
    } catch {
      setMessage(`We could not reach the server. Check your connection and try again, or write to ${CONTACT_EMAIL}.`);
      setStatus("error");
    }
  }

  return (
    <OpenContext.Provider value={open}>
      {children}
      <dialog
        ref={dialog}
        className="ea-dialog"
        aria-labelledby="ea-title"
        data-lenis-prevent="true"
        onClose={() => window.dispatchEvent(new Event("ea:close"))}
        onClick={(e) => {
          // The dialog has no padding of its own, so a click that lands on the dialog itself is a click on the backdrop.
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="relative p-6 sm:p-8">
          <button type="button" onClick={close} aria-label="Close" className="ea-close absolute right-4 top-4 grid h-10 w-10 place-items-center text-dim transition-colors hover:bg-white/10 hover:text-ink">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>

          {status === "done" ? (
            <div role="status" className="pt-2 text-center">
              <span className="orb mx-auto grid h-14 w-14 place-items-center">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
              <h2 id="ea-title" className="mt-6 text-3xl font-semibold leading-[1.05] tracking-[-0.04em]">
                Request received
              </h2>
              {confirmed ? (
                <p className="mx-auto mt-4 max-w-[34ch] leading-relaxed text-dim">
                  We have emailed a confirmation to <strong className="font-medium text-ink [overflow-wrap:anywhere]">{sentTo}</strong>. We will add you shortly and write again when your place is ready.
                </p>
              ) : (
                <p className="mx-auto mt-4 max-w-[34ch] leading-relaxed text-dim">
                  Your request reached us and we will add you shortly. We could not send the confirmation email just now.
                </p>
              )}
              <p className="mx-auto mt-4 max-w-[36ch] text-sm leading-relaxed text-faint">
                Nothing in your inbox after a few minutes? Look in spam, or write to {CONTACT_EMAIL}.
              </p>
              <button type="button" onClick={close} className="btn-quiet mt-7">
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={submit}>
              <h2 id="ea-title" className="pr-10 text-3xl font-semibold leading-[1.05] tracking-[-0.04em]">
                Get early access
              </h2>
              <p className="mt-3 leading-relaxed text-dim">We will email you a confirmation now and add you shortly.</p>

              <fieldset className="mt-6">
                <legend className="text-sm text-faint">Where will you use it?</legend>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {STORES.map((s) => (
                    <label
                      key={s.id}
                      className={`cursor-pointer rounded-2xl border px-4 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-pink ${
                        platform === s.id ? "border-lavender bg-lavender/15" : "border-white/15 hover:border-lavender/50"
                      }`}
                    >
                      <input type="radio" name="platform" value={s.id} checked={platform === s.id} onChange={() => setPlatform(s.id)} className="sr-only" />
                      <span className="block text-xs text-faint">{s.device}</span>
                      <span className="block text-base font-medium">{s.name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <label htmlFor="ea-email" className="mt-5 block text-sm text-faint">
                Email
              </label>
              <input
                ref={emailField}
                id="ea-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                maxLength={254}
                placeholder="Your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="ea-field"
              />
              {platform === "android" && (
                <p className="mt-2 text-xs leading-relaxed text-faint">Use the email of the Google account you use on Google Play, so we add the right one.</p>
              )}

              <label htmlFor="ea-name" className="mt-5 block text-sm text-faint">
                Name <span className="text-faint/70">(optional)</span>
              </label>
              <input
                id="ea-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={60}
                placeholder="What should we call you?"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="ea-field"
              />

              {/* The trap for scripts: off the screen, out of the tab order, hidden from screen readers. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>
                  Leave this empty
                  <input type="text" name="feedback_note" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
                </label>
              </div>

              <p className="mt-5 text-xs leading-relaxed text-faint">
                By joining you agree that we may email you about early access. We keep your details private and use them for nothing else.{" "}
                <a href="/privacy/#early-access" target="_blank" rel="noopener" className="text-lavender underline-offset-4 hover:underline">
                  Privacy Policy
                </a>
              </p>

              {status === "error" && (
                <p role="alert" className="mt-4 rounded-2xl border border-pink/30 bg-pink/10 px-4 py-3 text-sm leading-relaxed text-pink">
                  {message}
                </p>
              )}

              <button type="submit" disabled={status === "sending"} className="btn-primary mt-6 w-full disabled:cursor-wait disabled:opacity-70">
                {status === "sending" ? "Sending…" : "Get early access"}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </OpenContext.Provider>
  );
}

/** A button that opens the form, for places that are server components. */
export function EarlyAccessButton({ platform, className, children }: { platform?: Platform; className?: string; children: ReactNode }) {
  const open = useEarlyAccess();
  return (
    <button type="button" className={className} onClick={() => open(platform)}>
      {children}
    </button>
  );
}

/**
 * The two store buttons. While there is no public listing they open the form for that store; once
 * PLAY_STORE_URL / APP_STORE_URL are set (lib/site.ts) they become ordinary links to it.
 */
export function StoreButtons({ className = "" }: { className?: string }) {
  const open = useEarlyAccess();
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      {STORES.map((s) => {
        const inner = (
          <>
            <small>{s.url ? s.liveLabel : "Early access on"}</small>
            <strong>{s.name}</strong>
          </>
        );
        return s.url ? (
          <a key={s.id} href={s.url} className="btn-store" aria-label={`${s.liveLabel} ${s.name}`}>
            {inner}
          </a>
        ) : (
          <button key={s.id} type="button" className="btn-store" onClick={() => open(s.id)} aria-label={`Get early access on ${s.name}`}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}
