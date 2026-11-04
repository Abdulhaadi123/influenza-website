import type { NextRequest } from "next/server";
import { signUp } from "@/lib/server/earlyAccess";

// Sends mail over SMTP, so it needs the Node runtime, and every request is its own.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The form sends a few hundred bytes. Anything near this is not the form. */
const MAX_BODY_BYTES = 8 * 1024;

const headers = { "Cache-Control": "no-store" };

const reply = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...headers, ...extra } });

const problem = (status: number, code: string, message: string) => reply(status, { ok: false, error: { code, message } });

/** Read the body, but never more than `max` bytes of it: a caller cannot make the server hold a large one. */
async function readLimited(request: Request, max: number): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > max) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Buffer[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Where the caller is, as far as the proxy in front of the site says. */
function callerIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: NextRequest) {
  // A page on another site can send a form with a text body without asking permission, but it cannot send
  // this content type that way. Requiring it keeps the form from being used by other sites' visitors.
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return problem(415, "UNSUPPORTED_MEDIA_TYPE", "Send the request as JSON.");
  }

  const raw = await readLimited(request, MAX_BODY_BYTES);
  if (raw === null) return problem(413, "TOO_LARGE", "The request is too large.");

  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return problem(400, "BAD_JSON", "The request is not valid JSON.");
  }

  try {
    const result = await signUp(input, callerIp(request));
    return reply(
      result.status,
      result.body,
      "retryAfter" in result && result.retryAfter ? { "Retry-After": String(result.retryAfter) } : {},
    );
  } catch (e) {
    // Anything not planned for: the log gets the reason, the visitor a sentence.
    console.error("[early-access] unexpected:", e instanceof Error ? e.message : e);
    return problem(500, "SERVER_ERROR", "Something went wrong on our side. Please try again in a moment.");
  }
}
