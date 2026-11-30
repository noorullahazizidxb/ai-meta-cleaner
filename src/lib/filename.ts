import type { ImageFormat } from "./metadata";

const EXTENSION_BY_FORMAT: Record<ImageFormat, string> = {
  jpeg: "jpg",
  png: "png",
  webp: "webp",
  avif: "avif",
  heic: "heic",
  unknown: "bin",
};

const ACCEPT_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".avif",
  ".heic",
  ".heif",
]);

const ACCEPT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/heic",
  "image/heif",
]);

export function isSupportedImageFile(file: File): boolean {
  if (file.type && ACCEPT_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  const lower = file.name.toLowerCase();
  const dot = lower.lastIndexOf(".");
  if (dot !== -1) {
    return ACCEPT_EXTENSIONS.has(lower.slice(dot));
  }
  return false;
}

export function buildCleanFilename(
  originalName: string,
  outputFormat: ImageFormat,
  overrideExtension?: string
): string {
  const trimmed = originalName.trim() || "image";
  const dotIndex = trimmed.lastIndexOf(".");
  const baseName = dotIndex > 0 ? trimmed.slice(0, dotIndex) : trimmed;
  const originalExt = dotIndex > 0 ? trimmed.slice(dotIndex + 1).toLowerCase() : "";

  const ext =
    overrideExtension ??
    (originalExt &&
    ((outputFormat === "jpeg" && (originalExt === "jpg" || originalExt === "jpeg")) ||
      (outputFormat === "heic" && (originalExt === "heic" || originalExt === "heif")) ||
      originalExt === outputFormat)
      ? originalExt
      : EXTENSION_BY_FORMAT[outputFormat]);

  return `${baseName}.clean.${ext}`;
}
