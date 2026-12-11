import { useEffect, useMemo, useRef, useState } from "react";
import {
  AmbientButton,
  AmbientFader,
  AmbientKnob,
  AmbientPanel,
  AmbientProvider,
  AmbientSwitch,
} from "@ambientcss/components";
import {
  analyzeBag,
  BAG_PRESETS,
  cloneClubs,
  decodeBagHash,
  effectiveCarry,
  effectiveLoft,
  encodeBagHash,
  importStockYardageJson,
  type ClubChannel,
  type GapStatus,
  type LieMode,
} from "./gapping";

const STORAGE_KEY = "bag-gapping-console:v1";

function ledClassFor(status: GapStatus): string {
  if (status === "good") return "led-green amb-emit-green amb-glow";
  if (status === "tight" || status === "stretch") return "led-amber amb-emit-amber amb-glow";
  return "led-red amb-emit-red amb-glow";
}

function loadInitialState(): { clubs: ClubChannel[]; lie: LieMode; presetId: string } {
  if (typeof window !== "undefined") {
    const fromHash = decodeBagHash(window.location.hash);
    if (fromHash) {
      return { clubs: fromHash.clubs, lie: fromHash.lie, presetId: "custom" };
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { clubs?: ClubChannel[]; lie?: LieMode; presetId?: string };
        if (Array.isArray(parsed.clubs) && parsed.clubs.length === BAG_PRESETS[0]!.clubs.length) {
          return {
            clubs: parsed.clubs,
            lie: parsed.lie === "tee" ? "tee" : "turf",
            presetId: parsed.presetId ?? "custom",
          };
        }
      }
    } catch {
      // Fall back to default preset
    }
  }
  const initial = BAG_PRESETS[0]!;
  return { clubs: cloneClubs(initial.clubs), lie: initial.lie, presetId: initial.id };
}

export function App() {
  const initial = useMemo(() => loadInitialState(), []);
  const [clubs, setClubs] = useState<ClubChannel[]>(initial.clubs);
  const [lie, setLie] = useState<LieMode>(initial.lie);
  const [presetId, setPresetId] = useState<string>(initial.presetId);

  // Ambient CSS live lighting state
  const [bayLight, setBayLight] = useState<number>(0.86);
  const [lampAngle, setLampAngle] = useState<number>(225); // 225° = top-left studio lamp

  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ clubs, lie, presetId }));
    } catch {
      // Ignore storage quota errors
    }
  }, [clubs, lie, presetId]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(id);
  }, [notice]);

  const diagnosis = useMemo(() => analyzeBag(clubs, lie), [clubs, lie]);

  // Map from each active club ID to its gap to the next active club
  const gapByFromId = useMemo(() => {
    const map = new Map<string, (typeof diagnosis.gaps)[number]>();
    for (const g of diagnosis.gaps) {
      map.set(g.fromId, g);
    }
    return map;
  }, [diagnosis.gaps]);

  const lightRad = (lampAngle * Math.PI) / 180;
  const lightX = Number(Math.cos(lightRad).toFixed(2));
  const lightY = Number(Math.sin(lightRad).toFixed(2));
  const fillLight = Number(Math.max(0.2, bayLight * 0.72).toFixed(2));
  const isSimBay = bayLight < 0.5;

  const updateClub = (id: string, patch: Partial<ClubChannel>) => {
    setPresetId("custom");
    setClubs((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const applyPreset = (id: string) => {
    const preset = BAG_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setClubs(cloneClubs(preset.clubs));
    setLie(preset.lie);
    setPresetId(preset.id);
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    setNotice({ kind: "ok", text: `Loaded ${preset.name}: ${preset.tagline}.` });
  };

  const handleCopyShareLink = async () => {
    const hash = encodeBagHash(clubs, lie);
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    window.history.replaceState(null, "", `#${hash}`);
    try {
      await navigator.clipboard.writeText(url);
      setNotice({ kind: "ok", text: "Share link copied to clipboard." });
    } catch {
      setNotice({ kind: "ok", text: "Updated URL hash — copy the address bar to share." });
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const imported = importStockYardageJson(text);
      setClubs(imported.clubs);
      setPresetId("custom");
      setNotice({
        kind: "ok",
        text: `Imported ${imported.matchedCount} clubs from ${imported.playerName}'s Stock Yardage file.`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not import file.";
      setNotice({ kind: "error", text: message });
    }
  };

  const overallDotClass =
    diagnosis.deadZones.length > 0 || diagnosis.overlaps.length > 0
      ? "led-dot led-red amb-emit-red amb-glow"
      : diagnosis.score < 100
        ? "led-dot led-amber amb-emit-amber amb-glow"
        : "led-dot led-green amb-emit-green amb-glow";

  const scoreTone = diagnosis.score >= 90 ? "ok" : diagnosis.score >= 70 ? "warn" : "alert";

  // Ruler scale 40 to 310 yds
  const RULER_MIN = 40;
  const RULER_MAX = 310;
  const toRulerPct = (yds: number) =>
    Math.max(1, Math.min(99, ((yds - RULER_MIN) / (RULER_MAX - RULER_MIN)) * 100));

  const activeClubs = clubs.filter((c) => c.active);

  return (
    <AmbientProvider
      className="studio-desk"
      theme={{
        lightX,
        lightY,
        keyLight: bayLight,
        fillLight,
        lightHue: isSimBay ? 216 : 228,
        lightSaturation: isSimBay ? 24 : 12,
        lumeHue: 148,
        highlightColor: "#38d98a",
      }}
    >
      <AmbientPanel className="console-shell" material="blasted">
        <header className="master-row">
          <div className="master-left">
            <div className="nameplate-row">
              <div className="brand-lockup">
                <h1 className="console-title">Bag Gapping Console</h1>
                <span className="model-stamp">BF-14 // AMBIENT CSS</span>
              </div>
              <span className="lighting-badge">
                {isSimBay ? "SIM BAY LUME" : "RANGE DAYLIGHT"} · {Math.round(lampAngle)}° LAMP
              </span>
            </div>

            <section className="telemetry-screen" aria-live="polite" aria-label="Bag gapping diagnosis">
              <div className="telemetry-top">
                <div className="telemetry-diagnosis">
                  <div className="diag-headline">
                    <span className={`diag-dot ${overallDotClass}`} aria-hidden="true" />
                    <span>{diagnosis.headline}</span>
                  </div>
                  <div className="diag-suggestion">{diagnosis.suggestion}</div>
                </div>

                <div className="telemetry-metrics">
                  <div className="metric-cell">
                    <span className="metric-label">Score</span>
                    <span className={`metric-value ${scoreTone}`}>{diagnosis.score}</span>
                  </div>
                  <div className="metric-cell">
                    <span className="metric-label">Bag</span>
                    <span className={`metric-value ${diagnosis.overUsgaLimit ? "alert" : ""}`}>
                      {diagnosis.totalWithPutter}/14
                    </span>
                  </div>
                  <div className="metric-cell">
                    <span className="metric-label">Avg Gap</span>
                    <span className="metric-value">{diagnosis.averageGap}y</span>
                  </div>
                  <div className="metric-cell">
                    <span className="metric-label">Max Gap</span>
                    <span className="metric-value">
                      {diagnosis.biggestGap ? `${diagnosis.biggestGap.delta}y` : "—"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="ruler-wrap" aria-hidden="true">
                <div className="ruler-track">
                  {diagnosis.gaps.map((g) => {
                    const left = toRulerPct(Math.min(g.fromCarry, g.toCarry));
                    const right = toRulerPct(Math.max(g.fromCarry, g.toCarry));
                    return (
                      <div
                        key={`${g.fromId}-${g.toId}`}
                        className={`ruler-segment ${g.status}`}
                        style={{ left: `${left}%`, width: `${Math.max(0.8, right - left)}%` }}
                      />
                    );
                  })}
                  {activeClubs.map((c) => (
                    <div
                      key={c.id}
                      className="ruler-pip"
                      style={{ left: `${toRulerPct(effectiveCarry(c, lie))}%` }}
                    />
                  ))}
                </div>
                <div className="ruler-scale">
                  <span>50y</span>
                  <span>100y</span>
                  <span>150y</span>
                  <span>200y</span>
                  <span>250y</span>
                  <span>300y</span>
                </div>
              </div>
            </section>
          </div>

          <div className="master-controls ambient amb-surface amb-chamfer amb-elevation-1">
            <div className="ctrl-unit">
              <span className="ctrl-caption">Lie</span>
              <AmbientSwitch
                size="sm"
                led="#38d98a"
                value={lie === "tee"}
                onChange={(on) => setLie(on ? "tee" : "turf")}
                aria-label="Toggle between turf and tee carry"
              />
              <span className="ctrl-readout">{lie === "tee" ? "TEE" : "TURF"}</span>
            </div>

            <div className="ctrl-unit">
              <span className="ctrl-caption">Bay Light</span>
              <AmbientKnob
                size="sm"
                material="brushed-round"
                value={bayLight}
                min={0.22}
                max={0.95}
                step={0.01}
                onChange={setBayLight}
                aria-label="Bay light intensity"
              />
              <span className="ctrl-readout">{Math.round(bayLight * 100)}%</span>
            </div>

            <div className="ctrl-unit">
              <span className="ctrl-caption">Lamp</span>
              <AmbientKnob
                size="sm"
                material="brushed-round"
                value={lampAngle}
                min={0}
                max={355}
                step={5}
                wrap
                onChange={setLampAngle}
                aria-label="Lamp angle in degrees"
              />
              <span className="ctrl-readout">{Math.round(lampAngle)}°</span>
            </div>
          </div>
        </header>

        <div className="toolbar-row">
          <div className="toolbar-group" role="group" aria-label="Bag presets">
            <span className="toolbar-label">Presets</span>
            {BAG_PRESETS.map((p) => (
              <AmbientButton
                key={p.id}
                size="sm"
                className={`hw-btn ${presetId === p.id ? "is-selected" : ""}`}
                onPress={() => applyPreset(p.id)}
              >
                {p.name}
              </AmbientButton>
            ))}
          </div>

          <div className="toolbar-group">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="file-input-hidden"
              onChange={handleFileChange}
            />
            <AmbientButton
              size="sm"
              className="hw-btn"
              onPress={() => fileInputRef.current?.click()}
            >
              Import Stock Yardage
            </AmbientButton>
            <AmbientButton size="sm" className="hw-btn" onPress={handleCopyShareLink}>
              Copy Share Link
            </AmbientButton>
          </div>
        </div>

        {notice && (
          <div className={`status-banner ${notice.kind}`} role="status">
            <span>{notice.text}</span>
          </div>
        )}

        <section className="gap-bus amb-groove" aria-label="Active club gaps">
          <div className="gap-bus-head">
            <span className="gap-bus-title">Active Gap Bus ({diagnosis.gaps.length} pairs)</span>
            <div className="gap-bus-legend">
              <span className="legend-item">
                <i className="led-dot sm led-green amb-emit-green amb-glow" />
                10-15y clean
              </span>
              <span className="legend-item">
                <i className="led-dot sm led-amber amb-emit-amber amb-glow" />
                tight / wide
              </span>
              <span className="legend-item">
                <i className="led-dot sm led-red amb-emit-red amb-glow" />
                overlap (&le;5y) or dead (&gt;20y)
              </span>
            </div>
          </div>

          <div className="gap-chips">
            {diagnosis.gaps.map((g) => (
              <div key={`${g.fromId}-${g.toId}`} className={`gap-chip ${g.status}`}>
                <i className={`led-dot ${ledClassFor(g.status)}`} aria-hidden="true" />
                <span className="gap-chip-pair">
                  {g.fromShort}→{g.toShort}
                </span>
                <span className="gap-chip-delta">{g.delta}y</span>
              </div>
            ))}
          </div>
        </section>

        <div className="tray-hint">Swipe console tray horizontally to reach all 13 club channels</div>

        <section className="fader-tray amb-groove" aria-label="Club carry faders">
          <div className="fader-bank">
            {clubs.map((club) => {
              const carryNow = effectiveCarry(club, lie);
              const loftNow = effectiveLoft(club);
              const gapOut = gapByFromId.get(club.id);

              return (
                <div
                  key={club.id}
                  className={`channel-strip ambient amb-surface amb-chamfer amb-elevation-1 ${
                    club.active ? "" : "is-muted"
                  }`}
                >
                  <div className="channel-head">
                    <span className="club-code">{club.short}</span>
                    <span className="club-loft">{loftNow}°</span>
                  </div>

                  <div className="carry-readout" aria-label={`${club.label} carry ${carryNow} yards`}>
                    {carryNow}
                    <span className="carry-unit">y</span>
                  </div>

                  <div className="fader-slot">
                    <AmbientFader
                      className="channel-fader"
                      material="brushed"
                      size="sm"
                      value={club.carry}
                      min={club.minCarry}
                      max={club.maxCarry}
                      step={1}
                      disabled={!club.active}
                      onChange={(val) => updateClub(club.id, { carry: Math.round(val) })}
                      aria-label={`${club.label} carry yards`}
                    />
                  </div>

                  <div className="trim-block">
                    <span className="trim-label">Loft</span>
                    <AmbientKnob
                      size="sm"
                      material="brushed-round"
                      value={club.loftTrim}
                      min={-2}
                      max={2}
                      step={0.5}
                      disabled={!club.active}
                      onChange={(val) =>
                        updateClub(club.id, { loftTrim: Math.round(val * 2) / 2 })
                      }
                      aria-label={`${club.label} loft trim`}
                    />
                    <span className="trim-value">
                      {club.loftTrim === 0
                        ? "STD"
                        : `${club.loftTrim > 0 ? "+" : ""}${club.loftTrim.toFixed(1)}°`}
                    </span>
                  </div>

                  <div className="switch-block">
                    <AmbientSwitch
                      size="sm"
                      led="#38d98a"
                      value={club.active}
                      onChange={(on) => updateClub(club.id, { active: on })}
                      aria-label={`Include ${club.label} in bag`}
                    />
                  </div>

                  <div className="channel-gap-foot">
                    {gapOut ? (
                      <>
                        <i className={`led-dot sm ${ledClassFor(gapOut.status)}`} aria-hidden="true" />
                        <span>-{gapOut.delta}y</span>
                      </>
                    ) : (
                      <span>{club.active ? "END" : "OUT"}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </AmbientPanel>

      <footer className="console-footer">
        <span>
          Built with{" "}
          <a href="https://ambientcss.com" target="_blank" rel="noopener noreferrer">
            Ambient CSS
          </a>{" "}
          · Pairs with{" "}
          <a href="https://stock-yardage.netlify.app" target="_blank" rel="noopener noreferrer">
            Stock Yardage
          </a>
        </span>
        <span>
          Made by{" "}
          <a
            href="https://github.com/dandenney/the-possibility-factory/tree/main/projects/bag-gapping-console"
            target="_blank"
            rel="noopener noreferrer"
          >
            The Possibility Factory
          </a>
        </span>
      </footer>
    </AmbientProvider>
  );
}
