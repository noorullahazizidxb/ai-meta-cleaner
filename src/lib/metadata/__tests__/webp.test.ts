import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { CorruptImageError, inspectImage, stripImage } from "../index";

const FIXTURE_PATH = path.resolve(__dirname, "fixtures/ai-webp.webp");

describe("WebP metadata handler", () => {
  const fixture = new Uint8Array(fs.readFileSync(FIXTURE_PATH));

  it("inspects EXIF, XMP, and ICCP chunks", () => {
    const inspection = inspectImage(fixture);
    expect(inspection.format).toBe("webp");
    expect(inspection.aiSignals).toBe(2);

    const kinds = new Set(inspection.entries.map((e) => e.kind));
    expect(kinds).toContain("exif");
    expect(kinds).toContain("xmp");
    expect(kinds).toContain("icc");
  });

  it("strips EXIF and XMP while updating VP8X flags and keeping ICC when keepIcc=true", async () => {
    const result = stripImage(fixture, { keepIcc: true });
    expect(result.removed.map((e) => e.kind)).toEqual(["exif", "xmp"]);
    expect(result.kept.map((e) => e.kind)).toEqual(["icc"]);

    // Verify VP8X flags byte: ICC bit (0x20) set, EXIF (0x08) and XMP (0x04) cleared
    expect(Buffer.from(result.bytes.subarray(12, 16)).toString("ascii")).toBe("VP8X");
    const flags = result.bytes[20] ?? 0;
    expect(flags & 0x08).toBe(0);
    expect(flags & 0x04).toBe(0);
    expect(flags & 0x20).toBe(0x20);

    const latin1 = Buffer.from(result.bytes).toString("latin1").toLowerCase();
    expect(latin1).not.toContain("midjourney");
    expect(latin1).not.toContain("trainedalgorithmicmedia");

    const cleanMeta = await sharp(result.bytes).metadata();
    expect(cleanMeta.width).toBe(16);
    expect(cleanMeta.height).toBe(16);
    expect(cleanMeta.hasProfile).toBe(true);

    const origRaw = await sharp(fixture).raw().toBuffer();
    const cleanRaw = await sharp(result.bytes).raw().toBuffer();
    expect(Buffer.compare(origRaw, cleanRaw)).toBe(0);
  });

  it("drops ICCP and clears VP8X ICC flag when keepIcc=false", async () => {
    const result = stripImage(fixture, { keepIcc: false });
    expect(result.kept).toHaveLength(0);
    expect(result.removed.map((e) => e.kind)).toContain("icc");

    const flags = result.bytes[20] ?? 0;
    expect(flags & 0x20).toBe(0);

    const reinspected = inspectImage(result.bytes);
    expect(reinspected.entries).toHaveLength(0);

    const cleanMeta = await sharp(result.bytes).metadata();
    expect(cleanMeta.hasProfile).toBe(false);

    const origRaw = await sharp(fixture).raw().toBuffer();
    const cleanRaw = await sharp(result.bytes).raw().toBuffer();
    expect(Buffer.compare(origRaw, cleanRaw)).toBe(0);
  });

  it("passes simple VP8/VP8L WebP files through unchanged", async () => {
    const simpleWebp = new Uint8Array(
      await sharp({
        create: { width: 8, height: 8, channels: 3, background: { r: 0, g: 0, b: 0 } },
      })
        .webp({ lossless: true })
        .toBuffer()
    );

    const inspection = inspectImage(simpleWebp);
    expect(inspection.entries).toHaveLength(0);

    const stripped = stripImage(simpleWebp, { keepIcc: true });
    expect(Buffer.compare(simpleWebp, stripped.bytes)).toBe(0);
  });

  it("is idempotent across repeated strips", () => {
    const first = stripImage(fixture, { keepIcc: true });
    const second = stripImage(first.bytes, { keepIcc: true });
    expect(Buffer.compare(first.bytes, second.bytes)).toBe(0);
    expect(second.removed).toHaveLength(0);
  });

  it("throws CorruptImageError on truncated WebP", () => {
    expect(() => inspectImage(fixture.subarray(0, 20))).toThrow(CorruptImageError);
  });

  it("drops unknown RIFF chunks and trailing bytes after RIFF size while preserving pixels", async () => {
    const simpleWebp = await sharp({
      create: { width: 8, height: 8, channels: 3, background: { r: 70, g: 130, b: 220 } },
    })
      .webp({ lossless: true })
      .toBuffer();

    // Build an unknown chunk "JUNK" containing AI marker
    const junkPayload = Buffer.from("trainedAlgorithmicMedia unknown chunk", "utf8");
    const pad = junkPayload.length % 2 === 1 ? Buffer.alloc(1, 0) : Buffer.alloc(0);
    const junkHeader = Buffer.alloc(8);
    junkHeader.write("JUNK", 0, "ascii");
    junkHeader.writeUInt32LE(junkPayload.length, 4);
    const junkChunk = Buffer.concat([junkHeader, junkPayload, pad]);

    // Update RIFF size to include JUNK chunk, then append extra bytes AFTER the RIFF size
    const withUnknown = Buffer.concat([simpleWebp, junkChunk]);
    withUnknown.writeUInt32LE(withUnknown.length - 8, 4);

    const trailing = Buffer.from("c2pa appended outside riff size", "utf8");
    const combined = new Uint8Array(Buffer.concat([withUnknown, trailing]));

    const inspection = inspectImage(combined);
    expect(
      inspection.entries.some(
        (e) => e.label === "WebP Chunk (JUNK)" && e.aiSignal
      )
    ).toBe(true);
    expect(
      inspection.entries.some(
        (e) => e.label === "Trailing data after RIFF" && e.aiSignal
      )
    ).toBe(true);

    const stripped = stripImage(combined, { keepIcc: true });
    expect(stripped.removed).toHaveLength(2);
    expect(Buffer.compare(stripped.bytes, simpleWebp)).toBe(0);

    const origRaw = await sharp(simpleWebp).raw().toBuffer();
    const cleanRaw = await sharp(stripped.bytes).raw().toBuffer();
    expect(Buffer.compare(origRaw, cleanRaw)).toBe(0);
  });
});
