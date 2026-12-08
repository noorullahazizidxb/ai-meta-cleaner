import type { Dictionary } from "../types";

export const en = {
  meta: {
    brandName: "DevMinds",
    appName: "AI Meta Cleaner",
    tagline: "Private client-side AI metadata inspector & remover",
  },
  nav: {
    skipToContent: "Skip to main content",
    languageLabel: "دری",
    switchLanguage: "Switch language to Dari",
    themeLabel: "Theme",
    toggleTheme: "Toggle light or dark appearance",
    themeLight: "Light mode",
    themeDark: "Dark mode",
    feedbackButton: "Feedback",
  },
  hero: {
    privacyBadge: "Processed on your device — nothing is uploaded",
    title: "Strip AI & hidden image metadata.",
    titleHighlight: "AI & hidden",
    subtitle:
      "Inspect and remove EXIF, XMP, IPTC DigitalSourceType, C2PA Content Credentials, and Stable Diffusion or ComfyUI prompt chunks — 100% locally in your browser.",
  },
  dropzone: {
    title: "Drop images here to inspect & clean",
    subtitle: "Or paste from clipboard (Ctrl/Cmd + V) — batch processing supported",
    browseButton: "Choose Images",
    pasteHint: "Paste image",
    formatsHint: "JPEG, PNG, WebP, AVIF, HEIC",
    activeDrag: "Release to inspect metadata locally",
    ariaLabel:
      "Drop images here, press Enter or Space to select files, or paste from clipboard",
    unsupportedDropped: "Skipped unsupported file(s). Please drop JPEG, PNG, WebP, AVIF, or HEIC images.",
  },
  options: {
    keepIccLabel: "Keep color profile (ICC)",
    keepIccDescription:
      "Preserve embedded display color profiles so colors stay accurate.",
    reencodeLabel: "Re-encode fallback",
    reencodeDescription:
      "Re-render pixels via canvas when lossless stripping is unsupported (AVIF/HEIC) or when you want a clean pixel export.",
  },
  actions: {
    cleanAll: "Clean all",
    cleaning: "Cleaning…",
    downloadAllZip: "Download ZIP",
    clearList: "Clear list",
    inspect: "Inspect",
    cleanOne: "Clean",
    downloadOne: "Download",
    removeOne: "Remove",
  },
  fileCard: {
    statusInspecting: "Inspecting…",
    statusReady: "Ready",
    statusCleaning: "Cleaning…",
    statusCleaned: "Cleaned",
    statusError: "Error",
    aiSignalsFound: "{count} AI signals",
    aiSignalSingle: "1 AI signal",
    noAiSignals: "No AI markers",
    cleanBadge: "Clean",
    metadataBytesLabel: "Metadata",
    reencodedNotice: "re-encoded (pixels re-compressed)",
    heicDecodeUnsupported:
      "This browser cannot decode HEIC images for re-encoding. Try Safari, macOS/iOS, or convert to JPEG/PNG first.",
    unknownFormatError: "Unrecognized or unsupported image format.",
    corruptImageError: "Image file appears corrupt or truncated.",
    needsReencodeHint:
      "Lossless metadata stripping is not supported for this container. Enable “Re-encode fallback” to export a clean copy.",
  },
  inspector: {
    title: "Metadata Inspector",
    subtitle: "Detailed container tags and detected AI provenance signals",
    beforeTab: "Before",
    afterTab: "After",
    aiReasonPrefix: "Signal:",
    aiSignalTag: "AI Signal",
    keptTag: "Kept",
    noMetadataBefore: "No readable metadata chunks were found in this file.",
    noMetadataAfter: "No metadata remains.",
    reencodedAfterNote:
      "Image was re-encoded via canvas; all container metadata was removed.",
    expandValue: "Show full",
    collapseValue: "Show less",
    copyValue: "Copy",
    copied: "Copied",
    close: "Close inspector",
    kinds: {
      exif: "EXIF",
      xmp: "XMP",
      iptc: "IPTC",
      c2pa: "C2PA / Content Credentials",
      icc: "ICC Color Profile",
      text: "PNG Text Chunks",
      comment: "Comments",
      other: "Other Segments",
    },
  },
  disclosure: {
    title: "Important Limitations & Responsible Use",
    watermarkTitle: "Invisible pixel watermarks cannot be stripped",
    watermarkBody:
      "Invisible watermarks (e.g. Google SynthID, Meta Video Seal, Digimarc) are embedded in the pixels and cannot be removed by metadata stripping. AI detectors may still identify the image.",
    ethicsTitle: "Ethical-use note",
    ethicsBody:
      "Use responsibly. Don't use this to misrepresent AI-generated images as authentic, evade platform disclosure rules, or violate laws/terms. Great for privacy: removing prompts, workflows, GPS and device info before sharing.",
  },
  formatsSection: {
    title: "Supported Formats",
    subtitle:
      "Lossless byte-level stripping for JPEG, PNG, and WebP; inspection and clean pixel re-encoding for AVIF and HEIC.",
    columns: {
      format: "Format",
      mode: "Processing Mode",
      removes: "What Is Removed",
      notes: "Notes",
    },
    rows: [
      {
        format: "JPEG",
        mode: "Lossless strip (no re-compression)",
        removes:
          "EXIF (APP1), XMP & Extended XMP, IPTC (APP13), C2PA / JUMBF (APP11), COM comments, unknown APPn segments",
        notes: "Preserves JFIF/Adobe color markers and optional ICC profile.",
      },
      {
        format: "PNG",
        mode: "Lossless strip (no re-compression)",
        removes:
          "tEXt / zTXt / iTXt (SD parameters, ComfyUI JSON, XMP), eXIf, C2PA / caBX, pHYs/tIME if non-essential",
        notes: "Preserves IHDR, PLTE, tRNS, IDAT, IEND, and optional iCCP.",
      },
      {
        format: "WebP",
        mode: "Lossless strip (RIFF chunk edit)",
        removes: "EXIF, XMP, and C2PA chunks; updates VP8X flags cleanly",
        notes: "Preserves animation, alpha, bitstream, and optional ICCP.",
      },
      {
        format: "AVIF",
        mode: "Inspect + Re-encode fallback",
        removes:
          "Inspects EXIF, XMP, C2PA/JUMBF boxes; re-encode outputs clean lossless PNG",
        notes: "ISO-BMFF lossless stripping is not performed in-place.",
      },
      {
        format: "HEIC",
        mode: "Inspect + Re-encode fallback",
        removes:
          "Inspects EXIF, XMP, C2PA/JUMBF boxes; re-encode outputs clean lossless PNG",
        notes:
          "Browser decoding of HEIC depends on OS/browser codec support (e.g. Safari).",
      },
    ],
  },
  faq: {
    title: "Frequently Asked Questions",
    items: [
      {
        question: "Do my images ever leave my device?",
        answer:
          "No. All inspection, lossless chunk removal, canvas re-encoding, and ZIP packaging run inside your browser (using a local Web Worker). Zero image bytes or metadata are ever uploaded.",
      },
      {
        question: "Does cleaning reduce image quality?",
        answer:
          "For JPEG, PNG, and WebP with Re-encode fallback turned off, stripping is 100% lossless — image pixels are copied byte-for-byte without re-compression. When Re-encode fallback is used (or for AVIF/HEIC), pixels are re-rendered via canvas and clearly labeled.",
      },
      {
        question: "What AI metadata does it detect?",
        answer:
          "It flags IPTC DigitalSourceType values (such as trainedAlgorithmicMedia), C2PA / JUMBF Content Credentials, Adobe Firefly / Generative Fill markers, Stable Diffusion / Automatic1111 parameters, ComfyUI workflow JSON, Midjourney, DALL·E, Flux, and related generator signatures.",
      },
      {
        question: "Why keep the ICC color profile?",
        answer:
          "Wide-gamut images (Display P3, Adobe RGB) rely on their embedded ICC profile to render accurate colors. Keeping ICC avoids washed-out or shifted colors while still stripping personal and AI metadata.",
      },
    ],
  },
  feedback: {
    title: "Send Feedback",
    description:
      "Share a bug report, format quirk, or feature idea with the DevMinds team.",
    emailLabel: "Email (optional)",
    emailPlaceholder: "you@example.com",
    messageLabel: "Message",
    messagePlaceholder: "Tell us what worked well or what we can improve…",
    submit: "Send feedback",
    submitting: "Sending…",
    cancel: "Cancel",
    successToast: "Thank you — your feedback has been received.",
    errorToast: "Could not send feedback. Please try again.",
    disabledToast:
      "Feedback endpoint is not configured in this environment.",
    rateLimitToast: "Too many submissions. Please wait a minute and try again.",
    validationMin: "Please write at least 5 characters.",
    recaptchaNoticePrefix: "This site is protected by reCAPTCHA and the Google ",
    recaptchaPrivacy: "Privacy Policy",
    recaptchaAnd: " and ",
    recaptchaTerms: "Terms of Service",
    recaptchaNoticeSuffix: " apply.",
  },
  footer: {
    builtBy: "Built by",
    devMinds: "DevMinds",
    noorLink: "Noor by DevMinds",
    privacySummary: "100% client-side · Zero uploads",
    feedbackLink: "Send feedback",
    moreFromDevMinds: "More from DevMinds",
    opensInNewTab: "(opens in a new tab)",
  },
  announcements: {
    filesAdded: "{count} file(s) added for inspection.",
    cleanFinished: "Cleaned {count} file(s).",
    zipDownloaded: "Downloaded ZIP archive with {count} cleaned file(s).",
    listCleared: "Cleared all files from the list.",
  },
} satisfies Dictionary;
