import { avifHandler, heicHandler } from "./handlers/isobmff";
import { jpegHandler } from "./handlers/jpeg";
import { pngHandler } from "./handlers/png";
import { webpHandler } from "./handlers/webp";
import { UnsupportedFormatError } from "./errors";
import type {
  FormatHandler,
  ImageFormat,
  InspectionResult,
  StripOptions,
  StripResult,
} from "./types";

export * from "./types";
export * from "./errors";
export { detectFormat } from "./detect-format";
export { detectAiSignal, AI_SIGNAL_MARKERS, AI_SIGNAL_RULES } from "./ai-signals";
export { jpegHandler } from "./handlers/jpeg";
export { pngHandler } from "./handlers/png";
export { webpHandler } from "./handlers/webp";
export { avifHandler, heicHandler, createIsobmffHandler } from "./handlers/isobmff";

const handlers: readonly FormatHandler[] = [
  jpegHandler,
  pngHandler,
  webpHandler,
  avifHandler,
  heicHandler,
];

export function getHandlerForBytes(bytes: Uint8Array): FormatHandler | undefined {
  return handlers.find((h) => h.canHandle(bytes));
}

export function getHandlerForFormat(format: ImageFormat): FormatHandler | undefined {
  return handlers.find((h) => h.format === format);
}

export function inspectImage(bytes: Uint8Array): InspectionResult {
  const handler = getHandlerForBytes(bytes);
  if (!handler) {
    throw new UnsupportedFormatError();
  }

  const entries = handler.inspect(bytes);
  let aiSignals = 0;
  let totalMetadataBytes = 0;

  for (const entry of entries) {
    if (entry.aiSignal) {
      aiSignals++;
    }
    totalMetadataBytes += entry.size;
  }

  return {
    format: handler.format,
    entries,
    aiSignals,
    totalMetadataBytes,
  };
}

export function stripImage(
  bytes: Uint8Array,
  opts: StripOptions = { keepIcc: true }
): StripResult {
  const handler = getHandlerForBytes(bytes);
  if (!handler) {
    throw new UnsupportedFormatError();
  }
  return handler.strip(bytes, opts);
}
