import { ascii, equalsAscii, readUint32BE, startsWithBytes } from "./bytes";
import type { ImageFormat } from "./types";

const JPEG_MAGIC = [0xff, 0xd8, 0xff] as const;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

const AVIF_BRANDS = new Set(["avif", "avis"]);
const HEIC_BRANDS = new Set(["heic", "heix", "mif1", "msf1"]);
const SPECIFIC_HEIC_BRANDS = new Set(["heic", "heix"]);

function detectIsobmffFormat(bytes: Uint8Array): ImageFormat {
  if (bytes.length < 12 || !equalsAscii(bytes, 4, "ftyp")) {
    return "unknown";
  }

  const boxSize = readUint32BE(bytes, 0);
  const ftypEnd =
    boxSize >= 12 ? Math.min(boxSize, bytes.length) : bytes.length;
  const majorBrand = ascii(bytes, 8, 12);

  if (AVIF_BRANDS.has(majorBrand)) {
    return "avif";
  }
  if (SPECIFIC_HEIC_BRANDS.has(majorBrand)) {
    return "heic";
  }

  const compatBrands: string[] = [];
  for (let offset = 16; offset + 4 <= ftypEnd; offset += 4) {
    compatBrands.push(ascii(bytes, offset, offset + 4));
  }

  if (compatBrands.some((b) => AVIF_BRANDS.has(b))) {
    return "avif";
  }
  if (compatBrands.some((b) => SPECIFIC_HEIC_BRANDS.has(b))) {
    return "heic";
  }
  if (HEIC_BRANDS.has(majorBrand) || compatBrands.some((b) => HEIC_BRANDS.has(b))) {
    return "heic";
  }

  return "unknown";
}

export function detectFormat(bytes: Uint8Array): ImageFormat {
  if (startsWithBytes(bytes, JPEG_MAGIC)) {
    return "jpeg";
  }
  if (startsWithBytes(bytes, PNG_MAGIC)) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    equalsAscii(bytes, 0, "RIFF") &&
    equalsAscii(bytes, 8, "WEBP")
  ) {
    return "webp";
  }
  return detectIsobmffFormat(bytes);
}
