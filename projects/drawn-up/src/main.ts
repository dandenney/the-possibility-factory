import { DIAGRAMS, type Diagram } from "./diagrams.ts";
import { extractSvg, prefixIds } from "./svg.ts";

type View = "designed" | "mermaid" | "both";
const VIEWS: [View, string][] = [
  ["designed", "diagram-design"],
  ["mermaid", "Mermaid"],
  ["both", "Both"],
];

const sources = import.meta.glob<string>("./diagrams/*.html", { query: "?raw", import: "default", eager: true });
const base = import.meta.env.BASE_URL;

function segmented(group: HTMLElement, current: View, onPick: (view: View) => void) {
  group.replaceChildren(
    ...VIEWS.map(([view, text]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.dataset.view = view;
      button.setAttribute("aria-pressed", String(view === current));
      button.addEventListener("click", () => onPick(view));
      return button;
    }),
  );
}

function press(group: Element, view: View) {
  for (const b of group.querySelectorAll<HTMLButtonElement>("button")) b.setAttribute("aria-pressed", String(b.dataset.view === view));
}

function figure(d: Diagram, index: number): HTMLElement {
  const html = sources[`./diagrams/${d.slug}.html`];
  if (!html) throw new Error(`missing diagram ${d.slug}`);
  const svg = prefixIds(extractSvg(html), d.slug);
  const desc = svg.match(/<desc[^>]*>([\s\S]*?)<\/desc>/)?.[1] ?? d.title;

  const section = document.createElement("section");
  section.className = "diagram";
  section.id = d.slug;
  section.dataset.section = d.section;
  section.dataset.view = "designed";
  section.innerHTML = `
    <div class="head">
      <p class="eyebrow">${String(index + 1).padStart(2, "0")} · ${d.type}</p>
      <h2>${d.title}</h2>
      <p class="shows">${d.shows}</p>
      <div class="seg small" role="group" aria-label="Show ${d.title} as"></div>
    </div>
    <div class="panes">
      <figure class="pane designed">
        <figcaption>diagram-design, Side by Side skin</figcaption>
        <div class="scroll">${svg}</div>
      </figure>
      <figure class="pane mermaid">
        <figcaption>Mermaid, default theme</figcaption>
        <div class="scroll"><img src="${base}mermaid/${d.slug}.svg" alt="Mermaid version. ${desc}" loading="lazy" /></div>
        <p class="loses">${d.mermaidLoses}</p>
      </figure>
    </div>
    <p class="files"><a href="${base}diagrams/${d.slug}.html">Standalone HTML</a><a href="${base}diagrams/${d.slug}.mmd">Mermaid source</a></p>`;

  const group = section.querySelector<HTMLElement>(".seg");
  if (group) segmented(group, "designed", (view) => setView(section, view));
  return section;
}

function setView(section: HTMLElement, view: View) {
  section.dataset.view = view;
  const group = section.querySelector(".seg");
  if (group) press(group, view);
}

const list = document.querySelector<HTMLElement>("#diagrams");
const sections = DIAGRAMS.map(figure);
list?.replaceChildren(...sections);

const all = document.querySelector<HTMLElement>('.seg[data-scope="all"]');
if (all) {
  segmented(all, "designed", (view) => {
    press(all, view);
    for (const s of sections) setView(s, view);
  });
}
