import L from "leaflet";
import { buildSideBySideUrl, formatDateRange, formatLocation, type EventWithDistance } from "./events.ts";
import { driveLimitMeters, formatDriveTime, type Point } from "./geo.ts";
import { CATEGORY_SHORT, type EventCategory } from "./types.ts";

const CATEGORY_COLORS: Record<EventCategory, string> = {
  pat: "#1f5c3a",
  education: "#2b5978",
  section: "#8c5a1e",
  tour: "#6d466b",
};

function esc(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export class EventsMap {
  private map: L.Map;
  private layer = L.layerGroup();
  private originLayer = L.layerGroup();
  private markers = new Map<string, L.CircleMarker>();

  constructor(containerId: string, initialCenter: Point) {
    this.map = L.map(containerId, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: 7,
      preferCanvas: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(this.map);

    this.originLayer.addTo(this.map);
    this.layer.addTo(this.map);
  }

  render(origin: Point, originName: string, maxHours: number, events: EventWithDistance[]): void {
    this.originLayer.clearLayers();
    this.layer.clearLayers();
    this.markers.clear();

    const radiusMeters = driveLimitMeters(maxHours);
    const ring = L.circle([origin.lat, origin.lng], {
      radius: radiusMeters,
      color: "#1f5c3a",
      weight: 1.5,
      dashArray: "6 6",
      fillColor: "#1f5c3a",
      fillOpacity: 0.05,
      interactive: false,
    }).addTo(this.originLayer);

    L.circleMarker([origin.lat, origin.lng], {
      radius: 6,
      color: "#fff",
      weight: 2,
      fillColor: "#1d241f",
      fillOpacity: 1,
    })
      .bindTooltip(`Start: ${originName}`, { direction: "top" })
      .addTo(this.originLayer);

    for (const ev of events) {
      if (ev.virtual || ev.lat == null || ev.lng == null) continue;
      const color = CATEGORY_COLORS[ev.category];
      const marker = L.circleMarker([ev.lat, ev.lng], {
        radius: 8,
        color: "#fbf8f1",
        weight: 2,
        fillColor: color,
        fillOpacity: 0.92,
      });

      const drive = ev.driveHours != null ? formatDriveTime(ev.driveHours) : "";
      const sbsUrl = buildSideBySideUrl(ev);
      const regUrl = ev.registerUrl || ev.url;
      const spots =
        typeof ev.openSpots === "number"
          ? ` · ${ev.openSpots} spot${ev.openSpots === 1 ? "" : "s"} open`
          : "";
      const deadline = ev.registrationDeadline ? ` · Reg closes ${ev.registrationDeadline}` : "";

      marker.bindPopup(
        `<div class="popup-title">${esc(ev.title)}</div>` +
          `<div class="popup-meta">${esc(CATEGORY_SHORT[ev.category])} · ${esc(
            formatDateRange(ev.startDate, ev.endDate)
          )}<br/>${esc(formatLocation(ev))}${drive ? ` · <strong>${esc(drive)}</strong>` : ""}${esc(
            spots + deadline
          )}</div>` +
          `<div class="popup-links">` +
          `<a href="${esc(sbsUrl)}" target="_blank" rel="noopener">+ Add to Side by Side</a>` +
          `<a href="${esc(regUrl)}" target="_blank" rel="noopener">Official details ↗</a>` +
          `</div>`
      );

      marker.addTo(this.layer);
      this.markers.set(ev.id, marker);
    }

    const bounds = ring.getBounds();
    if (bounds.isValid()) {
      this.map.fitBounds(bounds, { padding: [24, 24], maxZoom: 9 });
    }
  }

  focusEvent(id: string): void {
    const m = this.markers.get(id);
    if (!m) return;
    this.map.panTo(m.getLatLng(), { animate: true });
    m.openPopup();
  }
}
