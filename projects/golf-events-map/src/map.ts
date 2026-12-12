import L from "leaflet";
import { buildSideBySideUrl, formatDateRange, formatLocation, type EventWithDistance } from "./events.ts";
import { driveLimitMeters, formatDriveTime, miles, type Point } from "./geo.ts";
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

interface PinGroup {
  lat: number;
  lng: number;
  events: EventWithDistance[];
}

/** Group events within 4 miles of each other so co-located venues never hide behind a single dot. */
function groupOverlappingEvents(events: EventWithDistance[]): PinGroup[] {
  const groups: PinGroup[] = [];
  for (const ev of events) {
    if (ev.virtual || ev.lat == null || ev.lng == null) continue;
    const pt = { lat: ev.lat, lng: ev.lng };
    const existing = groups.find((g) => miles({ lat: g.lat, lng: g.lng }, pt) <= 4);
    if (existing) {
      existing.events.push(ev);
    } else {
      groups.push({ lat: ev.lat, lng: ev.lng, events: [ev] });
    }
  }
  return groups;
}

function renderPopupHtml(events: EventWithDistance[]): string {
  const items = events.map((ev) => {
    const drive = ev.driveHours != null ? formatDriveTime(ev.driveHours) : "";
    const sbsUrl = buildSideBySideUrl(ev);
    const regUrl = ev.registerUrl || ev.url;
    const spots =
      typeof ev.openSpots === "number"
        ? ` · ${ev.openSpots} spot${ev.openSpots === 1 ? "" : "s"} open`
        : "";
    const deadline = ev.registrationDeadline ? ` · Reg closes ${ev.registrationDeadline}` : "";

    return (
      `<div class="popup-item">` +
      `<div class="popup-title"><i class="dot dot-${ev.category}"></i><span>${esc(ev.title)}</span></div>` +
      `<div class="popup-meta">${esc(CATEGORY_SHORT[ev.category])} · ${esc(
        formatDateRange(ev.startDate, ev.endDate)
      )}<br/>${esc(formatLocation(ev))}${drive ? ` · <strong>${esc(drive)}</strong>` : ""}${esc(
        spots + deadline
      )}</div>` +
      `<div class="popup-links">` +
      `<a href="${esc(sbsUrl)}" target="_blank" rel="noopener">+ Add to Side by Side</a>` +
      `<a href="${esc(regUrl)}" target="_blank" rel="noopener">${ev.registerUrl ? "Register ↗" : "Details ↗"}</a>` +
      `</div>` +
      `</div>`
    );
  });

  return `<div class="popup-list">${items.join("")}</div>`;
}

export class EventsMap {
  private map: L.Map;
  private layer = L.layerGroup();
  private originLayer = L.layerGroup();
  private markers = new Map<string, L.Layer & { getLatLng: () => L.LatLng; openPopup: () => unknown }>();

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

    const groups = groupOverlappingEvents(events);
    for (const group of groups) {
      const primary = group.events[0]!;
      const color = CATEGORY_COLORS[primary.category];
      const popupHtml = renderPopupHtml(group.events);

      if (group.events.length === 1) {
        const marker = L.circleMarker([group.lat, group.lng], {
          radius: 8,
          color: "#fbf8f1",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.92,
        })
          .bindPopup(popupHtml, { maxWidth: 290 })
          .addTo(this.layer);
        this.markers.set(primary.id, marker);
      } else {
        const icon = L.divIcon({
          className: "",
          html: `<div class="pin-cluster" style="width:24px;height:24px;background:${color};">${group.events.length}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          popupAnchor: [0, -12],
        });
        const marker = L.marker([group.lat, group.lng], { icon })
          .bindPopup(popupHtml, { maxWidth: 290 })
          .addTo(this.layer);
        for (const ev of group.events) {
          this.markers.set(ev.id, marker);
        }
      }
    }

    const bounds = ring.getBounds();
    if (bounds.isValid()) {
      this.map.fitBounds(bounds, { padding: [24, 24], maxZoom: 9 });
    }
  }

  focusEvent(id: string): void {
    const m = this.markers.get(id);
    if (!m) return;
    if (window.innerWidth <= 900) {
      document.getElementById("map")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    this.map.setView(m.getLatLng(), Math.max(this.map.getZoom(), 8), { animate: true });
    m.openPopup();
  }
}
