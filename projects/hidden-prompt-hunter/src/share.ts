import {
  combineScore,
  tierFor,
  type ChannelId,
  type Finding,
  type PatternId,
  type ScanReport,
} from "./detect.ts";

export interface SharedPayload {
  u?: string;
  s?: number;
  f?: Array<{
    channel: ChannelId;
    patterns: PatternId[];
    points: number;
    snippet: string;
    context: string;
  }>;
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64Utf8(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeReportLink(report: ScanReport, baseUrl: string): string {
  const url = new URL(baseUrl);
  url.search = "";
  const payload: SharedPayload = {
    u: report.sourceLabel,
    s: report.score,
    f: report.findings.slice(0, 20).map((f) => ({
      channel: f.channel,
      patterns: f.patterns,
      points: f.points,
      snippet: f.snippet.slice(0, 180),
      context: f.context,
    })),
  };
  url.hash = `r=${encodeURIComponent(toBase64Utf8(JSON.stringify(payload)))}`;
  return url.toString();
}

export function decodeReportHash(hash: string): ScanReport | null {
  const match = /^#?r=([^&]+)/.exec(hash.trim());
  if (!match?.[1]) return null;
  try {
    const raw = fromBase64Utf8(decodeURIComponent(match[1]));
    const parsed = JSON.parse(raw) as SharedPayload;
    const rawFindings = Array.isArray(parsed.f) ? parsed.f : [];
    const findings: Finding[] = rawFindings.map((f, idx) => ({
      id: `shared-${idx + 1}`,
      channel: f.channel,
      patterns: Array.isArray(f.patterns) ? f.patterns : [],
      points: typeof f.points === "number" ? f.points : 15,
      snippet: typeof f.snippet === "string" ? f.snippet : "",
      context: typeof f.context === "string" ? f.context : "",
      start: 0,
      end: 0,
      line: 0,
    }));
    const score =
      typeof parsed.s === "number" && Number.isFinite(parsed.s)
        ? Math.max(0, Math.min(100, Math.round(parsed.s)))
        : combineScore(findings);
    const channelCounts: Partial<Record<ChannelId, number>> = {};
    const patternCounts: Partial<Record<PatternId, number>> = {};
    for (const f of findings) {
      channelCounts[f.channel] = (channelCounts[f.channel] ?? 0) + 1;
      for (const p of f.patterns) patternCounts[p] = (patternCounts[p] ?? 0) + 1;
    }
    return {
      score,
      tier: tierFor(score),
      findings,
      channelCounts,
      patternCounts,
      charCount: 0,
      lineCount: 0,
      sourceLabel: typeof parsed.u === "string" ? parsed.u : undefined,
    };
  } catch {
    return null;
  }
}
