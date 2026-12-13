import { formatDuration, formatToPar } from "./parse.ts";
import { CLUB_LABEL, CLUB_SHORT, MISS_LABEL, type RoundWrapUp } from "./types.ts";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRoundScore(wrap: RoundWrapUp): string {
  if (wrap.totalScore === null) return `Par ${wrap.totalPar} (unscored)`;
  if (wrap.toPar === null) return `${wrap.totalScore} across ${wrap.scoredHoles} scored hole${wrap.scoredHoles === 1 ? "" : "s"}`;
  return `${wrap.totalScore} (${formatToPar(wrap.toPar)}, par ${wrap.totalPar})`;
}

export function renderMarkdownReport(wrap: RoundWrapUp): string {
  const lines: string[] = [];
  const scoreLine = formatRoundScore(wrap);

  lines.push(`# ${wrap.course} — ${wrap.date}`);
  lines.push("");
  lines.push(
    [
      `${wrap.holesPlayed} holes`,
      wrap.tees ? `${wrap.tees} tees` : null,
      scoreLine,
      `${wrap.totalShots} full shots logged (${wrap.noteCount} text, ${wrap.voiceCount} voice, ${wrap.videoCount} video)`,
      wrap.pureRate !== null ? `${wrap.pureRate}% pure` : null,
    ]
      .filter(Boolean)
      .join(" · "),
  );
  lines.push("");

  // Next GOLFTEC session focus
  lines.push("## Next GOLFTEC Session Focus");
  lines.push("");
  for (const rec of wrap.sessionFocus) {
    lines.push(`- **${rec.title}** — ${rec.evidence} ${rec.drill}`);
  }
  lines.push("");

  // Blow-up hole tax
  lines.push("## Blow-Up Hole Tax");
  lines.push("");
  if (wrap.blowupTax.holes.length === 0) {
    lines.push("No blow-up holes (+3 or worse) recorded this round.");
  } else {
    const capLine =
      wrap.blowupTax.scoreIfCappedAtDouble !== null && wrap.totalScore !== null
        ? ` Capping those holes at double bogey turns ${wrap.totalScore} into **${wrap.blowupTax.scoreIfCappedAtDouble}** (-${wrap.blowupTax.taxAboveDouble} strokes).`
        : "";
    lines.push(
      `${wrap.blowupTax.holes.length} blow-up hole${wrap.blowupTax.holes.length === 1 ? "" : "s"} cost **+${wrap.blowupTax.totalOverPar}** over par (${wrap.blowupTax.taxAboveDouble} strokes above double bogey).${capLine}`,
    );
    lines.push("");
    for (const b of wrap.blowupTax.holes) {
      const scoreTxt = b.score !== null ? `${b.score} on par ${b.par} (+${b.overPar})` : `par ${b.par}`;
      lines.push(`- **Hole ${b.hole}** (${scoreTxt}): ${b.summary}`);
    }
  }
  lines.push("");

  // Miss patterns by club
  lines.push("## Miss Patterns by Club");
  lines.push("");
  if (wrap.clubBreakdowns.length === 0) {
    lines.push("No club tags recorded.");
  } else {
    lines.push("| Club | Shots | Pure | Misses | Dominant Miss |");
    lines.push("| --- | ---: | ---: | ---: | --- |");
    for (const c of wrap.clubBreakdowns) {
      const dom = c.dominantMiss ? `${MISS_LABEL[c.dominantMiss]} (${c.misses[c.dominantMiss]})` : "—";
      lines.push(`| ${CLUB_LABEL[c.club]} | ${c.shots} | ${c.pureCount} | ${c.missCount} | ${dom} |`);
    }
  }
  lines.push("");

  // Hole-by-hole timeline
  lines.push("## Hole-by-Hole Timeline");
  lines.push("");
  for (const h of wrap.holes) {
    const scorePart = h.score !== null ? ` — **${h.score}** (${formatToPar(h.toPar)})` : "";
    const blowupFlag = h.isBlowup ? " [Blow-up]" : "";
    lines.push(`### Hole ${h.hole} (Par ${h.par})${scorePart}${blowupFlag}`);
    if (h.shots.length === 0) {
      lines.push("- No full shots logged.");
    } else {
      for (const s of h.shots) {
        const meta = [
          s.club ? CLUB_SHORT[s.club] : null,
          s.yardage ? `${s.yardage}y` : null,
          s.miss ? MISS_LABEL[s.miss] : null,
          s.kind === "video" ? "Video" : s.kind === "voice" ? "Voice" : "Note",
          s.durationMs ? formatDuration(s.durationMs) : null,
          s.mediaFile ? `[${s.mediaFile}](${s.mediaFile})` : null,
        ]
          .filter(Boolean)
          .join(" · ");
        lines.push(`- **Shot ${s.shotOnHole}** (${meta}): ${s.transcript || "(no transcript)"}`);
      }
    }
    lines.push("");
  }

  lines.push("## dandenney.com/golf Round Entry");
  lines.push("");
  lines.push("```ts");
  lines.push(wrap.golfRoundSnippet);
  lines.push("```");
  lines.push("");

  return lines.join("\n");
}

export function renderHtmlReport(wrap: RoundWrapUp): string {
  const scoreDisplay = formatRoundScore(wrap);

  const clubRows = wrap.clubBreakdowns
    .map((c) => {
      const purePct = c.shots > 0 ? Math.round((c.pureCount / c.shots) * 100) : 0;
      const dom = c.dominantMiss
        ? `${esc(MISS_LABEL[c.dominantMiss])} (${c.misses[c.dominantMiss]})`
        : "—";
      return `<tr>
        <td><strong>${esc(CLUB_SHORT[c.club])}</strong> <span class="dim">${esc(CLUB_LABEL[c.club])}</span></td>
        <td class="num">${c.shots}</td>
        <td class="num tracer">${c.pureCount} (${purePct}%)</td>
        <td class="num miss">${c.missCount}</td>
        <td>${dom}</td>
      </tr>`;
    })
    .join("");

  const blowupList =
    wrap.blowupTax.holes.length === 0
      ? `<p class="dim">No blow-up holes (+3 or worse) this round.</p>`
      : `<ul class="list">${wrap.blowupTax.holes
          .map(
            (b) =>
              `<li><span class="badge miss">H${b.hole}</span> <strong>${
                b.score !== null ? `${b.score} on par ${b.par} (+${b.overPar})` : `Par ${b.par}`
              }</strong> — ${esc(b.summary)}</li>`,
          )
          .join("")}</ul>`;

  const focusList = wrap.sessionFocus
    .map(
      (f) => `<div class="focus-item">
        <h3>${esc(f.title)}</h3>
        <p class="dim">${esc(f.evidence)}</p>
        <p>${esc(f.drill)}</p>
      </div>`,
    )
    .join("");

  const holeSections = wrap.holes
    .map((h) => {
      const scoreBadge =
        h.score !== null
          ? `<span class="badge ${h.isBlowup ? "miss" : h.toPar !== null && h.toPar <= 0 ? "tracer" : ""}">${h.score} (${formatToPar(h.toPar)})</span>`
          : `<span class="badge">Par ${h.par}</span>`;
      const shotItems =
        h.shots.length === 0
          ? `<p class="dim">No full shots logged.</p>`
          : h.shots
              .map((s) => {
                const mediaEl = s.mediaFile
                  ? s.kind === "video"
                    ? `<video controls preload="metadata" src="${esc(s.mediaFile)}"></video>`
                    : `<audio controls preload="metadata" src="${esc(s.mediaFile)}"></audio>`
                  : "";
                return `<div class="shot">
                  <div class="shot-meta">
                    <span class="mono">S${s.shotOnHole}</span>
                    ${s.club ? `<span class="chip">${esc(CLUB_SHORT[s.club])}</span>` : ""}
                    ${s.yardage ? `<span class="chip">${s.yardage}y</span>` : ""}
                    ${s.miss ? `<span class="chip ${s.miss === "pure" ? "tracer" : "miss"}">${esc(MISS_LABEL[s.miss])}</span>` : ""}
                    <span class="dim mono">${esc(s.kind)}${s.durationMs ? ` · ${formatDuration(s.durationMs)}` : ""}</span>
                  </div>
                  <p>${esc(s.transcript || "(voice/video note)")}</p>
                  ${mediaEl}
                </div>`;
              })
              .join("");

      return `<article class="hole ${h.isBlowup ? "blowup" : ""}">
        <div class="hole-head">
          <h3>Hole ${h.hole} <span class="dim">Par ${h.par}</span></h3>
          ${scoreBadge}
        </div>
        ${shotItems}
      </article>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pin High Wrap-Up · ${esc(wrap.course)} (${esc(wrap.date)})</title>
  <style>
    :root {
      --bay: #faf7ec; --panel: #fffdf8; --raised: #f5f2e7; --line: #ccd5c9;
      --ink: #10372f; --dim: #49645e; --tracer: #216a42; --cool: #336659; --miss: #ae3719;
      --mono: ui-monospace, SFMono-Regular, Menlo, monospace;
      --sans: system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    * { box-sizing: border-box; min-width: 0; overflow-wrap: anywhere; }
    body { margin: 0; background: var(--bay); color: var(--ink); font: 400 15px/1.55 var(--sans); padding: 2rem 1rem 4rem; }
    main { max-width: 56rem; margin: 0 auto; display: grid; gap: 1.5rem; }
    h1, h2, h3 { margin: 0; letter-spacing: -0.02em; }
    h1 { font: bold 2rem Georgia, serif; }
    h2 { font-size: 1.05rem; margin-bottom: 0.75rem; border-bottom: 1px solid var(--line); padding-bottom: 0.45rem; }
    .dim { color: var(--dim); } .mono { font-family: var(--mono); font-variant-numeric: tabular-nums; }
    .tracer { color: var(--tracer); } .miss { color: var(--miss); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 0.75rem; }
    .stat, section, .hole { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 1rem; }
    .stat strong { display: block; font-size: 1.35rem; font-family: var(--mono); }
    .stat span { font-size: 0.75rem; color: var(--dim); text-transform: uppercase; letter-spacing: 0.08em; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td { text-align: left; padding: 0.5rem 0.4rem; border-bottom: 1px solid var(--line); }
    th { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--dim); font-family: var(--mono); }
    .num { text-align: right; font-family: var(--mono); }
    .list { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.45rem; }
    .badge, .chip { display: inline-block; padding: 0.12rem 0.48rem; border-radius: 999px; border: 1px solid var(--line); font: 500 0.75rem var(--mono); }
    .badge.tracer, .chip.tracer { border-color: rgba(185,245,82,0.45); color: var(--tracer); }
    .badge.miss, .chip.miss { border-color: rgba(245,170,66,0.45); color: var(--miss); }
    .focus-grid { display: grid; gap: 0.75rem; }
    .focus-item { background: var(--raised); border: 1px solid var(--line); border-radius: 8px; padding: 0.85rem; }
    .focus-item p { margin: 0.35rem 0 0; }
    .holes { display: grid; gap: 0.85rem; }
    .hole.blowup { border-color: rgba(245,170,66,0.45); }
    .hole-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.65rem; }
    .shot { padding: 0.6rem 0; border-top: 1px solid var(--line); }
    .shot-meta { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; margin-bottom: 0.35rem; }
    .shot p { margin: 0; }
    audio, video { margin-top: 0.5rem; max-width: 100%; border-radius: 6px; }
    pre { margin: 0; padding: 0.85rem; background: var(--bay); border: 1px solid var(--line); border-radius: 8px; overflow-x: auto; font: 400 0.8rem/1.5 var(--mono); color: var(--ink); }
    @media (max-width: 510px) {
      section { padding: 0.65rem; }
      td, th { padding: .5rem .15rem; font-size: .75rem; letter-spacing: 0; }
      td .dim { display: none; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${esc(wrap.course)}</h1>
      <p class="dim mono">${esc(wrap.date)} · ${wrap.holesPlayed} holes${wrap.tees ? ` · ${esc(wrap.tees)} tees` : ""}${wrap.scorecardSource ? ` · paired with ${esc(wrap.scorecardSource)}` : ""}</p>
    </header>

    <div class="stats">
      <div class="stat"><strong>${esc(scoreDisplay)}</strong><span>Round Score</span></div>
      <div class="stat"><strong>${wrap.totalShots}</strong><span>Shots logged</span></div>
      <div class="stat"><strong class="tracer">${wrap.pureRate !== null ? `${wrap.pureRate}%` : "—"}</strong><span>Pure Strike Rate</span></div>
      <div class="stat"><strong class="miss">${wrap.blowupTax.taxAboveDouble > 0 ? `-${wrap.blowupTax.taxAboveDouble}` : "0"}</strong><span>Blow-Up Tax (&gt;2x)</span></div>
    </div>

    <section>
      <h2>Next GOLFTEC Session Focus</h2>
      <div class="focus-grid">${focusList}</div>
    </section>

    <section>
      <h2>Blow-Up Hole Tax</h2>
      ${blowupList}
    </section>

    <section>
      <h2>Miss Patterns by Club</h2>
      ${
        wrap.clubBreakdowns.length > 0
          ? `<table><thead><tr><th>Club</th><th class="num">Shots</th><th class="num">Pure</th><th class="num">Misses</th><th>Dominant Miss</th></tr></thead><tbody>${clubRows}</tbody></table>`
          : `<p class="dim">No club tags recorded.</p>`
      }
    </section>

    <section>
      <h2>Hole-by-Hole Timeline</h2>
      <div class="holes">${holeSections}</div>
    </section>

    <section>
      <h2>dandenney.com/golf Round Entry</h2>
      <pre>${esc(wrap.golfRoundSnippet)}</pre>
    </section>
  </main>
</body>
</html>`;
}
