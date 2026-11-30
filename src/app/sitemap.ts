import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: siteConfig.url,
      lastModified: "2026-12-01T00:00:00.000Z",
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
