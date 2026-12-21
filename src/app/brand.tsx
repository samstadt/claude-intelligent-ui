import { readFileSync } from "node:fs";
import { join } from "node:path";

// The app's colors and its mark, for the PNGs next/og renders (apple-icon, opengraph-image).
// The mark is public/mark.svg itself (src/app/icon.svg is a copy), so the three never differ.
export const GREEN = "#123C2F";
export const CREAM = "#FBF5E9";
export const SAFFRON = "#F2A93B";
export const SAND = "#E7DCC6";

const markSvg = readFileSync(join(process.cwd(), "public/mark.svg"), "utf8");
const markUri = `data:image/svg+xml;base64,${Buffer.from(markSvg).toString("base64")}`;

export function Mark({ size }: { size: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- Satori renders <img>, not next/image
  return <img src={markUri} width={size} height={size} alt="" />;
}
