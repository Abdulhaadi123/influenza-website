/**
 * The early-access form: what it accepts, what it answers, and the two emails it sends.
 *
 *   POST /api/early-access/  { email, platform: "android" | "ios", name?, feedback_note? }
 *     → 200 { ok: true, confirmation: boolean }
 *     → 4xx / 5xx { ok: false, error: { code, message } }
 *
 * A visitor leaves an address (and, if they like, a name) and says which store they want. The site emails
 * the team (that email is the record: there is no database here) and then emails the visitor "we got your
 * request, we will add you shortly". The team adds the address to Google Play's testers (or TestFlight) by hand.
 *
 * Four rules, because the form is open to the whole internet and its answer is an email:
 *
 * 1. ANYONE CAN TYPE ANYONE'S ADDRESS. So the email to the visitor says only the site's words (no name,
 *    nothing the visitor wrote), and one address is mailed at most once a day however often it is submitted.
 *
 * 2. NOTHING REVEALS WHO IS ON THE LIST. The answer is the same for a new address, one already seen, and a
 *    bot caught by the hidden field.
 *
 * 3. NOBODY IS PROMISED A MAIL THAT IS NOT SENT. The team is told first. If that fails, the visitor is told
 *    to try again (and nothing is promised); if only the visitor's confirmation fails, the answer says so.
 *
 * 4. THE MAILBOX IS SHARED. Hosting mailboxes have an hourly sending limit, so there are limits by caller,
 *    by address and for the whole form, and past the last one the form says to try later.
 *
 * What is remembered between requests (who was mailed, and when) is kept in this process's memory only.
 * A restart forgets it, so an address could be mailed again after one; the limits keep that small.
 */

import { BRAND, CONTACT_EMAIL, OPERATOR_ADDRESS, OPERATOR_NAME, SITE_URL } from "@/lib/site";
import { createRateLimiter } from "@/lib/server/rateLimit";
import { mailMode, sendMail, teamAddress, MailOffError } from "@/lib/server/mail";
import type { Mail } from "@/lib/server/mail";

export const PLATFORMS = ["android", "ios"] as const;
export type Platform = (typeof PLATFORMS)[number];
const isPlatform = (value: string): value is Platform => (PLATFORMS as readonly string[]).includes(value);

const STORE_LABEL: Record<Platform, string> = { android: "Android", ios: "iPhone" };
const storesText = (platforms: Platform[]) => platforms.map((p) => STORE_LABEL[p]).join(" and ");

const NAME_MAX = 60;
const DAY_MS = 24 * 60 * 60_000;

// ── What is accepted ─────────────────────────────────────────────────────────

export const normalizeEmail = (value: unknown) => (typeof value === "string" ? value.trim().toLowerCase() : "");

/**
 * Deliberately loose: the confirmation email is the real check. It is strict about control characters (a line
 * break inside an address would reach a mail header), and about the length of the whole.
 */
export function emailProblem(email: string): string | null {
  if (!email) return "Enter your email address.";
  if (email.length > 254 || /[\u0000-\u001f\u007f]/.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "That does not look like an email address.";
  }
  return null;
}

/** A name as it is kept: one line, no control characters, at most 60 characters; null when nothing is left. */
export function displayName(value: unknown, max = NAME_MAX): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\p{Cc}/gu, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
  return cleaned ? cleaned.toWellFormed() : null;
}

// ── The two emails ───────────────────────────────────────────────────────────

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

function card(heading: string, paragraphs: string[], footer: string): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f2ff;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#15123f">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e3defa">
<p style="margin:0 0 20px;font-size:14px;font-weight:600;letter-spacing:.02em;color:#5b49b2">${escapeHtml(BRAND)}</p>
<h1 style="font-size:22px;line-height:1.25;margin:0 0 16px">${escapeHtml(heading)}</h1>
${body}
<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#6b668f">${escapeHtml(footer)}</p>
</div></body></html>`;
}

/**
 * "We got your early-access request": the answer to the visitor. It goes to whatever address was typed, so
 * it says only the site's words: no name, and nothing from the form but the store or stores asked for,
 * which come from a fixed list. It promises one thing, that they will be added shortly, and asks nothing of them.
 */
export function confirmationMail({ to, platforms }: { to: string; platforms: Platform[] }): Mail {
  const paragraphs = [
    "Hi,",
    `Thanks for asking for early access to ${BRAND} on ${storesText(platforms)}.`,
    "We have your request and will add you shortly. We will write to you again when your place is ready, so there is nothing else you need to do for now.",
  ];
  if (platforms.includes("android")) {
    paragraphs.push(
      "For Android we add the email address of the Google account you use on Google Play. If that is not this address, reply to this email and tell us which one to use.",
    );
  }
  paragraphs.push(`The ${BRAND} team`);
  const footer =
    `You received this because this address was entered in the early-access form on ${new URL(SITE_URL).host}. ` +
    `If that was not you, ignore this email, or reply with the word "remove" and we will take the address off the list. ` +
    `${BRAND} is made by ${OPERATOR_NAME}, ${OPERATOR_ADDRESS}.`;
  return {
    to,
    subject: `We got your early-access request for ${BRAND}`,
    text: `${paragraphs.join("\n\n")}\n\n${footer}`,
    html: card("We got your request", paragraphs, footer),
  };
}

/**
 * The heads-up for the team, and the only record of the request. Unlike the mail above it carries what
 * was typed (the address and the name) as plain lines of data; neither goes into the subject, and the
 * HTML escapes both.
 */
export function teamMail({
  to,
  email,
  name,
  platforms,
  isNew,
}: {
  to: string;
  email: string;
  name: string | null;
  platforms: Platform[];
  isNew: boolean;
}): Mail {
  const wants = storesText(platforms);
  const paragraphs = [
    isNew ? "Someone new asked for early access." : "Someone on the list asked for another store.",
    `Email: ${email}`,
    `Name: ${name ?? "(not given)"}`,
    `Wants: ${wants}`,
    `When (UTC): ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
    "Add the address to Google Play's testers (Android) or to TestFlight (iPhone), and it is done.",
  ];
  const footer = `Sent by the ${new URL(SITE_URL).host} website when someone uses the early-access form.`;
  return {
    to,
    subject: `Early-access request: ${wants}`,
    text: `${paragraphs.join("\n")}\n\n${footer}`,
    html: card("New early-access request", paragraphs, footer),
  };
}

// ── The request ──────────────────────────────────────────────────────────────

export type Result =
  | { status: 200; body: { ok: true; confirmation: boolean } }
  | { status: 400 | 429 | 502 | 503; body: { ok: false; error: { code: string; message: string } }; retryAfter?: number };

const done = (confirmation = true): Result => ({ status: 200, body: { ok: true, confirmation } });
const refuse = (status: 400 | 429 | 502 | 503, code: string, message: string, retryAfter?: number): Result => ({
  status,
  body: { ok: false, error: { code, message } },
  ...(retryAfter ? { retryAfter } : {}),
});

const byIp = createRateLimiter([
  { windowMs: 10 * 60_000, max: 5 },
  { windowMs: 60 * 60_000, max: 20 },
]);
const byAddress = createRateLimiter([{ windowMs: 60 * 60_000, max: 5 }]);
// The whole form, all callers together: well under what a hosting mailbox may send in an hour.
const overall = createRateLimiter([{ windowMs: 60 * 60_000, max: 100 }]);

/** Who has been seen: which stores they asked for, and when their confirmation went out (0 = never). */
const seen = new Map<string, { platforms: Platform[]; mailedAt: number }>();
/** Addresses being handled right now, so a double click is one request, not two mails. */
const inFlight = new Set<string>();
const SEEN_MAX = 5000;

function remember(email: string, platforms: Platform[], mailedAt: number) {
  seen.delete(email); // so the oldest entry is always the first one in the map
  seen.set(email, { platforms, mailedAt });
  if (seen.size > SEEN_MAX) {
    for (const key of seen.keys()) {
      seen.delete(key);
      if (seen.size <= SEEN_MAX * 0.8) break;
    }
  }
}

export async function signUp(input: unknown, ip: string): Promise<Result> {
  const body = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};

  // A field no person can see, so only a script fills it in. It is answered like a success, and nothing is kept.
  // Its name is one that a browser's or a password manager's autofill has no use for ("website" would be filled
  // in for a real person, and their request would be dropped without a word).
  if (typeof body.feedback_note === "string" && body.feedback_note.trim() !== "") return done();

  const email = normalizeEmail(body.email);
  const problem = emailProblem(email);
  if (problem) return refuse(400, "INVALID_EMAIL", problem);
  const platform = typeof body.platform === "string" ? body.platform.trim().toLowerCase() : "";
  if (!isPlatform(platform)) return refuse(400, "INVALID_PLATFORM", "Choose Google Play or the App Store.");
  const name = displayName(body.name);

  for (const [limit, key, message] of [
    [byIp, `ip:${ip}`, "Too many attempts. Please try again in a few minutes."],
    [byAddress, `email:${email}`, "Too many attempts. Please try again in a few minutes."],
    [overall, "all", "We are getting a lot of requests right now. Please try again in a little while."],
  ] as const) {
    const verdict = limit(key);
    if (!verdict.ok) return refuse(429, "RATE_LIMITED", message, verdict.retryAfter);
  }

  if (mailMode() === "off") {
    return refuse(503, "NOT_CONFIGURED", `Early access is not open from this page right now. Please write to ${CONTACT_EMAIL}.`);
  }

  const prior = seen.get(email);
  const newStore = !prior || !prior.platforms.includes(platform);
  const mailedRecently = !!prior && prior.mailedAt > 0 && Date.now() - prior.mailedAt < DAY_MS;
  // The team hears about a new address or a new store. The visitor is mailed once a day at most.
  const tellTeam = newStore;
  const mailVisitor = !mailedRecently;
  if ((!tellTeam && !mailVisitor) || inFlight.has(email)) return done();

  inFlight.add(email);
  try {
    const platforms = prior && newStore ? [...prior.platforms, platform] : (prior?.platforms ?? [platform]);

    if (tellTeam) {
      // The team's mail is the record of the request, so it goes first, and if it fails nothing is promised.
      const to = teamAddress() || (mailMode() === "log" ? "(team inbox)" : "");
      if (to) {
        try {
          await sendMail(teamMail({ to, email, name, platforms, isNew: !prior }));
        } catch (e) {
          console.error("[early-access] could not tell the team:", e instanceof Error ? e.message : e);
          if (e instanceof MailOffError) return refuse(503, "NOT_CONFIGURED", `Early access is not open from this page right now. Please write to ${CONTACT_EMAIL}.`);
          return refuse(502, "SEND_FAILED", `We could not save your request just now. Please try again in a minute, or write to ${CONTACT_EMAIL}.`);
        }
      }
    }

    let confirmation = true;
    let mailedAt = prior?.mailedAt ?? 0;
    if (mailVisitor) {
      try {
        await sendMail(confirmationMail({ to: email, platforms }));
        mailedAt = Date.now();
      } catch (e) {
        console.error("[early-access] could not send the confirmation:", e instanceof Error ? e.message : e);
        confirmation = false;
      }
    }
    remember(email, platforms, mailedAt);
    return done(confirmation);
  } finally {
    inFlight.delete(email);
  }
}
