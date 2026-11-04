import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = {
  title: "Page not found | Influenza AI",
  robots: { index: false },
};

/** What an address that leads nowhere shows: the site's own page, not the framework's. */
export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center px-5 py-16 text-center">
      <div>
        <Link href="/" aria-label="Influenza AI, home" className="inline-block">
          <Logo />
        </Link>
        <h1 className="mt-10 text-[clamp(3rem,12vw,6rem)] font-semibold leading-[0.95] tracking-[-0.05em]">Page not found</h1>
        <p className="mx-auto mt-5 max-w-[34ch] text-lg leading-relaxed text-dim">That address does not lead anywhere on this site.</p>
        <Link href="/" className="btn-primary mt-9">
          Back to the home page
        </Link>
      </div>
    </main>
  );
}
