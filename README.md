# Influenza AI website

The marketing site for the Influenza AI app (Android, package `com.aiinfluencer.app`), at
**https://influenza.app**. Next.js 15 + Tailwind CSS 4 + GSAP (ScrollTrigger) + Lenis smooth
scrolling.

It is a Node.js app, not a folder of plain files: the **early-access form** (the Google Play and
App Store buttons) sends email from the server. Everything else on it is a showcase: no sign-in,
no calls to the app's backend, no database, no cookies, no analytics.

## Run it

```bash
npm install
npm run dev -- -p 3107     # http://localhost:3107
```

Don't run `npm run build` while the dev server is running: both use `.next/`, and the dev
server starts answering "Internal Server Error". Stop it first.

With no mail settings, outside production, the form's emails are **written to the terminal**
instead of sent, so you can try it locally and read what would have gone out.

## Build the folder to deploy (`dist/`)

```bash
npm run dist           # builds, then gathers everything into dist/
```

`dist/` is the whole site: `server.js`, the scripts and styles, the pictures, a `.env.example` and a
`README.txt` that says how to put it on a server. Copy it to a server that has Node.js 20+, fill in
`.env`, and run `node --env-file=.env server.js`. (`npm run dist` leaves `dist/` out of git.)

The folder is built on this machine; it contains no compiled parts, only JavaScript, so it runs on
Linux, Windows or macOS alike.

### Or on Vercel

Vercel runs the same code with no `dist/`: import the GitHub repo
`Abdulhaadi123/influenza-website`, add the variables below under **Settings → Environment
Variables**, and add `influenza.app` under **Domains**. Every push to `main` then redeploys it.

## The early-access form

Any "Get early access" button, and the **Google Play** and **App Store** buttons, open one dialog
(`src/components/EarlyAccess.tsx`). It asks for the store, an email address and, optionally, a name,
and posts to this site's own route, `src/app/api/early-access/route.ts`
(logic in `src/lib/server/earlyAccess.ts`). The server then

1. emails the **team** ("Early-access request: Android" with the address, the name and the store) —
   that email is the record: there is no database;
2. emails the **visitor** "We got your early-access request": they will be added shortly, nothing
   else for them to do. It never contains the name that was typed (anyone can type anyone's
   address, so the mail says only our own words), and one address is mailed at most once a day.

Someone then adds the address to Google Play's testers (Testing → Closed testing → Testers) or to
TestFlight. When `PLAY_STORE_URL` / `APP_STORE_URL` in `src/lib/site.ts` are set, the two buttons
become plain links to the store and stop opening the form.

Both stores are treated alike everywhere: the same two buttons, the same fields and words, an equal share
of the page. Only the hint under the email field differs (a Google account for Android, an invitation for
iPhone), because the two lists really are filled in differently. The buttons carry a plain phone icon,
not the stores' own badges: Apple's and Google's badge rules are strict, so switch to the official
badges (artwork from each store's marketing-resources page) when the listings go live. The word "Android"
and "iPhone" appear in the form, so the footer carries both companies' trademark notices.

How the dialog behaves: its header and footer stay put and only the middle scrolls, with a slim scroll
bar inside the card; on a phone it is a sheet from the bottom edge. Escape, the backdrop and the close
button all close it; Tab stays inside it; a link to `#early-access` opens it. A second click while a
request is in flight is ignored.

### Settings (environment variables)

The same names as the app's own server uses, so that block can be pasted in. Never in the code:
set them in the host's control panel, in Vercel, or in a `.env` file next to `server.js`
(`dist/.env.example`).

| Variable | |
|---|---|
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | the mailbox. All three, or production refuses to take sign-ups (the form says so, it never promises a mail that will not come) |
| `SMTP_PORT` | `465` (TLS at once, the default) or `587` (STARTTLS) |
| `EMAIL_FROM`, `EMAIL_FROM_NAME` | optional: the sender; defaults to `SMTP_USER` and "Influenza AI" |
| `EARLY_ACCESS_NOTIFY_TO` | optional: who gets the team's note; defaults to `EMAIL_FROM`; `none` = nobody |
| `EMAIL_TRANSPORT=log` | optional: write the mail to the log instead of sending it |

In a `.env` file put the password in **double quotes**: a `#` in an unquoted value starts a
comment and the rest of the password is lost.

### What keeps it from being abused

A hidden field that only scripts fill in; JSON only (a page on another site cannot send that without
asking permission); an 8 KB body limit; five requests per ten minutes (twenty an hour) per visitor,
five an hour per address, and a hundred an hour for the whole form, so it cannot use up the sending
limit of the mailbox that real mail shares. Those counts, and who was mailed when, live in the
server's memory: a restart forgets them (so an address could be mailed again after one), and on
Vercel each copy of the function counts for itself.

### Test it

```bash
npm run dist && npm run test:e2e
```

Starts the built `dist/server.js` and a fake mail server, and sends the form real requests: the two
emails and what is in them, the name kept out of the visitor's mail, the once-a-day rule, double
clicks, bad input, the limits, the mail server refusing, a server with no settings, the pages and the
search files. Nothing leaves the machine.

The run leaves Next's cache of the pages it served in `dist/.next/server/route-cache`. Before zipping
`dist/` to send it, run `node scripts/make-dist.mjs` again (it rebuilds `dist/` from the last build,
no new build needed), or zip first and test afterwards.

## What is on the page

| Section | File |
|---|---|
| Hero: the influencer, orbs, status chips | `src/components/sections/Hero.tsx` |
| Moving strip: Create, Promote, Move, Share | `Marquee.tsx` |
| Create Influencer (typing prompt, reveal, features to match) | `Create.tsx` |
| Same influencer, any look (3D card fan) | `Looks.tsx` |
| Product Videos (a clip that plays with the scroll) | `Promote.tsx` |
| Motion Copy (dancing figure, pose tracking) | `Motion.tsx` |
| Inside the app (real screens, sideways scroll) | `InsideApp.tsx` |
| Statement, Made for, How it works, Credit packs, Privacy, Questions, the closing "Be first in line" panel, Footer | `BrandPage.tsx` (their styles are the last block of `globals.css`) |

Words, prices and links that may change live in `src/lib/site.ts`. The Credit packs cards are drawn
from the `PACKS` there: one orb per smallest-pack of credits, and the saving worked out against the
dearest rate, so a new price or size changes the cards with no other edit (the layout is made for
three packs).

Every pressable thing shows the hand cursor: Tailwind 4 leaves a `<button>` with the arrow, so
`globals.css` has one base rule for buttons, summaries and radio labels. A new clickable element
that is not one of those needs `cursor: pointer` of its own.

## Business details

All in `src/lib/site.ts`:

| Setting | Value |
|---|---|
| `OPERATOR_NAME` | QYVERO LLC (the copyright line, the emails and every legal page) |
| `OPERATOR_ENTITY_ID` | 0451539778 (Privacy Policy, "Who we are") |
| `OPERATOR_ADDRESS` | 412 E Washington Ave, Unit #1158, Washington, NJ 07882, United States |
| `GOVERNING_LAW` | the State of New Jersey, United States (Terms, "Law that applies") |
| `CONTACT_EMAIL` | admin@influenza.app: the contact on every page, the mailbox the form sends from and, by default, tells |
| `SITE_URL` | https://influenza.app |
| `PLAY_STORE_URL`, `APP_STORE_URL` | empty on purpose while the app is in testing: the buttons open the early-access form. Once a listing is public, set them (Play: `https://play.google.com/store/apps/details?id=com.aiinfluencer.app`). |

`npm run build` warns if the name, address, governing law or email is empty or an example
(`scripts/check-legal.mjs`). `BACKUP_RETENTION_DAYS` must also be true (next section).

## Legal pages (what Google Play asks for)

| URL | What it is | Where Play Console uses it |
|---|---|---|
| `/privacy/` | Privacy Policy | Store listing → Privacy policy; App content → Data safety |
| `/terms/` | Terms of Use | Link it in the store listing description and from the app |
| `/delete-account/` | How to delete an account and what is removed | App content → Data safety → Data deletion |
| `/support/` | Help: sign-in, credits, reports, refunds | Store listing → Contact details (website) |

Source: `src/app/<page>/page.tsx`, framed by `src/components/legal/LegalPage.tsx` and
`legal.css`. The text is written from what the app, the website and the servers do; when any of
them changes (a new service that receives data, a new kind of data kept, a different retention
time), change the page and `LEGAL_UPDATED` in `src/lib/site.ts`. Three promises need something done:

- database backups must expire after `BACKUP_RETENTION_DAYS` (an S3 lifecycle rule on `backups/`,
  see the backend README);
- a deletion asked for by email is done by an admin within `DELETION_REPLY_DAYS` (admin panel →
  Accounts → delete);
- the early-access list is kept in the team mailbox until someone asks to be removed (delete their
  emails and tell them within `DELETION_REPLY_DAYS`), and is deleted when the list is closed.

The pages need a public HTTPS address before Play will accept them. Play Console wants the exact
URLs, for example `https://influenza.app/privacy/` (without the final slash the site redirects
there). Have a lawyer read them before launch: they are written from the code, not from legal
advice.

`PLAY_CONSOLE_ANSWERS.md` (not published) lists what to enter in the Console's own forms.

## Images (`public/img/`)

- `look-neon.webp`, `look-beige.webp`, `look-white.webp`, `hero-neon.webp`, `product-bag.webp`,
  `orb-*.webp`: from the app's own Figma design ("Influenza App"). A designer's monogram on the
  black handbag was painted out (it resembled a real fashion brand's logo). Confirm the
  designer's images may be used publicly.
- `look-lounge.webp` (the "Deep plum" look): generated on 2026-11-05 with Figma's image generator
  (model gpt-image-2.5-flare) to replace an earlier cream-suit photo. The original PNG and the
  prompt are in `../influenza-site-assets/work/look-lounge.original.png` and `look-lounge.prompt.txt`.
  Replacing a look under a new file name also keeps browsers and any CDN in front of the site
  from showing the old picture.
- `look-*-sm.webp`: 320 px wide copies of the four looks, for the places that show them tiny (the
  marquee's circles, the hero chip, the reference-photo thumbnail). They are generated: after
  replacing a `look-*.webp`, run `node scripts/make-thumbs.mjs` (it does not delete the copy of
  a look you have removed).
- `app-profile/videos/motion/gallery.webp`: real app screenshots (influencer "Nova Prime").
- `app-home.webp`, `app-create.webp`: the design's frames; the "Pro" badge was removed from
  Home because the app has no Pro tier.
- `public/og.png` (the picture shown when the link is shared) and `src/app/apple-icon.png` are made
  from the same artwork and the logo.

The sources and working files are in `../influenza-site-assets/`.
