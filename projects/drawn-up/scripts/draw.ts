// Writes src/diagrams/<slug>.html: diagram-design standalone pages, skinned with
// side-by-side's tokens. Run: node scripts/draw.ts (Node 22.18+ strips types).
import { writeFileSync } from "node:fs";

function oklch(L: number, C: number, h: number): string {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const hex = lin.map((x) => {
    const v = x > 0.0031308 ? 1.055 * x ** (1 / 2.4) - 0.055 : 12.92 * x;
    return Math.round(255 * Math.min(1, Math.max(0, v))).toString(16).padStart(2, "0");
  });
  return `#${hex.join("")}`;
}

const C = {
  paper: oklch(0.977, 0.007, 80),
  ink: oklch(0.25, 0.018, 60),
  muted: oklch(0.47, 0.02, 60),
  rule: oklch(0.86, 0.012, 70),
};
const SECTIONS = {
  local: { hue: [0.515, 0.105, 222], tint: [0.917, 0.045, 210] },
  golf: { hue: [0.515, 0.135, 265], tint: [0.917, 0.05, 266] },
  recipes: { hue: [0.535, 0.155, 30], tint: [0.917, 0.052, 42] },
  upcoming: { hue: [0.545, 0.125, 72], tint: [0.917, 0.06, 80] },
} as const;
type Section = keyof typeof SECTIONS;

const SANS = "Inter, system-ui, sans-serif";
const MONO = "'Geist Mono', ui-monospace, monospace";
const SERIF = "'Instrument Serif', Georgia, serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

let A = "";
let T = "";

function txt(x: number, y: number, s: string, o: { font?: "sans" | "mono" | "serif"; size?: number; weight?: number; fill?: string; anchor?: string; italic?: boolean; ls?: number } = {}) {
  const fam = o.font === "mono" ? MONO : o.font === "serif" ? SERIF : SANS;
  const size = o.size ?? (o.font === "mono" ? 9 : 12);
  const attrs = [`x="${x}"`, `y="${y}"`, `font-family="${fam}"`, `font-size="${size}"`, `fill="${o.fill ?? C.ink}"`];
  if (o.weight) attrs.push(`font-weight="${o.weight}"`);
  if (o.anchor) attrs.push(`text-anchor="${o.anchor}"`);
  if (o.italic) attrs.push(`font-style="italic"`);
  if (o.ls) attrs.push(`letter-spacing="${o.ls}"`);
  return `<text ${attrs.join(" ")}>${esc(s)}</text>`;
}

type Kind = "plain" | "focal" | "external";
function box(x: number, y: number, w: number, h: number, name: string, sub: string | undefined, kind: Kind = "plain") {
  const stroke = kind === "focal" ? A : kind === "external" ? C.muted : C.ink;
  const fill = kind === "focal" ? T : C.paper;
  const dash = kind === "external" ? ` stroke-dasharray="4 3"` : "";
  const cx = x + w / 2;
  const cy = y + h / 2;
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${kind === "focal" ? 1.4 : 1}"${dash}/>`;
  out += txt(cx, sub ? cy - 2 : cy + 4, name, { weight: 600, size: 13, anchor: "middle", fill: kind === "focal" ? A : C.ink });
  if (sub) out += txt(cx, cy + 14, sub, { font: "mono", anchor: "middle", fill: C.muted });
  return out;
}

function label(x: number, y: number, s: string, accent = false) {
  const w = Math.ceil((s.length * 5.6 + 12) / 4) * 4;
  return `<rect x="${x - w / 2}" y="${y - 10}" width="${w}" height="16" fill="${C.paper}"/>` + txt(x, y + 2, s, { font: "mono", anchor: "middle", fill: accent ? A : C.muted });
}

function arrow(d: string, o: { accent?: boolean; dashed?: boolean; head?: boolean } = {}) {
  const color = o.accent ? A : C.muted;
  const head = o.head === false ? "" : ` marker-end="url(#${o.accent ? "arrow-accent" : "arrow"})"`;
  const dash = o.dashed ? ` stroke-dasharray="4 3"` : "";
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${o.accent ? 1.4 : 1.2}"${dash}${head}/>`;
}

function callout(x: number, y: number, lines: string[], anchor = "start") {
  return lines.map((l, i) => txt(x, y + i * 20, l, { font: "serif", size: 16, italic: true, fill: C.ink, anchor })).join("");
}

function page(slug: string, section: Section, eyebrow: string, title: string, desc: string, w: number, h: number, body: string) {
  const fonts = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=Inter:wght@400;600&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap";
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <link href="${fonts}" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --color-paper:  ${C.paper};
      --color-ink:    ${C.ink};
      --color-muted:  ${C.muted};
      --color-accent: ${A};
      --font-display: 'Bricolage Grotesque', system-ui, sans-serif;
      --font-mono:    'Geist Mono', ui-monospace, monospace;
    }
    body { font-family: Inter, system-ui, sans-serif; background: var(--color-paper); color: var(--color-ink); min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 3rem 2rem; }
    .frame { max-width: 1200px; width: 100%; }
    .diagram-container { width: 100%; overflow-x: auto; }
    .eyebrow { font-family: var(--font-mono); font-size: 0.66rem; font-weight: 500; letter-spacing: 0.18em; text-transform: uppercase; color: var(--color-muted); margin-bottom: 0.5rem; }
    h1 { font-family: var(--font-display); font-size: clamp(1.5rem, 2.4vw + 0.75rem, 2rem); font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; margin-bottom: 1.5rem; }
    svg { width: 100%; min-width: ${w}px; display: block; }
    @media print {
      .diagram-container { overflow-x: visible; }
      svg { min-width: 0; }
    }
  </style>
</head>
<body>
  <div class="frame">
    <p class="eyebrow">${esc(eyebrow)}</p>
    <h1>${esc(title)}</h1>
    <div class="diagram-container">
      <svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="${slug}-title ${slug}-desc">
        <title id="${slug}-title">${esc(title)}</title>
        <desc id="${slug}-desc">${esc(desc)}</desc>
        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="${C.muted}"/></marker>
          <marker id="arrow-accent" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="${A}"/></marker>
        </defs>
        <rect width="100%" height="100%" fill="${C.paper}"/>
        ${body}
      </svg>
    </div>
  </div>
</body>
</html>
`;
  writeFileSync(new URL(`../src/diagrams/${slug}.html`, import.meta.url), html);
}

function use(section: Section) {
  const s = SECTIONS[section];
  A = oklch(...(s.hue as unknown as [number, number, number]));
  T = oklch(...(s.tint as unknown as [number, number, number]));
}

// 1. Architecture
use("local");
{
  let a = "";
  let n = "";
  // Supabase trunk: the browser talks to Supabase directly through supabase-js.
  a += arrow("M88 268 V148 H344");
  a += arrow("M136 268 V216 H620 V184");
  a += arrow("M184 268 V228 H812 V184");
  a += arrow("M200 300 H264 V420 H344");
  a += arrow("M120 332 V500 H344");
  a += arrow("M560 488 H608 V400 H664");
  a += arrow("M560 500 H616 V464 H664");
  a += arrow("M560 512 H624 V528 H664");
  n += label(204, 148, "supabase-js, from the phone");
  n += label(300, 420, "every page");
  n += label(232, 500, "fetch /api/*");
  n += `<rect x="320" y="64" width="600" height="176" rx="8" fill="none" stroke="${C.rule}" stroke-width="1"/>`;
  n += txt(336, 88, "SUPABASE", { font: "mono", fill: C.muted, ls: 1.6 });
  n += `<rect x="320" y="360" width="264" height="192" rx="8" fill="none" stroke="${C.rule}" stroke-width="1"/>`;
  n += txt(336, 384, "NEXT.JS ON NETLIFY", { font: "mono", fill: C.muted, ls: 1.6 });
  n += box(40, 268, 160, 64, "Phone browser", "React 19 · Next.js 15");
  n += box(344, 112, 168, 72, "Auth", "email + password");
  n += box(536, 112, 168, 72, "Postgres", "RLS: using (true)", "focal");
  n += box(728, 112, 168, 72, "Storage", "re-hosted images");
  n += box(344, 392, 216, 56, "middleware.ts", "no session → /login");
  n += box(344, 472, 216, 56, "API routes", "places · meta · movies");
  n += box(664, 376, 232, 48, "Google Places", "server key stays here", "external");
  n += box(664, 440, 232, 48, "OMDb", "movie lookup", "external");
  n += box(664, 504, 232, 48, "Any web page", "title + image unfurl", "external");
  n += callout(600, 284, ["Two people, one household:", "every row is readable by both."]);
  page("architecture", "local", "Architecture · Side by Side", "Where a tap goes", "Side by Side's phone browser talks to Supabase Auth, Postgres and Storage directly through supabase-js, passes every page through a session-checking middleware, and calls Next.js API routes that proxy Google Places, OMDb and arbitrary web pages.", 960, 600, a + n);
}

// 2. Data model
use("recipes");
{
  let a = "";
  let n = "";
  const entity = (x: number, y: number, w: number, name: string, rows: [string, string, boolean?][]) => {
    const h = 28 + rows.length * 20 + 8;
    let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${C.paper}" stroke="${C.ink}" stroke-width="1"/>`;
    out += `<path d="M${x} ${y + 28} H${x + w}" stroke="${C.rule}" stroke-width="1"/>`;
    out += txt(x + 12, y + 19, name, { weight: 600, size: 13 });
    rows.forEach(([col, type, focal], i) => {
      const ry = y + 28 + 4 + i * 20;
      if (focal) out += `<rect x="${x + 4}" y="${ry}" width="${w - 8}" height="20" rx="3" fill="${T}"/>`;
      out += txt(x + 12, ry + 14, col, { font: "mono", size: 10, fill: focal ? A : C.ink });
      out += txt(x + w - 12, ry + 14, type, { font: "mono", fill: focal ? A : C.muted, anchor: "end" });
    });
    return out;
  };
  a += arrow("M248 106 H376", { head: false });
  a += arrow("M552 126 H616 V106 H680", { head: false });
  a += arrow("M552 362 H616 V382 H680", { head: false, accent: true });
  n += txt(256, 98, "1", { font: "mono", fill: C.muted });
  n += txt(360, 98, "N", { font: "mono", fill: C.muted });
  n += txt(560, 118, "N", { font: "mono", fill: C.muted });
  n += txt(664, 98, "1", { font: "mono", fill: C.muted });
  n += txt(560, 354, "1", { font: "mono", fill: A });
  n += txt(664, 374, "N", { font: "mono", fill: A });
  n += txt(40, 52, "SHARES + LOCAL", { font: "mono", fill: C.muted, ls: 1.6 });
  n += txt(40, 308, "RECIPES", { font: "mono", fill: C.muted, ls: 1.6 });
  n += txt(376, 308, "GOLF", { font: "mono", fill: C.muted, ls: 1.6 });
  n += entity(40, 64, 208, "url_items", [["id", "uuid PK"], ["list_type", "local | shared"], ["title", "text"], ["url", "text"], ["place_id", "text"]]);
  n += entity(376, 64, 176, "item_tags", [["item_id", "uuid FK"], ["tag_id", "uuid FK"]]);
  n += entity(680, 64, 208, "tags", [["id", "uuid PK"], ["name", "text"], ["list_type", "local | shared"]]);
  n += entity(40, 320, 208, "recipes", [["id", "uuid PK"], ["status", "to_try | tried"], ["rating", "up | down"], ["tried_at", "timestamptz"], ["tags", "text[]", true]]);
  n += entity(376, 320, 176, "courses", [["id", "uuid PK"], ["place_id", "text"], ["name", "text"], ["wants_play", "bool"]]);
  n += entity(680, 320, 208, "rounds", [["id", "uuid PK"], ["course_id", "uuid FK"], ["played_on", "date"], ["score", "int"], ["rating", "up | down"]]);
  n += callout(40, 492, ["Recipes skip the join table: eight fixed", "tags fit in a text[] column (ADR 0001)."]);
  n += callout(888, 492, ["Played is not a column.", "It is rounds.length > 0."], "end");
  page("data-model", "recipes", "Data model · Side by Side", "Two ways to tag, one way to play", "Shares and Local items use url_items joined to tags through item_tags; recipes keep their tags in a text[] column instead; courses have many rounds, and Played is derived from them.", 960, 560, a + n);
}

// 3. Recipe stage
use("recipes");
{
  let a = "";
  let n = "";
  a += arrow("M96 180 H160");
  a += arrow("M368 180 H592", { accent: true });
  a += arrow("M224 148 V108 H304 V148");
  a += arrow("M656 148 V108 H736 V148");
  a += arrow("M264 212 V284 H468");
  a += arrow("M696 212 V284 H492");
  n += label(480, 180, "markTried(up | down)", true);
  n += label(264, 108, "edit title, ingredients, notes");
  n += label(696, 108, "edit content; stage is locked");
  n += label(372, 284, "delete");
  n += label(592, 284, "delete");
  n += `<circle cx="88" cy="180" r="8" fill="${C.ink}"/>`;
  n += `<circle cx="480" cy="284" r="12" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.2"/><circle cx="480" cy="284" r="6" fill="${C.ink}"/>`;
  n += box(160, 148, 208, 64, "To Try", "status = 'to_try'");
  n += box(592, 148, 208, 64, "Tried", "rating + tried_at stamped", "focal");
  n += callout(160, 352, ["No arrow back. A check constraint, recipes_stage_consistency,", "keeps status, rating and tried_at in step."]);
  page("recipe-stage", "recipes", "State machine · Side by Side", "A recipe only moves one way", "A recipe starts in To Try, can be edited there, and moves once to Tried when markTried records an up or down rating and stamps tried_at; Tried recipes can be edited but never return to To Try; either stage can be deleted.", 960, 400, a + n);
}

// 4. Add a course
use("golf");
{
  let a = "";
  let n = "";
  const xs = [96, 288, 480, 672, 864];
  for (const x of xs) a += `<path d="M${x} 96 V600" stroke="${C.rule}" stroke-width="1" stroke-dasharray="2 4" fill="none"/>`;
  const msgs: [number, number, string, boolean?, boolean?][] = [
    [0, 1, "types “pebble beach”"],
    [1, 2, "?query=…+golf course", true],
    [2, 3, "Text Search"],
    [3, 2, "places", false, true],
    [2, 1, "candidates", false, true],
    [0, 1, "picks one"],
    [1, 2, "?placeId=…"],
    [2, 3, "Place Details"],
    [3, 2, "address · phone · photo", false, true],
    [2, 1, "details", false, true],
    [1, 4, "insert into courses", true],
    [4, 1, "Course row", false, true],
  ];
  msgs.forEach(([f, t, s, accent, ret], i) => {
    const y = 136 + i * 40;
    const x1 = xs[f] ?? 0;
    const x2 = xs[t] ?? 0;
    a += arrow(`M${x1} ${y} H${x2 + (t > f ? -4 : 4)}`, { accent, dashed: ret });
    n += label((x1 + x2) / 2, y - 10, s, accent);
  });
  n += box(16, 48, 160, 48, "You", "on your phone");
  n += box(208, 48, 160, 48, "Add course sheet", "AddCourseModal");
  n += box(400, 48, 160, 48, "/api/places", "50 req/min per IP");
  n += box(592, 48, 160, 48, "Google Places", "external", "external");
  n += box(784, 48, 160, 48, "Supabase", "courses table");
  n += callout(96, 636, ["golfSearchQuery adds “golf course” unless you already said golf, links or cc.", "One Google place can hold several Courses, so place_id is not unique."]);
  page("add-a-course", "golf", "Sequence · Side by Side", "Adding a course from Google", "You type a course name; the add course sheet asks /api/places, which appends 'golf course' and calls Google Places Text Search, then fetches Place Details for the one you pick, and the sheet inserts the course into Supabase.", 960, 680, a + n);
}

// 5. Want to Play vs Played
use("golf");
{
  let n = "";
  n += `<circle cx="384" cy="272" r="176" fill="none" stroke="${C.ink}" stroke-width="1.2"/>`;
  n += `<circle cx="576" cy="272" r="176" fill="none" stroke="${C.ink}" stroke-width="1.2"/>`;
  n += `<path d="M480 124.5 A176 176 0 0 1 480 419.5 A176 176 0 0 1 480 124.5 Z" fill="${T}" stroke="${A}" stroke-width="1.4"/>`;
  n += txt(300, 72, "WANT TO PLAY", { font: "mono", size: 10, fill: C.ink, anchor: "middle", ls: 1.6 });
  n += txt(300, 88, "a flag you set", { font: "mono", fill: C.muted, anchor: "middle" });
  n += txt(660, 72, "PLAYED", { font: "mono", size: 10, fill: C.ink, anchor: "middle", ls: 1.6 });
  n += txt(660, 88, "derived: one round or more", { font: "mono", fill: C.muted, anchor: "middle" });
  n += txt(312, 268, "The wish list", { weight: 600, size: 14, anchor: "middle" });
  n += txt(312, 286, "not played yet", { font: "mono", fill: C.muted, anchor: "middle" });
  n += txt(480, 268, "Going back", { weight: 600, size: 14, anchor: "middle", fill: A });
  n += txt(480, 286, "played, still wanted", { font: "mono", fill: A, anchor: "middle" });
  n += txt(648, 268, "Done with it", { weight: 600, size: 14, anchor: "middle" });
  n += txt(648, 286, "played, not again", { font: "mono", fill: C.muted, anchor: "middle" });
  n += txt(40, 488, "Outside both: not played, not wanted. Still a valid course.", { font: "mono", fill: C.muted });
  n += callout(920, 488, ["The golf tabs overlap on purpose."], "end");
  page("want-vs-played", "golf", "Venn · Side by Side", "Want to Play and Played overlap", "Want to Play is a flag and Played is derived from rounds; they are independent, so a course can be wanted only, played only, both (going back), or neither.", 960, 520, n);
}

// 6. Timeline
use("upcoming");
{
  let a = "";
  let n = "";
  const x0 = 64;
  const perMonth = 832 / 21;
  a += `<path d="M${x0} 200 H896" stroke="${C.ink}" stroke-width="1.2" fill="none"/>`;
  n += txt(x0, 188, "2025", { font: "mono", fill: C.muted });
  n += txt(x0 + perMonth * 10, 188, "2026", { font: "mono", fill: C.muted });
  const events: [number, string, string, number, string, boolean?][] = [
    [0.9, "Mar 2025", "Groceries, shares, local, upcoming", 120, "start"],
    [3.1, "Jun 2025", "Photos move into Storage", 288, "start"],
    [8.1, "Nov 2025", "Movie picker (OMDb)", 120, "start"],
    [10.4, "Jan 2026", "Password reset", 288, "start"],
    [16.1, "Jul 2026", "Recipes + redesign", 120, "start", true],
    [18.1, "Sep 2026", "Golf", 288, "end"],
    [20.5, "Nov 2026", "Launch video", 344, "end"],
  ];
  for (const [m, date, what, y, anchor, focal] of events) {
    const x = Math.round(x0 + m * perMonth);
    const up = y < 200;
    a += `<path d="M${x} 200 V${up ? y + 8 : y - 24}" stroke="${focal ? A : C.rule}" stroke-width="1" fill="none"/>`;
    n += `<circle cx="${x}" cy="200" r="${focal ? 6 : 4}" fill="${focal ? A : C.ink}"/>`;
    n += txt(x, y - 16, date, { font: "mono", fill: focal ? A : C.muted, anchor });
    n += txt(x, y, what, { weight: 600, size: 13, fill: focal ? A : C.ink, anchor });
  }
  n += callout(64, 380, ["145 commits, March 2025 to November 2026."]);
  page("timeline", "upcoming", "Timeline · Side by Side", "Twenty months of Side by Side", "Side by Side began in March 2025 with groceries, shares, local and upcoming, added image storage, a movie picker and password reset, then recipes with a redesign in July 2026, golf in September and a launch video in November 2026.", 960, 400, a + n);
}
