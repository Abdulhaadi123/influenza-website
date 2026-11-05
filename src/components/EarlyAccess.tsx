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
 *
 * Layout: a header and a footer that stay where they are, and a body between them that scrolls when the window
 * is too short for the form (a laptop at 125% zoom, a phone on its side). On a phone the dialog is a sheet that
 * rises from the bottom edge. The CSS is in globals.css under "The early-access dialog".
 */

export type Platform = "android" | "ios";

/** Both stores, treated alike: the same fields, the same words, the same buttons. */
export const STORES = [
  { id: "android", name: "Google Play", device: "Android", url: PLAY_STORE_URL, liveLabel: "Get it on" },
  { id: "ios", name: "App Store", device: "iPhone", url: APP_STORE_URL, liveLabel: "Download on the" },
] as const;

/** What to tell someone about the address, by store. Android needs the Google account's address; iPhone does not. */
const ADDRESS_HINT: Record<Platform, string> = {
  android: "Use the email of the Google account you use on Google Play, so we add the right one.",
  ios: "We will email you an invitation here when your place is ready.",
};

type Reply = { ok?: boolean; confirmation?: boolean; error?: { code?: string; message?: string } };
type Status = "idle" | "sending" | "done" | "error";

const OpenContext = createContext<(platform?: Platform) => void>(() => {});
export const useEarlyAccess = () => useContext(OpenContext);

const looksLikeIphone = () =>
  /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform));

/** The same rule as the server's (lib/server/earlyAccess.ts), so a mistake is caught before anything is sent. */
function emailProblem(value: string): string {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "That does not look like an email address.";
  return "";
}

const unavailable = `Early access is not open from this page right now. Please write to ${CONTACT_EMAIL}.`;

function messageFor(status: number, reply: Reply | null): string {
  if (reply?.error?.message) return reply.error.message;
  if (status === 404 || status === 405) return unavailable;
  return `Something went wrong. Please try again in a moment, or write to ${CONTACT_EMAIL}.`;
}

/** A phone, drawn plainly: the same shape for both stores, with the camera dot or the island that tells them apart. */
function DeviceIcon({ kind }: { kind: Platform }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.8" />
      {kind === "ios" ? <rect x="10" y="4.6" width="4" height="1.3" rx="0.65" fill="currentColor" stroke="none" /> : <circle cx="12" cy="5.3" r="0.75" fill="currentColor" stroke="none" />}
      <path d="M10.3 18.6h3.4" />
    </svg>
  );
}

export default function EarlyAccessProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const emailField = useRef<HTMLInputElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const doneButton = useRef<HTMLButtonElement>(null);

  const [platform, setPlatform] = useState<Platform>("android");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [trap, setTrap] = useState(""); // the hidden field: only a script fills it in
  const [status, setStatus] = useState<Status>("idle");
  const [emailError, setEmailError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(true);
  const [sentTo, setSentTo] = useState("");

  // After a request went through, the next time the dialog opens it starts empty again.
  const clearOnOpen = useRef(false);
  // True from the click until the answer. A second click, or Enter pressed again, in that time is ignored even
  // before the screen has caught up and disabled the button (the server also refuses to mail an address twice).
  const busy = useRef(false);

  const open = useCallback((preferred?: Platform) => {
    const el = dialog.current;
    if (!el) return;
    setPlatform(preferred ?? (looksLikeIphone() ? "ios" : "android"));
    setStatus((s) => (s === "sending" ? s : "idle"));
    setMessage("");
    setEmailError("");
    if (!el.open) {
      if (clearOnOpen.current) {
        clearOnOpen.current = false;
        setEmail("");
        setName("");
      }
      el.showModal();
      window.dispatchEvent(new Event("ea:open"));
    }
    // On a phone, focusing the field would raise the keyboard over the form before anyone has read it.
    if (!window.matchMedia("(pointer: coarse)").matches) requestAnimationFrame(() => emailField.current?.focus());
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

  // Tell the CSS whether the body has more above or below it, so it can fade that edge.
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const update = () => {
      el.dataset.top = String(el.scrollTop > 2);
      el.dataset.bottom = String(el.scrollTop + el.clientHeight < el.scrollHeight - 2);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const watch = new ResizeObserver(update);
    watch.observe(el);
    if (el.firstElementChild) watch.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", update);
      watch.disconnect();
    };
  }, [status === "done", platform]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus follows the story: onto "Done" once the request went through (the form it was in is gone), and back
  // onto the send button after a failure (the button was disabled while sending, which drops focus in some browsers).
  useEffect(() => {
    if (status === "done") doneButton.current?.focus();
    if (status === "error") submitButton.current?.focus();
  }, [status]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const problem = emailProblem(email);
    if (problem) {
      setEmailError(problem);
      emailField.current?.focus();
      return;
    }
    busy.current = true;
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
      if (reply?.error?.code === "INVALID_EMAIL") {
        setEmailError(reply.error.message ?? emailProblem(email) ?? "");
        setStatus("idle");
        emailField.current?.focus();
        return;
      }
      setMessage(messageFor(res.status, reply));
      setStatus("error");
    } catch {
      setMessage(`We could not reach the server. Check your connection and try again, or write to ${CONTACT_EMAIL}.`);
      setStatus("error");
    } finally {
      busy.current = false;
    }
  }

  const done = status === "done";
  const sending = status === "sending";

  return (
    <OpenContext.Provider value={open}>
      {children}
      <dialog
        ref={dialog}
        className="ea-dialog"
        aria-labelledby="ea-title"
        aria-describedby="ea-lead"
        data-lenis-prevent="true"
        onClose={() => {
          // A link to #early-access opened the form. Once it is closed the address should stop saying so,
          // or a reload (or the same link again) would not behave like the first time.
          if (window.location.hash === "#early-access") {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
          }
          window.dispatchEvent(new Event("ea:close"));
        }}
        onClick={(e) => {
          // The dialog has no padding of its own, so a click that lands on the dialog itself is a click on the backdrop.
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="ea-panel">
          <header className="ea-head">
            <div className="min-w-0">
              <h2 id="ea-title" className="ea-title">
                {done ? "Request received" : "Get early access"}
              </h2>
              <p id="ea-lead" className="ea-lead" aria-live="polite">
                {done
                  ? confirmed
                    ? "Check your inbox. We have emailed you a confirmation."
                    : "Your request reached us, but we could not send the confirmation email."
                  : "Pick your store and leave your email. We confirm by email now and add you shortly."}
              </p>
            </div>
            <button type="button" onClick={close} aria-label="Close" className="ea-close">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </header>

          {done ? (
            <div className="ea-done" role="status">
              <span className="orb grid h-12 w-12 shrink-0 place-items-center">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
              <ol className="ea-steps">
                <li>
                  {confirmed ? (
                    <>
                      We emailed <strong className="font-medium text-ink [overflow-wrap:anywhere]">{sentTo}</strong>. Nothing there after a few minutes? Look in spam, or write to {CONTACT_EMAIL}.
                    </>
                  ) : (
                    <>
                      We have <strong className="font-medium text-ink [overflow-wrap:anywhere]">{sentTo}</strong> on the list. Write to {CONTACT_EMAIL} if you want the confirmation sent again.
                    </>
                  )}
                </li>
                <li>We add you shortly.</li>
                <li>We write to you again as soon as your place is ready.</li>
              </ol>
              <button ref={doneButton} type="button" onClick={close} className="btn-quiet w-full">
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate aria-busy={sending} className="ea-form">
              <div ref={bodyRef} className="ea-body">
                <div>
                  <fieldset className="m-0 border-0 p-0">
                    <legend className="ea-label">Where will you use it?</legend>
                    <div className="ea-options">
                      {STORES.map((s) => (
                        <label key={s.id} className="ea-option" data-on={platform === s.id}>
                          <input type="radio" name="platform" value={s.id} checked={platform === s.id} onChange={() => setPlatform(s.id)} className="sr-only" />
                          <DeviceIcon kind={s.id} />
                          <span className="min-w-0">
                            <span className="ea-device">{s.device}</span>
                            <span className="ea-store">{s.name}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <label htmlFor="ea-email" className="ea-label mt-5 block">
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
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    maxLength={254}
                    placeholder="Your email address"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError("");
                    }}
                    onBlur={() => {
                      if (email.trim()) setEmailError(emailProblem(email));
                    }}
                    aria-invalid={emailError ? true : undefined}
                    aria-describedby={emailError ? "ea-email-error ea-email-hint" : "ea-email-hint"}
                    className="ea-field"
                  />
                  {emailError && (
                    <p id="ea-email-error" role="alert" className="ea-error">
                      {emailError}
                    </p>
                  )}
                  <p id="ea-email-hint" className="ea-hint">
                    {ADDRESS_HINT[platform]}
                  </p>

                  <label htmlFor="ea-name" className="ea-label mt-5 block">
                    Name <span className="font-normal text-faint/70">(optional)</span>
                  </label>
                  <input
                    id="ea-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    autoCapitalize="words"
                    enterKeyHint="send"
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
                </div>
              </div>

              <footer className="ea-foot">
                {status === "error" && (
                  <p role="alert" className="ea-alert">
                    {message}
                  </p>
                )}
                <button ref={submitButton} type="submit" disabled={sending} className="btn-primary w-full disabled:cursor-wait disabled:opacity-80">
                  {sending ? (
                    <>
                      <span className="ea-spinner" aria-hidden="true" />
                      Sending…
                    </>
                  ) : (
                    "Get early access"
                  )}
                </button>
                <p className="ea-consent">
                  By joining you agree that we may email you about early access. We keep your details private and use them for nothing else.{" "}
                  <a href="/privacy/#early-access" target="_blank" rel="noopener">
                    Privacy Policy
                  </a>
                </p>
              </footer>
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
 * PLAY_STORE_URL / APP_STORE_URL are set (lib/site.ts) they become ordinary links to it. Both are the same
 * size and weight: neither store is the main one.
 */
export function StoreButtons({ className = "" }: { className?: string }) {
  const open = useEarlyAccess();
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      {STORES.map((s) => {
        const inner = (
          <>
            <DeviceIcon kind={s.id} />
            <span className="btn-store-text">
              <small>{s.url ? s.liveLabel : "Early access on"}</small>
              <strong>{s.name}</strong>
            </span>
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
