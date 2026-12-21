import { ImageResponse } from "next/og";
import { INK, Mark } from "./brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS rounds the corners itself, so the mark fills a square with no rounding of its own.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: INK, alignItems: "center", justifyContent: "center" }}>
        <Mark size={180} />
      </div>
    ),
    size,
  );
}
