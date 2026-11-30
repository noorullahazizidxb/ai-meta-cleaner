const DEFAULT_SITE_URL = "https://ai-meta-cleaner.devminds.net";

function resolveSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  return raw.replace(/\/+$/, "");
}

export const siteConfig = {
  name: "AI Meta Cleaner",
  brand: "DevMinds",
  description:
    "100% client-side AI metadata inspector & remover by DevMinds. Inspect and strip EXIF, XMP, IPTC DigitalSourceType, C2PA Content Credentials, and Stable Diffusion/ComfyUI prompts without uploading a single byte.",
  url: resolveSiteUrl(),
  links: {
    devminds: "https://devminds.net",
    noor: "https://noor.devminds.net",
  },
  keywords: [
    "AI metadata remover",
    "strip EXIF metadata",
    "remove C2PA",
    "IPTC DigitalSourceType",
    "Stable Diffusion PNG info remover",
    "ComfyUI workflow cleaner",
    "client-side image metadata cleaner",
    "privacy photo metadata stripper",
    "DevMinds",
  ],
} as const;
