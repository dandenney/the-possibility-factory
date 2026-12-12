import { describe, expect, it } from "vitest";
import {
  buildSideBySideUrl,
  countByCategory,
  filterEvents,
  formatDateRange,
  groupByMonth,
} from "./events.ts";
import { estHours, formatDriveTime, miles, NASHVILLE } from "./geo.ts";
import {
  parseEspnEvent,
  parsePgaHit,
  parseTennPgaPatHtml,
  parseTennPgaShowHtml,
  parseTribeEvent,
} from "./parse.ts";
import type { GolfEvent } from "./types.ts";

describe("geo", () => {
  it("estimates realistic regional highway drive times from Nashville", () => {
    const louisville = { lat: 38.2527, lng: -85.7585 };
    const franklin = { lat: 35.9251, lng: -86.8689 };
    expect(miles(NASHVILLE, franklin)).toBeLessThan(20);
    expect(estHours(NASHVILLE, franklin)).toBeLessThan(0.5);
    expect(estHours(NASHVILLE, louisville)).toBeGreaterThan(2.3);
    expect(estHours(NASHVILLE, louisville)).toBeLessThan(3.0);
  });

  it("formats drive time readably", () => {
    expect(formatDriveTime(0.05)).toBe("In town");
    expect(formatDriveTime(0.4)).toBe("~24 min");
    expect(formatDriveTime(2.5)).toBe("~2h 30m");
  });
});

describe("parse", () => {
  it("parses PGA.org Algolia PAT hit", () => {
    const ev = parsePgaHit({
      objectID: "abc",
      title: "Quail Chase PAT 1",
      start_datetime: "2027-05-19T13:00:00Z",
      end_datetime: "2027-05-19T22:00:00Z",
      deadline_datetime: "2027-05-12T04:59:59Z",
      event_categories: ["Playing Ability Test"],
      location_name: "Quail Chase Golf Club",
      city: "Louisville",
      state: "KY",
      section: "Kentucky",
      _geoloc: { lat: 38.1, lng: -85.6 },
      open_spots: 24,
      register_url: "https://my.pga.com/member/events/quail-chase/register",
    });
    expect(ev).not.toBeNull();
    expect(ev?.category).toBe("pat");
    expect(ev?.registrationDeadline).toBe("2027-05-12");
    expect(ev?.openSpots).toBe(24);
  });

  it("parses Tribe Events API workshop", () => {
    const ev = parseTribeEvent(
      {
        id: 42,
        title: "Huntsville Associate Workshop",
        start_date: "2026-12-17 09:00:00",
        end_date: "2026-12-17 15:00:00",
        url: "https://alabamanwfloridapga.com/event/huntsville/",
        venue: { venue: "Hampton Cove", city: "Huntsville", state: "AL" },
      },
      "Alabama-NW FL PGA",
      "Alabama - NW Florida"
    );
    expect(ev?.category).toBe("education");
    expect(ev?.city).toBe("Huntsville");
  });

  it("parses TennPGA Merchandise Show HTML", () => {
    const html = `<h2>2027 TENNESSEE PGA SHOW</h2><p>The 2027 show will be held at The Factory at Franklin on February 22-23, 2027.</p>`;
    const ev = parseTennPgaShowHtml(html, "https://tennpga.com/tn-pga-show/", "2026-12-12");
    expect(ev?.startDate).toBe("2027-02-22");
    expect(ev?.endDate).toBe("2027-02-23");
    expect(ev?.venue).toBe("The Factory at Franklin");
  });

  it("parses future TennPGA PAT schedule blocks", () => {
    const html = `SITE: Towhee Club HOST PROFESSIONAL: Bo Casey SITE ADDRESS: 3901 Kedron Rd, Spring Hill, TN 37174 SITE PHONE #: 931-486-1253 DATE OF PAT: Wednesday, June 24, 2027 REGISTRATION: May 24, 2027 – June 17, 2027 SIZE OF FIELD: 36`;
    const list = parseTennPgaPatHtml(html, "https://tennpga.com/pat-schedule/", "2026-12-12");
    expect(list).toHaveLength(1);
    expect(list[0]?.startDate).toBe("2027-06-24");
    expect(list[0]?.city).toBe("Spring Hill");
  });

  it("parses ESPN tour event", () => {
    const ev = parseEspnEvent(
      {
        id: "401931",
        name: "Simmons Bank Open",
        date: "2027-09-09T08:00Z",
        endDate: "2027-09-12T08:00Z",
        courses: [{ name: "Vanderbilt Legends Club", address: { city: "Franklin", state: "TN" } }],
      },
      "ntw",
      "Korn Ferry Tour",
      "2026-12-12"
    );
    expect(ev?.category).toBe("tour");
    expect(ev?.venue).toBe("Vanderbilt Legends Club");
  });
});

describe("events filtering & deep links", () => {
  const sample: GolfEvent[] = [
    {
      id: "1",
      title: "Franklin Show",
      category: "section",
      source: "Tennessee PGA",
      startDate: "2027-02-22",
      endDate: "2027-02-23",
      venue: "The Factory at Franklin",
      city: "Franklin",
      state: "TN",
      lat: 35.9296,
      lng: -86.8576,
      url: "https://tennpga.com/tn-pga-show/",
    },
    {
      id: "2",
      title: "Atlanta PAT",
      category: "pat",
      source: "PGA.org",
      startDate: "2027-02-02",
      endDate: "2027-02-02",
      venue: "Piedmont Driving Club",
      city: "Atlanta",
      state: "GA",
      lat: 33.6747,
      lng: -84.529,
      url: "https://events.pga.org/piedmont",
    },
    {
      id: "3",
      title: "Virtual PGM Seminar",
      category: "education",
      source: "PGA.org",
      startDate: "2027-01-25",
      endDate: "2027-01-28",
      city: "Online",
      state: "Online",
      lat: null,
      lng: null,
      virtual: true,
      url: "https://events.pga.org/pgm",
    },
  ];

  it("filters by drive hours and optional online toggle", () => {
    const within3 = filterEvents(sample, {
      origin: NASHVILLE,
      maxHours: 3,
      category: "all",
      includeVirtual: false,
      today: "2026-12-12",
    });
    expect(within3.map((e) => e.id)).toEqual(["1"]);

    const within3Online = filterEvents(sample, {
      origin: NASHVILLE,
      maxHours: 3,
      category: "all",
      includeVirtual: true,
      today: "2026-12-12",
    });
    expect(within3Online.map((e) => e.id)).toEqual(["3", "1"]);

    const counts = countByCategory(sample, {
      origin: NASHVILLE,
      maxHours: 5,
      includeVirtual: false,
      today: "2026-12-12",
    });
    expect(counts.all).toBe(2);
    expect(counts.pat).toBe(1);
    expect(counts.section).toBe(1);
  });

  it("groups by month and formats dates", () => {
    const groups = groupByMonth(
      filterEvents(sample, {
        origin: NASHVILLE,
        maxHours: 5,
        category: "all",
        includeVirtual: false,
        today: "2026-12-12",
      })
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]?.label).toBe("February 2027");
    expect(formatDateRange("2027-02-22", "2027-02-23")).toBe("Feb 22–23, 2027");
  });

  it("builds Side by Side deep link with pre-filled params", () => {
    const link = buildSideBySideUrl(sample[0]!);
    const u = new URL(link);
    expect(u.origin).toBe("https://side-by-side-two.vercel.app");
    expect(u.searchParams.get("addEvent")).toBe("1");
    expect(u.searchParams.get("title")).toBe("Franklin Show");
    expect(u.searchParams.get("startDate")).toBe("2027-02-22");
    expect(u.searchParams.get("endDate")).toBe("2027-02-23");
    expect(u.searchParams.get("location")).toBe("The Factory at Franklin · Franklin, TN");
  });
});
