import {
  CorruptImageError,
  inspectImage,
  stripImage,
  UnsupportedFormatError,
  UnsupportedOperationError,
  type ImageFormat,
  type InspectionResult,
  type MetadataEntry,
  type StripResult,
} from "../lib/metadata";
import {
  BrowserDecodeUnsupportedError,
  CanvasUnavailableError,
  reencodeImage,
  type ReencodeTargetFormat,
} from "../lib/reencode";

export type ProcessorErrorCode =
  | "UNSUPPORTED_FORMAT"
  | "CORRUPT_IMAGE"
  | "UNSUPPORTED_OPERATION"
  | "HEIC_DECODE_UNSUPPORTED"
  | "REENCODE_NEEDS_DOM"
  | "UNKNOWN";

export interface CleanProcessResult extends StripResult {
  reencoded: boolean;
  outputFormat: ImageFormat | ReencodeTargetFormat;
  outputExtension?: string;
}

export type WorkerRequest =
  | {
      id: string;
      type: "inspect";
      bytes: Uint8Array;
    }
  | {
      id: string;
      type: "clean";
      bytes: Uint8Array;
      keepIcc: boolean;
      reencodeFallback: boolean;
      format: ImageFormat;
      entries: MetadataEntry[];
    };

export type WorkerResponse =
  | {
      id: string;
      ok: true;
      type: "inspect";
      result: InspectionResult;
    }
  | {
      id: string;
      ok: true;
      type: "clean";
      result: CleanProcessResult;
    }
  | {
      id: string;
      ok: false;
      errorCode: ProcessorErrorCode;
      message: string;
      format?: ImageFormat;
    };

export function classifyProcessorError(err: unknown): {
  errorCode: ProcessorErrorCode;
  message: string;
  format?: ImageFormat;
} {
  if (err instanceof UnsupportedFormatError) {
    return { errorCode: "UNSUPPORTED_FORMAT", message: err.message };
  }
  if (err instanceof CorruptImageError) {
    return { errorCode: "CORRUPT_IMAGE", message: err.message };
  }
  if (err instanceof UnsupportedOperationError) {
    return { errorCode: "UNSUPPORTED_OPERATION", message: err.message };
  }
  if (err instanceof BrowserDecodeUnsupportedError) {
    return {
      errorCode:
        err.format === "heic" ? "HEIC_DECODE_UNSUPPORTED" : "UNSUPPORTED_OPERATION",
      message: err.message,
      format: err.format,
    };
  }
  if (err instanceof CanvasUnavailableError) {
    return { errorCode: "REENCODE_NEEDS_DOM", message: err.message };
  }
  if (err instanceof Error) {
    return { errorCode: "UNKNOWN", message: err.message };
  }
  return { errorCode: "UNKNOWN", message: "Unexpected processing error." };
}

export async function executeClean(params: {
  bytes: Uint8Array;
  keepIcc: boolean;
  reencodeFallback: boolean;
  format: ImageFormat;
  entries: MetadataEntry[];
}): Promise<CleanProcessResult> {
  const { bytes, keepIcc, reencodeFallback, format, entries } = params;

  if (reencodeFallback) {
    const res = await reencodeImage(bytes, format, entries);
    return {
      bytes: res.bytes,
      removed: res.removed,
      kept: res.kept,
      reencoded: true,
      outputFormat: res.outputFormat,
      outputExtension: res.outputExtension,
    };
  }

  try {
    const stripped = stripImage(bytes, { keepIcc });
    return {
      ...stripped,
      reencoded: false,
      outputFormat: format,
    };
  } catch (err) {
    if (err instanceof UnsupportedOperationError) {
      const res = await reencodeImage(bytes, format, entries);
      return {
        bytes: res.bytes,
        removed: res.removed,
        kept: res.kept,
        reencoded: true,
        outputFormat: res.outputFormat,
        outputExtension: res.outputExtension,
      };
    }
    throw err;
  }
}

const workerScope =
  typeof self !== "undefined" &&
  typeof window === "undefined" &&
  typeof self.postMessage === "function";

if (workerScope) {
  self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
    const req = event.data;
    try {
      if (req.type === "inspect") {
        const result = inspectImage(req.bytes);
        const response: WorkerResponse = {
          id: req.id,
          ok: true,
          type: "inspect",
          result,
        };
        self.postMessage(response);
        return;
      }

      if (req.type === "clean") {
        const result = await executeClean({
          bytes: req.bytes,
          keepIcc: req.keepIcc,
          reencodeFallback: req.reencodeFallback,
          format: req.format,
          entries: req.entries,
        });
        const response: WorkerResponse = {
          id: req.id,
          ok: true,
          type: "clean",
          result,
        };
        self.postMessage(response);
      }
    } catch (err) {
      const classified = classifyProcessorError(err);
      const response: WorkerResponse = {
        id: req.id,
        ok: false,
        errorCode: classified.errorCode,
        message: classified.message,
        format: classified.format,
      };
      self.postMessage(response);
    }
  };
}
