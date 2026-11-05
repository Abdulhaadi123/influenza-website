import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // `npm run build` writes .next/standalone: a server that needs nothing installed, run with `node server.js`.
  // `npm run dist` copies it, with its static files, into dist/ (scripts/make-dist.mjs). The early-access form
  // (app/api/early-access) sends mail from the server, so the site is a Node app now, not a folder of plain files.
  // Vercel ignores this setting and builds the same code its own way.
  output: "standalone",
  // Where the traced files are measured from. Without it Next guesses from the nearest lockfile it can find,
  // and a stray one in a parent folder moves server.js into a subfolder of the output.
  outputFileTracingRoot: path.join(__dirname),
  // /privacy/ is the address Play Console is given, and the one the site links to.
  trailingSlash: true,
  // Every picture is a ready-sized file in public/img served as it is; nothing uses next/image. Without this
  // Next copies its image optimiser, sharp, and a 60 MB machine-specific binary for it, into the output.
  images: { unoptimized: true },
  // Do not turn on `experimental.inlineCss`: it puts the stylesheet into the page, where the font's relative
  // url(../media/…) then resolves against the page's address (/media/…, a 404) and the site loses its typeface.
  // Left out of the output: sharp and its binary (above), and typescript, which is traced in only because this
  // config is a .ts file and which the running server never needs. What remains is plain JavaScript, so the
  // folder runs on Linux, Windows and macOS alike.
  outputFileTracingExcludes: { "*": ["node_modules/sharp/**", "node_modules/@img/**", "node_modules/typescript/**"] },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // HTTPS only, for a year. Browsers ignore it over plain http, so it does no harm on localhost.
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
      {
        // The pictures keep their names when they are replaced, so a day, not a year.
        source: "/img/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
