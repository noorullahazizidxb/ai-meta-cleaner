import { ImageResponse } from "next/og";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "8px",
          background:
            "linear-gradient(135deg, #3d8f6f 0%, #5fbf98 55%, #d4a017 100%)",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 64 64" fill="none">
          <rect
            x="10"
            y="14"
            width="32"
            height="30"
            rx="6"
            stroke="#ffffff"
            strokeWidth="5"
          />
          <path
            d="M40 24L54 10"
            stroke="#ffffff"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
