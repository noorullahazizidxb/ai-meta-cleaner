import { describe, expect, it } from "vitest";
import { buildCleanFilename } from "../filename";
import { selectReencodeStrategy } from "../reencode";

describe("selectReencodeStrategy", () => {
  it("selects JPEG at quality 0.95 for jpeg input", () => {
    expect(selectReencodeStrategy("jpeg")).toEqual({
      sourceFormat: "jpeg",
      targetFormat: "jpeg",
      targetMimeType: "image/jpeg",
      outputExtension: "jpg",
      quality: 0.95,
      lossless: false,
    });
  });

  it("selects WebP at quality 0.95 for webp input", () => {
    expect(selectReencodeStrategy("webp")).toEqual({
      sourceFormat: "webp",
      targetFormat: "webp",
      targetMimeType: "image/webp",
      outputExtension: "webp",
      quality: 0.95,
      lossless: false,
    });
  });

  it("selects lossless PNG for png, avif, heic, and unknown inputs", () => {
    for (const fmt of ["png", "avif", "heic", "unknown"] as const) {
      expect(selectReencodeStrategy(fmt)).toEqual({
        sourceFormat: fmt,
        targetFormat: "png",
        targetMimeType: "image/png",
        outputExtension: "png",
        quality: undefined,
        lossless: true,
      });
    }
  });
});

describe("buildCleanFilename", () => {
  it("preserves original extension for lossless outputs", () => {
    expect(buildCleanFilename("portrait.jpeg", "jpeg")).toBe("portrait.clean.jpeg");
    expect(buildCleanFilename("render.png", "png")).toBe("render.clean.png");
  });

  it("uses overridden extension when re-encoded to PNG", () => {
    expect(buildCleanFilename("photo.avif", "png", "png")).toBe("photo.clean.png");
    expect(buildCleanFilename("shot.heic", "png", "png")).toBe("shot.clean.png");
  });
});
