// End-to-end test of the early-access form: the BUILT site (dist/server.js, from `npm run dist`) is started as a
// real server and sent real requests, and its mail goes to a small SMTP server in this file instead of to anyone.
//
//   npm run dist && npm run test:e2e
//
// Nothing here reaches the internet and no real credential is used: the mail "settings" below are made up, and
// the fake mail server accepts any login.

import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const TEAM = "team@influenza.test";
const FROM = "admin@influenza.test";

// ── A small SMTP server that keeps what it is sent ──────────────────────────

function startSink() {
  const messages = [];
  let refuse = false;
  const sockets = new Set();

  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => {});
    let mode = "command"; // "command" | "data" | "login-user" | "login-pass"
    let buffer = "";
    let current = { from: "", to: [], data: "" };
    const say = (line) => socket.write(`${line}\r\n`);
    say("220 sink ESMTP");

    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      for (;;) {
        if (mode === "data") {
          const end = buffer.indexOf("\r\n.\r\n");
          if (end === -1) return;
          current.data = buffer.slice(0, end);
          buffer = buffer.slice(end + 5);
          messages.push(current);
          current = { from: "", to: [], data: "" };
          mode = "command";
          say("250 queued");
          continue;
        }
        const eol = buffer.indexOf("\r\n");
        if (eol === -1) return;
        const line = buffer.slice(0, eol);
        buffer = buffer.slice(eol + 2);

        if (mode === "login-user") { mode = "login-pass"; say("334 UGFzc3dvcmQ6"); continue; }
        if (mode === "login-pass") { mode = "command"; say("235 ok"); continue; }

        const verb = line.split(" ")[0].toUpperCase();
        if (verb === "EHLO" || verb === "HELO") { socket.write("250-sink\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME\r\n"); }
        else if (verb === "AUTH") {
          if (/^AUTH LOGIN$/i.test(line)) { mode = "login-user"; say("334 VXNlcm5hbWU6"); } else say("235 ok");
        }
        else if (verb === "MAIL") { if (refuse) { say("554 refused"); } else { current.from = line; say("250 ok"); } }
        else if (verb === "RCPT") { current.to.push(line.replace(/^RCPT TO:\s*<?|>?\s*$/gi, "")); say("250 ok"); }
        else if (verb === "DATA") { mode = "data"; say("354 go"); }
        else if (verb === "RSET") { current = { from: "", to: [], data: "" }; say("250 ok"); }
        else if (verb === "QUIT") { say("221 bye"); socket.end(); }
        else say("250 ok");
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({
        port: server.address().port,
        messages,
        refuse: (on) => { refuse = on; },
        stop: () => new Promise((done) => { for (const s of sockets) s.destroy(); server.close(() => done()); }),
      });
    });
  });
}

// ── The built site, started as a process ────────────────────────────────────

const freePort = () =>
  new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });

async function startSite(env) {
  const port = await freePort();
  const child = spawn(process.execPath, ["server.js"], {
    cwd: dist,
    env: { ...process.env, NODE_ENV: "production", PORT: String(port), HOSTNAME: "127.0.0.1", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (c) => { log += c; });
  child.stderr.on("data", (c) => { log += c; });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i += 1) {
    try { const r = await fetch(`${base}/robots.txt`); if (r.ok) break; } catch { /* not up yet */ }
    if (child.exitCode !== null) throw new Error(`the site exited early:\n${log}`);
    await new Promise((r) => setTimeout(r, 100));
  }
  return { base, log: () => log, stop: () => new Promise((done) => { child.once("exit", done); child.kill(); }) };
}

let sink;
let site;
let bareSite;

before(async () => {
  assert.ok(existsSync(join(dist, "server.js")), "dist/server.js is missing: run `npm run dist` first");
  sink = await startSink();
  site = await startSite({
    SMTP_HOST: "127.0.0.1", SMTP_PORT: String(sink.port), SMTP_SECURE: "false",
    SMTP_USER: "test-user", SMTP_PASS: "test-pass-not-real", EMAIL_FROM: FROM, EARLY_ACCESS_NOTIFY_TO: TEAM,
  });
  // The same build with no mail settings at all, as a server whose .env was forgotten.
  bareSite = await startSite({ SMTP_HOST: "", SMTP_USER: "", SMTP_PASS: "", EMAIL_FROM: "", EARLY_ACCESS_NOTIFY_TO: "" });
});
after(async () => {
  await site?.stop();
  await bareSite?.stop();
  await sink?.stop();
});

// Every request comes from its own address (behind a proxy the site reads it from X-Forwarded-For).
let n = 0;
const from = () => `10.50.${Math.floor(++n / 250)}.${(n % 250) + 1}`;
const post = (body, { ip = from(), base = site.base, headers = {} } = {}) =>
  fetch(`${base}/api/early-access/`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }).then(async (res) => ({ status: res.status, body: await res.json().catch(() => null), headers: res.headers }));

const settle = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const mailTo = (address) => sink.messages.filter((m) => m.to.some((t) => t.includes(address)));
const waitForMail = async (address, count = 1) => {
  for (let i = 0; i < 80; i += 1) { if (mailTo(address).length >= count) return mailTo(address); await settle(50); }
  throw new Error(`no ${count} mail to ${address}; got ${sink.messages.length} in all`);
};
/** The readable text of a captured message: headers and quoted-printable are decoded far enough to search. */
const textOf = (m) => m.data.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

// ── The tests ───────────────────────────────────────────────────────────────

test("a request is answered ok, the team is told, and the visitor gets the confirmation that says they will be added shortly", async () => {
  const res = await post({ email: "  Ada@Visitor.Test ", platform: "android", name: "Ada" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true, confirmation: true });
  assert.equal(res.headers.get("cache-control"), "no-store");

  const [team] = await waitForMail(TEAM);
  const teamText = textOf(team);
  assert.match(teamText, /Subject: Early-access request: Android/);
  assert.match(teamText, /Email: ada@visitor\.test/);
  assert.match(teamText, /Name: Ada/);
  assert.match(teamText, /Wants: Android/);

  const [visitor] = await waitForMail("ada@visitor.test");
  const text = textOf(visitor);
  assert.match(text, /Subject: We got your early-access request for Influenza AI/);
  assert.match(text, /will add you shortly/);
  assert.match(text, /on Android\./);
  assert.match(text, /Google account/, "an Android request is told which address Google Play needs");
  assert.match(text, /QYVERO LLC/, "and who is writing");
  assert.match(visitor.from, new RegExp(FROM.replace(".", "\\.")));
});

test("an iPhone request is mailed as iPhone, without the Google Play note", async () => {
  assert.equal((await post({ email: "ios@visitor.test", platform: "ios" })).status, 200);
  const [visitor] = await waitForMail("ios@visitor.test");
  const text = textOf(visitor);
  assert.match(text, /on iPhone\./);
  assert.doesNotMatch(text, /Google account/);
});

test("the name is never in the mail to the visitor: a stranger cannot write a message that arrives from our address", async () => {
  const name = "Your account is locked. Call +1 555 0100 now https://evil.test/login";
  assert.equal((await post({ email: "victim@visitor.test", platform: "android", name })).status, 200);
  const [visitor] = await waitForMail("victim@visitor.test");
  assert.doesNotMatch(textOf(visitor), /evil\.test|Call \+1 555|locked/);
  // The team's note carries it, as data, and not in the subject.
  const note = mailTo(TEAM).map(textOf).find((t) => t.includes("victim@visitor.test"));
  assert.ok(note, "the team was told");
  assert.doesNotMatch(note.split("\n").find((l) => l.startsWith("Subject:")), /victim|locked/);
});

test("the same address is mailed once, however often the form is sent, and the answer is the same", async () => {
  const first = await post({ email: "twice@visitor.test", platform: "android" });
  await waitForMail("twice@visitor.test");
  const second = await post({ email: "TWICE@visitor.test", platform: "android" });
  assert.equal(second.status, 200);
  assert.deepEqual(second.body, first.body);
  await settle();
  assert.equal(mailTo("twice@visitor.test").length, 1, "one mail to the visitor");
  assert.equal(mailTo(TEAM).filter((m) => textOf(m).includes("twice@visitor.test")).length, 1, "one note to the team");
});

test("a second store is a new note for the team, but the visitor is not mailed again within a day", async () => {
  await post({ email: "both@visitor.test", platform: "android" });
  await waitForMail("both@visitor.test");
  assert.equal((await post({ email: "both@visitor.test", platform: "ios" })).status, 200);
  await settle();
  const notes = mailTo(TEAM).map(textOf).filter((t) => t.includes("both@visitor.test"));
  assert.equal(notes.length, 2);
  assert.match(notes[1], /another store/);
  assert.match(notes[1], /Wants: Android and iPhone/);
  assert.equal(mailTo("both@visitor.test").length, 1);
});

test("a double click is one request: five at the same moment make one note and one confirmation", async () => {
  const ip = from();
  const answers = await Promise.all(Array.from({ length: 5 }, () => post({ email: "race@visitor.test", platform: "android" }, { ip })));
  assert.ok(answers.every((a) => a.status === 200), answers.map((a) => a.status).join());
  await waitForMail("race@visitor.test");
  await settle();
  assert.equal(mailTo("race@visitor.test").length, 1);
  assert.equal(mailTo(TEAM).filter((m) => textOf(m).includes("race@visitor.test")).length, 1);
});

test("a script that fills the hidden field is told ok and nothing is sent", async () => {
  const res = await post({ email: "bot@visitor.test", platform: "android", feedback_note: "buy now" });
  assert.equal(res.status, 200);
  await settle();
  assert.equal(mailTo("bot@visitor.test").length, 0);
  assert.equal(mailTo(TEAM).filter((m) => textOf(m).includes("bot@visitor.test")).length, 0);
});

test("bad input is refused in words and sends nothing", async () => {
  const cases = [
    [{ email: "nope", platform: "android" }, 400, "INVALID_EMAIL"],
    [{ email: "", platform: "android" }, 400, "INVALID_EMAIL"],
    [{ email: ["a@b.co"], platform: "android" }, 400, "INVALID_EMAIL"],
    [{ email: "a@b.co\r\nBcc: someone@else.test", platform: "android" }, 400, "INVALID_EMAIL"],
    [{ platform: "android" }, 400, "INVALID_EMAIL"],
    [{ email: "a@b.co" }, 400, "INVALID_PLATFORM"],
    [{ email: "a@b.co", platform: "windows" }, 400, "INVALID_PLATFORM"],
    [[], 400, "INVALID_EMAIL"],
  ];
  const before = sink.messages.length;
  for (const [body, status, code] of cases) {
    const res = await post(body);
    assert.equal(res.status, status, JSON.stringify(body));
    assert.equal(res.body.error.code, code, JSON.stringify(body));
    assert.equal(res.body.ok, false);
    assert.ok(res.body.error.message.length > 0);
  }
  assert.equal((await post("{not json")).status, 400);
  assert.equal((await post("{not json")).body.error.code, "BAD_JSON");
  await settle();
  assert.equal(sink.messages.length, before, "nothing was sent");
});

test("only JSON is accepted, and a large body is refused before it is read", async () => {
  const plain = await post(JSON.stringify({ email: "t@visitor.test", platform: "android" }), { headers: { "content-type": "text/plain" } });
  assert.equal(plain.status, 415);
  const form = await post("email=t%40visitor.test&platform=android", { headers: { "content-type": "application/x-www-form-urlencoded" } });
  assert.equal(form.status, 415);
  const big = await post({ email: "big@visitor.test", platform: "android", pad: "x".repeat(20_000) });
  assert.equal(big.status, 413);
  assert.equal(big.body.error.code, "TOO_LARGE");
  assert.equal((await fetch(`${site.base}/api/early-access/`)).status, 405, "a GET is not the form");
});

test("a name is cut to 60 characters on one line", async () => {
  const name = `Ada\nLovelace ${"x".repeat(200)}`;
  assert.equal((await post({ email: "long@visitor.test", platform: "ios", name })).status, 200);
  const note = mailTo(TEAM).map(textOf).find((t) => t.includes("long@visitor.test"));
  // Lines in a mail end with CR LF; what follows "Name: " up to there is the name.
  const shown = note.split("\r\n").find((l) => l.startsWith("Name: ")).slice("Name: ".length);
  assert.ok(shown.length <= 60, `${shown.length} characters`);
  assert.match(shown, /^Ada Lovelace x+$/, "the line break in the name became a space, on one line");
});

test("one caller gets five requests in ten minutes; another caller is unaffected", async () => {
  const ip = "10.77.0.1";
  for (let i = 0; i < 5; i += 1) assert.equal((await post({ email: `ip${i}@limit.test`, platform: "android" }, { ip })).status, 200, `request ${i + 1}`);
  const refused = await post({ email: "ip5@limit.test", platform: "android" }, { ip });
  assert.equal(refused.status, 429);
  assert.equal(refused.body.error.code, "RATE_LIMITED");
  assert.ok(Number(refused.headers.get("retry-after")) > 0);
  assert.equal((await post({ email: "elsewhere@limit.test", platform: "android" }, { ip: "10.77.0.2" })).status, 200);
});

test("one address gets five requests an hour, from however many callers", async () => {
  const statuses = [];
  for (let i = 0; i < 7; i += 1) statuses.push((await post({ email: "popular@limit.test", platform: "android" }, { ip: `10.78.0.${i + 1}` })).status);
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429, 429]);
  await settle();
  assert.equal(mailTo("popular@limit.test").length, 1, "and its owner got one mail, not five");
});

test("when the mail server refuses, the visitor is told to try again and is promised nothing", async () => {
  sink.refuse(true);
  try {
    const before = mailTo("down@visitor.test").length;
    const res = await post({ email: "down@visitor.test", platform: "android" });
    assert.equal(res.status, 502);
    assert.equal(res.body.error.code, "SEND_FAILED");
    assert.match(res.body.error.message, /try again|write to admin@influenza\.app/i);
    assert.equal(mailTo("down@visitor.test").length, before, "no confirmation was promised or sent");
    assert.doesNotMatch(site.log(), /test-pass-not-real/, "the password is never logged");
  } finally {
    sink.refuse(false);
  }
  // And once the mail server is back, the same address goes through.
  assert.equal((await post({ email: "down@visitor.test", platform: "android" })).status, 200);
  await waitForMail("down@visitor.test");
});

test("a server with no mail settings says early access is closed here, instead of promising an email", async () => {
  const res = await post({ email: "nobody@visitor.test", platform: "android" }, { base: bareSite.base });
  assert.equal(res.status, 503);
  assert.equal(res.body.error.code, "NOT_CONFIGURED");
  assert.match(res.body.error.message, /admin@influenza\.app/);
});

test("the pages, the share image and the search files are served, with the safety headers", async () => {
  const home = await fetch(`${site.base}/`);
  assert.equal(home.status, 200);
  assert.equal(home.headers.get("x-content-type-options"), "nosniff");
  assert.equal(home.headers.get("x-frame-options"), "DENY");
  assert.equal(home.headers.get("x-powered-by"), null);
  const html = await home.text();
  assert.match(html, /<title>Influenza AI: create your own AI influencer<\/title>/);
  assert.match(html, /https:\/\/influenza\.app\/og\.png/);
  for (const page of ["privacy/", "terms/", "delete-account/", "support/"]) {
    const res = await fetch(`${site.base}/${page}`);
    assert.equal(res.status, 200, page);
  }
  const noSlash = await fetch(`${site.base}/privacy`, { redirect: "manual" });
  assert.equal(noSlash.status, 308);
  assert.match(noSlash.headers.get("location"), /\/privacy\/$/);
  const lost = await fetch(`${site.base}/no-such-page/`);
  assert.equal(lost.status, 404);
  assert.match(await lost.text(), /Page not found/, "an unknown address shows the site's own page");
  assert.equal((await fetch(`${site.base}/og.png`)).status, 200);
  assert.equal((await fetch(`${site.base}/img/hero-neon.webp`)).status, 200);
  const robots = await (await fetch(`${site.base}/robots.txt`)).text();
  assert.match(robots, /Sitemap: https:\/\/influenza\.app\/sitemap\.xml/);
  assert.match(await (await fetch(`${site.base}/sitemap.xml`)).text(), /https:\/\/influenza\.app\/privacy\//);
});

test("the whole form has a ceiling an hour, so it cannot use up the mailbox that real mail shares", async () => {
  // Last on purpose: the ceiling is for the whole server, and this test uses it up.
  let refused = null;
  let accepted = 0;
  for (let i = 0; i < 140 && !refused; i += 1) {
    const res = await post({ email: `flood${i}@flood.test`, platform: "android" });
    if (res.status === 200) accepted += 1;
    else refused = res;
  }
  assert.ok(refused, "at some point the form says later");
  assert.equal(refused.status, 429);
  assert.match(refused.body.error.message, /try again in a little while/i);
  assert.ok(accepted >= 30, `only ${accepted} got through before the ceiling`);
});
