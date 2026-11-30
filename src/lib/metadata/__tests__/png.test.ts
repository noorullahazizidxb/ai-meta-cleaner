import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { CorruptImageError, inspectImage, stripImage } from "../index";

const FIXTURE_PATH = path.resolve(__dirname, "fixtures/ai-sd-comfy.png");

describe("PNG metadata handler", () => {
  const fixture = new Uint8Array(fs.readFileSync(FIXTURE_PATH));

  it("inspects tEXt, iTXt, zTXt, eXIf, caBX, tIME, and iCCP with AI signals", () => {
    const inspection = inspectImage(fixture);
    expect(inspection.format).toBe("png");
    expect(inspection.aiSignals).toBeGreaterThanOrEqual(5);

    const keys = inspection.entries.map((e) => e.key).filter(Boolean);
    expect(keys).toContain("parameters");
    expect(keys).toContain("prompt");
    expect(keys).toContain("workflow");

    const kinds = new Set(inspection.entries.map((e) => e.kind));
    expect(kinds).toContain("text");
    expect(kinds).toContain("exif");
    expect(kinds).toContain("c2pa");
    expect(kinds).toContain("icc");
    expect(kinds).toContain("other");
  });

  it("strips AI chunks cleanly while keeping ICC when keepIcc=true and preserving pixels", async () => {
    const result = stripImage(fixture, { keepIcc: true });
    expect(result.removed.length).toBeGreaterThanOrEqual(6);
    expect(result.kept.some((e) => e.kind === "icc")).toBe(true);

    const reinspected = inspectImage(result.bytes);
    expect(reinspected.aiSignals).toBe(0);
    expect(reinspected.entries.every((e) => e.kind === "icc")).toBe(true);

    const latin1 = Buffer.from(result.bytes).toString("latin1").toLowerCase();
    for (const marker of [
      "negative prompt",
      "steps: 20",
      "ksampler",
      "automatic1111",
      "c2pa",
      "trainedalgorithmicmedia",
    ]) {
      expect(latin1).not.toContain(marker);
    }

    const cleanMeta = await sharp(result.bytes).metadata();
    expect(cleanMeta.width).toBe(16);
    expect(cleanMeta.height).toBe(16);
    expect(cleanMeta.hasProfile).toBe(true);

    const origRaw = await sharp(fixture).raw().toBuffer();
    const cleanRaw = await sharp(result.bytes).raw().toBuffer();
    expect(Buffer.compare(origRaw, cleanRaw)).toBe(0);
  });

  it("strips ICC when keepIcc=false while keeping rendering chunks intact", async () => {
    const result = stripImage(fixture, { keepIcc: false });
    expect(result.kept).toHaveLength(0);
    expect(result.removed.some((e) => e.kind === "icc")).toBe(true);

    const reinspected = inspectImage(result.bytes);
    expect(reinspected.entries).toHaveLength(0);

    const cleanMeta = await sharp(result.bytes).metadata();
    expect(cleanMeta.hasProfile).toBe(false);

    const origRaw = await sharp(fixture).raw().toBuffer();
    const cleanRaw = await sharp(result.bytes).raw().toBuffer();
    expect(Buffer.compare(origRaw, cleanRaw)).toBe(0);
  });

  it("decompresses compressed iTXt chunks", async () => {
    const base = await sharp({
      create: { width: 4, height: 4, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .png()
      .toBuffer();

    const iendOffset = base.lastIndexOf(Buffer.from("IEND", "ascii")) - 4;
    const itxtData = Buffer.concat([
      Buffer.from("Description\0", "utf8"),
      Buffer.from([1, 0]), // compressed=1, method=0
      Buffer.from("\0\0", "utf8"),
      zlib.deflateSync(Buffer.from("Made with AI Ideogram", "utf8")),
    ]);
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(itxtData.length, 0);
    const typeBuf = Buffer.from("iTXt", "ascii");
    const crcVal = zlib.crc32(Buffer.concat([typeBuf, itxtData]));
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crcVal >>> 0, 0);

    const combined = new Uint8Array(
      Buffer.concat([base.subarray(0, iendOffset), lenBuf, typeBuf, itxtData, crcBuf, base.subarray(iendOffset)])
    );

    const inspection = inspectImage(combined);
    const entry = inspection.entries.find((e) => e.key === "Description");
    expect(entry?.value).toBe("Made with AI Ideogram");
    expect(entry?.aiSignal).toBe(true);
  });

  it("is idempotent across repeated strips", () => {
    const first = stripImage(fixture, { keepIcc: true });
    const second = stripImage(first.bytes, { keepIcc: true });
    expect(Buffer.compare(first.bytes, second.bytes)).toBe(0);
    expect(second.removed).toHaveLength(0);
  });

  it("throws CorruptImageError on CRC mismatch or missing IEND", () => {
    const badCrc = new Uint8Array(fixture);
    const lastIdx = badCrc.length - 1;
    badCrc[lastIdx] = (badCrc[lastIdx] ?? 0) ^ 0xff;
    expect(() => inspectImage(badCrc)).toThrow(CorruptImageError);

    const truncated = fixture.subarray(0, 24);
    expect(() => inspectImage(truncated)).toThrow(CorruptImageError);
  });

  it("drops trailing data after IEND and preserves pixels", async () => {
    const cleanBase = await sharp({
      create: { width: 8, height: 8, channels: 3, background: { r: 25, g: 160, b: 95 } },
    })
      .png()
      .toBuffer();

    const appended = Buffer.from("c2pa trainedAlgorithmicMedia trailing after IEND", "utf8");
    const withTrailing = new Uint8Array(Buffer.concat([cleanBase, appended]));

    const inspection = inspectImage(withTrailing);
    const trailingEntry = inspection.entries.find(
      (e) => e.label === "Trailing data after IEND"
    );
    expect(trailingEntry).toBeDefined();
    expect(trailingEntry?.kind).toBe("other");
    expect(trailingEntry?.aiSignal).toBe(true);

    const stripped = stripImage(withTrailing, { keepIcc: true });
    expect(stripped.removed.some((e) => e.label === "Trailing data after IEND")).toBe(true);
    expect(Buffer.from(stripped.bytes).toString("latin1")).not.toContain("c2pa");
    expect(Buffer.compare(stripped.bytes, cleanBase)).toBe(0);

    const origRaw = await sharp(cleanBase).raw().toBuffer();
    const cleanRaw = await sharp(stripped.bytes).raw().toBuffer();
    expect(Buffer.compare(origRaw, cleanRaw)).toBe(0);
  });
});
