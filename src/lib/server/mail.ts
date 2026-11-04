/**
 * Sending email, over SMTP.
 *
 * The website sends two kinds of mail, both for the early-access form (earlyAccess.ts): "we got your
 * request" to the person, and a heads-up to the team. It uses the same settings as the app's own server,
 * so the block from that server's `.env` can be pasted into this site's environment as it is:
 *
 *   SMTP_HOST   the mail server's host name
 *   SMTP_PORT   465 (TLS at once) or 587 (STARTTLS). Default 465.
 *   SMTP_USER   the full mailbox address
 *   SMTP_PASS   the mailbox password
 *   EMAIL_FROM  optional; the address mail is sent from. Default: SMTP_USER
 *   EMAIL_FROM_NAME  optional; the name shown with it. Default: the brand name
 *   SMTP_SECURE optional; "true" or "false". Default: true on port 465, false otherwise
 *   EARLY_ACCESS_NOTIFY_TO  optional; who hears about each request. Default: EMAIL_FROM. "none" = nobody
 *   EMAIL_TRANSPORT  optional; "log" writes each mail to the server's log instead of sending it
 *
 * Secrets belong in the host's environment (or a `.env` file next to server.js), never in the code. In a
 * `.env` file put the password in double quotes: a `#` in an unquoted value starts a comment, and the
 * rest of the password would be lost.
 *
 * With nothing set, outside production the mail is written to the log, so the form can be tried locally.
 * In production missing settings are an error, never a silent skip: the form says it is unavailable
 * instead of promising an email that will not come.
 */

import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { BRAND } from "@/lib/site";

export type Mail = { to: string; subject: string; text: string; html: string };

type Settings = { host: string; port: number; secure: boolean; user: string; pass: string; from: string; fromName: string };

const read = (name: string) => (process.env[name] ?? "").trim();

/** The SMTP settings from the environment, or null while any of host, user and password is missing. */
export function smtpSettings(): Settings | null {
  const host = read("SMTP_HOST");
  const user = read("SMTP_USER");
  const pass = process.env.SMTP_PASS ?? ""; // not trimmed: a password is exactly what was typed
  if (!host || !user || !pass) return null;
  const port = Number(read("SMTP_PORT") || 465);
  const secureSetting = read("SMTP_SECURE");
  return {
    host,
    port,
    secure: secureSetting ? secureSetting === "true" : port === 465,
    user,
    pass,
    from: read("EMAIL_FROM") || user,
    fromName: read("EMAIL_FROM_NAME") || BRAND,
  };
}

/**
 * "smtp": really sent. "log": written to the server log (asked for, or no settings outside production).
 * "off": production without settings; nothing can be sent.
 */
export function mailMode(): "smtp" | "log" | "off" {
  if (read("EMAIL_TRANSPORT") === "log") return "log";
  if (smtpSettings()) return "smtp";
  return process.env.NODE_ENV === "production" ? "off" : "log";
}

/** Who is told about each early-access request; "" when nobody is. */
export function teamAddress(): string {
  const configured = read("EARLY_ACCESS_NOTIFY_TO");
  if (configured.toLowerCase() === "none") return "";
  return configured || smtpSettings()?.from || "";
}

let cached: { key: string; transport: Transporter } | null = null;

/**
 * One pooled connection, made on first use, every timeout bounded: a mail server that accepts a
 * connection and then goes quiet must not hold a request open.
 */
function transporter(s: Settings): Transporter {
  const key = [s.host, s.port, s.secure, s.user, s.pass].join("|");
  if (!cached || cached.key !== key) {
    cached = {
      key,
      transport: nodemailer.createTransport({
        host: s.host,
        port: s.port,
        secure: s.secure,
        auth: { user: s.user, pass: s.pass },
        pool: true,
        maxConnections: 1,
        maxMessages: 20,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      }),
    };
  }
  return cached.transport;
}

export class MailOffError extends Error {
  constructor() {
    super("SMTP_HOST, SMTP_USER and SMTP_PASS must be set on the server.");
    this.name = "MailOffError";
  }
}

export async function sendMail(mail: Mail): Promise<void> {
  const mode = mailMode();
  if (mode === "off") throw new MailOffError();
  if (mode === "log") {
    console.log(`[mail] logging instead of sending.\n  to: ${mail.to}\n  subject: ${mail.subject}\n\n${mail.text}\n`);
    return;
  }
  const s = smtpSettings()!;
  try {
    await transporter(s).sendMail({
      from: { name: s.fromName, address: s.from },
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
  } catch (e) {
    // Never pass the credentials on: this message reaches the server log, and a stack from an
    // authentication failure is a common place for one to surface. `code` and `response` are the useful parts.
    const err = e as { code?: string; response?: string; message?: string };
    const detail = [err.code, err.response || err.message].filter(Boolean).join(" — ");
    throw new Error(`The mail server refused the email: ${detail.slice(0, 300)}`);
  }
}
