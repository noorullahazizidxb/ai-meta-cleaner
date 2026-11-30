import { decompressSync, unzlibSync } from "fflate";
import {
  ascii,
  concat,
  crc32,
  decodeLatin1,
  decodeUtf8,
  extractPrintableStrings,
  indexOfByte,
  readUint16BE,
  readUint32BE,
  startsWithBytes,
} from "../bytes";
import { detectFormat } from "../detect-format";
import { createMetadataEntry, createTrailingDataEntry } from "../entry";
import { CorruptImageError } from "../errors";
import { parseExifSummary } from "../exif";
import type { FormatHandler, MetadataEntry, StripOptions, StripResult } from "../types";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

const PNG_ESSENTIAL_CHUNKS = new Set([
  "IHDR",
  "PLTE",
  "IDAT",
  "IEND",
  "tRNS",
  "gAMA",
  "cHRM",
  "sRGB",
  "sBIT",
  "pHYs",
  "bKGD",
  "hIST",
  "sPLT",
  "acTL",
  "fcTL",
  "fdAT",
]);

interface ParsedPngChunk {
  type: string;
  raw: Uint8Array;
  entry?: MetadataEntry;
  keepAlways: boolean;
  keepWhenKeepIcc: boolean;
}

function inflateZlibSafe(compressed: Uint8Array): Uint8Array | null {
  try {
    return unzlibSync(compressed);
  } catch {
    try {
      return decompressSync(compressed);
    } catch {
      return null;
    }
  }
}

function parseTextChunk(
  data: Uint8Array,
  rawLength: number
): MetadataEntry {
  const nul = indexOfByte(data, 0);
  if (nul === -1) {
    return createMetadataEntry({
      kind: "text",
      label: "PNG Text (tEXt)",
      rawValue: decodeLatin1(data),
      size: rawLength,
    });
  }
  const keyword = decodeLatin1(data.subarray(0, nul));
  const value = decodeLatin1(data.subarray(nul + 1));
  return createMetadataEntry({
    kind: "text",
    label: `PNG Text (${keyword})`,
    key: keyword,
    rawValue: value,
    size: rawLength,
  });
}

function parseZtxtChunk(
  data: Uint8Array,
  rawLength: number
): MetadataEntry {
  const nul = indexOfByte(data, 0);
  if (nul === -1 || nul + 2 > data.length) {
    return createMetadataEntry({
      kind: "text",
      label: "PNG Compressed Text (zTXt)",
      rawValue: extractPrintableStrings(data),
      size: rawLength,
    });
  }
  const keyword = decodeLatin1(data.subarray(0, nul));
  const compressed = data.subarray(nul + 2);
  const inflated = inflateZlibSafe(compressed);
  const value = inflated
    ? decodeLatin1(inflated)
    : extractPrintableStrings(compressed);

  return createMetadataEntry({
    kind: "text",
    label: `PNG Compressed Text (${keyword})`,
    key: keyword,
    rawValue: value,
    size: rawLength,
  });
}

function parseItxtChunk(
  data: Uint8Array,
  rawLength: number
): MetadataEntry {
  const kwEnd = indexOfByte(data, 0);
  if (kwEnd === -1 || kwEnd + 3 > data.length) {
    return createMetadataEntry({
      kind: "text",
      label: "PNG International Text (iTXt)",
      rawValue: decodeUtf8(data),
      size: rawLength,
    });
  }

  const keyword = decodeUtf8(data.subarray(0, kwEnd));
  const compressionFlag = data[kwEnd + 1] ?? 0;
  const langEnd = indexOfByte(data, 0, kwEnd + 3);
  const transEnd = langEnd !== -1 ? indexOfByte(data, 0, langEnd + 1) : -1;
  const textStart = transEnd !== -1 ? transEnd + 1 : kwEnd + 3;
  const textBytes = data.subarray(textStart);

  let value: string;
  if (compressionFlag === 1) {
    const inflated = inflateZlibSafe(textBytes);
    value = inflated ? decodeUtf8(inflated) : extractPrintableStrings(textBytes);
  } else {
    value = decodeUtf8(textBytes);
  }

  return createMetadataEntry({
    kind: "text",
    label: `PNG International Text (${keyword})`,
    key: keyword,
    rawValue: value,
    size: rawLength,
  });
}

function classifyPngChunk(
  type: string,
  data: Uint8Array,
  rawChunk: Uint8Array
): ParsedPngChunk {
  if (PNG_ESSENTIAL_CHUNKS.has(type)) {
    return { type, raw: rawChunk, keepAlways: true, keepWhenKeepIcc: true };
  }

  if (type === "iCCP") {
    const nul = indexOfByte(data, 0);
    const profileName =
      nul !== -1 ? decodeLatin1(data.subarray(0, nul)) : "ICC Profile";
    return {
      type,
      raw: rawChunk,
      keepAlways: false,
      keepWhenKeepIcc: true,
      entry: createMetadataEntry({
        kind: "icc",
        label: "ICC Color Profile (iCCP)",
        key: profileName,
        rawValue: profileName,
        size: rawChunk.length,
      }),
    };
  }

  if (type === "tEXt") {
    return {
      type,
      raw: rawChunk,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: parseTextChunk(data, rawChunk.length),
    };
  }

  if (type === "zTXt") {
    return {
      type,
      raw: rawChunk,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: parseZtxtChunk(data, rawChunk.length),
    };
  }

  if (type === "iTXt") {
    return {
      type,
      raw: rawChunk,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: parseItxtChunk(data, rawChunk.length),
    };
  }

  if (type === "eXIf") {
    return {
      type,
      raw: rawChunk,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "exif",
        label: "EXIF (eXIf)",
        rawValue: parseExifSummary(data),
        size: rawChunk.length,
      }),
    };
  }

  if (type === "caBX") {
    return {
      type,
      raw: rawChunk,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "c2pa",
        label: "C2PA (caBX)",
        rawValue: extractPrintableStrings(data, 2),
        size: rawChunk.length,
      }),
    };
  }

  if (type === "tIME") {
    let formatted = "";
    if (data.length >= 7) {
      const year = readUint16BE(data, 0);
      const pad2 = (n: number | undefined) => String(n ?? 0).padStart(2, "0");
      formatted = `${year}-${pad2(data[2])}-${pad2(data[3])} ${pad2(data[4])}:${pad2(data[5])}:${pad2(data[6])}`;
    }
    return {
      type,
      raw: rawChunk,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "other",
        label: "Modification Time (tIME)",
        rawValue: formatted,
        size: rawChunk.length,
      }),
    };
  }

  const strings = extractPrintableStrings(data, 2);
  const isC2pa = /c2pa|jumbf|contentcredentials/i.test(strings);
  return {
    type,
    raw: rawChunk,
    keepAlways: false,
    keepWhenKeepIcc: false,
    entry: createMetadataEntry({
      kind: isC2pa ? "c2pa" : "other",
      label: `PNG Chunk (${type})`,
      rawValue: strings,
      size: rawChunk.length,
    }),
  };
}

function parsePngChunks(bytes: Uint8Array): ParsedPngChunk[] {
  if (!startsWithBytes(bytes, PNG_SIGNATURE)) {
    throw new CorruptImageError("Invalid PNG signature");
  }

  const chunks: ParsedPngChunk[] = [];
  let offset = 8;
  let sawIend = false;

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) {
      throw new CorruptImageError("Truncated PNG chunk header");
    }

    const length = readUint32BE(bytes, offset);
    if (length > 0x7fffffff || offset + 12 + length > bytes.length) {
      throw new CorruptImageError(
        `Invalid PNG chunk length ${length} at offset ${offset}`
      );
    }

    const typeBytes = bytes.subarray(offset + 4, offset + 8);
    const type = ascii(typeBytes, 0, 4);
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    const expectedCrc = readUint32BE(bytes, offset + 8 + length);
    const actualCrc = crc32(typeBytes, data);

    if (expectedCrc !== actualCrc) {
      throw new CorruptImageError(
        `PNG CRC32 mismatch in chunk "${type}" at offset ${offset}`
      );
    }

    const rawChunk = bytes.subarray(offset, offset + 12 + length);
    chunks.push(classifyPngChunk(type, data, rawChunk));
    offset += 12 + length;

    if (type === "IEND") {
      sawIend = true;
      break;
    }
  }

  if (!sawIend) {
    throw new CorruptImageError("Truncated PNG image (missing IEND)");
  }

  if (offset < bytes.length) {
    const trailing = bytes.subarray(offset);
    chunks.push({
      type: "__TRAILING__",
      raw: trailing,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createTrailingDataEntry("Trailing data after IEND", trailing),
    });
  }

  return chunks;
}

export const pngHandler: FormatHandler = {
  format: "png",

  canHandle(bytes: Uint8Array): boolean {
    return detectFormat(bytes) === "png";
  },

  inspect(bytes: Uint8Array): MetadataEntry[] {
    const chunks = parsePngChunks(bytes);
    const entries: MetadataEntry[] = [];
    for (const chunk of chunks) {
      if (chunk.entry) {
        entries.push(chunk.entry);
      }
    }
    return entries;
  },

  strip(bytes: Uint8Array, opts: StripOptions): StripResult {
    const chunks = parsePngChunks(bytes);
    const keptParts: Uint8Array[] = [bytes.subarray(0, 8)];
    const removed: MetadataEntry[] = [];
    const kept: MetadataEntry[] = [];

    for (const chunk of chunks) {
      const shouldKeep =
        chunk.keepAlways || (chunk.keepWhenKeepIcc && opts.keepIcc);
      if (shouldKeep) {
        keptParts.push(chunk.raw);
        if (chunk.entry) {
          kept.push(chunk.entry);
        }
      } else if (chunk.entry) {
        removed.push(chunk.entry);
      }
    }

    return {
      bytes: concat(keptParts),
      removed,
      kept,
    };
  },
};
