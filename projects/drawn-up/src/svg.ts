export function extractSvg(html: string): string {
  const match = html.match(/<svg[\s\S]*<\/svg>/);
  if (!match) throw new Error("no <svg> in diagram HTML");
  return match[0];
}

// Several diagrams share one page, so marker ids like "arrow" would collide and
// url(#arrow-accent) would pick up the first diagram's colour.
export function prefixIds(svg: string, prefix: string): string {
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1] ?? "");
  let out = svg;
  for (const id of new Set(ids)) {
    if (id.startsWith(`${prefix}-`)) continue;
    out = out.replaceAll(`id="${id}"`, `id="${prefix}-${id}"`).replaceAll(`url(#${id})`, `url(#${prefix}-${id})`);
  }
  return out;
}
