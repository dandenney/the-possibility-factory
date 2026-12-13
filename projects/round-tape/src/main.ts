import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "./style.css";

import { extForMediaFile, getOptionalGps, VoiceRecorder } from "./capture.ts";
import { deleteMedia, getMedia, listRounds, saveMedia, saveRound } from "./db.ts";
import { createDemoRound } from "./demo.ts";
import { formatDuration, formatToPar, parseShotNote, slugify } from "./parse.ts";
import { renderHtmlReport, renderMarkdownReport } from "./report.ts";
import { mergeScorecard, parseScorecard } from "./scorecard.ts";
import {
  CLUB_LABEL,
  CLUB_SHORT,
  FULL_SHOT_CLUBS,
  MISS_LABEL,
  MISS_SHORT,
  MISS_TAGS,
  type ClubId,
  type MissTag,
  type RoundRecord,
  type ScorecardImport,
  type ShotRecord,
} from "./types.ts";
import { buildWrapUp } from "./wrapup.ts";
import { createZip, type ZipEntry } from "./zip.ts";

type ViewMode = "tape" | "wrapup";

const SVG_MIC = `<svg class="icon icon-lg" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5 10.5a7 7 0 0 0 14 0"/><path d="M12 17.5V21.5"/><path d="M8.5 21.5h7"/></svg>`;
const SVG_STOP = `<svg class="icon icon-lg" viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="5.5" width="13" height="13" rx="2.5" fill="currentColor" stroke="none"/></svg>`;
const SVG_VIDEO = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="13.5" height="12" rx="2.5"/><path d="M16 10l5.5-3v10L16 14z"/></svg>`;
const SVG_NOTE = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5h16"/><path d="M7.5 14.5l8.5-8.5 3 3-8.5 8.5-3.8.8z"/></svg>`;
const SVG_GPS = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/></svg>`;
const SVG_TRASH = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M7 7l1 12.5h8L17 7"/></svg>`;

const appEl = document.getElementById("app") as HTMLElement;
const tabTapeBtn = document.getElementById("tab-tape") as HTMLButtonElement;
const tabWrapupBtn = document.getElementById("tab-wrapup") as HTMLButtonElement;
const exportBtn = document.getElementById("btn-export") as HTMLButtonElement;
const videoInput = document.getElementById("video-input") as HTMLInputElement;
const scorecardInput = document.getElementById("scorecard-input") as HTMLInputElement;
const toastEl = document.getElementById("toast") as HTMLElement;

const recorder = new VoiceRecorder();
const mediaUrls = new Map<string, string>();
let toastTimer: number | null = null;
let recTickTimer: number | null = null;

let mode: ViewMode = "tape";
let round: RoundRecord = createDemoRound();
let activeHole = 1;
let feedFilter: "hole" | "all" = "hole";
let gpsEnabled = localStorage.getItem("round-tape:gps") !== "off";
let selectedClub: ClubId | undefined;
let selectedMiss: MissTag | undefined;
let showQuickNote = false;
let liveTranscript = "";
let pairedScorecard: ScorecardImport | undefined;

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(message: string): void {
  toastEl.textContent = message;
  toastEl.hidden = false;
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 2800);
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function createBlankRound(holesPlayed: 9 | 18 = 9): RoundRecord {
  const now = new Date().toISOString();
  return {
    schema: "round-tape/v1",
    id: makeId("round"),
    course: "",
    tees: "",
    date: now.slice(0, 10),
    holesPlayed,
    pars: Array.from({ length: holesPlayed }, () => 4),
    scores: Array.from({ length: holesPlayed }, () => null),
    notes: "",
    createdAt: now,
    updatedAt: now,
    shots: [],
  };
}

function nextShotNumber(hole: number): number {
  const count = round.shots.filter((s) => s.hole === hole).length;
  return count + 1;
}

function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatRecClock(ms: number): string {
  const secs = Math.floor(ms / 1000);
  const tenths = Math.floor((ms % 1000) / 100);
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}:${String(rem).padStart(2, "0")}.${tenths}`;
}

async function persist(): Promise<void> {
  round.updatedAt = new Date().toISOString();
  await saveRound(round);
}

async function ensureMediaUrl(shot: ShotRecord): Promise<string | null> {
  if (!shot.mediaFile) return null;
  const cached = mediaUrls.get(shot.id);
  if (cached) return cached;
  const blob = await getMedia(shot.id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  mediaUrls.set(shot.id, url);
  return url;
}

function setMode(next: ViewMode): void {
  mode = next;
  tabTapeBtn.classList.toggle("active", mode === "tape");
  tabTapeBtn.setAttribute("aria-selected", String(mode === "tape"));
  tabWrapupBtn.classList.toggle("active", mode === "wrapup");
  tabWrapupBtn.setAttribute("aria-selected", String(mode === "wrapup"));
  render();
}

function stopRecTimer(): void {
  if (recTickTimer !== null) {
    window.clearInterval(recTickTimer);
    recTickTimer = null;
  }
}

async function toggleVoiceCapture(): Promise<void> {
  if (recorder.isRecording) {
    stopRecTimer();
    try {
      const gpsPromise = gpsEnabled ? getOptionalGps(1200) : Promise.resolve(undefined);
      const result = await recorder.stop();
      const gps = await gpsPromise;
      const hole = activeHole;
      const shotOnHole = nextShotNumber(hole);
      const id = makeId("shot");
      const filename = `media/h${String(hole).padStart(2, "0")}-s${String(shotOnHole).padStart(2, "0")}-${id}.${result.ext}`;
      const parsed = parseShotNote(result.transcript);

      const shot: ShotRecord = {
        id,
        hole,
        shotOnHole,
        timestamp: new Date().toISOString(),
        kind: "voice",
        durationMs: result.durationMs,
        mediaFile: filename,
        mediaType: result.mimeType,
        mediaSize: result.blob.size,
        gps,
        transcript: result.transcript,
        club: selectedClub ?? parsed.club,
        miss: selectedMiss ?? parsed.miss,
        yardage: parsed.yardage,
      };

      await saveMedia(id, result.blob);
      round.shots.push(shot);
      selectedClub = undefined;
      selectedMiss = undefined;
      liveTranscript = "";
      await persist();
      showToast(`Saved voice note · Hole ${hole} Shot ${shotOnHole}`);
      render();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save voice note.");
      render();
    }
    return;
  }

  try {
    liveTranscript = "";
    await recorder.start((text) => {
      liveTranscript = text;
      const liveEl = document.getElementById("live-transcript");
      if (liveEl) {
        liveEl.textContent = text || "Listening…";
        liveEl.hidden = !text;
      }
    });
    render();
    stopRecTimer();
    recTickTimer = window.setInterval(() => {
      const subEl = document.getElementById("voice-sub");
      if (subEl && recorder.isRecording) {
        subEl.textContent = `REC ${formatRecClock(recorder.elapsedMs)} · Tap to stop & save`;
      }
    }, 100);
  } catch (err) {
    showQuickNote = true;
    showToast(err instanceof Error ? err.message : "Microphone unavailable — use Quick Note.");
    render();
  }
}

async function handleVideoPicked(file: File): Promise<void> {
  const hole = activeHole;
  const shotOnHole = nextShotNumber(hole);
  const id = makeId("vid");
  const ext = extForMediaFile(file);
  const filename = `media/h${String(hole).padStart(2, "0")}-s${String(shotOnHole).padStart(2, "0")}-${id}.${ext}`;
  const gps = gpsEnabled ? await getOptionalGps(2000) : undefined;

  const shot: ShotRecord = {
    id,
    hole,
    shotOnHole,
    timestamp: new Date().toISOString(),
    kind: "video",
    mediaFile: filename,
    mediaType: file.type || "video/mp4",
    mediaSize: file.size,
    gps,
    transcript: "",
    club: selectedClub,
    miss: selectedMiss,
  };

  await saveMedia(id, file);
  round.shots.push(shot);
  selectedClub = undefined;
  selectedMiss = undefined;
  await persist();
  showToast(`Saved video clip · Hole ${hole} Shot ${shotOnHole}`);
  render();
}

async function addTextShot(text: string): Promise<void> {
  const clean = text.trim();
  if (!clean) return;
  const hole = activeHole;
  const shotOnHole = nextShotNumber(hole);
  const parsed = parseShotNote(clean);
  const gps = gpsEnabled ? await getOptionalGps(1500) : undefined;

  const shot: ShotRecord = {
    id: makeId("note"),
    hole,
    shotOnHole,
    timestamp: new Date().toISOString(),
    kind: "note",
    gps,
    transcript: clean,
    club: selectedClub ?? parsed.club,
    miss: selectedMiss ?? parsed.miss,
    yardage: parsed.yardage,
  };

  round.shots.push(shot);
  selectedClub = undefined;
  selectedMiss = undefined;
  await persist();
  showToast(`Saved note · Hole ${hole} Shot ${shotOnHole}`);
  render();
}

async function exportRoundZip(): Promise<void> {
  const encoder = new TextEncoder();
  const slug = slugify(round.course || "round");
  const zipName = `round-tape-${round.date}-${slug}.zip`;

  const entries: ZipEntry[] = [];
  const manifestJson = JSON.stringify(round, null, 2);
  entries.push({ name: "manifest.json", data: encoder.encode(manifestJson) });

  const readme = [
    "Round Tape Export",
    "=================",
    `Course: ${round.course || "Untitled Round"}`,
    `Date: ${round.date}`,
    `Holes: ${round.holesPlayed}`,
    `Shots taped: ${round.shots.length}`,
    "",
    "Run the local Round Wrap-Up CLI (Node 22+, zero hosted API calls):",
    `  node --experimental-strip-types projects/round-tape/cli/wrap-up.ts ${zipName}`,
    "",
    "Pair with a Mad Caddie or scorecard CSV/JSON export:",
    `  node --experimental-strip-types projects/round-tape/cli/wrap-up.ts ${zipName} --scorecard mad-caddie.csv`,
    "",
  ].join("\n");
  entries.push({ name: "README.txt", data: encoder.encode(readme) });

  let mediaCount = 0;
  for (const shot of round.shots) {
    if (!shot.mediaFile) continue;
    const blob = await getMedia(shot.id);
    if (!blob) continue;
    const buf = new Uint8Array(await blob.arrayBuffer());
    entries.push({ name: shot.mediaFile, data: buf });
    mediaCount += 1;
  }

  const zipBytes = createZip(entries);
  const zipBuffer = new ArrayBuffer(zipBytes.byteLength);
  new Uint8Array(zipBuffer).set(zipBytes);
  const blob = new Blob([zipBuffer], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast(`Exported ${zipName} (${mediaCount} media clip${mediaCount === 1 ? "" : "s"})`);
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

async function copyText(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`Copied ${label}`);
  } catch {
    showToast(`Could not copy ${label}`);
  }
}

function renderTapeView(): string {
  const isDemo = round.id.startsWith("demo-");
  const holeIdx = activeHole - 1;
  const par = round.pars[holeIdx] ?? 4;
  const score = round.scores[holeIdx] ?? null;
  const holeShots = round.shots.filter((s) => s.hole === activeHole);
  const shownShots = (feedFilter === "hole" ? holeShots : round.shots)
    .slice()
    .sort((a, b) => b.hole - a.hole || b.shotOnHole - a.shotOnHole);

  const holePills = Array.from({ length: round.holesPlayed }, (_, i) => {
    const h = i + 1;
    const count = round.shots.filter((s) => s.hole === h).length;
    const s = round.scores[i] ?? null;
    const p = round.pars[i] ?? 4;
    const isBlowup = s !== null && s - p >= 3;
    return `<button type="button" class="hole-pill ${h === activeHole ? "active" : ""} ${isBlowup ? "blowup" : ""}" data-hole="${h}" aria-label="Hole ${h}, ${count} shots">
      <span>${String(h).padStart(2, "0")}</span>
      <small>${s !== null ? `${s}` : count > 0 ? `${count}s` : "·"}</small>
    </button>`;
  }).join("");

  const clubChips = FULL_SHOT_CLUBS.map(
    (c) =>
      `<button type="button" class="chip-btn ${selectedClub === c ? "selected" : ""}" data-pre-club="${c}">${CLUB_SHORT[c]}</button>`,
  ).join("");

  const missChips = MISS_TAGS.map(
    (m) =>
      `<button type="button" class="chip-btn ${m !== "pure" ? "miss-chip" : ""} ${selectedMiss === m ? "selected" : ""}" data-pre-miss="${m}">${MISS_SHORT[m]}</button>`,
  ).join("");

  const shotListHtml =
    shownShots.length === 0
      ? `<div class="empty-state">No full shots taped on Hole ${activeHole} yet.<br />Tap the voice button after your tee shot — skip putts.</div>`
      : shownShots
          .map((shot) => {
            const kindBadge =
              shot.kind === "video"
                ? `<span class="badge cool">VIDEO${shot.durationMs ? ` ${formatDuration(shot.durationMs)}` : ""}</span>`
                : shot.kind === "voice"
                  ? `<span class="badge tracer">VOICE${shot.durationMs ? ` ${formatDuration(shot.durationMs)}` : ""}</span>`
                  : `<span class="badge">NOTE</span>`;
            const clubBadge = shot.club ? `<span class="badge">${CLUB_SHORT[shot.club]}</span>` : "";
            const yardBadge = shot.yardage ? `<span class="badge">${shot.yardage}y</span>` : "";
            const missBadge = shot.miss
              ? `<span class="badge ${shot.miss === "pure" ? "tracer" : "miss"}">${esc(MISS_SHORT[shot.miss])}</span>`
              : "";
            const gpsText = shot.gps
              ? `${shot.gps.lat.toFixed(4)}, ${shot.gps.lng.toFixed(4)} (±${shot.gps.accuracyM}m)`
              : "No GPS";

            return `<article class="shot-item" data-shot-id="${esc(shot.id)}">
              <div class="shot-top">
                <div class="shot-badges">
                  <span class="badge">H${shot.hole} · S${shot.shotOnHole}</span>
                  ${kindBadge}
                  ${clubBadge}
                  ${yardBadge}
                  ${missBadge}
                </div>
                <button type="button" class="btn btn-ghost" data-delete-shot="${esc(shot.id)}" aria-label="Delete shot">${SVG_TRASH}</button>
              </div>
              <textarea class="shot-transcript" data-edit-transcript="${esc(shot.id)}" rows="2" placeholder="Add or edit shot note (auto-parses club, miss, yardage)…">${esc(shot.transcript)}</textarea>
              <div class="shot-media" data-media-slot="${esc(shot.id)}"></div>
              <div class="shot-foot">
                <span>${formatClock(shot.timestamp)} · ${gpsText}</span>
                <div class="shot-badges">
                  <select class="chip-btn" data-shot-club="${esc(shot.id)}" aria-label="Club">
                    <option value="">Club</option>
                    ${FULL_SHOT_CLUBS.map((c) => `<option value="${c}" ${shot.club === c ? "selected" : ""}>${CLUB_SHORT[c]} · ${CLUB_LABEL[c]}</option>`).join("")}
                  </select>
                  <select class="chip-btn" data-shot-miss="${esc(shot.id)}" aria-label="Outcome">
                    <option value="">Outcome</option>
                    ${MISS_TAGS.map((m) => `<option value="${m}" ${shot.miss === m ? "selected" : ""}>${MISS_LABEL[m]}</option>`).join("")}
                  </select>
                </div>
              </div>
            </article>`;
          })
          .join("");

  const isRec = recorder.isRecording;

  return `
    ${
      isDemo
        ? `<div class="demo-banner">
            <span>Loaded 9-hole Harpeth Valley demo round (${round.shots.length} shots taped). Tap Wrap-Up to see the breakdown or start a blank round on the first tee.</span>
            <button type="button" class="btn btn-primary" id="btn-new-round">Start blank round</button>
          </div>`
        : ""
    }

    <div class="round-bar">
      <input type="text" class="course-input" id="input-course" value="${esc(round.course)}" placeholder="Course name (e.g. Harpeth Valley)" aria-label="Course name" />
      <input type="text" class="tees-input" id="input-tees" value="${esc(round.tees)}" placeholder="Tees" aria-label="Tees" />
      <div class="round-meta">
        <div class="mini-group" role="group" aria-label="Holes played">
          <button type="button" class="mini-btn ${round.holesPlayed === 9 ? "active" : ""}" data-holes="9">9H</button>
          <button type="button" class="mini-btn ${round.holesPlayed === 18 ? "active" : ""}" data-holes="18">18H</button>
        </div>
        <button type="button" class="pill-toggle ${gpsEnabled ? "on" : ""}" id="btn-gps" aria-pressed="${gpsEnabled}">
          ${SVG_GPS} GPS ${gpsEnabled ? "ON" : "OFF"}
        </button>
        ${
          !isDemo
            ? `<button type="button" class="btn" id="btn-load-demo">Load demo</button>`
            : ""
        }
      </div>
    </div>

    <div class="tape-grid">
      <section class="deck" aria-label="Shot capture">
        <div class="hole-bar">
          <div class="hole-stepper">
            <button type="button" class="step-btn" id="btn-prev-hole" ${activeHole <= 1 ? "disabled" : ""} aria-label="Previous hole">−</button>
            <div class="hole-readout">
              <span class="hole-num">HOLE ${String(activeHole).padStart(2, "0")}</span>
              <span class="hole-sub">${holeShots.length} shot${holeShots.length === 1 ? "" : "s"} taped</span>
            </div>
            <button type="button" class="step-btn" id="btn-next-hole" ${activeHole >= round.holesPlayed ? "disabled" : ""} aria-label="Next hole">+</button>
          </div>

          <div class="hole-controls">
            <div class="mini-group" role="group" aria-label="Hole par">
              ${[3, 4, 5]
                .map(
                  (p) =>
                    `<button type="button" class="mini-btn ${par === p ? "active" : ""}" data-par="${p}">P${p}</button>`,
                )
                .join("")}
            </div>
            <div class="mini-group" role="group" aria-label="Hole score">
              <button type="button" class="mini-btn" id="btn-score-dec" aria-label="Decrease score">−</button>
              <span class="mini-btn active" aria-live="polite">${score !== null ? score : "–"}</span>
              <button type="button" class="mini-btn" id="btn-score-inc" aria-label="Increase score">+</button>
            </div>
          </div>
        </div>

        <div class="hole-pills" aria-label="Jump to hole">${holePills}</div>

        <div class="capture-primary">
          <button type="button" class="voice-btn ${isRec ? "recording" : ""}" id="btn-voice" aria-pressed="${isRec}">
            ${isRec ? SVG_STOP : SVG_MIC}
            <span class="voice-title">${isRec ? "Stop & Save Shot" : "Tap for 3-Second Voice Note"}</span>
            <span class="voice-sub" id="voice-sub">${
              isRec
                ? `REC ${formatRecClock(recorder.elapsedMs)} · Tap to stop & save`
                : `Auto-tags Hole ${activeHole} · Shot ${nextShotNumber(activeHole)}${gpsEnabled ? " · GPS" : ""}`
            }</span>
          </button>

          <p class="live-transcript" id="live-transcript" ${isRec && liveTranscript ? "" : "hidden"}>${esc(liveTranscript)}</p>

          <div class="capture-secondary">
            <button type="button" class="secondary-btn video" id="btn-video">
              ${SVG_VIDEO} Quick Video
            </button>
            <button type="button" class="secondary-btn" id="btn-toggle-note" aria-expanded="${showQuickNote}">
              ${SVG_NOTE} Quick Note
            </button>
          </div>

          ${
            showQuickNote
              ? `<form class="quick-note" id="quick-note-form">
                  <input type="text" class="note-input" id="quick-note-input" placeholder="e.g. 7 iron leaked right into bunker, 145y" autocomplete="off" />
                  <button type="submit" class="btn btn-primary">Log</button>
                </form>`
              : ""
          }
        </div>

        <div class="tag-section">
          <div class="tag-row-label">
            <span>Optional pre-tag (or say it in your note)</span>
            ${
              selectedClub || selectedMiss
                ? `<button type="button" class="btn-ghost" id="btn-clear-tags" style="font-size:0.74rem;padding:0.15rem 0.4rem;border-radius:6px;cursor:pointer;border:0;">Clear</button>`
                : ""
            }
          </div>
          <div class="chip-row" role="group" aria-label="Club quick tag">${clubChips}</div>
          <div class="chip-row" role="group" aria-label="Outcome quick tag">${missChips}</div>
        </div>
      </section>

      <section class="feed" aria-label="Recorded shots">
        <div class="feed-head">
          <h2>${feedFilter === "hole" ? `Hole ${activeHole} Tape` : `All Round Tape (${round.shots.length})`}</h2>
          <div class="mini-group" role="group" aria-label="Filter tape">
            <button type="button" class="mini-btn ${feedFilter === "hole" ? "active" : ""}" data-filter="hole">H${activeHole}</button>
            <button type="button" class="mini-btn ${feedFilter === "all" ? "active" : ""}" data-filter="all">All (${round.shots.length})</button>
          </div>
        </div>
        <div class="shot-list">${shotListHtml}</div>
      </section>
    </div>
  `;
}

function renderWrapUpView(): string {
  const wrap = buildWrapUp(round, pairedScorecard);
  const slug = slugify(wrap.course);
  const cliCmd = `node --experimental-strip-types projects/round-tape/cli/wrap-up.ts round-tape-${wrap.date}-${slug}.zip --scorecard mad-caddie.csv`;

  const scoreVal =
    wrap.totalScore !== null ? `${wrap.totalScore} (${formatToPar(wrap.toPar)})` : `Par ${wrap.totalPar}`;

  const clubRows = wrap.clubBreakdowns
    .map((c) => {
      const purePct = c.shots > 0 ? Math.round((c.pureCount / c.shots) * 100) : 0;
      const dom = c.dominantMiss
        ? `${esc(MISS_LABEL[c.dominantMiss])} (${c.misses[c.dominantMiss]})`
        : "—";
      return `<tr>
        <td><strong>${CLUB_SHORT[c.club]}</strong> <span class="dim">${CLUB_LABEL[c.club]}</span></td>
        <td class="num">${c.shots}</td>
        <td class="num tracer">${c.pureCount} (${purePct}%)</td>
        <td class="num miss">${c.missCount}</td>
        <td>${dom}</td>
      </tr>`;
    })
    .join("");

  const blowupHtml =
    wrap.blowupTax.holes.length === 0
      ? `<p class="dim" style="margin:0">No blow-up holes (+3 or worse) recorded this round.</p>`
      : `<p style="margin:0;font-size:0.9rem;color:var(--ink-soft)">
          <strong class="miss">${wrap.blowupTax.holes.length} blow-up hole${wrap.blowupTax.holes.length === 1 ? "" : "s"}</strong>
          cost <strong>+${wrap.blowupTax.totalOverPar}</strong> over par${
            wrap.blowupTax.scoreIfCappedAtDouble !== null && wrap.totalScore !== null && wrap.blowupTax.taxAboveDouble > 0
              ? ` — capping them at double bogey turns <strong>${wrap.totalScore}</strong> into <strong class="tracer">${wrap.blowupTax.scoreIfCappedAtDouble}</strong> (-${wrap.blowupTax.taxAboveDouble} strokes).`
              : "."
          }
        </p>
        <ul class="blowup-list">
          ${wrap.blowupTax.holes
            .map(
              (b) => `<li>
                <span class="badge miss">H${b.hole}</span>
                <strong>${b.score !== null ? `${b.score} on par ${b.par} (+${b.overPar})` : `Par ${b.par}`}</strong>
                <span class="dim">${esc(b.summary)}</span>
              </li>`,
            )
            .join("")}
        </ul>`;

  const focusHtml = wrap.sessionFocus
    .map(
      (f) => `<div class="focus-row">
        <h3>${esc(f.title)}</h3>
        <p class="evidence">${esc(f.evidence)}</p>
        <p>${esc(f.drill)}</p>
      </div>`,
    )
    .join("");

  const timelineHtml = wrap.holes
    .map((h) => {
      const scoreBadge =
        h.score !== null
          ? `<span class="badge ${h.isBlowup ? "miss" : h.toPar !== null && h.toPar <= 0 ? "tracer" : ""}">${h.score} (${formatToPar(h.toPar)})</span>`
          : `<span class="badge">Par ${h.par}</span>`;
      const shots =
        h.shots.length === 0
          ? `<span class="dim" style="font-size:0.84rem">No full shots taped.</span>`
          : h.shots
              .map(
                (s) => `<div class="timeline-shot">
                  <div class="shot-badges">
                    <span class="badge">S${s.shotOnHole}</span>
                    ${s.club ? `<span class="badge">${CLUB_SHORT[s.club]}</span>` : ""}
                    ${s.yardage ? `<span class="badge">${s.yardage}y</span>` : ""}
                    ${s.miss ? `<span class="badge ${s.miss === "pure" ? "tracer" : "miss"}">${esc(MISS_SHORT[s.miss])}</span>` : ""}
                    <span class="badge ${s.kind === "video" ? "cool" : ""}">${s.kind.toUpperCase()}</span>
                  </div>
                  <span>${esc(s.transcript || "(media note)")}</span>
                </div>`,
              )
              .join("");
      return `<article class="timeline-hole ${h.isBlowup ? "blowup" : ""}">
        <div class="timeline-head">
          <h3>Hole ${h.hole} <span class="dim mono" style="font-weight:400">Par ${h.par}</span></h3>
          ${scoreBadge}
        </div>
        ${shots}
      </article>`;
    })
    .join("");

  return `
    <div class="wrap-head">
      <div>
        <h1>${esc(wrap.course)}</h1>
        <p class="dim mono" style="margin:0.25rem 0 0;font-size:0.8rem">${esc(wrap.date)} · ${wrap.holesPlayed} holes${wrap.tees ? ` · ${esc(wrap.tees)} tees` : ""}${wrap.scorecardSource ? ` · Paired: ${esc(wrap.scorecardSource)}` : ""}</p>
      </div>
      <div class="wrap-actions">
        <button type="button" class="btn btn-cool" id="btn-pair-scorecard">Pair Mad Caddie / CSV</button>
        <button type="button" class="btn" id="btn-download-html">Download HTML report</button>
        <button type="button" class="btn" id="btn-copy-md">Copy Markdown</button>
      </div>
    </div>

    <div class="summary-strip">
      <div class="metric"><span class="metric-val">${esc(scoreVal)}</span><span class="metric-label">Round Score</span></div>
      <div class="metric"><span class="metric-val">${wrap.totalShots}</span><span class="metric-label">Shots (${wrap.voiceCount}v / ${wrap.videoCount}vid)</span></div>
      <div class="metric"><span class="metric-val tracer">${wrap.pureRate !== null ? `${wrap.pureRate}%` : "—"}</span><span class="metric-label">Pure Strike Rate</span></div>
      <div class="metric"><span class="metric-val miss">${wrap.blowupTax.taxAboveDouble > 0 ? `-${wrap.blowupTax.taxAboveDouble}` : "0"}</span><span class="metric-label">Blow-Up Tax (&gt;2x)</span></div>
    </div>

    <div class="wrap-two-col">
      <section class="wrap-panel">
        <h2>Next GOLFTEC Session Focus</h2>
        <div class="focus-list">${focusHtml}</div>
      </section>

      <section class="wrap-panel">
        <h2>Blow-Up Hole Tax</h2>
        ${blowupHtml}
      </section>
    </div>

    <section class="wrap-panel">
      <h2>Miss Patterns by Club</h2>
      ${
        wrap.clubBreakdowns.length > 0
          ? `<div class="club-table-wrap"><table class="club-table"><thead><tr><th>Club</th><th class="num">Shots</th><th class="num">Pure</th><th class="num">Misses</th><th>Dominant Miss</th></tr></thead><tbody>${clubRows}</tbody></table></div>`
          : `<p class="dim" style="margin:0">Tag clubs on your shots (or say the club in your voice note) to build the miss matrix.</p>`
      }
    </section>

    <section class="wrap-panel">
      <h2>Hole-by-Hole Timeline</h2>
      <div class="timeline-grid">${timelineHtml}</div>
    </section>

    <section class="wrap-panel">
      <div class="feed-head">
        <h2>dandenney.com/golf Round Entry</h2>
        <button type="button" class="btn" id="btn-copy-snippet">Copy TS snippet</button>
      </div>
      <pre class="code-block">${esc(wrap.golfRoundSnippet)}</pre>
    </section>

    <section class="wrap-panel">
      <div class="feed-head">
        <h2>Local Wrap-Up CLI (Zero Hosted API)</h2>
        <button type="button" class="btn" id="btn-copy-cli">Copy command</button>
      </div>
      <p class="dim" style="margin:0;font-size:0.86rem">Export your round .zip after the 18th green, pair it with your Mad Caddie or scorecard export, and generate a local HTML report + Markdown + media folder on your machine:</p>
      <pre class="code-block">${esc(cliCmd)}</pre>
    </section>
  `;
}

async function hydrateMediaPlayers(): Promise<void> {
  const slots = appEl.querySelectorAll<HTMLElement>("[data-media-slot]");
  for (const slot of slots) {
    const id = slot.dataset.mediaSlot;
    if (!id) continue;
    const shot = round.shots.find((s) => s.id === id);
    if (!shot?.mediaFile) continue;
    const url = await ensureMediaUrl(shot);
    if (!url) continue;
    slot.innerHTML =
      shot.kind === "video"
        ? `<video controls playsinline preload="metadata" src="${url}"></video>`
        : `<audio controls preload="metadata" src="${url}"></audio>`;
  }
}

function bindEvents(): void {
  if (mode === "tape") {
    document.getElementById("btn-new-round")?.addEventListener("click", async () => {
      round = createBlankRound(9);
      activeHole = 1;
      pairedScorecard = undefined;
      await persist();
      showToast("Started a fresh 9-hole round");
      render();
    });

    document.getElementById("btn-load-demo")?.addEventListener("click", async () => {
      round = createDemoRound();
      activeHole = 1;
      pairedScorecard = undefined;
      await persist();
      showToast("Loaded 9-hole Harpeth Valley demo");
      render();
    });

    document.getElementById("input-course")?.addEventListener("input", (ev) => {
      round.course = (ev.target as HTMLInputElement).value;
      void persist();
    });

    document.getElementById("input-tees")?.addEventListener("input", (ev) => {
      round.tees = (ev.target as HTMLInputElement).value;
      void persist();
    });

    appEl.querySelectorAll<HTMLButtonElement>("[data-holes]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const next = Number(btn.dataset.holes) === 18 ? 18 : 9;
        if (round.holesPlayed === next) return;
        round.holesPlayed = next;
        round.pars = Array.from({ length: next }, (_, i) => round.pars[i] ?? 4);
        round.scores = Array.from({ length: next }, (_, i) => round.scores[i] ?? null);
        if (activeHole > next) activeHole = next;
        await persist();
        render();
      });
    });

    document.getElementById("btn-gps")?.addEventListener("click", () => {
      gpsEnabled = !gpsEnabled;
      localStorage.setItem("round-tape:gps", gpsEnabled ? "on" : "off");
      render();
    });

    document.getElementById("btn-prev-hole")?.addEventListener("click", () => {
      if (activeHole > 1) {
        activeHole -= 1;
        render();
      }
    });

    document.getElementById("btn-next-hole")?.addEventListener("click", () => {
      if (activeHole < round.holesPlayed) {
        activeHole += 1;
        render();
      }
    });

    appEl.querySelectorAll<HTMLButtonElement>("[data-hole]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const h = Number(btn.dataset.hole);
        if (h >= 1 && h <= round.holesPlayed) {
          activeHole = h;
          render();
        }
      });
    });

    appEl.querySelectorAll<HTMLButtonElement>("[data-par]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        round.pars[activeHole - 1] = Number(btn.dataset.par);
        await persist();
        render();
      });
    });

    document.getElementById("btn-score-dec")?.addEventListener("click", async () => {
      const idx = activeHole - 1;
      const cur = round.scores[idx] ?? round.pars[idx] ?? 4;
      round.scores[idx] = Math.max(1, cur - 1);
      await persist();
      render();
    });

    document.getElementById("btn-score-inc")?.addEventListener("click", async () => {
      const idx = activeHole - 1;
      const cur = round.scores[idx];
      round.scores[idx] = cur === null || cur === undefined ? (round.pars[idx] ?? 4) : Math.min(15, cur + 1);
      await persist();
      render();
    });

    document.getElementById("btn-voice")?.addEventListener("click", () => {
      void toggleVoiceCapture();
    });

    document.getElementById("btn-video")?.addEventListener("click", () => {
      videoInput.value = "";
      videoInput.click();
    });

    document.getElementById("btn-toggle-note")?.addEventListener("click", () => {
      showQuickNote = !showQuickNote;
      render();
      if (showQuickNote) {
        (document.getElementById("quick-note-input") as HTMLInputElement | null)?.focus();
      }
    });

    document.getElementById("quick-note-form")?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const input = document.getElementById("quick-note-input") as HTMLInputElement | null;
      if (input?.value.trim()) {
        void addTextShot(input.value);
      }
    });

    document.getElementById("btn-clear-tags")?.addEventListener("click", () => {
      selectedClub = undefined;
      selectedMiss = undefined;
      render();
    });

    appEl.querySelectorAll<HTMLButtonElement>("[data-pre-club]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const club = btn.dataset.preClub as ClubId;
        selectedClub = selectedClub === club ? undefined : club;
        render();
      });
    });

    appEl.querySelectorAll<HTMLButtonElement>("[data-pre-miss]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const miss = btn.dataset.preMiss as MissTag;
        selectedMiss = selectedMiss === miss ? undefined : miss;
        render();
      });
    });

    appEl.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        feedFilter = btn.dataset.filter === "all" ? "all" : "hole";
        render();
      });
    });

    appEl.querySelectorAll<HTMLButtonElement>("[data-delete-shot]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.deleteShot;
        if (!id) return;
        round.shots = round.shots.filter((s) => s.id !== id);
        await deleteMedia(id);
        const url = mediaUrls.get(id);
        if (url) {
          URL.revokeObjectURL(url);
          mediaUrls.delete(id);
        }
        await persist();
        showToast("Deleted shot");
        render();
      });
    });

    appEl.querySelectorAll<HTMLTextAreaElement>("[data-edit-transcript]").forEach((ta) => {
      ta.addEventListener("change", async () => {
        const id = ta.dataset.editTranscript;
        const shot = round.shots.find((s) => s.id === id);
        if (!shot) return;
        shot.transcript = ta.value.trim();
        const parsed = parseShotNote(shot.transcript);
        if (!shot.club && parsed.club) shot.club = parsed.club;
        if (!shot.miss && parsed.miss) shot.miss = parsed.miss;
        if (!shot.yardage && parsed.yardage) shot.yardage = parsed.yardage;
        await persist();
        render();
      });
    });

    appEl.querySelectorAll<HTMLSelectElement>("[data-shot-club]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const shot = round.shots.find((s) => s.id === sel.dataset.shotClub);
        if (!shot) return;
        shot.club = (sel.value || undefined) as ClubId | undefined;
        await persist();
        render();
      });
    });

    appEl.querySelectorAll<HTMLSelectElement>("[data-shot-miss]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const shot = round.shots.find((s) => s.id === sel.dataset.shotMiss);
        if (!shot) return;
        shot.miss = (sel.value || undefined) as MissTag | undefined;
        await persist();
        render();
      });
    });

    void hydrateMediaPlayers();
  } else {
    const wrap = buildWrapUp(round, pairedScorecard);
    const slug = slugify(wrap.course);
    const cliCmd = `node --experimental-strip-types projects/round-tape/cli/wrap-up.ts round-tape-${wrap.date}-${slug}.zip --scorecard mad-caddie.csv`;

    document.getElementById("btn-pair-scorecard")?.addEventListener("click", () => {
      scorecardInput.value = "";
      scorecardInput.click();
    });

    document.getElementById("btn-download-html")?.addEventListener("click", () => {
      downloadFile(`round-wrapup-${wrap.date}-${slug}.html`, renderHtmlReport(wrap), "text/html");
      showToast("Downloaded local HTML report");
    });

    document.getElementById("btn-copy-md")?.addEventListener("click", () => {
      void copyText(renderMarkdownReport(wrap), "Markdown report");
    });

    document.getElementById("btn-copy-snippet")?.addEventListener("click", () => {
      void copyText(wrap.golfRoundSnippet, "dandenney.com/golf snippet");
    });

    document.getElementById("btn-copy-cli")?.addEventListener("click", () => {
      void copyText(cliCmd, "wrap-up CLI command");
    });
  }
}

function render(): void {
  appEl.innerHTML = mode === "tape" ? renderTapeView() : renderWrapUpView();
  bindEvents();
}

tabTapeBtn.addEventListener("click", () => setMode("tape"));
tabWrapupBtn.addEventListener("click", () => setMode("wrapup"));
exportBtn.addEventListener("click", () => void exportRoundZip());

videoInput.addEventListener("change", () => {
  const file = videoInput.files?.[0];
  if (file) void handleVideoPicked(file);
});

scorecardInput.addEventListener("change", async () => {
  const file = scorecardInput.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const card = parseScorecard(text, file.name);
    pairedScorecard = card;
    round = mergeScorecard(round, card);
    await persist();
    showToast(`Paired ${card.holes.length} holes from ${file.name}`);
    render();
  } catch (err) {
    showToast(err instanceof Error ? err.message : "Could not parse scorecard file.");
  }
});

async function init(): Promise<void> {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // ignore SW registration failure in unsupported contexts
    });
  }

  const saved = await listRounds();
  if (saved[0]) {
    round = saved[0];
    const maxHole = Math.max(1, ...round.shots.map((s) => s.hole));
    activeHole = Math.min(round.holesPlayed, maxHole);
  } else {
    round = createDemoRound();
    activeHole = 1;
    await saveRound(round);
  }

  render();
}

void init();
