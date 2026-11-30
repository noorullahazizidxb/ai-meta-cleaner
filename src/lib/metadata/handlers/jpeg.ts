import {
  concat,
  decodeUtf8,
  equalsAscii,
  extractPrintableStrings,
  readUint16BE,
} from "../bytes";
import { detectFormat } from "../detect-format";
import { createMetadataEntry, createTrailingDataEntry } from "../entry";
import { CorruptImageError } from "../errors";
import { parseExifSummary } from "../exif";
import type { FormatHandler, MetadataEntry, StripOptions, StripResult } from "../types";

const XMP_HEADER = "http://ns.adobe.com/xap/1.0/\0";
const EXT_XMP_HEADER = "http://ns.adobe.com/xmp/extension/\0";
const ICC_HEADER = "ICC_PROFILE\0";

interface ParsedJpegSegment {
  raw: Uint8Array;
  entry?: MetadataEntry;
  keepAlways: boolean;
  keepWhenKeepIcc: boolean;
}

function isStandaloneMarker(marker: number): boolean {
  return (
    marker === 0x01 ||
    (marker >= 0xd0 && marker <= 0xd7) ||
    marker === 0xd8 ||
    marker === 0xd9
  );
}

function classifySegment(
  marker: number,
  payload: Uint8Array,
  rawSegment: Uint8Array
): ParsedJpegSegment {
  // APP0 (JFIF/JFXX) and APP14 (Adobe color transform) are required for decoding
  if (marker === 0xe0 || marker === 0xee) {
    return { raw: rawSegment, keepAlways: true, keepWhenKeepIcc: true };
  }

  // APP1: EXIF or XMP
  if (marker === 0xe1) {
    if (equalsAscii(payload, 0, "Exif\0\0")) {
      return {
        raw: rawSegment,
        keepAlways: false,
        keepWhenKeepIcc: false,
        entry: createMetadataEntry({
          kind: "exif",
          label: "EXIF (APP1)",
          rawValue: parseExifSummary(payload),
          size: rawSegment.length,
        }),
      };
    }
    if (equalsAscii(payload, 0, XMP_HEADER)) {
      const xml = decodeUtf8(payload.subarray(XMP_HEADER.length));
      return {
        raw: rawSegment,
        keepAlways: false,
        keepWhenKeepIcc: false,
        entry: createMetadataEntry({
          kind: "xmp",
          label: "XMP (APP1)",
          rawValue: xml,
          size: rawSegment.length,
        }),
      };
    }
    if (equalsAscii(payload, 0, EXT_XMP_HEADER)) {
      const text = extractPrintableStrings(payload.subarray(EXT_XMP_HEADER.length));
      return {
        raw: rawSegment,
        keepAlways: false,
        keepWhenKeepIcc: false,
        entry: createMetadataEntry({
          kind: "xmp",
          label: "Extended XMP (APP1)",
          rawValue: text,
          size: rawSegment.length,
        }),
      };
    }
    return {
      raw: rawSegment,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "other",
        label: "APP1 Metadata",
        rawValue: extractPrintableStrings(payload),
        size: rawSegment.length,
      }),
    };
  }

  // APP2: ICC Profile or MPF/FlashPix/other
  if (marker === 0xe2) {
    if (equalsAscii(payload, 0, ICC_HEADER)) {
      const profileText = extractPrintableStrings(payload.subarray(ICC_HEADER.length + 2));
      return {
        raw: rawSegment,
        keepAlways: false,
        keepWhenKeepIcc: true,
        entry: createMetadataEntry({
          kind: "icc",
          label: "ICC Color Profile (APP2)",
          rawValue: profileText,
          size: rawSegment.length,
        }),
      };
    }
    return {
      raw: rawSegment,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "other",
        label: "APP2 Metadata",
        rawValue: extractPrintableStrings(payload),
        size: rawSegment.length,
      }),
    };
  }

  // APP11: JUMBF / C2PA
  if (marker === 0xeb) {
    const strings = extractPrintableStrings(payload, 2);
    const isC2pa = /jumb|c2pa|contentcredentials/i.test(strings);
    return {
      raw: rawSegment,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: isC2pa ? "c2pa" : "other",
        label: isC2pa ? "C2PA / JUMBF (APP11)" : "APP11 Metadata",
        rawValue: strings,
        size: rawSegment.length,
      }),
    };
  }

  // APP13: Photoshop IRB / IPTC
  if (marker === 0xed) {
    return {
      raw: rawSegment,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "iptc",
        label: "IPTC / Photoshop IRB (APP13)",
        rawValue: extractPrintableStrings(payload),
        size: rawSegment.length,
      }),
    };
  }

  // APP3-APP10, APP12, APP15
  if ((marker >= 0xe3 && marker <= 0xea) || marker === 0xec || marker === 0xef) {
    return {
      raw: rawSegment,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "other",
        label: `APP${marker - 0xe0} Metadata`,
        rawValue: extractPrintableStrings(payload),
        size: rawSegment.length,
      }),
    };
  }

  // COM: JPEG Comment
  if (marker === 0xfe) {
    return {
      raw: rawSegment,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createMetadataEntry({
        kind: "comment",
        label: "JPEG Comment (COM)",
        rawValue: decodeUtf8(payload),
        size: rawSegment.length,
      }),
    };
  }

  // Image tables / frame headers (DQT, DHT, SOF*, DRI, etc.)
  return { raw: rawSegment, keepAlways: true, keepWhenKeepIcc: true };
}

function scanEntropyData(bytes: Uint8Array, startOffset: number): number {
  let offset = startOffset;
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }

    const markerStart = offset;
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset++;
    }
    if (offset >= bytes.length) {
      throw new CorruptImageError("Truncated JPEG entropy stream (missing EOI)");
    }

    const nextByte = bytes[offset] ?? 0;
    // Stuffed 0xFF byte (0x00) and restart markers (RST0-RST7) stay inside the scan
    if (nextByte === 0x00 || (nextByte >= 0xd0 && nextByte <= 0xd7)) {
      offset++;
      continue;
    }

    return markerStart;
  }

  throw new CorruptImageError("Truncated JPEG image (missing EOI)");
}

function parseJpegSegments(bytes: Uint8Array): ParsedJpegSegment[] {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new CorruptImageError("Invalid JPEG header (missing SOI)");
  }

  const segments: ParsedJpegSegment[] = [
    { raw: bytes.subarray(0, 2), keepAlways: true, keepWhenKeepIcc: true },
  ];

  let offset = 2;
  let sawEoi = false;

  while (offset < bytes.length) {
    const markerStart = offset;
    if (bytes[offset] !== 0xff) {
      throw new CorruptImageError(`Invalid JPEG marker at offset ${offset}`);
    }
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset++;
    }
    if (offset >= bytes.length) {
      throw new CorruptImageError("Truncated JPEG marker");
    }

    const marker = bytes[offset] ?? 0;
    offset++;

    if (marker === 0x00) {
      throw new CorruptImageError(`Unexpected stuffed byte 0x00 at offset ${offset}`);
    }

    if (marker === 0xd9) {
      segments.push({
        raw: bytes.subarray(markerStart, offset),
        keepAlways: true,
        keepWhenKeepIcc: true,
      });
      sawEoi = true;
      break;
    }

    if (isStandaloneMarker(marker)) {
      segments.push({
        raw: bytes.subarray(markerStart, offset),
        keepAlways: true,
        keepWhenKeepIcc: true,
      });
      continue;
    }

    if (offset + 2 > bytes.length) {
      throw new CorruptImageError("Truncated JPEG segment length");
    }
    const segLen = readUint16BE(bytes, offset);
    if (segLen < 2 || offset + segLen > bytes.length) {
      throw new CorruptImageError(
        `Invalid JPEG segment length ${segLen} at offset ${offset}`
      );
    }

    const payload = bytes.subarray(offset + 2, offset + segLen);
    const rawSegment = bytes.subarray(markerStart, offset + segLen);

    if (marker === 0xda) {
      segments.push({
        raw: rawSegment,
        keepAlways: true,
        keepWhenKeepIcc: true,
      });
      offset += segLen;

      const entropyEnd = scanEntropyData(bytes, offset);
      if (entropyEnd > offset) {
        segments.push({
          raw: bytes.subarray(offset, entropyEnd),
          keepAlways: true,
          keepWhenKeepIcc: true,
        });
      }
      offset = entropyEnd;
      continue;
    }

    segments.push(classifySegment(marker, payload, rawSegment));
    offset += segLen;
  }

  if (!sawEoi) {
    throw new CorruptImageError("Truncated JPEG image (missing EOI)");
  }

  if (offset < bytes.length) {
    const trailing = bytes.subarray(offset);
    segments.push({
      raw: trailing,
      keepAlways: false,
      keepWhenKeepIcc: false,
      entry: createTrailingDataEntry("Trailing data after EOI", trailing),
    });
  }

  return segments;
}

export const jpegHandler: FormatHandler = {
  format: "jpeg",

  canHandle(bytes: Uint8Array): boolean {
    return detectFormat(bytes) === "jpeg";
  },

  inspect(bytes: Uint8Array): MetadataEntry[] {
    const segments = parseJpegSegments(bytes);
    const entries: MetadataEntry[] = [];
    for (const seg of segments) {
      if (seg.entry) {
        entries.push(seg.entry);
      }
    }
    return entries;
  },

  strip(bytes: Uint8Array, opts: StripOptions): StripResult {
    const segments = parseJpegSegments(bytes);
    const keptChunks: Uint8Array[] = [];
    const removed: MetadataEntry[] = [];
    const kept: MetadataEntry[] = [];

    for (const seg of segments) {
      const shouldKeep =
        seg.keepAlways || (seg.keepWhenKeepIcc && opts.keepIcc);
      if (shouldKeep) {
        keptChunks.push(seg.raw);
        if (seg.entry) {
          kept.push(seg.entry);
        }
      } else if (seg.entry) {
        removed.push(seg.entry);
      }
    }

    return {
      bytes: concat(keptChunks),
      removed,
      kept,
    };
  },
};
