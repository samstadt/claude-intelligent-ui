import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CREAM, GREEN, Mark } from "./brand";

export const alt = "Claude Intelligent UI: ask anything and get an interactive answer, with maps, charts and working tools instead of text.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const welcome = `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), "public/welcome.svg")).toString("base64")}`;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: GREEN, padding: 72, justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 540 }}>
          <Mark size={96} />
          <div style={{ display: "flex", marginTop: 44, fontSize: 52, color: CREAM, lineHeight: 1.05 }}>Claude Intelligent UI</div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 28, color: "#C9D8CF", lineHeight: 1.35 }}>
            Ask anything. The answer comes back as something you can use: maps, charts, sliders, tools.
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori renders <img> */}
        <div style={{ display: "flex", padding: 28, borderRadius: 40, background: CREAM }}>
          <img src={welcome} width={406} height={245} alt="" />
        </div>
      </div>
    ),
    size,
  );
}
