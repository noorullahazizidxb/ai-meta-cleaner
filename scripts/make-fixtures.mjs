import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(
  __dirname,
  "../src/lib/metadata/__tests__/fixtures"
);

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Builds a minimal little-endian TIFF buffer with IFD0 ASCII tags.
 */
function buildTiffExif(tags) {
  // Each IFD0 entry is 12 bytes. Header is 8 bytes, count is 2 bytes, next IFD is 4 bytes.
  const entries = Object.entries(tags);
  const ifdSize = 2 + entries.length * 12 + 4;
  let dataOffset = 8 + ifdSize;

  const dataBuffers = [];
  const entryBuffers = [];

  for (const [tagIdStr, value] of entries) {
    const tagId = Number(tagIdStr);
    const strBuf = Buffer.from(`${value}\0`, "utf8");
    const entry = Buffer.alloc(12);
    entry.writeUInt16LE(tagId, 0);
    entry.writeUInt16LE(2, 2); // ASCII
    entry.writeUInt32LE(strBuf.length, 4);

    if (strBuf.length <= 4) {
      strBuf.copy(entry, 8);
    } else {
      entry.writeUInt32LE(dataOffset, 8);
      dataBuffers.push(strBuf);
      dataOffset += strBuf.length;
    }
    entryBuffers.push(entry);
  }

  const header = Buffer.alloc(8);
  header.write("II", 0, "ascii");
  header.writeUInt16LE(42, 2);
  header.writeUInt32LE(8, 4);

  const countBuf = Buffer.alloc(2);
  countBuf.writeUInt16LE(entries.length, 0);
  const nextIfdBuf = Buffer.alloc(4, 0);

  return Buffer.concat([header, countBuf, ...entryBuffers, nextIfdBuf, ...dataBuffers]);
}

function makeJpegSegment(markerByte, payload) {
  const len = payload.length + 2;
  const header = Buffer.alloc(4);
  header[0] = 0xff;
  header[1] = markerByte;
  header.writeUInt16BE(len, 2);
  return Buffer.concat([header, payload]);
}

function makePngChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function makeWebpChunk(fourcc, payload) {
  const pad = payload.length % 2 === 1 ? Buffer.alloc(1, 0) : Buffer.alloc(0);
  const header = Buffer.alloc(8);
  header.write(fourcc, 0, "ascii");
  header.writeUInt32LE(payload.length, 4);
  return Buffer.concat([header, payload, pad]);
}

async function createJpegFixture() {
  const base = await sharp({
    create: {
      width: 16,
      height: 16,
      channels: 3,
      background: { r: 210, g: 90, b: 45 },
    },
  })
    .withIccProfile("srgb")
    .jpeg({ quality: 92 })
    .toBuffer();

  // Keep SOI (first 2 bytes) and insert metadata segments right after SOI (or after APP0)
  const soi = base.subarray(0, 2);
  const rest = base.subarray(2);

  const tiff = buildTiffExif({
    0x010e: "A glowing mountain landscape",
    0x010f: "Adobe",
    0x0110: "Firefly Gen 3",
    0x0131: "Adobe Firefly",
    0x013b: "AI Generator",
  });
  const app1Exif = makeJpegSegment(
    0xe1,
    Buffer.concat([Buffer.from("Exif\0\0", "ascii"), tiff])
  );

  const xmpXml = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/">
      <xmp:CreatorTool>Adobe Firefly</xmp:CreatorTool>
      <Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia</Iptc4xmpExt:DigitalSourceType>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
  const app1Xmp = makeJpegSegment(
    0xe1,
    Buffer.concat([
      Buffer.from("http://ns.adobe.com/xap/1.0/\0", "ascii"),
      Buffer.from(xmpXml, "utf8"),
    ])
  );

  // APP13 Photoshop IRB / IPTC
  const iptcPayload = Buffer.from(
    "Photoshop 3.0\x008BIM\x04\x04\x00\x00\x00\x12Made with AI test\x00",
    "latin1"
  );
  const app13 = makeJpegSegment(0xed, iptcPayload);

  // APP11 JUMBF / C2PA
  const app11Payload = Buffer.concat([
    Buffer.from("JP\0\0", "ascii"),
    Buffer.from("jumbc2pa.contentcredentials.trainedAlgorithmicMedia", "utf8"),
  ]);
  const app11 = makeJpegSegment(0xeb, app11Payload);

  // COM
  const com = makeJpegSegment(0xfe, Buffer.from("Generated using Adobe Firefly", "utf8"));

  return Buffer.concat([soi, app1Exif, app1Xmp, app13, app11, com, rest]);
}

async function createPngFixture() {
  const base = await sharp({
    create: {
      width: 16,
      height: 16,
      channels: 3,
      background: { r: 40, g: 140, b: 220 },
    },
  })
    .withIccProfile("srgb")
    .png()
    .toBuffer();

  // Locate IEND chunk (last 12 bytes of sharp PNG)
  const iendOffset = base.lastIndexOf(Buffer.from("IEND", "ascii")) - 4;
  const beforeIend = base.subarray(0, iendOffset);
  const iend = base.subarray(iendOffset);

  const tEXt = makePngChunk(
    "tEXt",
    Buffer.from(
      "parameters\0a cat\nNegative prompt: blurry, deformed\nSteps: 20, Sampler: Euler a, CFG scale: 7",
      "latin1"
    )
  );

  const comfyPrompt = JSON.stringify({
    "1": {
      class_type: "KSampler",
      inputs: { seed: 42, steps: 20, cfg: 7.5 },
    },
  });
  const iTXt = makePngChunk(
    "iTXt",
    Buffer.concat([
      Buffer.from("prompt\0", "utf8"),
      Buffer.from([0, 0]), // compressionFlag=0, compressionMethod=0
      Buffer.from("\0\0", "utf8"), // langTag="", translatedKeyword=""
      Buffer.from(comfyPrompt, "utf8"),
    ])
  );

  const comfyWorkflow = JSON.stringify({
    nodes: [{ id: 1, type: "KSampler" }],
    links: [],
  });
  const zTXt = makePngChunk(
    "zTXt",
    Buffer.concat([
      Buffer.from("workflow\0", "latin1"),
      Buffer.from([0]), // deflate
      zlib.deflateSync(Buffer.from(comfyWorkflow, "latin1")),
    ])
  );

  const eXIf = makePngChunk(
    "eXIf",
    buildTiffExif({
      0x0131: "Automatic1111",
      0x010e: "Stable Diffusion render",
    })
  );

  const caBX = makePngChunk(
    "caBX",
    Buffer.from("jumbc2pa\0contentcredentials\0trainedAlgorithmicMedia", "utf8")
  );

  const tIME = makePngChunk("tIME", Buffer.from([0x07, 0xea, 12, 1, 0, 15, 30]));

  return Buffer.concat([beforeIend, tEXt, iTXt, zTXt, eXIf, caBX, tIME, iend]);
}

async function createWebpFixture() {
  const base = await sharp({
    create: {
      width: 16,
      height: 16,
      channels: 3,
      background: { r: 60, g: 190, b: 110 },
    },
  })
    .withIccProfile("srgb")
    .webp({ lossless: true })
    .toBuffer();

  // Parse existing chunks from sharp output (starts with RIFF <size> WEBP)
  const chunks = [];
  let offset = 12;
  let hasVp8x = false;
  while (offset + 8 <= base.length) {
    const fourcc = base.toString("ascii", offset, offset + 4);
    const size = base.readUInt32LE(offset + 4);
    const payload = Buffer.from(base.subarray(offset + 8, offset + 8 + size));
    if (fourcc === "VP8X") {
      hasVp8x = true;
      // Set EXIF (0x08) and XMP (0x04) bits
      payload[0] = payload[0] | 0x08 | 0x04;
    }
    chunks.push(makeWebpChunk(fourcc, payload));
    offset += 8 + size + (size % 2);
  }

  if (!hasVp8x) {
    const vp8x = Buffer.alloc(10, 0);
    vp8x[0] = 0x08 | 0x04;
    // 16x16 => width-1 = 15, height-1 = 15
    vp8x[4] = 15;
    vp8x[7] = 15;
    chunks.unshift(makeWebpChunk("VP8X", vp8x));
  }

  const exif = makeWebpChunk(
    "EXIF",
    buildTiffExif({
      0x0131: "Midjourney",
      0x010e: "Midjourney v6 artwork",
    })
  );

  const xmp = makeWebpChunk(
    "XMP ",
    Buffer.from(
      `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"><Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia</Iptc4xmpExt:DigitalSourceType></rdf:Description></rdf:RDF></x:xmpmeta>`,
      "utf8"
    )
  );

  const body = Buffer.concat([...chunks, exif, xmp]);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, "ascii");

  return Buffer.concat([header, body]);
}

async function createAvifFixture() {
  return sharp({
    create: {
      width: 16,
      height: 16,
      channels: 3,
      background: { r: 150, g: 70, b: 200 },
    },
  })
    .withIccProfile("srgb")
    .withExif({
      IFD0: {
        Software: "Adobe Firefly",
        ImageDescription: "trainedAlgorithmicMedia test",
      },
    })
    .avif()
    .toBuffer();
}

async function main() {
  fs.mkdirSync(FIXTURES_DIR, { recursive: true });

  const [jpg, png, webp, avif] = await Promise.all([
    createJpegFixture(),
    createPngFixture(),
    createWebpFixture(),
    createAvifFixture(),
  ]);

  fs.writeFileSync(path.join(FIXTURES_DIR, "ai-firefly.jpg"), jpg);
  fs.writeFileSync(path.join(FIXTURES_DIR, "ai-sd-comfy.png"), png);
  fs.writeFileSync(path.join(FIXTURES_DIR, "ai-webp.webp"), webp);
  fs.writeFileSync(path.join(FIXTURES_DIR, "ai-avif.avif"), avif);

  console.log("Generated fixtures:", {
    "ai-firefly.jpg": jpg.length,
    "ai-sd-comfy.png": png.length,
    "ai-webp.webp": webp.length,
    "ai-avif.avif": avif.length,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
