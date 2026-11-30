import L from "leaflet";
import type { Point } from "./geo.ts";

export interface MapCourse extends Point {
  id: string;
  name: string;
  score: number | null;
  planned: boolean;
}

export class TripMap {
  private map: L.Map;
  private route = L.layerGroup();
  private courses = L.layerGroup();
  private plan = L.layerGroup();

  constructor(el: HTMLElement, private onPick: (id: string) => void) {
    this.map = L.map(el, { preferCanvas: true, zoomSnap: 0.5 }).setView([35.5, -84], 6);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(this.map);
    this.route.addTo(this.map);
    this.courses.addTo(this.map);
    this.plan.addTo(this.map);
  }

  setTrip(line: [number, number][], start: Point, end: Point) {
    this.route.clearLayers();
    L.polyline(line, { color: "#1d1f23", weight: 3, opacity: 0.35 }).addTo(this.route);
    for (const [p, label] of [[start, "Start"], [end, "End"]] as const) {
      L.circleMarker([p.lat, p.lng], { radius: 7, color: "#1d1f23", weight: 2, fillColor: "#fff", fillOpacity: 1 })
        .bindTooltip(label)
        .addTo(this.route);
    }
    this.map.invalidateSize();
    this.map.fitBounds(L.latLngBounds(line).pad(0.1));
  }

  setCourses(courses: MapCourse[], planLine: Point[]) {
    this.courses.clearLayers();
    this.plan.clearLayers();
    const sorted = [...courses].sort((a, b) => Number(a.planned) - Number(b.planned) || (a.score ?? -1) - (b.score ?? -1));
    for (const c of sorted) {
      const style: L.CircleMarkerOptions = c.planned
        ? { radius: 8, color: "#fff", weight: 2, fillColor: "#2f6b4a", fillOpacity: 1 }
        : c.score == null
          ? { radius: 3, color: "#9a9ca0", weight: 1, fillOpacity: 0 }
          : { radius: 3 + c.score / 25, color: "#2f6b4a", weight: 1, fillColor: "#2f6b4a", fillOpacity: 0.15 + (c.score / 100) * 0.6 };
      L.circleMarker([c.lat, c.lng], style)
        .bindTooltip(`${c.name}${c.score == null ? "" : ` · ${c.score}`}`)
        .on("click", () => this.onPick(c.id))
        .addTo(this.courses);
    }
    if (planLine.length > 2) {
      L.polyline(
        planLine.map((p) => [p.lat, p.lng]),
        { color: "#2f6b4a", weight: 2, dashArray: "6 6" },
      ).addTo(this.plan);
    }
  }

  focus(p: Point) {
    this.map.setView([p.lat, p.lng], Math.max(this.map.getZoom(), 9));
  }

  resize() {
    this.map.invalidateSize();
  }
}
