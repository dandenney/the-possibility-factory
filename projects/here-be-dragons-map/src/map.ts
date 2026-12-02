import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Point } from "./geo.ts";
import type { Store } from "./data.ts";

const ACCENT = "#8a3f12";
const INK = "#1f1c18";
const US: L.LatLngBoundsExpression = [[25, -124], [49, -67]];
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export class DragonMap {
  private map: L.Map;
  private dots = L.layerGroup();
  private focusLayer = L.layerGroup();
  private renderer = L.canvas({ padding: 0.3 });

  constructor(el: HTMLElement, private popup: (s: Store) => string) {
    this.map = L.map(el, { preferCanvas: true, zoomSnap: 0.5, worldCopyJump: true }).fitBounds(US, { padding: [8, 8] });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      className: "paper-tiles",
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(this.map);
    this.dots.addTo(this.map);
    this.focusLayer.addTo(this.map);
  }

  /** Dots for every store; `highlight` stores are drawn in the accent, the rest as faint context. */
  setStores(all: Store[], highlight: Set<number> | null, weight: (s: Store) => number) {
    this.dots.clearLayers();
    const zoom = this.map.getZoom();
    const base = zoom < 5 ? 1.6 : zoom < 7 ? 2.4 : zoom < 10 ? 3.4 : 5;
    const lit: Store[] = [];
    for (const s of all) {
      if (highlight && !highlight.has(s.id)) {
        L.circleMarker([s.lat, s.lng], { renderer: this.renderer, radius: base * 0.7, stroke: false, fillColor: INK, fillOpacity: 0.12, interactive: false }).addTo(this.dots);
      } else lit.push(s);
    }
    lit.sort((a, b) => weight(a) - weight(b));
    for (const s of lit) {
      const w = weight(s);
      L.circleMarker([s.lat, s.lng], {
        renderer: this.renderer,
        radius: base + Math.min(w, 6) * (base / 3),
        color: "#fff",
        weight: zoom < 7 ? 0.5 : 1,
        fillColor: ACCENT,
        fillOpacity: 0.35 + Math.min(w, 6) * 0.1,
      })
        .bindPopup(() => this.popup(s), { maxWidth: 280 })
        .addTo(this.dots);
    }
  }

  onZoom(fn: () => void) {
    this.map.on("zoomend", fn);
  }

  focus(p: Point, radiusMiles: number) {
    this.focusLayer.clearLayers();
    L.circle([p.lat, p.lng], { radius: radiusMiles * 1609.34, color: INK, weight: 1, dashArray: "4 4", fill: false, interactive: false }).addTo(this.focusLayer);
    L.circleMarker([p.lat, p.lng], { radius: 5, color: INK, weight: 2, fillColor: "#fff", fillOpacity: 1, interactive: false }).addTo(this.focusLayer);
    this.map.flyToBounds(L.latLng(p.lat, p.lng).toBounds(radiusMiles * 1609.34 * 2.1), { duration: 0.8, animate: !still() });
  }

  clearFocus() {
    this.focusLayer.clearLayers();
    this.map.flyToBounds(US, { padding: [8, 8], duration: 0.8, animate: !still() });
  }

  fly(p: Point, zoom = 9) {
    this.map.flyTo([p.lat, p.lng], zoom, { duration: 0.8, animate: !still() });
  }

  resize() {
    this.map.invalidateSize();
  }
}
