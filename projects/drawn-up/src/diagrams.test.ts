import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DIAGRAMS } from "./diagrams.ts";
import { extractSvg } from "./svg.ts";

const here = new URL(".", import.meta.url);

describe.each(DIAGRAMS)("$slug", ({ slug }) => {
  const html = readFileSync(new URL(`diagrams/${slug}.html`, here), "utf8");
  const svg = extractSvg(html);

  it("keeps the accessibility contract", () => {
    expect(svg).toContain('role="img"');
    expect(svg).toContain(`aria-labelledby="${slug}-title ${slug}-desc"`);
    expect(svg).toMatch(new RegExp(`<title id="${slug}-title">`));
    expect(svg).toMatch(new RegExp(`<desc id="${slug}-desc">`));
  });

  it("holds its readable width", () => {
    const width = svg.match(/viewBox="0 0 (\d+) \d+"/)?.[1];
    expect(html).toContain(`min-width: ${width}px`);
  });

  it("has a Mermaid source and a rendered Mermaid SVG", () => {
    expect(existsSync(new URL(`diagrams/${slug}.mmd`, here))).toBe(true);
    expect(existsSync(new URL(`../public/mermaid/${slug}.svg`, here))).toBe(true);
  });
});
