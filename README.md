# AI Meta Cleaner — by DevMinds

A 100% client-side privacy utility for inspecting and stripping AI-generation provenance tags and hidden metadata from images directly inside your browser.

## Privacy Guarantee

- **Zero uploads**: All binary parsing, metadata inspection, lossless container stripping, canvas re-encoding, and ZIP packaging run locally on your device.
- **No metadata telemetry**: Optional GA4 integration (disabled unless `NEXT_PUBLIC_GA_ID` is configured) records only anonymous event counts (`files_added`, `clean_completed`) — never filenames, image dimensions, or metadata contents.

## Architecture

```text
+-------------------------------------------------------------------+
| Browser UI (Next.js App Router · React · Motion · Tailwind v4)    |
|  - DropZone (drag/drop, file picker, clipboard paste)             |
|  - OptionsToolbar (Keep ICC, Re-encode fallback, ZIP via JSZip)   |
|  - MetadataInspector Sheet (Before/After grouped tags, AI signals)|
|  - I18nProvider (EN LTR / Dari fa-AF RTL) + ThemeProvider         |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
| useMetadataProcessor Hook                                         |
|  - Dedicated Web Worker (src/workers/metadata.worker.ts)          |
|  - Automatic main-thread fallback if Worker/OffscreenCanvas N/A   |
+----------------+----------------------------------+---------------+
                 |                                  |
                 v                                  v
+----------------------------------+  +-----------------------------+
| Metadata Engine (src/lib/metadata) | | Re-encode Strategy          |
|  - JPEG / PNG / WebP lossless    | | (src/lib/reencode.ts)       |
|  - AVIF / HEIC inspection        | |  - createImageBitmap        |
|  - EXIF, XMP, IPTC, C2PA, SD/Comfy| |  - OffscreenCanvas / Canvas |
+----------------------------------+  +-----------------------------+
```

## Supported Formats

| Format | Processing Mode | What Is Removed | Notes |
| --- | --- | --- | --- |
| **JPEG** | Lossless byte-level strip | EXIF (APP1), XMP & Extended XMP, IPTC (APP13), C2PA / JUMBF (APP11), COM comments, unknown APPn | Preserves JFIF/Adobe markers and optional ICC profile |
| **PNG** | Lossless chunk-level strip | `tEXt` / `zTXt` / `iTXt` (Stable Diffusion parameters, ComfyUI JSON, XMP), `eXIf`, `C2PA` / `caBX`, non-essential chunks | Preserves `IHDR`, `PLTE`, `tRNS`, `IDAT`, `IEND`, and optional `iCCP` |
| **WebP** | Lossless RIFF chunk strip | `EXIF`, `XMP`, `C2PA` chunks; updates `VP8X` flags | Preserves animation, alpha, bitstream, and optional `ICCP` |
| **AVIF** | Inspect + Re-encode fallback | Inspects EXIF, XMP, C2PA/JUMBF boxes; re-encode outputs lossless PNG | Clearly labeled as re-encoded |
| **HEIC** | Inspect + Re-encode fallback | Inspects EXIF, XMP, C2PA/JUMBF boxes; re-encode outputs lossless PNG | Browser HEIC decoding depends on OS/browser codec support |

## Known Limitations & Responsible Use

- **Invisible pixel watermarks cannot be removed**: Watermarks embedded directly into pixel values (such as Google SynthID, Meta Video Seal, or Digimarc) survive metadata stripping and re-encoding. AI detectors may still classify the image.
- **Ethical use**: Do not use this tool to misrepresent AI-generated media as authentic photography, evade platform disclosure policies, or violate laws or terms of service. Use it for legitimate privacy hygiene (removing prompts, workflows, GPS coordinates, and device metadata before sharing).

## Scripts

```bash
npm run dev        # Start local Next.js dev server
npm run lint       # Run ESLint
npm run typecheck  # Run TypeScript type checking (tsc --noEmit)
npm test           # Run Vitest unit tests
npm run build      # Production build
npm run start      # Serve production build
```

## Environment Variables

Copy `.env.example` to `.env.local` and configure as needed (all integrations are optional and env-gated):

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical base URL (defaults to `https://ai-meta-cleaner.devminds.net`) |
| `NEXT_PUBLIC_GA_ID` | Optional Google Analytics 4 measurement ID (`G-...`) |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Optional Google reCAPTCHA Enterprise site key for the feedback dialog & assessment |
| `RECAPTCHA_PROJECT_ID` | Optional Google Cloud project ID for reCAPTCHA Enterprise assessments (required in production for feedback) |
| `RECAPTCHA_ENTERPRISE_API_KEY` | Optional Google reCAPTCHA Enterprise API key for `/api/feedback` (required in production for feedback) |
| `RECAPTCHA_MIN_SCORE` | Optional minimum reCAPTCHA Enterprise risk score threshold (`0`–`1`, defaults to `0.5`) |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Optional Google Search Console verification token |
