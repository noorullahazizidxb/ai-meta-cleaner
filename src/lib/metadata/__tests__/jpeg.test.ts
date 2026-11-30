import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { CorruptImageError, inspectImage, stripImage } from "../index";
import { executeClean } from "../../../workers/metadata.worker";

const FIXTURE_PATH = path.resolve(__dirname, "fixtures/ai-firefly.jpg");

describe("JPEG metadata handler", () => {
  const fixture = new Uint8Array(fs.readFileSync(FIXTURE_PATH));

  it("inspects EXIF, XMP, IPTC, C2PA, COM, and ICC entries with AI signals", () => {
    const inspection = inspectImage(fixture);
    expect(inspection.format).toBe("jpeg");
    expect(inspection.aiSignals).toBeGreaterThanOrEqual(4);
    expect(inspection.totalMetadataBytes).toBeGreaterThan(0);

    const kinds = new Set(inspection.entries.map((e) => e.kind));
    expect(kinds).toContain("exif");
    expect(kinds).toContain("xmp");
    expect(kinds).toContain("iptc");
    expect(kinds).toContain("c2pa");
    expect(kinds).toContain("comment");
    expect(kinds).toContain("icc");

    const exifEntry = inspection.entries.find((e) => e.kind === "exif");
    expect(exifEntry?.value).toContain("Software: Adobe Firefly");
    expect(exifEntry?.aiSignal).toBe(true);
  });

  it("strips AI metadata while keeping ICC when keepIcc=true and preserving pixels", async () => {
    const result = stripImage(fixture, { keepIcc: true });
    expect(result.removed.length).toBeGreaterThanOrEqual(5);
    expect(result.kept.some((e) => e.kind === "icc")).toBe(true);

    const reinspected = inspectImage(result.bytes);
    expect(reinspected.aiSignals).toBe(0);
    expect(reinspected.entries.every((e) => e.kind === "icc")).toBe(true);

    const latin1 = Buffer.from(result.bytes).toString("latin1").toLowerCase();
    for (const marker of [
      "adobe firefly",
      "trainedalgorithmicmedia",
      "c2pa",
      "jumb",
      "contentcredentials",
      "made with ai",
      "photoshop 3.0",
      "exif\0\0",
    ]) {
      expect(latin1).not.toContain(marker);
    }

    const origMeta = await sharp(fixture).metadata();
    const cleanMeta = await sharp(result.bytes).metadata();
    expect(cleanMeta.width).toBe(16);
    expect(cleanMeta.height).toBe(16);
    expect(cleanMeta.hasProfile).toBe(true);
    expect(cleanMeta.width).toBe(origMeta.width);

    const origRaw = await sharp(fixture).raw().toBuffer();
    const cleanRaw = await sharp(result.bytes).raw().toBuffer();
    expect(Buffer.compare(origRaw, cleanRaw)).toBe(0);
  });

  it("also strips ICC when keepIcc=false", async () => {
    const result = stripImage(fixture, { keepIcc: false });
    expect(result.kept).toHaveLength(0);
    expect(result.removed.some((e) => e.kind === "icc")).toBe(true);

    const reinspected = inspectImage(result.bytes);
    expect(reinspected.entries).toHaveLength(0);

    const cleanMeta = await sharp(result.bytes).metadata();
    expect(cleanMeta.hasProfile).toBe(false);
    expect(cleanMeta.width).toBe(16);
    expect(cleanMeta.height).toBe(16);
  });

  it("is idempotent across repeated strips", () => {
    const first = stripImage(fixture, { keepIcc: true });
    const second = stripImage(first.bytes, { keepIcc: true });
    expect(Buffer.compare(first.bytes, second.bytes)).toBe(0);
    expect(second.removed).toHaveLength(0);
  });

  it("preserves APP14 Adobe color transform segment and parses big-endian EXIF", () => {
    // Build minimal JPEG with big-endian EXIF + APP14 + SOS + EOI
    const tiffBE = Buffer.alloc(34);
    tiffBE.write("MM", 0, "ascii");
    tiffBE.writeUInt16BE(42, 2);
    tiffBE.writeUInt32BE(8, 4);
    tiffBE.writeUInt16BE(1, 8); // 1 entry
    tiffBE.writeUInt16BE(0x0131, 10); // Software
    tiffBE.writeUInt16BE(2, 12); // ASCII
    tiffBE.writeUInt32BE(8, 14); // length 8
    tiffBE.writeUInt32BE(26, 18); // offset 26
    tiffBE.write("Flux.1\0\0", 26, "ascii");

    const app1Payload = Buffer.concat([Buffer.from("Exif\0\0", "ascii"), tiffBE]);
    const app1 = Buffer.alloc(4 + app1Payload.length);
    app1[0] = 0xff;
    app1[1] = 0xe1;
    app1.writeUInt16BE(2 + app1Payload.length, 2);
    app1Payload.copy(app1, 4);

    const app14 = Buffer.from([
      0xff, 0xee, 0x00, 0x0e, 0x41, 0x64, 0x6f, 0x62, 0x65, 0x00, 0x64, 0x00,
      0x00, 0x00, 0x00, 0x00,
    ]);
    const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xff, 0xd9]);
    const jpeg = new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xd8]), app1, app14, sos]));

    const inspection = inspectImage(jpeg);
    expect(inspection.entries[0]?.value).toContain("Software: Flux.1");
    expect(inspection.aiSignals).toBe(1);

    const stripped = stripImage(jpeg, { keepIcc: false });
    expect(Buffer.from(stripped.bytes).includes(app14)).toBe(true);
    expect(inspectImage(stripped.bytes).entries).toHaveLength(0);
  });

  it("throws CorruptImageError on truncated or malformed JPEG", () => {
    expect(() => inspectImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x20]))).toThrow(
      CorruptImageError
    );
    expect(() => inspectImage(new Uint8Array([0xff, 0xd8, 0xff, 0x00]))).toThrow(
      CorruptImageError
    );
  });

  it("removes trailing bytes after EOI containing C2PA/trainedAlgorithmicMedia and preserves pixels", async () => {
    const cleanBase = await sharp({
      create: { width: 16, height: 16, channels: 3, background: { r: 40, g: 120, b: 200 } },
    })
      .jpeg({ quality: 90 })
      .toBuffer();

    const appended = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10]),
      Buffer.from("c2pa trainedAlgorithmicMedia MPF secondary image", "utf8"),
      Buffer.from([0xff, 0xd9]),
    ]);
    const withTrailing = new Uint8Array(Buffer.concat([cleanBase, appended]));

    const inspection = inspectImage(withTrailing);
    const trailingEntry = inspection.entries.find(
      (e) => e.label === "Trailing data after EOI"
    );
    expect(trailingEntry).toBeDefined();
    expect(trailingEntry?.kind).toBe("other");
    expect(trailingEntry?.aiSignal).toBe(true);
    expect(trailingEntry?.size).toBe(appended.length);

    const stripped = stripImage(withTrailing, { keepIcc: true });
    expect(stripped.removed.some((e) => e.label === "Trailing data after EOI")).toBe(true);
    expect(stripped.bytes[stripped.bytes.length - 2]).toBe(0xff);
    expect(stripped.bytes[stripped.bytes.length - 1]).toBe(0xd9);

    const latin1 = Buffer.from(stripped.bytes).toString("latin1").toLowerCase();
    expect(latin1).not.toContain("c2pa");
    expect(latin1).not.toContain("trainedalgorithmicmedia");

    const origRaw = await sharp(cleanBase).raw().toBuffer();
    const cleanRaw = await sharp(stripped.bytes).raw().toBuffer();
    expect(Buffer.compare(origRaw, cleanRaw)).toBe(0);

    // Verify worker executeClean also surfaces the removed trailing entry
    const workerRes = await executeClean({
      bytes: withTrailing,
      keepIcc: true,
      reencodeFallback: false,
      format: "jpeg",
      entries: inspection.entries,
    });
    expect(workerRes.removed.some((e) => e.label === "Trailing data after EOI")).toBe(true);
    expect(Buffer.compare(workerRes.bytes, stripped.bytes)).toBe(0);
  });

  it("handles progressive JPEGs, inter-scan metadata, and RST/byte-stuffed entropy data", async () => {
    const progressive = await sharp({
      create: { width: 24, height: 24, channels: 3, background: { r: 90, g: 180, b: 60 } },
    })
      .jpeg({ quality: 88, progressive: true })
      .toBuffer();

    // Inject a COM segment right before the second SOS in the progressive stream
    const firstSos = progressive.indexOf(Buffer.from([0xff, 0xda]));
    const secondSos = progressive.indexOf(Buffer.from([0xff, 0xda]), firstSos + 2);
    expect(secondSos).toBeGreaterThan(firstSos);

    const comPayload = Buffer.from("Inter-scan Made with AI comment", "utf8");
    const comSeg = Buffer.alloc(4 + comPayload.length);
    comSeg[0] = 0xff;
    comSeg[1] = 0xfe;
    comSeg.writeUInt16BE(2 + comPayload.length, 2);
    comPayload.copy(comSeg, 4);

    const trailing = Buffer.from("c2pa trailing bytes", "utf8");
    const mutated = new Uint8Array(
      Buffer.concat([
        progressive.subarray(0, secondSos),
        comSeg,
        progressive.subarray(secondSos),
        trailing,
      ])
    );

    const inspection = inspectImage(mutated);
    expect(inspection.entries.some((e) => e.kind === "comment" && e.aiSignal)).toBe(true);
    expect(inspection.entries.some((e) => e.label === "Trailing data after EOI" && e.aiSignal)).toBe(true);

    const stripped = stripImage(mutated, { keepIcc: true });
    expect(inspectImage(stripped.bytes).entries).toHaveLength(0);

    const origRaw = await sharp(progressive).raw().toBuffer();
    const cleanRaw = await sharp(stripped.bytes).raw().toBuffer();
    expect(Buffer.compare(origRaw, cleanRaw)).toBe(0);
  });
});
