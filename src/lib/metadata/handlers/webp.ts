import {
  ascii,
  concat,
  decodeUtf8,
  equalsAscii,
  extractPrintableStrings,
  readUint32LE,
  writeUint32LE,
} from "../bytes";
import { detectFormat } from "../detect-format";
import { createMetadataEntry, createTrailingDataEntry } from "../entry";
import { CorruptImageError } from "../errors";
import { parseExifSummary } from "../exif";
import type { FormatHandler, MetadataEntry, StripOptions, StripResult } from "../types";

const WEBP_IMAGE_CHUNKS = new Set(["VP8 ", "VP8L", "VP8X", "ALPH", "ANIM", "ANMF"]);

const VP8X_FLAG_ICC = 0x20;
const VP8X_FLAG_EXIF = 0x08;
const VP8X_FLAG_XMP = 0x04;

interface ParsedWebpChunk {
  fourcc: string;
  payload: Uint8Array;
  totalBytes: number;
  entry?: MetadataEntry;
  keepAlways: boolean;
  keepWhenKeepIcc: boolean;
}

function classifyWebpChunk(
  fourcc: string,
  payload: Uint8Array,
  totalBytes: number
): ParsedWebpChunk {
  if (WEBP_IMAGE_CHUNKS.has(fourcc)) {
    return {
      fourcc,
      payload,
      totalBytes,
      keepAlways: true,
      keepWhenKeepIcc: true,
    };
  }

  if (fourcc === "EXIF") {
    return {
      fourcc,
      payload,
      totalBytes,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "exif",
        label: "EXIF (WebP)",
        rawValue: parseExifSummary(payload),
        size: totalBytes,
      }),
    };
  }

  if (fourcc === "XMP ") {
    return {
      fourcc,
      payload,
      totalBytes,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "xmp",
        label: "XMP (WebP)",
        rawValue: decodeUtf8(payload),
        size: totalBytes,
      }),
    };
  }

  if (fourcc === "ICCP") {
    return {
      fourcc,
      payload,
      totalBytes,
      keepAlways: false,
      keepWhenKeepIcc: true,
      entry: createMetadataEntry({
        kind: "icc",
        label: "ICC Color Profile (ICCP)",
        rawValue: extractPrintableStrings(payload),
        size: totalBytes,
      }),
    };
  }

  const strings = extractPrintableStrings(payload, 2);
  const isC2pa =
    fourcc === "C2PA" ||
    fourcc === "JUMB" ||
    /c2pa|jumbf|contentcredentials/i.test(strings);
  return {
    fourcc,
    payload,
    totalBytes,
    keepAlways: false,
    keepWhenKeepIcc: false,
    entry: createMetadataEntry({
      kind: isC2pa ? "c2pa" : "other",
      label: isC2pa ? `C2PA (${fourcc})` : `WebP Chunk (${fourcc})`,
      rawValue: strings,
      size: totalBytes,
    }),
  };
}

function parseWebpChunks(bytes: Uint8Array): ParsedWebpChunk[] {
  if (
    bytes.length < 12 ||
    !equalsAscii(bytes, 0, "RIFF") ||
    !equalsAscii(bytes, 8, "WEBP")
  ) {
    throw new CorruptImageError("Invalid WebP RIFF header");
  }

  const riffSize = readUint32LE(bytes, 4);
  const riffEnd = riffSize + 8;
  if (riffSize < 4 || riffEnd > bytes.length) {
    throw new CorruptImageError("Truncated or invalid WebP RIFF size");
  }

  const chunks: ParsedWebpChunk[] = [];
  let offset = 12;

  while (offset < riffEnd) {
    if (offset + 8 > riffEnd) {
      throw new CorruptImageError("Truncated WebP chunk header");
    }
    const fourcc = ascii(bytes, offset, offset + 4);
    const chunkSize = readUint32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkSize;
    if (dataEnd > riffEnd) {
      throw new CorruptImageError(
        `Truncated WebP chunk "${fourcc}" at offset ${offset}`
      );
    }

    const pad = chunkSize % 2 === 1 ? 1 : 0;
    const payload = bytes.subarray(dataStart, dataEnd);
    const nextOffset = Math.min(dataEnd + pad, riffEnd);
    chunks.push(classifyWebpChunk(fourcc, payload, nextOffset - offset));
    offset = nextOffset;
  }

  if (riffEnd < bytes.length) {
    const trailing = bytes.subarray(riffEnd);
    chunks.push({
      fourcc: "__TRAILING__",
      payload: trailing,
      totalBytes: trailing.length,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createTrailingDataEntry("Trailing data after RIFF", trailing),
    });
  }

  return chunks;
}

function encodeRiffChunk(fourcc: string, payload: Uint8Array): Uint8Array {
  const pad = payload.length % 2 === 1 ? 1 : 0;
  const out = new Uint8Array(8 + payload.length + pad);
  for (let i = 0; i < 4; i++) {
    out[i] = fourcc.charCodeAt(i);
  }
  out.set(writeUint32LE(payload.length), 4);
  out.set(payload, 8);
  return out;
}

export const webpHandler: FormatHandler = {
  format: "webp",

  canHandle(bytes: Uint8Array): boolean {
    return detectFormat(bytes) === "webp";
  },

  inspect(bytes: Uint8Array): MetadataEntry[] {
    const chunks = parseWebpChunks(bytes);
    const entries: MetadataEntry[] = [];
    for (const chunk of chunks) {
      if (chunk.entry) {
        entries.push(chunk.entry);
      }
    }
    return entries;
  },

  strip(bytes: Uint8Array, opts: StripOptions): StripResult {
    const chunks = parseWebpChunks(bytes);
    const removed: MetadataEntry[] = [];
    const kept: MetadataEntry[] = [];
    const keptEncodedChunks: Uint8Array[] = [];

    const hasKeptIcc =
      opts.keepIcc && chunks.some((c) => c.fourcc === "ICCP");

    for (const chunk of chunks) {
      const shouldKeep =
        chunk.keepAlways || (chunk.keepWhenKeepIcc && opts.keepIcc);

      if (!shouldKeep) {
        if (chunk.entry) {
          removed.push(chunk.entry);
        }
        continue;
      }

      let payload = chunk.payload;
      if (chunk.fourcc === "VP8X") {
        if (payload.length < 10) {
          throw new CorruptImageError("Invalid VP8X chunk payload");
        }
        const updated = new Uint8Array(payload);
        let flags = updated[0] ?? 0;
        flags &= ~(VP8X_FLAG_EXIF | VP8X_FLAG_XMP);
        if (!hasKeptIcc) {
          flags &= ~VP8X_FLAG_ICC;
        }
        updated[0] = flags;
        payload = updated;
      }

      keptEncodedChunks.push(encodeRiffChunk(chunk.fourcc, payload));
      if (chunk.entry) {
        kept.push(chunk.entry);
      }
    }

    const bodySize = keptEncodedChunks.reduce((sum, c) => sum + c.length, 0);
    const riffHeader = new Uint8Array(12);
    riffHeader.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
    riffHeader.set(writeUint32LE(4 + bodySize), 4);
    riffHeader.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP

    return {
      bytes: concat([riffHeader, ...keptEncodedChunks]),
      removed,
      kept,
    };
  },
};
