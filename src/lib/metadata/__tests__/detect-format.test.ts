import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detectFormat } from "../detect-format";

const FIXTURES_DIR = path.resolve(__dirname, "fixtures");

function makeFtyp(majorBrand: string, compatBrands: string[] = []): Uint8Array {
  const size = 16 + compatBrands.length * 4;
  const buf = new Uint8Array(size);
  buf[0] = (size >>> 24) & 0xff;
  buf[1] = (size >>> 16) & 0xff;
  buf[2] = (size >>> 8) & 0xff;
  buf[3] = size & 0xff;
  buf.set(Buffer.from("ftyp", "ascii"), 4);
  buf.set(Buffer.from(majorBrand, "ascii"), 8);
  compatBrands.forEach((brand, idx) => {
    buf.set(Buffer.from(brand, "ascii"), 16 + idx * 4);
  });
  return buf;
}

describe("detectFormat", () => {
  it("detects formats from real fixtures", () => {
    expect(detectFormat(fs.readFileSync(path.join(FIXTURES_DIR, "ai-firefly.jpg")))).toBe("jpeg");
    expect(detectFormat(fs.readFileSync(path.join(FIXTURES_DIR, "ai-sd-comfy.png")))).toBe("png");
    expect(detectFormat(fs.readFileSync(path.join(FIXTURES_DIR, "ai-webp.webp")))).toBe("webp");
    expect(detectFormat(fs.readFileSync(path.join(FIXTURES_DIR, "ai-avif.avif")))).toBe("avif");
  });

  it("detects JPEG, PNG, and WebP magic bytes", () => {
    expect(detectFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(
      detectFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ).toBe("png");
    expect(detectFormat(Buffer.from("RIFF\x10\x00\x00\x00WEBP", "latin1"))).toBe("webp");
  });

  it("distinguishes AVIF and HEIC ftyp brands", () => {
    expect(detectFormat(makeFtyp("avif"))).toBe("avif");
    expect(detectFormat(makeFtyp("avis", ["mif1", "msf1"]))).toBe("avif");
    expect(detectFormat(makeFtyp("mif1", ["avif", "miaf"]))).toBe("avif");

    expect(detectFormat(makeFtyp("heic"))).toBe("heic");
    expect(detectFormat(makeFtyp("heix"))).toBe("heic");
    expect(detectFormat(makeFtyp("mif1", ["heic"]))).toBe("heic");
    expect(detectFormat(makeFtyp("msf1", ["hevc"]))).toBe("heic");
  });

  it("returns unknown for unrecognized or short buffers", () => {
    expect(detectFormat(new Uint8Array([]))).toBe("unknown");
    expect(detectFormat(new Uint8Array([0x00, 0x01, 0x02]))).toBe("unknown");
    expect(detectFormat(makeFtyp("mp41", ["isom"]))).toBe("unknown");
    expect(detectFormat(Buffer.from("RIFF\x10\x00\x00\x00WAVE", "latin1"))).toBe("unknown");
  });
});
