import type {
  CourseBundle,
  CourseSearchResult,
  Gender,
  GreenSlopeInfo,
  HoleData,
  HoleHazard,
  TeeOption,
  TeeRecommendation,
} from "./types.ts";

const GOLFKIT_BASE = "https://api.golfkit.dev/v1/tools";

interface RawToolResult {
  ok: boolean;
  status: number;
  data: Record<string, unknown> | null;
  costMicros: number;
  error?: string;
}

async function callGolfKit(
  apiKey: string,
  tool: string,
  body: Record<string, unknown>,
): Promise<RawToolResult> {
  try {
    const res = await fetch(`${GOLFKIT_BASE}/${tool}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const usage = (json?.usage as Record<string, unknown> | undefined) ?? {};
    const costMicros = typeof usage.costMicros === "number" ? usage.costMicros : 0;

    if (!res.ok) {
      const errObj = json?.error as Record<string, unknown> | undefined;
      return {
        ok: false,
        status: res.status,
        data: null,
        costMicros,
        error: typeof errObj?.message === "string" ? errObj.message : `GolfKit ${tool} returned HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: (json?.data as Record<string, unknown> | null) ?? json,
      costMicros,
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      data: null,
      costMicros: 0,
      error: err instanceof Error ? err.message : "Network error reaching GolfKit",
    };
  }
}

function asNum(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

function asStr(v: unknown): string | undefined {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;
}

function asObj(v: unknown): Record<string, unknown> | undefined {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;
}

function formatLocation(obj: Record<string, unknown>): string {
  const loc = asObj(obj.location) ?? obj;
  const parts = [asStr(loc.city), asStr(loc.state) ?? asStr(loc.region), asStr(loc.country)].filter(Boolean);
  return parts.join(", ") || asStr(obj.address) || "";
}

function normalizeGender(v: unknown): Gender | undefined {
  const s = asStr(v)?.toUpperCase();
  if (s === "M" || s === "MALE" || s === "MEN") return "M";
  if (s === "F" || s === "FEMALE" || s === "WOMEN") return "F";
  return undefined;
}

function centroidOfGeoJson(raw: unknown): { latitude: number; longitude: number } | undefined {
  const obj = asObj(raw);
  if (!obj) return undefined;
  const lat = asNum(obj.latitude) ?? asNum(obj.lat);
  const lng = asNum(obj.longitude) ?? asNum(obj.lng) ?? asNum(obj.lon);
  if (lat !== undefined && lng !== undefined) return { latitude: lat, longitude: lng };

  const center = asObj(obj.center) ?? asObj(obj.centroid) ?? asObj(obj.point);
  if (center) {
    const cLat = asNum(center.latitude) ?? asNum(center.lat);
    const cLng = asNum(center.longitude) ?? asNum(center.lng) ?? asNum(center.lon);
    if (cLat !== undefined && cLng !== undefined) return { latitude: cLat, longitude: cLng };
  }

  const geom = asObj(obj.geometry) ?? obj;
  const coords = geom.coordinates;
  if (Array.isArray(coords)) {
    const pairs: [number, number][] = [];
    const walk = (node: unknown) => {
      if (!Array.isArray(node)) return;
      if (node.length >= 2 && typeof node[0] === "number" && typeof node[1] === "number") {
        pairs.push([node[0], node[1]]);
      } else {
        for (const child of node) walk(child);
      }
    };
    walk(coords);
    if (pairs.length > 0) {
      const sumLng = pairs.reduce((s, p) => s + p[0], 0);
      const sumLat = pairs.reduce((s, p) => s + p[1], 0);
      return { latitude: sumLat / pairs.length, longitude: sumLng / pairs.length };
    }
  }
  return undefined;
}

export interface ProxyResponse {
  status: number;
  body: Record<string, unknown>;
}

export async function handleGolfKitRequest(
  payload: Record<string, unknown>,
  apiKey: string | undefined,
): Promise<ProxyResponse> {
  const action = asStr(payload.action);

  if (action === "status") {
    return {
      status: 200,
      body: { configured: Boolean(apiKey && apiKey.trim().length > 0) },
    };
  }

  if (!apiKey || apiKey.trim().length === 0) {
    return {
      status: 503,
      body: {
        error: "Live GolfKit API key is not configured on this server. Use the sample course or add GOLFKIT_API_KEY.",
        configured: false,
      },
    };
  }

  let totalCostMicros = 0;

  if (action === "search") {
    const query = asStr(payload.query);
    if (!query || query.length < 2) {
      return { status: 400, body: { error: "Enter at least 2 characters to search courses." } };
    }
    const res = await callGolfKit(apiKey, "search_courses", {
      query: query.slice(0, 120),
      limit: 10,
    });
    totalCostMicros += res.costMicros;
    if (!res.ok) {
      return { status: res.status, body: { error: res.error, costMicros: totalCostMicros } };
    }
    const rawList = (res.data?.results ?? res.data?.courses ?? []) as unknown[];
    const results: CourseSearchResult[] = rawList
      .map((item) => asObj(item))
      .filter((item): item is Record<string, unknown> => Boolean(item))
      .map((c) => {
        const loc = asObj(c.location) ?? c;
        return {
          courseId: (c.courseId ?? c.id ?? "") as string | number,
          name: asStr(c.name) ?? "Unnamed Course",
          city: asStr(loc.city),
          state: asStr(loc.state) ?? asStr(loc.region),
          country: asStr(loc.country),
          access: asStr(c.access),
          holes: asNum(c.holesPlayed) ?? asNum(c.holes),
          hasGeometry: Boolean(c.geometry ?? c.hasGeometry ?? c.mappedHoles),
        };
      });

    return {
      status: 200,
      body: { results, costMicros: totalCostMicros },
    };
  }

  if (action === "course") {
    const courseId = payload.courseId as string | number | undefined;
    if (courseId === undefined || courseId === "") {
      return { status: 400, body: { error: "courseId is required." } };
    }
    const driverYards = asNum(payload.driverYards);
    const handicapIndex = asNum(payload.handicapIndex);
    const gender = normalizeGender(payload.gender);

    const calls: Promise<RawToolResult>[] = [
      callGolfKit(apiKey, "get_course", { courseId }),
      callGolfKit(apiKey, "list_tees", { courseId }),
      callGolfKit(apiKey, "get_course_environment", { courseId }),
    ];
    if (driverYards !== undefined || handicapIndex !== undefined) {
      calls.push(
        callGolfKit(apiKey, "recommend_tee", {
          courseId,
          ...(driverYards !== undefined ? { driverYards: Math.max(80, Math.min(400, driverYards)) } : {}),
          ...(handicapIndex !== undefined ? { handicapIndex } : {}),
          ...(gender ? { gender } : {}),
        }),
      );
    }

    const [courseRes, teesRes, envRes, recRes] = await Promise.all(calls);
    for (const r of [courseRes, teesRes, envRes, recRes]) {
      if (r) totalCostMicros += r.costMicros;
    }

    if (!courseRes?.ok) {
      return {
        status: courseRes?.status ?? 502,
        body: { error: courseRes?.error ?? "Could not load course details.", costMicros: totalCostMicros },
      };
    }

    const courseObj = courseRes.data ?? {};
    const rawTees = ((teesRes?.data?.tees ?? teesRes?.data?.teeSets ?? teesRes?.data?.results ?? []) as unknown[]);
    const tees: TeeOption[] = rawTees
      .map((item) => asObj(item))
      .filter((item): item is Record<string, unknown> => Boolean(item))
      .map((t) => ({
        name: asStr(t.tee) ?? asStr(t.name) ?? "Standard",
        gender: normalizeGender(t.gender),
        par: asNum(t.par),
        yards: asNum(t.yards) ?? asNum(t.totalYards) ?? asNum(t.lengthYards),
        rating: asNum(t.courseRating) ?? asNum(t.rating),
        slope: asNum(t.slopeRating) ?? asNum(t.slope),
      }));

    const envData = envRes?.ok ? envRes.data : null;
    const altitudeFeet =
      asNum(envData?.elevationFt) ?? asNum(envData?.elevationFeet) ?? asNum(envData?.feet) ?? asNum(envData?.altitudeFeet);

    if (tees.length === 0 && courseObj.holeGeometryAvailable === true) {
      tees.push({ name: "Mapped" });
    }

    let recommendedTee: TeeRecommendation | undefined;
    if (recRes?.ok && recRes.data) {
      const recObj = asObj(recRes.data.recommended) ?? asObj(recRes.data.recommendation) ?? recRes.data;
      const teeName = asStr(recObj.tee) ?? asStr(recObj.name) ?? asStr(recObj.teeName);
      if (teeName) {
        recommendedTee = {
          tee: teeName,
          gender: normalizeGender(recObj.gender),
          reason: asStr(recObj.reason) ?? asStr(recRes.data.reason),
        };
      }
    }

    return {
      status: 200,
      body: {
        course: {
          courseId,
          name: asStr(courseObj.name) ?? "Golf Course",
          location: formatLocation(courseObj),
          access: asStr(courseObj.access),
          altitudeFeet,
        },
        tees,
        recommendedTee,
        costMicros: totalCostMicros,
      },
    };
  }

  if (action === "sheet") {
    const courseId = payload.courseId as string | number | undefined;
    const teeName = asStr(payload.tee);
    const gender = normalizeGender(payload.gender);
    const handicapIndex = asNum(payload.handicapIndex);
    const courseName = asStr(payload.courseName) ?? "Golf Course";
    const courseLocation = asStr(payload.courseLocation) ?? "";
    const courseAccess = asStr(payload.courseAccess);
    const altitudeFeet = asNum(payload.altitudeFeet);

    if (courseId === undefined || courseId === "" || !teeName) {
      return { status: 400, body: { error: "courseId and tee are required." } };
    }

    const isGeometryOnly = teeName === "Mapped";

    const [cardRes, holesRes, ratingRes] = isGeometryOnly
      ? [
          null,
          await callGolfKit(apiKey, "list_holes", { courseId }),
          null,
        ]
      : await Promise.all([
          callGolfKit(apiKey, "get_tee_scorecard", {
            courseId,
            tee: teeName,
            ...(gender ? { gender } : {}),
            ...(handicapIndex !== undefined ? { handicapIndex } : {}),
          }),
          callGolfKit(apiKey, "list_holes", {
            courseId,
            tee: teeName,
            ...(gender ? { gender } : {}),
          }),
          callGolfKit(apiKey, "get_tee_rating", {
            courseId,
            tee: teeName,
            ...(gender ? { gender } : {}),
          }),
        ]);

    totalCostMicros += (cardRes?.costMicros ?? 0) + holesRes.costMicros + (ratingRes?.costMicros ?? 0);

    if (!cardRes?.ok && !holesRes.ok) {
      return {
        status: cardRes?.status ?? holesRes.status,
        body: { error: cardRes?.error ?? holesRes.error ?? "Could not load scorecard.", costMicros: totalCostMicros },
      };
    }

    const coverageMap = new Map<number, HoleData["coverage"]>();
    const rawMappedHoles = ((holesRes.data?.holes ?? holesRes.data?.results ?? []) as unknown[]);
    for (const item of rawMappedHoles) {
      const h = asObj(item);
      if (!h) continue;
      const num = asNum(h.hole) ?? asNum(h.number) ?? asNum(h.holeNumber);
      if (!num) continue;
      const cov = asObj(h.coverage) ?? h;
      coverageMap.set(num, {
        elevation: Boolean(cov.elevation ?? cov.elevationSurvey ?? cov.hasElevation),
        green: Boolean(cov.green3d ?? cov.green ?? cov.greenSurvey ?? cov.hasGreen3d ?? cov.hasGreenSlope),
        bunkers: asNum(cov.mappedBunkers) ?? asNum(cov.bunkers) ?? asNum(cov.bunkerCount),
        water: asNum(cov.mappedWater) ?? asNum(cov.water) ?? asNum(cov.waterCount),
      });
    }

    const rawCardHoles = ((cardRes?.data?.holes ?? []) as unknown[]);
    const sourceHoles = rawCardHoles.length > 0 ? rawCardHoles : rawMappedHoles;
    const usedGeometryFallback = rawCardHoles.length === 0;
    const holes: HoleData[] = sourceHoles
      .map((item) => asObj(item))
      .filter((item): item is Record<string, unknown> => Boolean(item))
      .map((h, idx) => {
        const num = asNum(h.hole) ?? asNum(h.number) ?? asNum(h.holeNumber) ?? idx + 1;
        return {
          hole: num,
          par: asNum(h.par) ?? 4,
          yards: asNum(h.yards) ?? asNum(h.yardage) ?? asNum(h.lengthYards) ?? asNum(h.length) ?? 350,
          strokeIndex: asNum(h.strokeIndex) ?? asNum(h.handicap) ?? asNum(h.si),
          strokesReceived: asNum(h.strokesReceived) ?? asNum(h.strokes),
          hazards: [],
          coverage: coverageMap.get(num),
          enriched: false,
        };
      })
      .sort((a, b) => a.hole - b.hole);

    if (holes.length === 0) {
      return {
        status: 404,
        body: { error: "GolfKit did not return hole data for that course.", costMicros: totalCostMicros },
      };
    }

    const ratingData = ratingRes?.ok ? ratingRes.data : null;
    const totalPar = holes.reduce((s, h) => s + h.par, 0);
    const totalYards = holes.reduce((s, h) => s + h.yards, 0);

    const bundle: CourseBundle = {
      source: "golfkit",
      courseId,
      name: courseName,
      location: courseLocation,
      access: courseAccess,
      altitudeFeet,
      tee: {
        name: teeName,
        gender,
        par: asNum(cardRes?.data?.par) ?? totalPar,
        yards: asNum(cardRes?.data?.totalYards) ?? asNum(cardRes?.data?.yards) ?? totalYards,
        rating: asNum(ratingData?.courseRating) ?? asNum(ratingData?.rating) ?? asNum(cardRes?.data?.courseRating),
        slope: asNum(ratingData?.slopeRating) ?? asNum(ratingData?.slope) ?? asNum(cardRes?.data?.slopeRating),
      },
      courseHandicap: asNum(cardRes?.data?.courseHandicap),
      playingHandicap: asNum(cardRes?.data?.playingHandicap),
      holes,
      termsNote: usedGeometryFallback
        ? "Measured from GolfKit mapped hole geometry (no official tee rating on file). Real-time display only, not stored."
        : "Live GolfKit data (real-time display only, not stored). Course data © OpenStreetMap contributors where noted.",
    };

    return {
      status: 200,
      body: { bundle, costMicros: totalCostMicros },
    };
  }

  if (action === "enrich-holes") {
    const courseId = payload.courseId as string | number | undefined;
    const teeName = asStr(payload.tee);
    const holeNumbers = Array.isArray(payload.holes)
      ? payload.holes.filter((n): n is number => typeof n === "number" && n >= 1 && n <= 36).slice(0, 9)
      : [];
    if (courseId === undefined || courseId === "" || holeNumbers.length === 0) {
      return { status: 400, body: { error: "courseId and holes[] (1–9 holes per batch) are required." } };
    }

    const enriched: Record<
      number,
      {
        elevationNetFeet?: number;
        greenDepthYards?: number;
        greenSlope?: GreenSlopeInfo;
        hazards: HoleHazard[];
      }
    > = {};

    // Process holes with small concurrency (3 at a time) to stay well within GolfKit's 60 req/min rate limit.
    const chunkSize = 3;
    for (let i = 0; i < holeNumbers.length; i += chunkSize) {
      const batch = holeNumbers.slice(i, i + chunkSize);
      await Promise.all(
        batch.map(async (hole) => {
          const [elevRes, slopeRes, greenRes, teeBoxRes] = await Promise.all([
            callGolfKit(apiKey, "get_hole_elevation", { courseId, hole }),
            callGolfKit(apiKey, "get_green_slope", { courseId, hole }),
            callGolfKit(apiKey, "get_green", { courseId, hole }),
            callGolfKit(apiKey, "get_tee_boxes", { courseId, hole }),
          ]);
          totalCostMicros += elevRes.costMicros + slopeRes.costMicros + greenRes.costMicros + teeBoxRes.costMicros;

          const rawNetFt =
            asNum(elevRes.data?.netChangeFt) ??
            asNum(elevRes.data?.netChangeFeet) ??
            asNum(elevRes.data?.elevationChangeFeet) ??
            asNum(elevRes.data?.deltaFeet);
          const elevationNetFeet = rawNetFt !== undefined ? Math.round(rawNetFt) : undefined;

          const greenDepthYards = asNum(greenRes.data?.depthYards) ?? asNum(greenRes.data?.depth);

          let greenSlope: GreenSlopeInfo | undefined;
          if (slopeRes.ok && slopeRes.data) {
            const sd = slopeRes.data;
            const fallObj = asObj(sd.fallLine);
            const fallsToward = asStr(fallObj?.fallsToward);
            const compass = asStr(fallObj?.compass);
            const fallDir =
              fallsToward && compass
                ? `${fallsToward} (${compass})`
                : fallsToward ?? asStr(sd.fallDirection) ?? asStr(fallObj?.direction) ?? compass;
            greenSlope = {
              slopePercent: asNum(sd.overallSlopePercent) ?? asNum(sd.slopePercent) ?? asNum(sd.meanSlopePercent),
              fallDirection: fallDir,
              hint: asStr(sd.summary) ?? asStr(sd.hint),
              tierHint: sd.tierLikely === true ? "tiered green" : asStr(sd.tierHint),
            };
          }

          const hazards: HoleHazard[] = [];
          const fc = asObj(teeBoxRes.data?.features);
          const rawBoxes = (
            (Array.isArray(fc?.features) ? fc.features : null) ??
            (Array.isArray(teeBoxRes.data?.features) ? teeBoxRes.data.features : null) ??
            (Array.isArray(teeBoxRes.data?.teeBoxes) ? teeBoxRes.data.teeBoxes : null) ??
            []
          ) as unknown[];

          const matchedBox =
            (teeName
              ? rawBoxes.find((b) => {
                  const props = asObj(asObj(b)?.properties);
                  const sets = Array.isArray(props?.teeSets) ? props.teeSets : [];
                  return sets.some((s) => typeof s === "string" && s.toLowerCase() === teeName.toLowerCase());
                })
              : undefined) ??
            rawBoxes[Math.floor(rawBoxes.length / 2)] ??
            rawBoxes[0];

          const teeCoord = centroidOfGeoJson(matchedBox) ?? centroidOfGeoJson(elevRes.data?.tee);

          if (teeCoord) {
            const hazRes = await callGolfKit(apiKey, "get_hazard_distances", {
              courseId,
              hole,
              latitude: teeCoord.latitude,
              longitude: teeCoord.longitude,
            });
            totalCostMicros += hazRes.costMicros;
            const rawHazards = (hazRes.data?.hazards ?? hazRes.data?.results ?? []) as unknown[];
            for (const item of rawHazards) {
              const h = asObj(item);
              if (!h) continue;
              const reach = asNum(h.reachYards) ?? asNum(h.frontYards) ?? asNum(h.distanceYards);
              const carry = asNum(h.carryYards) ?? asNum(h.backYards) ?? reach;
              if (reach === undefined || carry === undefined) continue;
              const rawKind = (asStr(h.kind) ?? asStr(h.type) ?? "other").toLowerCase();
              const kind: HoleHazard["kind"] = rawKind.includes("water")
                ? "water"
                : rawKind.includes("bunker") || rawKind.includes("sand")
                  ? "bunker"
                  : rawKind.includes("penalty")
                    ? "penalty"
                    : "other";
              const rawSide = (asStr(h.side) ?? "").toLowerCase();
              const side: HoleHazard["side"] =
                rawSide === "left" || rawSide === "right" || rawSide === "center" || rawSide === "front" || rawSide === "back"
                  ? rawSide
                  : undefined;
              hazards.push({
                kind,
                side,
                reachYards: Math.round(reach),
                carryYards: Math.round(carry),
                penaltyColor: asStr(h.penalty) ?? asStr(h.penaltyColor) ?? asStr(h.penaltyColour),
              });
            }
          }

          enriched[hole] = {
            elevationNetFeet,
            greenDepthYards,
            greenSlope,
            hazards,
          };
        }),
      );
    }

    return {
      status: 200,
      body: { enriched, costMicros: totalCostMicros },
    };
  }

  return {
    status: 400,
    body: { error: `Unknown action "${action ?? ""}".` },
  };
}
