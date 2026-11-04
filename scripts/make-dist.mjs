// Runs after `next build` (npm run dist): gathers everything the site needs to run into dist/, a folder that
// can be copied to a server as it is.
//
//   dist/server.js       the server (`node server.js`); Next traced and copied only what it uses
//   dist/.next/static    the site's scripts and styles
//   dist/public          the pictures and icons
//   dist/.env.example    the settings the early-access form needs (copy to .env, fill in)
//   dist/README.txt      how to run it
//
// Next leaves .next/static and public out of .next/standalone on purpose, so they are copied here.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const standalone = join(root, ".next", "standalone");
const dist = join(root, "dist");

if (!existsSync(join(standalone, "server.js"))) {
  console.error("No .next/standalone/server.js. Run `npm run build` first (and check next.config.ts says output: \"standalone\").");
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
cpSync(standalone, dist, { recursive: true });
mkdirSync(join(dist, ".next"), { recursive: true });
cpSync(join(root, ".next", "static"), join(dist, ".next", "static"), { recursive: true });
cpSync(join(root, "public"), join(dist, "public"), { recursive: true });

// A copy of a local .env must never travel with the build.
for (const secret of [".env", ".env.local", ".env.production", ".env.development"]) rmSync(join(dist, secret), { force: true });

writeFileSync(join(dist, ".env.example"), readFileSync(join(root, "scripts", "dist.env.example"), "utf8"));
writeFileSync(join(dist, "README.txt"), readFileSync(join(root, "scripts", "dist.README.txt"), "utf8"));

console.log(`dist/ is ready: ${dist}\nStart it with:  cd dist && node --env-file=.env server.js`);
