// The app's mark, drawn with plain elements so next/og (Satori) can render it into PNGs.
// public/mark.svg and src/app/icon.svg are the same design as SVG.
export const INK = "#16181D";
export const CORAL = "#FF6B4A";
export const PERIWINKLE = "#8B92FF";
export const PAPER = "#F4F1EA";

export function Mark({ size }: { size: number }) {
  const u = size / 64; // the SVG is drawn on a 64-unit grid
  const tile = (left: number, top: number, width: number, height: number, radius: number, color: string) => (
    <div style={{ position: "absolute", left: left * u, top: top * u, width: width * u, height: height * u, borderRadius: radius * u, background: color }} />
  );
  return (
    <div style={{ position: "relative", display: "flex", width: size, height: size, borderRadius: 16 * u, background: INK }}>
      {tile(13, 13, 38, 17, 5, CORAL)}
      {tile(13, 34, 17, 17, 5, PERIWINKLE)}
      {tile(34, 34, 17, 17, 8.5, PAPER)}
    </div>
  );
}
