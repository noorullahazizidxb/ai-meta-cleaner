import {
  ascii,
  decodeUtf8,
  equalsAscii,
  extractPrintableStrings,
  indexOfByte,
  readUint16BE,
  readUint32BE,
  readUintNBE,
} from "../bytes";
import { detectFormat } from "../detect-format";
import { createMetadataEntry } from "../entry";
import { CorruptImageError, UnsupportedOperationError } from "../errors";
import { parseExifSummary } from "../exif";
import type { FormatHandler, MetadataEntry, StripResult } from "../types";

interface IsoBox {
  type: string;
  start: number;
  headerSize: number;
  end: number;
}

interface ItemInfo {
  itemId: number;
  itemType: string;
  itemName: string;
  contentType: string;
}

interface ItemLocation {
  itemId: number;
  constructionMethod: number;
  baseOffset: number;
  extents: Array<{ offset: number; length: number }>;
}

const CONTAINER_BOXES = new Set([
  "moov",
  "trak",
  "mdia",
  "minf",
  "stbl",
  "udta",
  "iprp",
  "ipco",
  "meta",
  "iinf",
]);

function readBox(bytes: Uint8Array, offset: number, limit: number): IsoBox | null {
  if (offset + 8 > limit) {
    throw new CorruptImageError(`Truncated ISO-BMFF box header at offset ${offset}`);
  }
  const size32 = readUint32BE(bytes, offset);
  const type = ascii(bytes, offset + 4, offset + 8);
  let headerSize = 8;
  let boxSize = size32;

  if (size32 === 1) {
    if (offset + 16 > limit) {
      throw new CorruptImageError(`Truncated 64-bit ISO-BMFF box at offset ${offset}`);
    }
    const hi = readUint32BE(bytes, offset + 8);
    const lo = readUint32BE(bytes, offset + 12);
    boxSize = hi * 4294967296 + lo;
    headerSize = 16;
  } else if (size32 === 0) {
    boxSize = limit - offset;
  }

  if (boxSize < headerSize || offset + boxSize > limit) {
    throw new CorruptImageError(
      `Invalid ISO-BMFF box "${type}" size ${boxSize} at offset ${offset}`
    );
  }

  return {
    type,
    start: offset,
    headerSize,
    end: offset + boxSize,
  };
}

function readNullTerminatedUtf8(
  bytes: Uint8Array,
  start: number,
  end: number
): { value: string; next: number } {
  const nul = indexOfByte(bytes, 0, start, end);
  if (nul === -1) {
    return { value: decodeUtf8(bytes.subarray(start, end)), next: end };
  }
  return { value: decodeUtf8(bytes.subarray(start, nul)), next: nul + 1 };
}

function parseInfe(bytes: Uint8Array, box: IsoBox): ItemInfo | null {
  const payloadStart = box.start + box.headerSize;
  if (payloadStart + 8 > box.end) return null;
  const version = bytes[payloadStart] ?? 0;
  if (version < 2) return null;

  let cursor = payloadStart + 4;
  const itemId =
    version === 2 ? readUint16BE(bytes, cursor) : readUint32BE(bytes, cursor);
  cursor += version === 2 ? 2 : 4;
  cursor += 2; // itemProtectionIndex

  if (cursor + 4 > box.end) return null;
  const itemType = ascii(bytes, cursor, cursor + 4);
  cursor += 4;

  const nameRes = readNullTerminatedUtf8(bytes, cursor, box.end);
  cursor = nameRes.next;

  let contentType = "";
  if (itemType === "mime" && cursor < box.end) {
    contentType = readNullTerminatedUtf8(bytes, cursor, box.end).value;
  }

  return { itemId, itemType, itemName: nameRes.value, contentType };
}

function parseIloc(bytes: Uint8Array, box: IsoBox): Map<number, ItemLocation> {
  const result = new Map<number, ItemLocation>();
  const start = box.start + box.headerSize;
  if (start + 8 > box.end) return result;

  const version = bytes[start] ?? 0;
  const sizes1 = bytes[start + 4] ?? 0;
  const sizes2 = bytes[start + 5] ?? 0;
  const offsetSize = (sizes1 >> 4) & 0x0f;
  const lengthSize = sizes1 & 0x0f;
  const baseOffsetSize = (sizes2 >> 4) & 0x0f;
  const indexSize = version === 1 || version === 2 ? sizes2 & 0x0f : 0;

  let cursor = start + 6;
  const itemCount =
    version < 2 ? readUint16BE(bytes, cursor) : readUint32BE(bytes, cursor);
  cursor += version < 2 ? 2 : 4;

  for (let i = 0; i < itemCount && cursor < box.end; i++) {
    const itemId =
      version < 2 ? readUint16BE(bytes, cursor) : readUint32BE(bytes, cursor);
    cursor += version < 2 ? 2 : 4;

    let constructionMethod = 0;
    if (version === 1 || version === 2) {
      if (cursor + 2 > box.end) break;
      constructionMethod = (bytes[cursor + 1] ?? 0) & 0x0f;
      cursor += 2;
    }

    if (cursor + 2 + baseOffsetSize + 2 > box.end) break;
    cursor += 2; // dataReferenceIndex
    const baseOffset =
      baseOffsetSize > 0 ? readUintNBE(bytes, cursor, baseOffsetSize) : 0;
    cursor += baseOffsetSize;

    const extentCount = readUint16BE(bytes, cursor);
    cursor += 2;

    const extents: Array<{ offset: number; length: number }> = [];
    for (let j = 0; j < extentCount; j++) {
      if (cursor + indexSize + offsetSize + lengthSize > box.end) break;
      cursor += indexSize;
      const offset =
        offsetSize > 0 ? readUintNBE(bytes, cursor, offsetSize) : 0;
      cursor += offsetSize;
      const length =
        lengthSize > 0 ? readUintNBE(bytes, cursor, lengthSize) : 0;
      cursor += lengthSize;
      extents.push({ offset, length });
    }

    result.set(itemId, { itemId, constructionMethod, baseOffset, extents });
  }

  return result;
}

function readItemPayload(
  bytes: Uint8Array,
  loc: ItemLocation | undefined,
  idatPayloadStart: number | null
): Uint8Array | null {
  if (!loc || loc.extents.length === 0) return null;
  const chunks: Uint8Array[] = [];
  for (const ext of loc.extents) {
    let absOffset = loc.baseOffset + ext.offset;
    if (loc.constructionMethod === 1 && idatPayloadStart !== null) {
      absOffset += idatPayloadStart;
    } else if (loc.constructionMethod !== 0) {
      return null;
    }
    if (absOffset < 0 || absOffset + ext.length > bytes.length) {
      return null;
    }
    chunks.push(bytes.subarray(absOffset, absOffset + ext.length));
  }
  if (chunks.length === 1) {
    return chunks[0] ?? null;
  }
  let total = 0;
  for (const c of chunks) total += c.length;
  const merged = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }
  return merged;
}

function inspectIsobmff(bytes: Uint8Array): MetadataEntry[] {
  if (bytes.length < 12 || !equalsAscii(bytes, 4, "ftyp")) {
    throw new CorruptImageError("Invalid ISO-BMFF ftyp header");
  }

  const entries: MetadataEntry[] = [];
  const itemInfos: ItemInfo[] = [];
  let itemLocations = new Map<number, ItemLocation>();
  let idatPayloadStart: number | null = null;

  function walk(start: number, limit: number): void {
    let cursor = start;
    while (cursor < limit) {
      const box = readBox(bytes, cursor, limit);
      if (!box) break;

      const payloadStart = box.start + box.headerSize;
      const payload = bytes.subarray(payloadStart, box.end);

      if (box.type === "idat") {
        idatPayloadStart = payloadStart;
      } else if (box.type === "infe") {
        const info = parseInfe(bytes, box);
        if (info) itemInfos.push(info);
      } else if (box.type === "iloc") {
        itemLocations = parseIloc(bytes, box);
      } else if (box.type === "jumb" || box.type === "c2pa") {
        entries.push(
          createMetadataEntry({
            kind: "c2pa",
            label: `C2PA / JUMBF (${box.type})`,
            rawValue: extractPrintableStrings(payload, 2),
            size: box.end - box.start,
          })
        );
      } else if (box.type === "uuid") {
        const uuidBody = payload.length > 16 ? payload.subarray(16) : payload;
        const strings = extractPrintableStrings(uuidBody, 2);
        const isXmp = /xmp|adobe\.com\/xap|rdf:RDF/i.test(strings);
        const isC2pa = /c2pa|jumbf|contentcredentials/i.test(strings);
        entries.push(
          createMetadataEntry({
            kind: isC2pa ? "c2pa" : isXmp ? "xmp" : "other",
            label: isC2pa
              ? "C2PA UUID Box"
              : isXmp
                ? "XMP UUID Box"
                : "UUID Box",
            rawValue: strings,
            size: box.end - box.start,
          })
        );
      } else if (box.type === "colr") {
        const colrType = payload.length >= 4 ? ascii(payload, 0, 4) : "";
        if (colrType === "prof" || colrType === "rICC") {
          entries.push(
            createMetadataEntry({
              kind: "icc",
              label: `ICC Color Profile (${colrType})`,
              rawValue: extractPrintableStrings(payload.subarray(4)),
              size: box.end - box.start,
            })
          );
        }
      } else if (CONTAINER_BOXES.has(box.type)) {
        // meta and iinf are FullBoxes with 4-byte version+flags; iinf also has 2/4-byte count
        if (box.type === "meta") {
          walk(payloadStart + 4, box.end);
        } else if (box.type === "iinf") {
          const version = bytes[payloadStart] ?? 0;
          const countSize = version === 0 ? 2 : 4;
          walk(payloadStart + 4 + countSize, box.end);
        } else {
          walk(payloadStart, box.end);
        }
      }

      cursor = box.end;
    }
  }

  walk(0, bytes.length);

  for (const info of itemInfos) {
    if (info.itemType === "Exif") {
      const payload = readItemPayload(
        bytes,
        itemLocations.get(info.itemId),
        idatPayloadStart
      );
      let summary = "";
      let size = 0;
      if (payload) {
        size = payload.length;
        // ISO-BMFF Exif item starts with 4-byte BE exif_tiff_header_offset
        const tiffOffset =
          payload.length >= 4 ? 4 + readUint32BE(payload, 0) : 0;
        const exifData =
          tiffOffset < payload.length ? payload.subarray(tiffOffset) : payload;
        summary = parseExifSummary(exifData);
      }
      entries.push(
        createMetadataEntry({
          kind: "exif",
          label: "EXIF (ISO-BMFF item)",
          key: info.itemName || undefined,
          rawValue: summary,
          size,
        })
      );
    } else if (info.itemType === "mime") {
      const isXmp =
        /rdf\+xml|xmp/i.test(info.contentType) || /xmp/i.test(info.itemName);
      const payload = readItemPayload(
        bytes,
        itemLocations.get(info.itemId),
        idatPayloadStart
      );
      entries.push(
        createMetadataEntry({
          kind: isXmp ? "xmp" : "other",
          label: isXmp ? "XMP (ISO-BMFF mime item)" : `MIME Item (${info.contentType || "unknown"})`,
          key: info.itemName || info.contentType || undefined,
          rawValue: payload ? decodeUtf8(payload) : undefined,
          size: payload?.length ?? 0,
        })
      );
    }
  }

  return entries;
}

export function createIsobmffHandler(targetFormat: "avif" | "heic"): FormatHandler {
  return {
    format: targetFormat,

    canHandle(bytes: Uint8Array): boolean {
      return detectFormat(bytes) === targetFormat;
    },

    inspect(bytes: Uint8Array): MetadataEntry[] {
      return inspectIsobmff(bytes);
    },

    strip(): StripResult {
      throw new UnsupportedOperationError(
        `Lossless metadata stripping is not supported for ${targetFormat.toUpperCase()}; use re-encode fallback`
      );
    },
  };
}

export const avifHandler = createIsobmffHandler("avif");
export const heicHandler = createIsobmffHandler("heic");
