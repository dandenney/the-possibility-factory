import { describe, expect, it } from "vitest";
import { extractSvg, prefixIds } from "./svg.ts";

describe("extractSvg", () => {
  it("returns the svg element", () => {
    expect(extractSvg('<p>x</p><svg viewBox="0 0 1 1"><rect/></svg><p>y</p>')).toBe('<svg viewBox="0 0 1 1"><rect/></svg>');
  });
  it("throws without an svg", () => {
    expect(() => extractSvg("<p>none</p>")).toThrow();
  });
});

describe("prefixIds", () => {
  const svg = '<svg aria-labelledby="a-title"><title id="a-title">t</title><marker id="arrow"/><path marker-end="url(#arrow)"/><marker id="arrow-accent"/><path marker-end="url(#arrow-accent)"/></svg>';
  const out = prefixIds(svg, "a");
  it("prefixes marker ids and their references", () => {
    expect(out).toContain('id="a-arrow"');
    expect(out).toContain("url(#a-arrow)");
    expect(out).toContain('id="a-arrow-accent"');
    expect(out).toContain("url(#a-arrow-accent)");
  });
  it("leaves already-prefixed ids alone so aria-labelledby still resolves", () => {
    expect(out).toContain('id="a-title"');
    expect(out).toContain('aria-labelledby="a-title"');
  });
});
