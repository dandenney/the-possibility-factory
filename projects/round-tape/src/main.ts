/// <reference types="vite/client" />
import "./style.css";
import { extForMediaFile, getOptionalGps } from "./capture.ts";
import { attachGps, getMedia, listRounds, saveRound } from "./db.ts";
import { createDemoRound } from "./demo.ts";
import { formatToPar, slugify } from "./parse.ts";
import { renderHtmlReport, renderMarkdownReport } from "./report.ts";
import { mergeScorecard, parseScorecard } from "./scorecard.ts";
import {
  CLUB_LABEL,
  CLUB_ORDER,
  MISS_LABEL,
  MISS_TAGS,
  type ClubId,
  type MissTag,
  type RoundRecord,
  type ShotRecord,
} from "./types.ts";
import { buildWrapUp } from "./wrapup.ts";
import { createZip, type ZipEntry } from "./zip.ts";
import { appendShot, blankRound, editShot, newShot, nextShotNumber, resizeRound, setAllPars } from "./journal.ts";
import { icon } from "./icons.ts";

const app = document.querySelector<HTMLElement>("#app")!;
const sheet = document.querySelector<HTMLDialogElement>("#sheet")!;
const video = document.querySelector<HTMLInputElement>("#video-input")!;
const scorecard = document.querySelector<HTMLInputElement>("#scorecard-input")!;
const toastEl = document.querySelector<HTMLElement>("#toast")!;
let toastTimer: number;
let round: RoundRecord;
let hole = 1;
let mode: "play" | "log" | "insights" = "play";
let busy = false;
let mediaUrl: string | undefined;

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

function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

async function exportRoundZip(round: RoundRecord): Promise<void> {
  const encoder = new TextEncoder();
  const slug = slugify(round.course || "round");
  const zipName = `round-tape-${round.date}-${slug}.zip`;

  const entries: ZipEntry[] = [];
  const manifestJson = JSON.stringify(round, null, 2);
  entries.push({ name: "manifest.json", data: encoder.encode(manifestJson) });

  const readme = [
    "Pin High Export",
    "=================",
    `Course: ${round.course || "Untitled Round"}`,
    `Date: ${round.date}`,
    `Holes: ${round.holesPlayed}`,
    `Shots logged: ${round.shots.length}`,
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
    if (!blob) throw new Error("Missing media for hole " + shot.hole + ". Could not export.");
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
  showToast(
    `ZIP ready · ${countShots(round.shots.length)} · ${mediaCount} clip${mediaCount === 1 ? "" : "s"}`,
  );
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

const currentKey = "round-tape:active";
const holeKey = () => `round-tape:hole:${round.id}`;
const draftKey = () => `round-tape:draft:${round.id}:${hole}`;
const gpsOn = () => localStorage.getItem("round-tape:gps") === "on";
const demo = () => round.id.startsWith("demo-");
const countShots = (n: number) => `${n} shot${n === 1 ? "" : "s"}`;
const shotText = (s: ShotRecord) => s.transcript || (s.kind === "video" ? "Video clip" : "Voice recording");
const roundName = (r: RoundRecord) => esc(r.course || "Untitled round");
const logo = `<span class="brand"><svg viewBox="0 0 36 36" aria-hidden="true">
  <ellipse cx="13" cy="30" rx="12" ry="3.2" fill="currentColor"/>
  <path d="M13 30V3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
  <path fill="#e9441c" d="M14 3c8-2 11 6 22 3-6 9-14 4-22 11Z"/>
</svg>Pin High</span>`;

function playView() {
  const shots = round.shots.filter((s) => s.hole === hole);
  const last = shots.at(-1);
  const score = round.scores[hole - 1];
  const draft = localStorage.getItem(draftKey())?.trim();
  return `<section class="play">
    <header class="top">
      ${logo}
      <button class="pill" data-action="log" aria-label="Round log">${icon("book")}Round log</button>
      <button class="circle" data-action="settings" aria-label="Round settings">${icon("more")}</button>
    </header>
    <div class="readout">
      <button class="eyebrow course" data-action="settings">
        ${demo() ? "Sample · " : ""}${round.course ? esc(round.course) : hole > 9 ? "Back nine" : "Front nine"}
      </button>
      <div class="stepper">
        <button class="circle" data-hole="${hole - 1}" aria-label="Previous hole" ${hole === 1 ? "disabled" : ""}>${icon("left")}</button>
        <h1 aria-live="polite"><button data-action="hole" aria-label="Hole ${hole}, choose hole">Hole ${hole}</button></h1>
        <button class="circle" data-hole="${hole + 1}" aria-label="Next hole" ${hole === round.holesPlayed ? "disabled" : ""}>${icon("right")}</button>
      </div>
      <button class="meta" data-action="hole" aria-label="Hole details, par ${round.pars[hole - 1]}, ${countShots(shots.length)}">
        Par ${round.pars[hole - 1]} <i></i> ${countShots(shots.length)}
        ${score ? `<i></i> Score ${score}` : ""} ${icon("down")}
      </button>
    </div>
    <div class="dock">
      <div class="actions">
        <button class="add" data-action="note">${icon("note")}<span>${draft ? "Resume note" : "Add shot note"}</span></button>
        <button class="film" data-action="video" aria-label="Record video">${icon("video")}</button>
      </div>
      ${
        last
          ? `<button class="last" aria-live="polite" data-edit="${esc(last.id)}">${icon("check")} <span>${esc(shotText(last))}</span>${icon("right")}</button>`
          : `<p class="hint">${icon("mic")}Type or use your keyboard mic</p>`
      }
    </div>
  </section>`;
}

function logView() {
  const wrap = buildWrapUp(round, round.scorecard);
  const entries = wrap.holes.filter((h) => h.shots.length || h.score !== null);
  const timeline = entries
    .map(
      (h) => `<section>
    <button class="row" data-hole="${h.hole}">
      <h2>Hole ${h.hole}</h2>
      <span>Par ${h.par} ${h.score ? " · Score " + h.score : ""}</span>${icon("right")}
    </button>
    ${h.shots
      .map(
        (s) => `<button class="entry" data-edit="${esc(s.id)}">
      <span class="index">${s.shotOnHole}</span>
      <span>${esc(shotText(s))}
      <small>${[
        formatClock(s.timestamp),
        s.kind === "video" ? "Video" : s.kind === "voice" ? "Voice" : "",
        s.club && CLUB_LABEL[s.club],
        s.miss && MISS_LABEL[s.miss],
        s.yardage && s.yardage + " yd",
        s.gps && "GPS",
      ]
        .filter(Boolean)
        .join(" · ")}</small></span>
      ${icon("right")}
    </button>`,
      )
      .join("")}
  </section>`,
    )
    .join("");
  const tax = wrap.blowupTax;
  const insights = `<section>
    <h2>Misses by club</h2>
    ${
      wrap.clubBreakdowns.length
        ? `<table>
      <thead><tr><th>Club</th><th>Shots</th><th>Pure</th><th>Misses</th><th>Top miss</th></tr></thead>
      <tbody>${wrap.clubBreakdowns.map((c) => `<tr><td>${CLUB_LABEL[c.club]}</td><td>${c.shots}</td><td>${c.pureCount}</td><td>${c.missCount}</td><td>${c.dominantMiss ? MISS_LABEL[c.dominantMiss] : "—"}</td></tr>`).join("")}</tbody>
    </table>`
        : "<p>Mention a club in your note or edit a shot to tag it.</p>"
    }
    ${wrap.pureRate !== null ? `<p>${wrap.pureRate}% pure strikes among shots with an outcome.</p>` : ""}
    </section>
    <section><h2>Blow-up hole tax</h2>
    ${
      tax.holes.length
        ? tax.holes
            .map(
              (h) =>
                `<p><b>Hole ${h.hole} · ${h.score ? formatToPar(h.overPar) : "Unscored"}</b><br>${esc(h.summary)}</p>`,
            )
            .join("")
        : `<p>${wrap.scoredHoles ? "No scores of triple bogey or worse." : "Pair a scorecard or enter scores to see strokes above double bogey."}</p>`
    }
    ${tax.taxAboveDouble ? `<p>Capping scores at double bogey saves ${tax.taxAboveDouble} strokes (${wrap.totalScore} to ${tax.scoreIfCappedAtDouble}).</p>` : ""}
    </section>
    <section><h2>Next GOLFTEC session</h2>
    ${wrap.sessionFocus.map((f) => `<h3>${esc(f.title)}</h3><p>${esc(f.evidence)} ${esc(f.drill)}</p>`).join("")}
    </section>`;
  return `<div class="log">
    <header class="top">
      <button class="pill" data-action="play">${icon("back")}On course</button>
      <button class="pill" data-action="export">${icon("export")}Export</button>
      <button class="circle" data-action="settings" aria-label="Round settings">${icon("more")}</button>
    </header>
    <p class="eyebrow">${demo() ? "Sample round" : "Round log"} · ${esc(round.date)}</p>
    <h1>${roundName(round)}</h1>
    <p>${round.holesPlayed} holes · ${countShots(wrap.totalShots)}${wrap.totalScore !== null ? ` · ${wrap.totalScore} ${wrap.toPar === null ? "through " + wrap.scoredHoles : "(" + formatToPar(wrap.toPar) + ")"}` : ""}</p>
    <nav><button data-action="log" aria-pressed="${mode === "log"}">Shots</button><button data-action="insights" aria-pressed="${mode === "insights"}">Insights</button></nav>
    ${
      !entries.length
        ? `<div class="empty"><h2>Your round starts here</h2><p>Save a shot note after your first swing. Try “7 iron, pulled left, 140 yards.”</p>
      <button class="primary" data-action="play">Back to hole ${hole}</button>
      <button class="pill" data-action="sample">Explore a sample round</button></div>`
        : mode === "log"
          ? timeline
          : insights
    }
    <button class="wide" data-action="pair">${icon("plus")} Pair a scorecard</button>
    ${round.scorecard ? `<p>Paired with ${esc(round.scorecard.source)}</p>` : ""}
    <button class="wide" data-action="rounds">${icon("book")} My rounds</button>
  </div>`;
}

function render(next = mode) {
  const resetScroll = next !== mode || next === "play";
  toastEl.hidden = true;
  mode = next;
  if (sheet.open) sheet.close();
  app.innerHTML = mode === "play" ? playView() : logView();
  if (resetScroll) window.scrollTo(0, 0);
}

function goTo(h: number) {
  const previous = hole;
  hole = Math.min(round.holesPlayed, Math.max(1, h));
  localStorage.setItem(holeKey(), String(hole));
  render("play");
  if (previous !== hole) {
    app.querySelector(".stepper h1")?.classList.add(previous < hole ? "forward" : "backward");
  }
}

function openRound(record: RoundRecord) {
  round = record;
  localStorage.setItem(currentKey, round.id);
  goTo(Number(localStorage.getItem(holeKey())) || round.shots.at(-1)?.hole || 1);
}

function fitSheet() {
  const view = window.visualViewport;
  if (!view || view.scale !== 1) return;
  sheet.style.setProperty("--height", view.height + "px");
  sheet.style.setProperty("--offset", view.offsetTop + "px");
}
window.visualViewport?.addEventListener("resize", fitSheet);
window.visualViewport?.addEventListener("scroll", fitSheet);

function showSheet(title: string, content: string) {
  fitSheet();
  sheet.innerHTML = `<div class="paper"><header><h2 id="sheet-title">${title}</h2>
    <button class="circle" data-action="close" aria-label="Close">${icon("close")}</button></header>
    ${content}<p role="alert" hidden></p></div>`;
  toastEl.hidden = true;
  if (!sheet.open) sheet.showModal();
  sheet.querySelector<HTMLElement>("[autofocus]")?.focus({ preventScroll: true });
}

function choices(values: (number | string)[], selected: number | string | null) {
  return values.map((v) => `<option ${v === selected ? "selected" : ""}>${v}</option>`).join("");
}

function settings() {
  const uniformPar = round.pars.every((p) => p === round.pars[0]) ? round.pars[0] : null;
  const totalPar = round.pars.reduce((sum, p) => sum + p, 0);
  const parOptions = [
    ...(uniformPar !== 3 && uniformPar !== 4
      ? [`<option value="keep" selected>Mixed (Par ${totalPar})</option>`]
      : []),
    `<option value="3" ${uniformPar === 3 ? "selected" : ""}>All Par 3</option>`,
    `<option value="4" ${uniformPar === 4 ? "selected" : ""}>All Par 4</option>`,
  ].join("");
  showSheet(
    "Round settings",
    `<form id="settings">
    <label>Course<input name="course" value="${esc(round.course)}" placeholder="Course name" maxlength="90"></label>
    <div class="split">
      <label>Date<input type="date" name="date" value="${esc(round.date)}"></label>
      <label>Tees<input name="tees" value="${esc(round.tees)}" placeholder="Optional" maxlength="40"></label>
    </div>
    <div class="split">
      <label>Holes<select name="holes">${choices([9, 18], round.holesPlayed)}</select></label>
      <label>Course par<select name="defaultPar">${parOptions}</select></label>
    </div>
    <label class="toggle">${icon("pin")} Tag shots with GPS<input type="checkbox" name="gps" ${gpsOn() ? "checked" : ""}></label>
    <button class="primary">Save settings</button>
  </form>
  <button class="wide" data-action="new">${icon("plus")} New round</button>
  <button class="wide" data-action="rounds">${icon("book")} My rounds</button>
  <button class="wide" data-action="export">${icon("export")} Export round</button>`,
  );
}

function holeDetails() {
  showSheet(
    `Hole ${hole}`,
    `<form id="hole">
    <div class="split">
      <label>Par<select name="par">${choices([3, 4, 5, 6], round.pars[hole - 1]!)}</select></label>
      <label>Score<select name="score"><option value="">Unscored</option>${choices(
        Array.from({ length: 15 }, (_, i) => i + 1),
        round.scores[hole - 1] ?? null,
      )}</select></label>
    </div>
    <button class="primary">Save hole</button>
  </form>
  <h3>Jump to hole</h3>
  <div class="holes">${round.pars.map((_, i) => `<button data-hole="${i + 1}" aria-pressed="${i + 1 === hole}">${i + 1}</button>`).join("")}</div>`,
  );
}

async function composer(shot?: ShotRecord) {
  const text = shot ? shot.transcript : localStorage.getItem(draftKey()) || "";
  const tags = shot
    ? `<div class="split">
    <label>Club<select name="club"><option value="">None</option>${CLUB_ORDER.map((c) => `<option value="${c}" ${shot.club === c ? "selected" : ""}>${CLUB_LABEL[c]}</option>`).join("")}</select></label>
    <label>Outcome<select name="miss"><option value="">None</option>${MISS_TAGS.map((m) => `<option value="${m}" ${shot.miss === m ? "selected" : ""}>${MISS_LABEL[m]}</option>`).join("")}</select></label>
  </div>`
    : "";
  showSheet(
    `Hole ${shot?.hole ?? hole} · Shot ${shot?.shotOnHole ?? nextShotNumber(round, hole)}`,
    `
    <form id="note" data-id="${esc(shot?.id ?? "")}">
      <textarea rows="3" name="text" aria-label="Shot note" enterkeyhint="done" placeholder="7 iron, pulled left, 145 yards…" ${shot ? "" : "autofocus"}>${esc(text)}</textarea>
      ${tags || `<div class="hint">${icon("mic")}Tap the mic on your keyboard to dictate</div>`}
      <button class="primary" ${!text.trim() && !shot ? "disabled" : ""}>${icon("check")}${shot ? "Save changes" : "Save note"}</button>
    </form>
    ${
      shot
        ? `<div id="player"></div><p class="fine">${formatClock(shot.timestamp)}${shot.gps ? ` · ${shot.gps.lat.toFixed(4)}, ${shot.gps.lng.toFixed(4)}` : ""}</p>
      <button class="danger" data-delete="${esc(shot.id)}">Delete shot</button>`
        : ""
    }`,
  );
  const field = sheet.querySelector("textarea")!;
  if (!shot) field.setSelectionRange(text.length, text.length);
  field.addEventListener("input", () => {
    sheet.querySelector<HTMLButtonElement>(".primary")!.disabled =
      !field.value.trim() && (!shot || shot.kind === "note");
    if (!shot) {
      if (field.value) localStorage.setItem(draftKey(), field.value);
      else localStorage.removeItem(draftKey());
    }
  });
  field.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      field.form?.requestSubmit();
    }
  });
  if (shot?.mediaFile) {
    const player = sheet.querySelector("#player")!;
    const file = await getMedia(shot.id);
    if (!sheet.open || !player.isConnected) return;
    if (!file) {
      player.textContent = "Clip unavailable on this device.";
      return;
    }
    mediaUrl = URL.createObjectURL(file);
    const media = document.createElement(shot.kind === "video" ? "video" : "audio");
    media.controls = true;
    media.setAttribute("playsinline", "");
    media.src = mediaUrl;
    player.append(media);
  }
}

sheet.addEventListener("close", () => {
  if (sheet.open) return;
  const label = app.querySelector(".add span");
  if (label) label.textContent = localStorage.getItem(draftKey())?.trim() ? "Resume note" : "Add shot note";
  sheet.replaceChildren();
  if (mediaUrl) URL.revokeObjectURL(mediaUrl);
  mediaUrl = undefined;
  if (mode === "play") window.scrollTo(0, 0);
});

function exportMenu() {
  showSheet(
    "Export round",
    `<p>${roundName(round)} · ${countShots(round.shots.length)}</p>
    <button class="primary" data-action="zip">${icon("export")} Download round ZIP</button>
    <p class="fine">Includes notes and media for the local wrap-up tool. Pair a Mad Caddie CSV or JSON scorecard for scoring insights.</p>
    <button class="wide" data-action="pair">Pair a scorecard</button>
    <button class="wide" data-action="html">Download HTML report (no clips)</button>
    <button class="wide" data-action="md">Copy Markdown</button>
    <button class="wide" data-action="snippet">Copy golf entry</button>
    <button class="wide" data-action="cli">Copy wrap-up command</button>`,
  );
}

async function rounds() {
  const saved = await listRounds();
  showSheet(
    "My rounds",
    `<button class="primary" data-action="new">${icon("plus")} New round</button>
    ${saved
      .map(
        (
          r,
        ) => `<button class="wide" data-round="${esc(r.id)}"><span>${r.id.startsWith("demo-") ? "Sample · " : ""}${roundName(r)}
    <small>${esc(r.date)} · ${countShots(r.shots.length)}</small></span>${icon(r.id === round.id ? "check" : "right")}</button>`,
      )
      .join("")}
    <button class="wide" data-action="sample">Explore a sample round</button>`,
  );
}

async function commit(next: RoundRecord, media?: Parameters<typeof saveRound>[1]) {
  next.updatedAt = new Date().toISOString();
  await saveRound(next, media);
  round = next;
}

async function capture(text: string, file?: File) {
  const shot = newShot(round, hole, text);
  if (file) {
    shot.kind = "video";
    shot.mediaFile = `media/h${hole}-s${shot.shotOnHole}-${shot.id}.${extForMediaFile(file)}`;
    shot.mediaSize = file.size;
    shot.mediaType = file.type || "video/mp4";
  }
  const location = gpsOn() ? getOptionalGps() : undefined;
  await commit(appendShot(round, shot), file ? { id: shot.id, file } : undefined);
  if (!file) localStorage.removeItem(draftKey());
  render();
  const confirmation = app.querySelector(".last");
  confirmation?.classList.add("saved");
  confirmation?.setAttribute("aria-label", `Saved shot ${shot.shotOnHole}. Edit ${shotText(shot)}`);
  // The note is durable before location resolves, even if the phone locks.
  const id = round.id;
  void location
    ?.then(async (gps) => {
      if (!gps) return;
      if (round.id === id) {
        const entry = round.shots.find((s) => s.id === shot.id);
        if (entry) entry.gps = gps;
      }
      await attachGps(id, shot.id, gps);
    })
    .catch(() => showToast("Shot saved without GPS"));
}

async function submit(form: HTMLFormElement) {
  const data = new FormData(form);
  const value = (key: string) => String(data.get(key) || "").trim();
  if (form.id === "note") {
    const text = value("text");
    const shot = round.shots.find((s) => s.id === form.dataset.id);
    if (!text && (!shot || shot.kind === "note")) return;
    if (!shot) return capture(text);
    const edited = editShot(
      shot,
      text,
      (value("club") as ClubId) || undefined,
      (value("miss") as MissTag) || undefined,
    );
    await commit({ ...round, shots: round.shots.map((s) => (s === shot ? edited : s)) });
  } else if (form.id === "settings") {
    let next = resizeRound(round, value("holes") === "18" ? 18 : 9);
    const defaultPar = value("defaultPar");
    const uniformPar = round.pars.every((p) => p === round.pars[0]) ? round.pars[0] : null;
    if ((defaultPar === "3" || defaultPar === "4") && Number(defaultPar) !== uniformPar) {
      next = setAllPars(next, Number(defaultPar) as 3 | 4);
      if (next.scorecard) {
        next = {
          ...next,
          scorecard: {
            ...next.scorecard,
            holes: next.scorecard.holes.map((h) => ({ ...h, par: Number(defaultPar) })),
          },
        };
      }
    }
    const rawDate = value("date");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : next.date;
    await commit({ ...next, date, course: value("course"), tees: value("tees") });
    localStorage.setItem("round-tape:gps", data.has("gps") ? "on" : "off");
    hole = Math.min(hole, round.holesPlayed);
    localStorage.setItem(holeKey(), String(hole));
  } else if (form.id === "hole") {
    const next = structuredClone(round);
    next.pars[hole - 1] = Number(value("par"));
    next.scores[hole - 1] = Number(value("score")) || null;
    const paired = next.scorecard?.holes.find((h) => h.hole === hole);
    if (paired) {
      paired.par = next.pars[hole - 1];
      paired.score = next.scores[hole - 1] ?? undefined;
    }
    await commit(next);
  }
  render();
}

async function handleButton(button: HTMLButtonElement) {
  const d = button.dataset;
  if (d.hole) return goTo(Number(d.hole));
  if (d.edit) return composer(round.shots.find((s) => s.id === d.edit));
  if (d.delete) {
    if (!confirm("Delete this shot and any attached media?")) return;
    const shots = round.shots.filter((s) => s.id !== d.delete);
    await commit({ ...round, shots }, { id: d.delete });
    render();
    return;
  }
  if (d.round) {
    const saved = (await listRounds()).find((r) => r.id === d.round);
    if (saved) openRound(saved);
    return;
  }
  switch (d.action) {
    case "play":
    case "log":
    case "insights":
      return render(d.action);
    case "close":
      return sheet.close();
    case "settings":
      return settings();
    case "hole":
      return holeDetails();
    case "note":
      return composer();
    case "rounds":
      return rounds();
    case "new": {
      const fresh = blankRound();
      await saveRound(fresh);
      openRound(fresh);
      return;
    }
    case "sample": {
      const sample = createDemoRound();
      const saved = (await listRounds()).find((r) => r.id === sample.id);
      if (!saved) await saveRound(sample);
      openRound(saved ?? sample);
      return render("log");
    }
    case "video":
      video.value = "";
      return video.click();
    case "pair":
      scorecard.value = "";
      return scorecard.click();
    case "export":
      return exportMenu();
    case "zip":
      sheet.close();
      return exportRoundZip(round);
    case "cli":
    case "html":
    case "md":
    case "snippet": {
      const wrap = buildWrapUp(round, round.scorecard);
      const name = `${round.date}-${slugify(round.course)}`;
      sheet.close();
      if (d.action === "html") {
        // Standalone browser reports have no sibling media directory.
        for (const h of wrap.holes) h.shots = h.shots.map((s) => ({ ...s, mediaFile: undefined }));
        return downloadFile(`round-wrapup-${name}.html`, renderHtmlReport(wrap), "text/html");
      }
      if (d.action === "md") return copyText(renderMarkdownReport(wrap), "Markdown");
      if (d.action === "snippet") return copyText(wrap.golfRoundSnippet, "golf entry");
      return copyText(
        `node --experimental-strip-types projects/round-tape/cli/wrap-up.ts round-tape-${name}.zip --scorecard mad-caddie.csv`,
        "wrap-up command",
      );
    }
  }
}

async function run(work: () => Promise<void>) {
  if (busy) return;
  busy = true;
  try {
    await work();
  } catch (error) {
    const message =
      error instanceof Error && !(error instanceof DOMException)
        ? error.message
        : "Couldn’t save. Check device storage and try again.";
    const alert = sheet.querySelector<HTMLElement>("[role=alert]");
    if (sheet.open && alert) {
      alert.textContent = message;
      alert.hidden = false;
    } else showToast(message);
  } finally {
    busy = false;
  }
}

// Leave browser edge gestures, controls, and vertical scrolling alone.
let swipeStart: { x: number; y: number } | undefined;
app.addEventListener(
  "touchstart",
  (event) => {
    swipeStart = undefined;
    const finger = event.touches[0];
    if (!finger || event.touches.length !== 1 || mode !== "play") return;
    if ((event.target as Element).closest("button, header, .dock")) return;
    if (finger.clientX < 32 || finger.clientX > window.innerWidth - 32) return;
    swipeStart = { x: finger.clientX, y: finger.clientY };
  },
  { passive: true },
);
app.addEventListener(
  "touchend",
  (event) => {
    const start = swipeStart;
    swipeStart = undefined;
    const finger = event.changedTouches[0];
    if (!start || !finger || busy || sheet.open || mode !== "play") return;
    const dx = finger.clientX - start.x;
    const dy = finger.clientY - start.y;
    if (Math.abs(dx) >= 80 && Math.abs(dx) > 2 * Math.abs(dy)) {
      goTo(hole + (dx < 0 ? 1 : -1));
    }
  },
  { passive: true },
);

document.addEventListener("click", (event) => {
  const button = (event.target as Element).closest("button");
  if (button && !button.form) void run(() => handleButton(button));
  if (event.target === sheet && !busy) sheet.close();
});
sheet.addEventListener("submit", (event) => {
  event.preventDefault();
  void run(() => submit(event.target as HTMLFormElement));
});
video.addEventListener("change", () => {
  const file = video.files?.[0];
  if (file) void run(() => capture("", file));
});
scorecard.addEventListener("change", () => {
  const file = scorecard.files?.[0];
  if (!file) return;
  void run(async () => {
    const card = parseScorecard(await file.text(), file.name);
    if (!card.holes.length) throw new Error("No holes found. Choose a scorecard CSV or JSON file.");
    await commit({ ...mergeScorecard(round, card), scorecard: card });
    render("insights");
    showToast(`Paired ${card.holes.length} holes`);
  });
});

async function init() {
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    navigator.serviceWorker
      .register("/sw.js")
      .catch(() => showToast("Offline installation failed. Reopen with a connection."));
  }
  const saved = await listRounds();
  const selected =
    saved.find((r) => r.id === localStorage.getItem(currentKey)) ??
    saved.find((r) => !r.id.startsWith("demo-"));
  const initial = selected ?? blankRound();
  if (!selected) await saveRound(initial);
  openRound(initial);
}

void init().catch(() => {
  app.innerHTML =
    '<section class="log"><h1>Storage unavailable</h1><p>Allow site storage and reopen Pin High to save notes on this device.</p></section>';
});
