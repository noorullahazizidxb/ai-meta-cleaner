import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CorruptImageError,
  UnsupportedFormatError,
  UnsupportedOperationError,
  inspectImage,
  stripImage,
} from "../index";

const AVIF_FIXTURE = path.resolve(__dirname, "fixtures/ai-avif.avif");

function makeBox(type: string, payload: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(8 + payload.length, 0);
  header.write(type, 4, "ascii");
  return Buffer.concat([header, payload]);
}

describe("ISO-BMFF (AVIF / HEIC) handler", () => {
  const avifFixture = new Uint8Array(fs.readFileSync(AVIF_FIXTURE));

  it("inspects EXIF and ICC metadata from real AVIF fixture", () => {
    const inspection = inspectImage(avifFixture);
    expect(inspection.format).toBe("avif");
    expect(inspection.aiSignals).toBeGreaterThanOrEqual(1);

    const exif = inspection.entries.find((e) => e.kind === "exif");
    expect(exif?.value).toContain("Adobe Firefly");
    expect(exif?.aiSignal).toBe(true);
    expect(inspection.entries.some((e) => e.kind === "icc")).toBe(true);
  });

  it("detects jumb/c2pa and uuid XMP boxes in HEIC containers", () => {
    const ftyp = makeBox("ftyp", Buffer.from("heic\x00\x00\x00\x00heicmif1", "ascii"));
    const jumb = makeBox("jumb", Buffer.from("c2pa.contentcredentials.trainedAlgorithmicMedia", "utf8"));
    const uuid = makeBox(
      "uuid",
      Buffer.concat([
        Buffer.from("BE7ACFCB97A942E89C71999491E3AFAC", "hex"),
        Buffer.from("<x:xmpmeta>Sora</x:xmpmeta>", "utf8"),
      ])
    );
    const heic = new Uint8Array(Buffer.concat([ftyp, jumb, uuid]));

    const inspection = inspectImage(heic);
    expect(inspection.format).toBe("heic");
    expect(inspection.aiSignals).toBe(2);
    expect(inspection.entries.map((e) => e.kind)).toEqual(["c2pa", "xmp"]);
  });

  it("throws UnsupportedOperationError on strip for AVIF and HEIC", () => {
    expect(() => stripImage(avifFixture, { keepIcc: true })).toThrow(
      UnsupportedOperationError
    );

    const heic = new Uint8Array(
      makeBox("ftyp", Buffer.from("heic\x00\x00\x00\x00heic", "ascii"))
    );
    expect(() => stripImage(heic, { keepIcc: true })).toThrow(
      UnsupportedOperationError
    );
  });

  it("throws CorruptImageError on truncated ISO-BMFF boxes and UnsupportedFormatError on unknown bytes", () => {
    const brokenAvif = new Uint8Array(
      Buffer.concat([
        makeBox("ftyp", Buffer.from("avif\x00\x00\x00\x00avif", "ascii")),
        Buffer.from([0x00, 0x00, 0x01, 0x00, 0x6d, 0x65, 0x74, 0x61]),
      ])
    );
    expect(() => inspectImage(brokenAvif)).toThrow(CorruptImageError);

    expect(() => inspectImage(new Uint8Array([1, 2, 3, 4]))).toThrow(
      UnsupportedFormatError
    );
  });
});
