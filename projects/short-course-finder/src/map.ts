import L from "leaflet";
import { haversineMiles } from "./classify.ts";
import type { CourseCategory, FoundCourse, SearchCenter } from "./types.ts";

const CATEGORY_COLORS: Record<CourseCategory, string> = {
  par3: "#b9f24a",
  executive: "#58c9e8",
  "likely-short": "#e8a848",
  regulation: "#7b8494",
  unverified: "#646d7a",
};

export class CourseMap {
  private map: L.Map;
  private markers = L.layerGroup();
  private centerLayer = L.layerGroup();
  private fittedCenter: { lat: number; lng: number } | null = null;
  private suppressMove = false;

  constructor(
    el: HTMLElement,
    private onPick: (id: string) => void,
    private onPanAway: (moved: boolean) => void,
  ) {
    this.map = L.map(el, { preferCanvas: true, zoomSnap: 0.5 }).setView([36.1627, -86.7816], 10);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(this.map);
    this.centerLayer.addTo(this.map);
    this.markers.addTo(this.map);

    this.map.on("dragend", () => {
      if (this.suppressMove || !this.fittedCenter) return;
      const c = this.map.getCenter();
      const movedMiles = haversineMiles(this.fittedCenter.lat, this.fittedCenter.lng, c.lat, c.lng);
      this.onPanAway(movedMiles >= 4);
    });
  }

  getCenter(): { latitude: number; longitude: number } {
    const c = this.map.getCenter();
    return { latitude: Math.round(c.lat * 1e5) / 1e5, longitude: Math.round(c.lng * 1e5) / 1e5 };
  }

  render(center: SearchCenter, courses: FoundCourse[], fit = true, radiusMiles?: number): void {
    this.onPanAway(false);
    this.centerLayer.clearLayers();
    this.markers.clearLayers();

    if (radiusMiles && radiusMiles > 0) {
      L.circle([center.latitude, center.longitude], {
        radius: radiusMiles * 1609.34,
        color: "#b9f24a",
        weight: 1.25,
        opacity: 0.32,
        dashArray: "6 6",
        fillColor: "#b9f24a",
        fillOpacity: 0.03,
        interactive: false,
      }).addTo(this.centerLayer);
    }

    L.circleMarker([center.latitude, center.longitude], {
      radius: 5,
      color: "#ffffff",
      weight: 2,
      fillColor: "#0f1217",
      fillOpacity: 1,
    })
      .bindTooltip(`Search center: ${center.label}`)
      .addTo(this.centerLayer);

    // Draw regulation/unverified first so Par 3 and Executive pins sit on top.
    const ordered = [...courses].sort((a, b) => {
      const rank = (cat: CourseCategory) => (cat === "par3" ? 4 : cat === "executive" ? 3 : cat === "likely-short" ? 2 : 1);
      return rank(a.category) - rank(b.category);
    });

    const bounds: [number, number][] = [[center.latitude, center.longitude]];
    for (const c of ordered) {
      bounds.push([c.latitude, c.longitude]);
      const color = CATEGORY_COLORS[c.category];
      const isShort = c.category === "par3" || c.category === "executive" || c.category === "likely-short";
      const label = [
        c.name,
        c.holesCount && c.totalPar ? `${c.holesCount}h · Par ${c.totalPar}` : null,
        c.totalYards ? `${c.totalYards.toLocaleString("en-US")} yd` : null,
      ]
        .filter(Boolean)
        .join(" · ");

      L.circleMarker([c.latitude, c.longitude], {
        radius: isShort ? 8 : 5,
        color: isShort ? "#0f1217" : color,
        weight: isShort ? 2 : 1.5,
        fillColor: color,
        fillOpacity: isShort ? 0.92 : 0.45,
      })
        .bindTooltip(label)
        .on("click", () => this.onPick(c.id))
        .addTo(this.markers);
    }

    if (fit) {
      this.suppressMove = true;
      this.map.invalidateSize();
      if (bounds.length > 1) {
        this.map.fitBounds(L.latLngBounds(bounds).pad(0.14), { maxZoom: 12, animate: false });
      } else {
        this.map.setView([center.latitude, center.longitude], 10, { animate: false });
      }
      const c = this.map.getCenter();
      this.fittedCenter = { lat: c.lat, lng: c.lng };
      this.suppressMove = false;
    }
  }

  focus(c: Pick<FoundCourse, "latitude" | "longitude">): void {
    this.map.setView([c.latitude, c.longitude], Math.max(this.map.getZoom(), 12), { animate: true });
  }

  fitCourses(courses: Array<Pick<FoundCourse, "latitude" | "longitude">>): void {
    if (!courses.length) return;
    if (courses.length === 1) {
      this.focus(courses[0]!);
      return;
    }
    const pts = courses.map((c): [number, number] => [c.latitude, c.longitude]);
    this.map.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 12, animate: true });
  }
}
