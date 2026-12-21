import { ImageResponse } from "next/og";
import { CORAL, INK, Mark, PAPER, PERIWINKLE } from "./brand";

export const alt = "Claude Intelligent UI: ask anything and get an interactive answer, with maps, charts and working tools instead of text.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const bar = (height: number, color: string) => <div style={{ width: 34, height, borderRadius: 8, background: color }} />;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: PAPER, padding: 72, justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 680 }}>
          <Mark size={96} />
          <div style={{ display: "flex", marginTop: 44, fontSize: 62, fontWeight: 700, color: INK, lineHeight: 1.05 }}>Claude Intelligent UI</div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 32, color: "#4A4D55", lineHeight: 1.35 }}>
            Ask anything. Get maps, charts, sliders and working tools back instead of text.
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: 340, height: 420, borderRadius: 36, background: INK, padding: 40, justifyContent: "space-between" }}>
          <div style={{ display: "flex", width: 180, height: 16, borderRadius: 8, background: PAPER }} />
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", height: 220 }}>
            {bar(110, PERIWINKLE)}
            {bar(160, PERIWINKLE)}
            {bar(220, CORAL)}
            {bar(140, PERIWINKLE)}
            {bar(185, PERIWINKLE)}
          </div>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", width: 190, height: 12, borderRadius: 6, background: CORAL }} />
            <div style={{ display: "flex", width: 28, height: 28, borderRadius: 14, background: PAPER, marginLeft: -6 }} />
            <div style={{ display: "flex", width: 90, height: 12, borderRadius: 6, background: "#3A3D45", marginLeft: -6 }} />
          </div>
        </div>
      </div>
    ),
    size,
  );
}
