#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, normalize, resolve } from "node:path";
import { inflateRawSync } from "node:zlib";
import { formatToPar, slugify } from "../src/parse.ts";
import { renderHtmlReport, renderMarkdownReport } from "../src/report.ts";
import { mergeScorecard, parseScorecard } from "../src/scorecard.ts";
import type { RoundRecord, ScorecardImport } from "../src/types.ts";
import { buildWrapUp } from "../src/wrapup.ts";
import { readZip } from "../src/zip.ts";

export interface WrapUpCliOptions {
  zipPath: string;
  scorecardPath?: string;
  outDir?: string;
}

export interface WrapUpCliResult {
  outDir: string;
  reportHtmlPath: string;
  markdownPath: string;
  jsonPath: string;
  mediaExtracted: number;
  course: string;
  date: string;
  totalScore: number | null;
  toPar: number | null;
  taxAboveDouble: number;
}

function safeRelativePath(name: string): string | null {
  const cleaned = normalize(name).replace(/^(\.\.(\/|\\|$))+/, "");
  if (!cleaned || cleaned.startsWith("/") || cleaned.includes("..")) return null;
  return cleaned;
}

export function runWrapUp(opts: WrapUpCliOptions): WrapUpCliResult {
  const zipBytes = new Uint8Array(readFileSync(opts.zipPath));
  const files = readZip(zipBytes, (compressed) => new Uint8Array(inflateRawSync(compressed)));

  const manifestBytes = files.get("manifest.json");
  if (!manifestBytes) {
    throw new Error(`Archive ${opts.zipPath} does not contain manifest.json.`);
  }

  let round = JSON.parse(new TextDecoder().decode(manifestBytes)) as RoundRecord;
  if (round.schema !== "round-tape/v1" || !Array.isArray(round.shots)) {
    throw new Error("manifest.json is not a valid round-tape/v1 archive.");
  }

  let scorecard: ScorecardImport | undefined = round.scorecard;
  if (opts.scorecardPath) {
    const rawCard = readFileSync(opts.scorecardPath, "utf8");
    scorecard = parseScorecard(rawCard, basename(opts.scorecardPath));
    round = mergeScorecard(round, scorecard);
  }

  const wrap = buildWrapUp(round, scorecard);
  const defaultOut = `round-wrapup-${wrap.date}-${slugify(wrap.course)}`;
  const outDir = resolve(opts.outDir ?? defaultOut);
  mkdirSync(outDir, { recursive: true });

  let mediaExtracted = 0;
  for (const [entryName, data] of files.entries()) {
    if (!entryName.startsWith("media/")) continue;
    const rel = safeRelativePath(entryName);
    if (!rel) continue;
    const dest = join(outDir, rel);
    mkdirSync(resolve(dest, ".."), { recursive: true });
    writeFileSync(dest, data);
    mediaExtracted += 1;
  }

  const reportHtmlPath = join(outDir, "report.html");
  const markdownPath = join(outDir, "round.md");
  const jsonPath = join(outDir, "round.json");

  writeFileSync(reportHtmlPath, renderHtmlReport(wrap), "utf8");
  writeFileSync(markdownPath, renderMarkdownReport(wrap), "utf8");
  writeFileSync(jsonPath, JSON.stringify(wrap, null, 2), "utf8");

  return {
    outDir,
    reportHtmlPath,
    markdownPath,
    jsonPath,
    mediaExtracted,
    course: wrap.course,
    date: wrap.date,
    totalScore: wrap.totalScore,
    toPar: wrap.toPar,
    taxAboveDouble: wrap.blowupTax.taxAboveDouble,
  };
}

function parseArgs(argv: string[]): WrapUpCliOptions | "help" {
  let zipPath: string | undefined;
  let scorecardPath: string | undefined;
  let outDir: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "-h" || arg === "--help") return "help";
    if (arg === "--scorecard" || arg === "-s") {
      scorecardPath = argv[++i];
      continue;
    }
    if (arg === "--out" || arg === "-o") {
      outDir = argv[++i];
      continue;
    }
    if (!arg.startsWith("-") && !zipPath) {
      zipPath = arg;
    }
  }

  if (!zipPath) return "help";
  return { zipPath, scorecardPath, outDir };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);

if (isMain) {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed === "help") {
    console.log(
      [
        "Pin High Local Wrap-Up CLI (zero hosted API calls)",
        "",
        "Usage:",
        "  node --experimental-strip-types cli/wrap-up.ts <round-tape.zip> [--scorecard <csv|json>] [--out <dir>]",
        "",
        "Outputs:",
        "  <out>/report.html   Self-contained Ball Flight dark HTML round report",
        "  <out>/round.md      Markdown round story + dandenney.com/golf TS snippet",
        "  <out>/round.json    Structured round wrap-up JSON",
        "  <out>/media/*       Extracted voice & video clips linked from report.html",
      ].join("\n"),
    );
    process.exit(0);
  }

  try {
    const result = runWrapUp(parsed);
    const scoreStr =
      result.totalScore !== null
        ? `${result.totalScore} (${result.toPar === null ? "partial" : formatToPar(result.toPar)})`
        : "unscored";
    console.log(`Pin High wrap-up ready: ${result.course} (${result.date}) · ${scoreStr}`);
    if (result.taxAboveDouble > 0) {
      console.log(`Blow-up hole tax (> double bogey): -${result.taxAboveDouble} strokes`);
    }
    console.log(`  HTML:  ${result.reportHtmlPath}`);
    console.log(`  MD:    ${result.markdownPath}`);
    console.log(`  JSON:  ${result.jsonPath}`);
    console.log(`  Media: ${result.mediaExtracted} clip(s) extracted`);
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
