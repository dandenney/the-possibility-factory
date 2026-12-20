import { appendShot, blankRound, editShot, newShot, resizeRound, setAllPars } from "./journal.ts";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runWrapUp } from "../cli/wrap-up.ts";
import { createDemoRound } from "./demo.ts";
import { formatDuration, formatToPar, parseShotNote, slugify } from "./parse.ts";
import { renderHtmlReport, renderMarkdownReport } from "./report.ts";
import { mergeScorecard, parseScorecard } from "./scorecard.ts";
import { buildWrapUp } from "./wrapup.ts";
import { createZip, readZip } from "./zip.ts";

describe("parseShotNote", () => {
  it("extracts club, miss direction, and yardage from spoken golf notes", () => {
    expect(parseShotNote("7 iron leaked right into the bunker, 145 yards")).toEqual({
      club: "7i",
      miss: "slice",
      yardage: 145,
    });
    expect(parseShotNote("Pitching wedge chunked it fat about 85 yds")).toEqual({
      club: "pw",
      miss: "fat",
      yardage: 85,
    });
    expect(parseShotNote("Driver pulled left OB")).toEqual({
      club: "driver",
      miss: "penalty",
    });
    expect(parseShotNote("9i flushed pure to center of the green, 118y")).toEqual({
      club: "9i",
      miss: "pure",
      yardage: 118,
    });
  });

  it("handles real iOS dictation quirks without false positives", () => {
    expect(parseShotNote("Sandwich popped it just over the water, shy of the green")).toEqual({
      club: "sw",
    });
    expect(parseShotNote("Try my I ate iron and topped it")).toEqual({
      club: "8i",
      miss: "thin",
    });
    expect(parseShotNote("Another big slice with the six off the tea")).toEqual({
      club: "6i",
      miss: "slice",
    });
    expect(parseShotNote("Sandwich I pulled it way left outside the green")).toEqual({
      club: "sw",
      miss: "pull",
    });
    expect(parseShotNote("Drained the four or five footer for par")).toEqual({});
    expect(parseShotNote("Flubbed my first chip shot")).toEqual({
      miss: "fat",
    });
  });

  it("handles formatting helpers cleanly", () => {
    expect(slugify("Harpeth Valley Golf Center!")).toBe("harpeth-valley-golf-center");
    expect(formatDuration(3400)).toBe("0:03");
    expect(formatDuration(65000)).toBe("1:05");
    expect(formatToPar(0)).toBe("E");
    expect(formatToPar(14)).toBe("+14");
    expect(formatToPar(-1)).toBe("-1");
    expect(formatToPar(null)).toBe("—");
  });
});

describe("zip archive", () => {
  it("round-trips UTF-8 manifest and binary media blobs losslessly", () => {
    const manifestBytes = new TextEncoder().encode(JSON.stringify({ course: "Harpeth Valley", ok: true }));
    const mediaBytes = new Uint8Array([0, 1, 2, 3, 255, 128, 64, 42]);

    const archive = createZip([
      { name: "manifest.json", data: manifestBytes },
      { name: "media/h01-s01.webm", data: mediaBytes },
    ]);

    const extracted = readZip(archive);
    expect(extracted.size).toBe(2);
    expect(new TextDecoder().decode(extracted.get("manifest.json"))).toContain("Harpeth Valley");
    expect(Array.from(extracted.get("media/h01-s01.webm")!)).toEqual(Array.from(mediaBytes));
  });
});

describe("scorecard parser", () => {
  it("parses Mad Caddie style CSV with GIR and putts", () => {
    const csv = ["Hole,Par,Score,Putts,GIR,Penalties", "1,3,6,2,No,0", "2,3,4,2,No,0", "3,3,3,2,Yes,0"].join(
      "\n",
    );

    const card = parseScorecard(csv, "mad-caddie.csv");
    expect(card.holes).toHaveLength(3);
    expect(card.holes[0]).toMatchObject({ hole: 1, par: 3, score: 6, putts: 2, gir: false, penalties: 0 });
    expect(card.holes[2]).toMatchObject({ hole: 3, par: 3, score: 3, gir: true });
  });

  it("parses dandenney.com/golf JSON scorecard format and merges into a round", () => {
    const json = JSON.stringify({
      course: "Harpeth Valley",
      tees: "Red",
      pars: [3, 3, 3, 3, 3, 3, 3, 3, 3],
      holes: [5, 4, 3, 6, 4, 4, 2, 5, 4],
    });
    const card = parseScorecard(json, "round.json");
    const demo = createDemoRound();
    const merged = mergeScorecard(demo, card);
    expect(merged.scores[0]).toBe(5);
    expect(merged.scores[3]).toBe(6);
  });
});

describe("round wrap-up engine and reports", () => {
  it("computes club miss matrix, blow-up hole tax, session focus, and reports for the demo round", () => {
    const demo = createDemoRound();
    const wrap = buildWrapUp(demo);

    expect(wrap.totalShots).toBe(17);
    expect(wrap.totalPar).toBe(27);
    expect(wrap.totalScore).toBe(41);
    expect(wrap.toPar).toBe(14);
    expect(wrap.blowupTax.holes.map((h) => h.hole)).toEqual([1, 4, 8]);
    expect(wrap.blowupTax.taxAboveDouble).toBe(4);
    expect(wrap.blowupTax.scoreIfCappedAtDouble).toBe(37);
    expect(wrap.clubBreakdowns[0]?.club).toBe("7i");
    expect(wrap.sessionFocus.length).toBeGreaterThanOrEqual(2);
    expect(wrap.golfRoundSnippet).toContain('venueSlug: "harpeth-valley-golf-center"');
    expect(wrap.golfRoundSnippet).toContain("score: 41");

    const md = renderMarkdownReport(wrap);
    expect(md).toContain("## Next GOLFTEC Session Focus");
    expect(md).toContain("## Blow-Up Hole Tax");
    expect(md).toContain("turns 41 into **37**");

    const html = renderHtmlReport(wrap);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Harpeth Valley Golf Center");
  });

  it("runs the local CLI end-to-end on a round zip + Mad Caddie CSV", () => {
    const tmp = mkdtempSync(join(tmpdir(), "round-tape-cli-"));
    try {
      const demo = createDemoRound();
      demo.shots[0]!.mediaFile = "media/h01-s01-demo.m4a";
      const zipPath = join(tmp, "round.zip");
      const csvPath = join(tmp, "mad-caddie.csv");
      const outDir = join(tmp, "out");

      const archive = createZip([
        { name: "manifest.json", data: new TextEncoder().encode(JSON.stringify(demo)) },
        { name: "media/h01-s01-demo.m4a", data: new Uint8Array([1, 2, 3, 4]) },
      ]);
      writeFileSync(zipPath, archive);
      writeFileSync(
        csvPath,
        ["Hole,Par,Score,Putts,GIR", "1,3,6,2,No", "2,3,4,2,No", "3,3,3,2,Yes"].join("\n"),
        "utf8",
      );

      const res = runWrapUp({ zipPath, scorecardPath: csvPath, outDir });
      expect(res.mediaExtracted).toBe(1);
      expect(readFileSync(res.reportHtmlPath, "utf8")).toContain("media/h01-s01-demo.m4a");
      expect(readFileSync(res.markdownPath, "utf8")).toContain("Harpeth Valley Golf Center");
      expect(JSON.parse(readFileSync(res.jsonPath, "utf8")).totalShots).toBe(17);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe("on-course journal", () => {
  it("logs keyboard dictation as a text-only shot and carries it through the report", () => {
    const round = blankRound();
    const shot = newShot(round, 1, "  Seven-iron, pulled left, 145 yards.  ");
    expect(shot).toMatchObject({
      kind: "note",
      transcript: "Seven-iron, pulled left, 145 yards.",
      hole: 1,
      shotOnHole: 1,
      club: "7i",
      miss: "pull",
      yardage: 145,
    });
    expect(shot.mediaFile).toBeUndefined();
    round.shots.push(shot);
    const report = buildWrapUp(round);
    expect(report).toMatchObject({ noteCount: 1, voiceCount: 0, videoCount: 0 });
    expect(renderMarkdownReport(report)).toContain("1 text");
    expect(renderHtmlReport(report)).toContain(shot.transcript);
  });

  it("re-parses corrected dictation while keeping intentional overrides", () => {
    const shot = newShot(blankRound(), 1, "Driver hooked, 210 yards");
    expect(editShot(shot, "5 wood, thin, 190 yards", "driver", "hook")).toMatchObject({
      club: "5w",
      miss: "thin",
      yardage: 190,
    });
    expect(editShot(shot, "Driver, pushed", "3w", "push")).toMatchObject({
      club: "3w",
      miss: "push",
      yardage: undefined,
    });
  });

  it("avoids duplicate shot numbers after deletion and protects the back nine", () => {
    const round = resizeRound(blankRound(), 18);
    round.shots.push(newShot(round, 12, "Driver"));
    round.shots.push(newShot(round, 12, "Sand wedge"));
    round.shots.shift();
    expect(newShot(round, 12, "Lob wedge").shotOnHole).toBe(3);
    expect(newShot(round, 13, "Driver").shotOnHole).toBe(1);
    expect(() => resizeRound(round, 9)).toThrow("back nine");
  });

  it("refreshes a stale empty round date on the first shot and supports Par 3 setup", () => {
    const stale = blankRound(new Date("2026-12-13T18:00:00Z"));
    expect(stale.date).toBe("2026-12-13");
    const first = newShot(stale, 1, "Seven iron, pure");
    const started = appendShot(stale, first, new Date("2026-12-19T18:00:00Z"));
    expect(started.date).toBe("2026-12-19");

    const second = newShot(started, 2, "Sandwich");
    const later = appendShot(started, second, new Date("2026-12-20T18:00:00Z"));
    expect(later.date).toBe("2026-12-19");

    const par3 = setAllPars(started, 3);
    expect(par3.pars).toEqual(Array(9).fill(3));
    expect(resizeRound(par3, 18).pars).toEqual(Array(18).fill(3));
  });
});

it("keeps unscored notes separate from the blow-up tax and labels partial scores", () => {
  const round = blankRound();
  round.scores[0] = 5;
  round.shots.push(newShot(round, 2, "Driver into the water"));
  const wrap = buildWrapUp(round);
  expect(wrap.penaltyCount).toBe(1);
  expect(wrap.blowupTax.holes).toHaveLength(0);
  expect(wrap.golfRoundSnippet).not.toContain("score: 5");
  expect(renderMarkdownReport(wrap)).toContain("1 scored hole");
});
