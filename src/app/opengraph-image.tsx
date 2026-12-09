import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name} — ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#131a45", SUN = "#ffd93b", PAPER = "#fffaf0", ROSE = "#ff7a98", COBALT = "#2b3aa5";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, position: "relative", padding: 56 }}>
        {/* garis buku tulis */}
        {[250, 340, 430, 520].map((y) => <div key={y} style={{ position: "absolute", left: 0, right: 0, top: y, height: 3, background: "#cdd6f7", display: "flex" }} />)}
        <div style={{ position: "absolute", left: 120, top: 0, bottom: 0, width: 4, background: ROSE, display: "flex" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", marginLeft: 120, gap: 22, flex: 1 }}>
          <div style={{ display: "flex" }}>
            <div style={{ display: "flex", background: SUN, color: INK, fontSize: 132, fontWeight: 800, padding: "0 28px", borderRadius: 28, letterSpacing: -4 }}>{SITE.name}</div>
          </div>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 700, color: INK, maxWidth: 800, lineHeight: 1.15 }}>Lapor, pinjam, dan kumpulkan poin di sekolahmu.</div>
          <div style={{ display: "flex", gap: 14 }}>
            {[["Lapor fasilitas", ROSE], ["Pinjam barang", SUN], ["Tukar poin", COBALT]].map(([l, c]) => (
              <div key={l} style={{ display: "flex", background: c, color: c === COBALT ? "#fff" : INK, fontSize: 30, fontWeight: 700, padding: "10px 24px", borderRadius: 999, border: `4px solid ${INK}` }}>{l}</div>
            ))}
          </div>
        </div>
        <div style={{ position: "absolute", right: 70, top: 70, width: 150, height: 150, borderRadius: 36, background: SUN, border: `6px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", color: INK, fontSize: 110, fontWeight: 800 }}>K</div>
      </div>
    ),
    size,
  );
}
