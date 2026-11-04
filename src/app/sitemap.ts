import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// The pages a visitor can open. Addresses end in a slash, as the site serves them.
const PAGES = ["", "privacy/", "terms/", "delete-account/", "support/"];

export default function sitemap(): MetadataRoute.Sitemap {
  const built = new Date();
  return PAGES.map((page) => ({
    url: `${SITE_URL}/${page}`,
    lastModified: built,
    changeFrequency: page ? "yearly" : "monthly",
    priority: page ? 0.4 : 1,
  }));
}
