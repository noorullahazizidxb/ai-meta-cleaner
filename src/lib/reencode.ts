import type { ImageFormat, MetadataEntry, StripResult } from "./metadata";

export type ReencodeTargetFormat = "jpeg" | "png" | "webp";

export interface ReencodeStrategy {
  sourceFormat: ImageFormat;
  targetFormat: ReencodeTargetFormat;
  targetMimeType: "image/jpeg" | "image/png" | "image/webp";
  outputExtension: "jpg" | "png" | "webp";
  quality: number | undefined;
  lossless: boolean;
}

export interface ReencodeResult extends StripResult {
  reencoded: true;
  outputFormat: ReencodeTargetFormat;
  outputMimeType: string;
  outputExtension: string;
}

export class BrowserDecodeUnsupportedError extends Error {
  readonly format: ImageFormat;

  constructor(format: ImageFormat, message?: string) {
    super(
      message ??
        `This browser cannot decode ${format.toUpperCase()} images for re-encoding.`
    );
    this.name = "BrowserDecodeUnsupportedError";
    this.format = format;
  }
}

export class CanvasUnavailableError extends Error {
  constructor(message = "Canvas rendering API is unavailable in this environment.") {
    super(message);
    this.name = "CanvasUnavailableError";
  }
}

const MIME_BY_FORMAT: Record<ImageFormat, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  heic: "image/heic",
  unknown: "application/octet-stream",
};

export function getMimeTypeForFormat(format: ImageFormat): string {
  return MIME_BY_FORMAT[format];
}

/**
 * Pure strategy selection for canvas re-encoding.
 * JPEG and WebP re-encode to the same format at quality 0.95;
 * PNG, AVIF, HEIC, and unknown formats re-encode to lossless PNG.
 */
export function selectReencodeStrategy(format: ImageFormat): ReencodeStrategy {
  if (format === "jpeg") {
    return {
      sourceFormat: format,
      targetFormat: "jpeg",
      targetMimeType: "image/jpeg",
      outputExtension: "jpg",
      quality: 0.95,
      lossless: false,
    };
  }

  if (format === "webp") {
    return {
      sourceFormat: format,
      targetFormat: "webp",
      targetMimeType: "image/webp",
      outputExtension: "webp",
      quality: 0.95,
      lossless: false,
    };
  }

  return {
    sourceFormat: format,
    targetFormat: "png",
    targetMimeType: "image/png",
    outputExtension: "png",
    quality: undefined,
    lossless: true,
  };
}

async function encodeBitmapToBlob(
  bitmap: ImageBitmap,
  strategy: ReencodeStrategy
): Promise<Blob> {
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new CanvasUnavailableError("2D context unavailable on OffscreenCanvas.");
    }
    ctx.drawImage(bitmap, 0, 0);
    return canvas.convertToBlob({
      type: strategy.targetMimeType,
      quality: strategy.quality,
    });
  }

  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new CanvasUnavailableError("2D context unavailable on HTMLCanvasElement.");
    }
    ctx.drawImage(bitmap, 0, 0);
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new CanvasUnavailableError("Canvas toBlob returned null."));
            return;
          }
          resolve(blob);
        },
        strategy.targetMimeType,
        strategy.quality
      );
    });
  }

  throw new CanvasUnavailableError();
}

export async function reencodeImage(
  bytes: Uint8Array,
  sourceFormat: ImageFormat,
  removedEntries: MetadataEntry[] = []
): Promise<ReencodeResult> {
  if (typeof createImageBitmap !== "function") {
    throw new CanvasUnavailableError("createImageBitmap is not supported.");
  }

  const strategy = selectReencodeStrategy(sourceFormat);
  const inputBlob = new Blob([new Uint8Array(bytes)], {
    type: getMimeTypeForFormat(sourceFormat),
  });

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(inputBlob);
  } catch {
    throw new BrowserDecodeUnsupportedError(sourceFormat);
  }

  try {
    const outBlob = await encodeBitmapToBlob(bitmap, strategy);
    const buffer = await outBlob.arrayBuffer();
    return {
      bytes: new Uint8Array(buffer),
      removed: removedEntries,
      kept: [],
      reencoded: true,
      outputFormat: strategy.targetFormat,
      outputMimeType: strategy.targetMimeType,
      outputExtension: strategy.outputExtension,
    };
  } finally {
    bitmap.close();
  }
}
