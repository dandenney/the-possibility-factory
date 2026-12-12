import "./style.css";
import { buildBookmarkletHref, buildConsoleScript } from "./bookmarklet.ts";
import { drawScoreCard } from "./card.ts";
import {
  CHANNELS,
  PATTERNS,
  channelMeta,
  patternMeta,
  scanHtml,
  type ChannelId,
  type ScanReport,
} from "./detect.ts";
import { SAMPLES } from "./samples.ts";
import { decodeReportHash, encodeReportLink } from "./share.ts";

const htmlInput = document.getElementById("html-input") as HTMLTextAreaElement;
const samplesEl = document.getElementById("samples")!;
const clearBtn = document.getElementById("clear")!;
const metaEl = document.getElementById("meta")!;
const miniEl = document.getElementById("mini") as HTMLAnchorElement;
const bannerEl = document.getElementById("banner")!;
const bannerTextEl = document.getElementById("banner-text")!;
const bannerResetBtn = document.getElementById("banner-reset")!;

const scoreEl = document.getElementById("score")!;
const tierDotEl = document.getElementById("tier-dot")!;
const tierEl = document.getElementById("tier")!;
const blurbEl = document.getElementById("blurb")!;
const scalePinEl = document.getElementById("scale-pin")!;
const channelsEl = document.getElementById("channels")!;
const showAllBtn = document.getElementById("show-all")!;
const flagsTitleEl = document.getElementById("flags-title")!;
const findingsEl = document.getElementById("findings")!;

const bmLink = document.getElementById("bm-link") as HTMLAnchorElement;
const copyConsoleBtn = document.getElementById("copy-console")!;
const copyBmBtn = document.getElementById("copy-bm")!;

const cardCanvas = document.getElementById("card") as HTMLCanvasElement;
const shareBtn = document.getElementById("share-btn")!;
const downloadBtn = document.getElementById("download-btn")!;
const patternRulesEl = document.getElementById("pattern-rules")!;
const channelRulesEl = document.getElementById("channel-rules")!;
const toastEl = document.getElementById("toast")!;

let activeSampleId: string | null = SAMPLES[0]?.id ?? null;
let activeChannelFilter: ChannelId | null = null;
let sharedReport: ScanReport | null = null;
let currentReport: ScanReport = scanHtml("");
let toastTimer: number | undefined;

function showToast(msg: string) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

async function copyText(text: string, okMsg: string) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMsg);
  } catch {
    showToast("Copy failed — select and copy manually.");
  }
}

function renderRulesTables() {
  patternRulesEl.innerHTML = PATTERNS.map(
    (p) =>
      `<tr><td><strong>${p.label}</strong></td><td>+${p.weight}</td><td>${p.why}</td></tr>`,
  ).join("");
  channelRulesEl.innerHTML = CHANNELS.map(
    (c) =>
      `<tr><td><strong>${c.label}</strong></td><td>+${c.bonus}</td><td>${c.why}</td></tr>`,
  ).join("");
}

function renderSamples() {
  samplesEl.innerHTML = "";
  for (const s of SAMPLES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `sample-btn${activeSampleId === s.id ? " active" : ""}`;
    btn.textContent = s.label;
    btn.addEventListener("click", () => {
      sharedReport = null;
      bannerEl.hidden = true;
      activeSampleId = s.id;
      activeChannelFilter = null;
      htmlInput.value = s.html;
      updateSampleButtons();
      runScan(s.sourceLabel);
    });
    samplesEl.appendChild(btn);
  }
}

function updateSampleButtons() {
  const btns = samplesEl.querySelectorAll<HTMLButtonElement>(".sample-btn");
  btns.forEach((b, i) => {
    b.classList.toggle("active", SAMPLES[i]?.id === activeSampleId);
  });
}

function jumpToFinding(start: number, end: number) {
  if (sharedReport || end <= start) return;
  htmlInput.focus();
  htmlInput.setSelectionRange(start, end);
  // Estimate scroll offset by line ratio so the selected finding scrolls into view
  const prefix = htmlInput.value.slice(0, start);
  const line = prefix.split("\n").length;
  const totalLines = Math.max(1, htmlInput.value.split("\n").length);
  const ratio = Math.max(0, (line - 3) / totalLines);
  htmlInput.scrollTop = ratio * htmlInput.scrollHeight;
}

function renderReport(report: ScanReport) {
  currentReport = report;
  const hot = report.score >= 35;

  scoreEl.textContent = String(report.score);
  scoreEl.classList.toggle("hot", hot);
  tierDotEl.classList.toggle("hot", hot);
  tierEl.textContent = report.tier.label;
  blurbEl.textContent = report.tier.blurb;
  scalePinEl.style.left = `${report.score}%`;
  scalePinEl.classList.toggle("hot", hot);

  // Meta bar
  if (sharedReport) {
    metaEl.textContent = report.sourceLabel ? `Imported report from ${report.sourceLabel}` : "Imported report";
  } else if (report.charCount > 0) {
    metaEl.textContent = `${report.lineCount.toLocaleString()} lines · ${report.charCount.toLocaleString()} chars`;
  } else {
    metaEl.textContent = "Paste HTML above to scan locally.";
  }

  if (report.findings.length > 0) {
    miniEl.hidden = false;
    miniEl.textContent = `${report.score}/100 · ${report.findings.length} finding${report.findings.length === 1 ? "" : "s"} ↓`;
  } else {
    miniEl.hidden = true;
  }

  // Channel pills
  channelsEl.innerHTML = "";
  const channelEntries = Object.entries(report.channelCounts) as Array<[ChannelId, number]>;
  showAllBtn.hidden = activeChannelFilter === null;

  if (channelEntries.length === 0) {
    const li = document.createElement("li");
    li.className = "empty-note";
    li.textContent = "None flagged.";
    channelsEl.appendChild(li);
  } else {
    for (const [id, count] of channelEntries) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `channel-pill${activeChannelFilter === id ? " active" : ""}`;
      btn.innerHTML = `${channelMeta(id).label} <strong>${count}</strong>`;
      btn.addEventListener("click", () => {
        activeChannelFilter = activeChannelFilter === id ? null : id;
        renderReport(currentReport);
      });
      li.appendChild(btn);
      channelsEl.appendChild(li);
    }
  }

  // Findings list
  const visible = activeChannelFilter
    ? report.findings.filter((f) => f.channel === activeChannelFilter)
    : report.findings;

  flagsTitleEl.textContent =
    visible.length > 0 ? `Findings (${visible.length})` : "Findings";

  findingsEl.innerHTML = "";
  if (visible.length === 0) {
    const p = document.createElement("p");
    p.className = "empty-note";
    p.textContent =
      report.charCount === 0 && !sharedReport
        ? "Pick a sample or paste a page's HTML to see flagged instructions."
        : "No hidden LLM instructions found.";
    findingsEl.appendChild(p);
  } else {
    for (const f of visible) {
      const li = document.createElement("li");
      li.className = "finding";
      li.tabIndex = 0;

      const head = document.createElement("div");
      head.className = "finding-head";

      const ch = document.createElement("span");
      ch.className = "finding-channel";
      ch.textContent = channelMeta(f.channel).label;

      const loc = document.createElement("span");
      loc.className = "finding-loc";
      loc.textContent = f.line > 0 ? `${f.context} · L${f.line}` : f.context;

      head.append(ch, loc);

      const snip = document.createElement("p");
      snip.className = "finding-snippet";
      snip.textContent = f.snippet;

      const tags = document.createElement("div");
      tags.className = "finding-tags";
      for (const pid of f.patterns) {
        const t = document.createElement("span");
        t.className = "finding-tag";
        t.textContent = patternMeta(pid).label;
        tags.appendChild(t);
      }

      li.append(head, snip, tags);
      li.addEventListener("click", () => jumpToFinding(f.start, f.end));
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          jumpToFinding(f.start, f.end);
        }
      });
      findingsEl.appendChild(li);
    }
  }

  drawScoreCard(cardCanvas, report);
}

function runScan(sourceLabel?: string) {
  const report = scanHtml(htmlInput.value, sourceLabel);
  renderReport(report);
}

// Wire bookmarklet
const bmHref = buildBookmarkletHref();
bmLink.href = bmHref;
bmLink.addEventListener("click", (e) => {
  e.preventDefault();
  showToast("Drag this button to your bookmarks bar, then click it on any site.");
});

copyConsoleBtn.addEventListener("click", () => {
  void copyText(buildConsoleScript(), "Copied DevTools console script.");
});

copyBmBtn.addEventListener("click", () => {
  void copyText(bmHref, "Copied bookmarklet URL — paste into a new bookmark.");
});

// Wire editor
htmlInput.addEventListener("input", () => {
  sharedReport = null;
  bannerEl.hidden = true;
  activeSampleId = null;
  activeChannelFilter = null;
  updateSampleButtons();
  runScan();
});

clearBtn.addEventListener("click", () => {
  sharedReport = null;
  bannerEl.hidden = true;
  activeSampleId = null;
  activeChannelFilter = null;
  htmlInput.value = "";
  updateSampleButtons();
  runScan();
  htmlInput.focus();
});

showAllBtn.addEventListener("click", () => {
  activeChannelFilter = null;
  renderReport(currentReport);
});

bannerResetBtn.addEventListener("click", () => {
  sharedReport = null;
  bannerEl.hidden = true;
  history.replaceState(null, "", window.location.pathname);
  const first = SAMPLES[0]!;
  activeSampleId = first.id;
  htmlInput.value = first.html;
  updateSampleButtons();
  runScan(first.sourceLabel);
});

// Wire share & download
shareBtn.addEventListener("click", () => {
  const link = encodeReportLink(currentReport, window.location.href);
  void copyText(link, "Copied shareable report link.");
});

downloadBtn.addEventListener("click", () => {
  cardCanvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hidden-prompt-hunter-${currentReport.score}.png`;
    a.click();
    URL.revokeObjectURL(url);
  });
});

// Initial load
renderRulesTables();
renderSamples();

const fromHash = decodeReportHash(window.location.hash);
if (fromHash) {
  sharedReport = fromHash;
  activeSampleId = null;
  updateSampleButtons();
  bannerTextEl.textContent = fromHash.sourceLabel
    ? `Viewing shared scan for ${fromHash.sourceLabel}`
    : "Viewing shared scan report";
  bannerEl.hidden = false;
  renderReport(fromHash);
} else {
  const first = SAMPLES[0]!;
  htmlInput.value = first.html;
  runScan(first.sourceLabel);
}
