export const MAX_METADATA_VALUE_LENGTH = 2000;

const utf8Decoder = new TextDecoder("utf-8", { fatal: false });
const latin1Decoder = new TextDecoder("latin1", { fatal: false });
const utf16BeDecoder = new TextDecoder("utf-16be", { fatal: false });
const utf16LeDecoder = new TextDecoder("utf-16le", { fatal: false });

export function readUint16BE(bytes: Uint8Array, offset: number): number {
  const b0 = bytes[offset] ?? 0;
  const b1 = bytes[offset + 1] ?? 0;
  return (b0 << 8) | b1;
}

export function readUint16LE(bytes: Uint8Array, offset: number): number {
  const b0 = bytes[offset] ?? 0;
  const b1 = bytes[offset + 1] ?? 0;
  return b0 | (b1 << 8);
}

export function readUint32BE(bytes: Uint8Array, offset: number): number {
  const b0 = bytes[offset] ?? 0;
  const b1 = bytes[offset + 1] ?? 0;
  const b2 = bytes[offset + 2] ?? 0;
  const b3 = bytes[offset + 3] ?? 0;
  return ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
}

export function readUint32LE(bytes: Uint8Array, offset: number): number {
  const b0 = bytes[offset] ?? 0;
  const b1 = bytes[offset + 1] ?? 0;
  const b2 = bytes[offset + 2] ?? 0;
  const b3 = bytes[offset + 3] ?? 0;
  return (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0;
}

export function readUintNBE(
  bytes: Uint8Array,
  offset: number,
  byteCount: number
): number {
  let value = 0;
  for (let i = 0; i < byteCount; i++) {
    value = value * 256 + (bytes[offset + i] ?? 0);
  }
  return value;
}

export function writeUint32BE(value: number): Uint8Array {
  const out = new Uint8Array(4);
  out[0] = (value >>> 24) & 0xff;
  out[1] = (value >>> 16) & 0xff;
  out[2] = (value >>> 8) & 0xff;
  out[3] = value & 0xff;
  return out;
}

export function writeUint32LE(value: number): Uint8Array {
  const out = new Uint8Array(4);
  out[0] = value & 0xff;
  out[1] = (value >>> 8) & 0xff;
  out[2] = (value >>> 16) & 0xff;
  out[3] = (value >>> 24) & 0xff;
  return out;
}

export function ascii(bytes: Uint8Array, start = 0, end = bytes.length): string {
  const clampedStart = Math.max(0, start);
  const clampedEnd = Math.min(bytes.length, end);
  let out = "";
  for (let i = clampedStart; i < clampedEnd; i++) {
    const code = bytes[i] ?? 0;
    out += String.fromCharCode(code);
  }
  return out;
}

export function equalsAscii(
  bytes: Uint8Array,
  offset: number,
  expected: string
): boolean {
  if (offset < 0 || offset + expected.length > bytes.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

export function startsWithBytes(
  bytes: Uint8Array,
  prefix: readonly number[],
  offset = 0
): boolean {
  if (offset < 0 || offset + prefix.length > bytes.length) {
    return false;
  }
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[offset + i] !== prefix[i]) {
      return false;
    }
  }
  return true;
}

export function decodeUtf8(bytes: Uint8Array): string {
  return utf8Decoder.decode(bytes);
}

export function decodeLatin1(bytes: Uint8Array): string {
  return latin1Decoder.decode(bytes);
}

export function decodeUtf16(bytes: Uint8Array, littleEndian: boolean): string {
  return littleEndian ? utf16LeDecoder.decode(bytes) : utf16BeDecoder.decode(bytes);
}

export function concat(chunks: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export function indexOfByte(
  bytes: Uint8Array,
  target: number,
  start = 0,
  end = bytes.length
): number {
  const limit = Math.min(bytes.length, end);
  for (let i = Math.max(0, start); i < limit; i++) {
    if (bytes[i] === target) {
      return i;
    }
  }
  return -1;
}

export function extractPrintableStrings(bytes: Uint8Array, minLength = 4): string {
  const parts: string[] = [];
  let current = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i] ?? 0;
    const isPrintable = (b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d;
    if (isPrintable) {
      current += String.fromCharCode(b);
    } else {
      if (current.trim().length >= minLength) {
        parts.push(current.trim());
      }
      current = "";
    }
  }
  if (current.trim().length >= minLength) {
    parts.push(current.trim());
  }
  return parts.join(" | ");
}

export function truncateValue(
  value: string | undefined,
  maxLength = MAX_METADATA_VALUE_LENGTH
): string | undefined {
  if (value === undefined) return undefined;
  const cleaned = value.replace(/\0+$/g, "").trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 3)}...`;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(...segments: Uint8Array[]): number {
  let c = 0xffffffff;
  for (const segment of segments) {
    for (let i = 0; i < segment.length; i++) {
      const b = segment[i] ?? 0;
      const idx = (c ^ b) & 0xff;
      c = (CRC32_TABLE[idx] ?? 0) ^ (c >>> 8);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}
