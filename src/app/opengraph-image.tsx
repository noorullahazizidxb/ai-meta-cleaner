import { ImageResponse } from "next/og";

export const alt =
  "AI Meta Cleaner by DevMinds — 100% client-side AI metadata inspector & remover";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          backgroundColor: "#07090c",
          color: "#f4f6f8",
          backgroundImage:
            "radial-gradient(circle at 20% 15%, rgba(61, 143, 111, 0.35), transparent 52%), radial-gradient(circle at 85% 85%, rgba(212, 160, 23, 0.25), transparent 48%)",
          fontFamily:
            "-apple-system, BlinkMacSystemFont, system-ui, Segoe UI, Roboto, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "16px",
                background: "linear-gradient(135deg, #3d8f6f 0%, #5fbf98 55%, #d4a017 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="32" height="32" viewBox="0 0 64 64" fill="none">
                <rect
                  x="10"
                  y="14"
                  width="32"
                  height="30"
                  rx="6"
                  stroke="#ffffff"
                  strokeWidth="3.5"
                />
                <path
                  d="M15 37L23 28L30 35L35 29L40 37"
                  stroke="#ffffff"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M40 24L54 10"
                  stroke="#ffffff"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "24px", fontWeight: 700 }}>
                AI Meta Cleaner
              </span>
              <span style={{ fontSize: "16px", color: "#9ca3af" }}>
                by DevMinds
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: "999px",
              border: "1px solid rgba(95, 191, 152, 0.45)",
              backgroundColor: "rgba(61, 143, 111, 0.16)",
              padding: "10px 20px",
              fontSize: "18px",
              fontWeight: 600,
              color: "#5fbf98",
            }}
          >
            100% Client-Side · Zero Uploads
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
            }}
          >
            Inspect & strip AI image metadata.
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.4,
              color: "#b4bcc8",
              maxWidth: "960px",
            }}
          >
            Remove EXIF, XMP, IPTC DigitalSourceType, C2PA Content Credentials,
            and Stable Diffusion / ComfyUI prompts locally in your browser.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.1)",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#9ca3af",
          }}
        >
          <span>JPEG · PNG · WebP · AVIF · HEIC</span>
          <span style={{ color: "#d4a017", fontWeight: 600 }}>
            ai-meta-cleaner.devminds.net
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
