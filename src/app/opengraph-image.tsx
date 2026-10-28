import { ImageResponse } from "next/og";

export const alt = "Kivoo, agenda online con seña para citas";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          background: "#0F172A",
          color: "#F8FAFC",
          padding: "72px",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, color: "#A5B4FC" }}>kivoo.pro</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 68, fontWeight: 700, lineHeight: 1.05, maxWidth: 900 }}>
            Agenda online con seña
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 30, color: "#CBD5E1" }}>
            Estética, barbería, tatuaje, foto, entreno y detailing
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
