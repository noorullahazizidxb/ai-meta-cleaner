import {
  ascii,
  decodeLatin1,
  decodeUtf16,
  decodeUtf8,
  equalsAscii,
  extractPrintableStrings,
  readUint16BE,
  readUint16LE,
  readUint32BE,
  readUint32LE,
} from "./bytes";

const IFD_TAG_NAMES: Record<number, string> = {
  0x010e: "ImageDescription",
  0x010f: "Make",
  0x0110: "Model",
  0x0131: "Software",
  0x0132: "DateTime",
  0x013b: "Artist",
  0x8298: "Copyright",
  0x9286: "UserComment",
};

const EXIF_IFD_POINTER_TAG = 0x8769;
const TIFF_TYPE_ASCII = 2;
const TIFF_TYPE_LONG = 4;
const TIFF_TYPE_UNDEFINED = 7;

interface TiffReader {
  bytes: Uint8Array;
  littleEndian: boolean;
  readU16: (offset: number) => number;
  readU32: (offset: number) => number;
}

function createTiffReader(tiffBytes: Uint8Array): TiffReader | null {
  if (tiffBytes.length < 8) return null;

  let littleEndian: boolean;
  if (tiffBytes[0] === 0x49 && tiffBytes[1] === 0x49) {
    littleEndian = true;
  } else if (tiffBytes[0] === 0x4d && tiffBytes[1] === 0x4d) {
    littleEndian = false;
  } else {
    return null;
  }

  const readU16 = (o: number) =>
    littleEndian ? readUint16LE(tiffBytes, o) : readUint16BE(tiffBytes, o);
  const readU32 = (o: number) =>
    littleEndian ? readUint32LE(tiffBytes, o) : readUint32BE(tiffBytes, o);

  if (readU16(2) !== 42) return null;

  return { bytes: tiffBytes, littleEndian, readU16, readU32 };
}

function readTagBytes(
  reader: TiffReader,
  entryOffset: number,
  count: number
): Uint8Array | null {
  if (count === 0) return null;
  const valueOffset =
    count <= 4 ? entryOffset + 8 : reader.readU32(entryOffset + 8);
  if (valueOffset < 0 || valueOffset >= reader.bytes.length) {
    return null;
  }
  const end = Math.min(reader.bytes.length, valueOffset + count);
  return reader.bytes.subarray(valueOffset, end);
}

function decodeUserComment(raw: Uint8Array, littleEndian: boolean): string {
  if (raw.length >= 8) {
    const prefix = ascii(raw, 0, 8);
    const body = raw.subarray(8);
    if (prefix.startsWith("ASCII")) {
      return decodeLatin1(body).replace(/\0+$/g, "").trim();
    }
    if (prefix.startsWith("UNICODE")) {
      return decodeUtf16(body, littleEndian).replace(/\0+$/g, "").trim();
    }
    if (prefix === "\0\0\0\0\0\0\0\0") {
      return decodeUtf8(body).replace(/\0+$/g, "").trim();
    }
  }
  return decodeUtf8(raw).replace(/\0+$/g, "").trim();
}

function parseIfd(
  reader: TiffReader,
  ifdOffset: number,
  visited: Set<number>,
  outTags: string[]
): void {
  if (
    ifdOffset < 8 ||
    ifdOffset + 2 > reader.bytes.length ||
    visited.has(ifdOffset)
  ) {
    return;
  }
  visited.add(ifdOffset);

  const entryCount = reader.readU16(ifdOffset);
  const maxEntries = Math.min(
    entryCount,
    Math.floor((reader.bytes.length - ifdOffset - 2) / 12)
  );

  for (let i = 0; i < maxEntries; i++) {
    const entryOffset = ifdOffset + 2 + i * 12;
    const tag = reader.readU16(entryOffset);
    const type = reader.readU16(entryOffset + 2);
    const count = reader.readU32(entryOffset + 4);

    if (tag === EXIF_IFD_POINTER_TAG && type === TIFF_TYPE_LONG && count === 1) {
      const subIfdOffset = reader.readU32(entryOffset + 8);
      parseIfd(reader, subIfdOffset, visited, outTags);
      continue;
    }

    const tagName = IFD_TAG_NAMES[tag];
    if (!tagName) continue;

    const raw = readTagBytes(reader, entryOffset, count);
    if (!raw) continue;

    let decoded = "";
    if (type === TIFF_TYPE_ASCII) {
      decoded = decodeUtf8(raw).replace(/\0+$/g, "").trim();
    } else if (tag === 0x9286 && type === TIFF_TYPE_UNDEFINED) {
      decoded = decodeUserComment(raw, reader.littleEndian);
    } else if (type === TIFF_TYPE_UNDEFINED) {
      decoded = extractPrintableStrings(raw, 2);
    }

    if (decoded.length > 0) {
      outTags.push(`${tagName}: ${decoded}`);
    }
  }
}

/**
 * Parses basic EXIF IFD0/ExifIFD tags (both little- and big-endian TIFF),
 * falling back to printable string extraction if TIFF parsing yields no tags.
 */
export function parseExifSummary(exifPayload: Uint8Array): string {
  const tiffBytes = equalsAscii(exifPayload, 0, "Exif\0\0")
    ? exifPayload.subarray(6)
    : exifPayload;

  const reader = createTiffReader(tiffBytes);
  if (reader) {
    const ifd0Offset = reader.readU32(4);
    const tags: string[] = [];
    parseIfd(reader, ifd0Offset, new Set<number>(), tags);
    if (tags.length > 0) {
      return tags.join("\n");
    }
  }

  return extractPrintableStrings(tiffBytes);
}
