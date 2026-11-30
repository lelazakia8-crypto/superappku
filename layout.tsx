import "leaflet/dist/leaflet.css";
import type { Metadata } from "next";
import "mapbox-gl/dist/mapbox-gl.css";
import "./style.css";

export const metadata: Metadata = {
  title: "Superappku — Ojek & pesan makanan lokal",
  description:
    "Ojek dan kuliner lokal dari Jatimekar hingga Padalarang, Bandung Barat.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
