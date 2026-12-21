import { ImageResponse } from "next/og";
import { GREEN, Mark } from "./brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS rounds the corners itself; the green behind the mark fills the square's corners.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: GREEN }}>
        <Mark size={180} />
      </div>
    ),
    size,
  );
}
