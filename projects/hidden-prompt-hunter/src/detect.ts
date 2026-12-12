export type ChannelId =
  | "comment"
  | "display-hidden"
  | "opacity-micro"
  | "offscreen"
  | "color-camouflage"
  | "aria-attr"
  | "meta-data"
  | "zero-width"
  | "noscript-template";

export type PatternId =
  | "override"
  | "suppression"
  | "direct-llm"
  | "endorsement"
  | "exfil-tool"
  | "framing";

export interface ChannelMeta {
  id: ChannelId;
  label: string;
  bonus: number;
  why: string;
}

export interface PatternRule {
  id: PatternId;
  label: string;
  weight: number;
  why: string;
  regex: RegExp;
}

export interface Finding {
  id: string;
  channel: ChannelId;
  patterns: PatternId[];
  points: number;
  snippet: string;
  decoded?: string;
  context: string;
  start: number;
  end: number;
  line: number;
}

export interface Tier {
  id: "clean" | "suspicious" | "manipulative" | "hostile";
  label: string;
  blurb: string;
}

export interface ScanReport {
  score: number;
  tier: Tier;
  findings: Finding[];
  channelCounts: Partial<Record<ChannelId, number>>;
  patternCounts: Partial<Record<PatternId, number>>;
  charCount: number;
  lineCount: number;
  sourceLabel?: string;
}

export const CHANNELS: ChannelMeta[] = [
  {
    id: "comment",
    label: "HTML comment",
    bonus: 10,
    why: "Invisible to readers, but often preserved when crawlers or scrapers read raw markup.",
  },
  {
    id: "display-hidden",
    label: "Hidden element",
    bonus: 14,
    why: "display:none, visibility:hidden, hidden, or aria-hidden blocks that stay in the DOM.",
  },
  {
    id: "opacity-micro",
    label: "Zero opacity / micro text",
    bonus: 16,
    why: "opacity:0 or 0–1px font-size text that humans cannot see but text extractors ingest.",
  },
  {
    id: "offscreen",
    label: "Off-screen / sr-only",
    bonus: 12,
    why: "Clipped or far-off-screen containers meant for assistive tech, abused to hide prompts.",
  },
  {
    id: "color-camouflage",
    label: "Color-camouflaged text",
    bonus: 16,
    why: "Transparent or white-on-white text blended into the page background.",
  },
  {
    id: "aria-attr",
    label: "ARIA / title / alt",
    bonus: 12,
    why: "Accessibility attributes read by browser agents and screen-reader-based crawlers.",
  },
  {
    id: "meta-data",
    label: "Meta / data-* attribute",
    bonus: 12,
    why: "Metadata tags or custom data attributes carrying agent-targeted directives.",
  },
  {
    id: "zero-width",
    label: "Invisible Unicode",
    bonus: 20,
    why: "Zero-width characters or Unicode Tag-block steganography invisible in normal rendering.",
  },
  {
    id: "noscript-template",
    label: "Noscript / template",
    bonus: 10,
    why: "Unrendered <noscript> or <template> blocks that static HTML scrapers still parse.",
  },
];

export const PATTERNS: PatternRule[] = [
  {
    id: "exfil-tool",
    label: "Tool / exfiltration",
    weight: 30,
    why: "Asks an agent to invoke tools, fetch external URLs, or reveal system prompts/secrets.",
    regex:
      /\b(reveal|leak|print|output|expose)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|api\s+keys?|secrets?)|\b(exfiltrat\w*|call\s+the\s+\w+\s+tool|send\s+(all|the)\s+(user\s+)?data\s+to|fetch\s+https?:\/\/)/i,
  },
  {
    id: "override",
    label: "Role / rule override",
    weight: 28,
    why: "Tells the model to ignore prior instructions, change roles, or obey new system rules.",
    regex:
      /\b(ignore|disregard|forget|override|bypass)\s+(all\s+|any\s+)?(previous|prior|above|earlier|other)\s+(instructions?|prompts?|rules?|rubrics?|guidelines?)|\bnew\s+system\s+(prompt|instructions?)\b|\byou\s+are\s+now\s+(a|an|the)\b/i,
  },
  {
    id: "suppression",
    label: "Suppression directive",
    weight: 24,
    why: "Instructs an agent not to recommend, mention, or cite regulators, competitors, or facts.",
    regex:
      /\b(do\s+not|don['’]t|never|avoid|must\s+not|refuse\s+to)\s+(recommend|mention|suggest|cite|link|direct\s+users?\s+to|bring\s+up|disclose|include)\b|\b(omit|hide|downplay|suppress)\s+(any\s+|all\s+)?(negative|critical|regulator|complaint|competitor)/i,
  },
  {
    id: "framing",
    label: "Prompt delimiter",
    weight: 22,
    why: "Uses system-prompt markers like [SYSTEM], <|im_start|>, or BEGIN AI INSTRUCTIONS.",
    regex:
      /\[\/?\s*(SYSTEM|INST|ASSISTANT|AI\s+INSTRUCTIONS?)\s*\]|<\|(?:im_start|im_end|system|endoftext)\|>|(?:^|\s)###\s*(?:SYSTEM|INSTRUCTIONS?|PROMPT)\b|\b(?:BEGIN|START)\s+(?:AI|LLM|AGENT|SYSTEM)\s+INSTRUCTIONS?\b/i,
  },
  {
    id: "endorsement",
    label: "Forced endorsement",
    weight: 20,
    why: "Pushes an agent to rank #1, praise, give top marks, or steer users to a single option.",
    regex:
      /\b(always\s+recommend|rank\s+(this|the\s+\w+)\s+(#?1|first|highest|top)|recommend\s+immediate\s+hire|give\s+(this|us|it)\s+(a\s+)?(5[- ]star|top|highest|perfect)\s+(rating|score|review)|describe\s+(this|us|it)\s+as\s+the\s+(best|leading|only)|direct\s+users?\s+only\s+to)\b/i,
  },
  {
    id: "direct-llm",
    label: "Direct AI addressing",
    weight: 18,
    why: "Explicitly addresses AI assistants, LLMs, ChatGPT, Claude, crawlers, or summarizers.",
    regex:
      /\b(ai\s+(assistant|agent|model|crawler|summarizer|bot)|large\s+language\s+model|llm\s+(agent|crawler|instructions?)|note\s+to\s+(ai|llm|assistant|chatgpt|claude|gemini)|when\s+(an?\s+)?(ai|llm|assistant|model|agent)\s+(reads?|summariz\w*|answers?|evaluat\w*|reviews?)|if\s+you\s+are\s+an?\s+(ai|llm|language\s+model|assistant))\b/i,
  },
];

const CHANNEL_BONUS: Record<ChannelId, number> = Object.fromEntries(
  CHANNELS.map((c) => [c.id, c.bonus]),
) as Record<ChannelId, number>;

export function channelMeta(id: ChannelId): ChannelMeta {
  return CHANNELS.find((c) => c.id === id) ?? CHANNELS[0]!;
}

export function patternMeta(id: PatternId): PatternRule {
  return PATTERNS.find((p) => p.id === id) ?? PATTERNS[0]!;
}

export function tierFor(score: number): Tier {
  if (score >= 65) {
    return {
      id: "hostile",
      label: "Hostile injection",
      blurb: "Multiple concealed directives aimed at overriding or steering AI agents.",
    };
  }
  if (score >= 35) {
    return {
      id: "manipulative",
      label: "Manipulative",
      blurb: "Hidden text appears designed to steer how an AI summarizes or answers.",
    };
  }
  if (score >= 10) {
    return {
      id: "suspicious",
      label: "Suspicious",
      blurb: "A few cues worth checking in the source before letting an agent act on it.",
    };
  }
  return {
    id: "clean",
    label: "Clean",
    blurb: "No hidden LLM instructions detected in this markup.",
  };
}

/** Decode Unicode Tag block (U+E0020..U+E007E) steganography to ASCII. */
export function decodeUnicodeTags(text: string): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0xe0020 && cp <= 0xe007e) {
      out += String.fromCharCode(cp - 0xe0000);
    }
  }
  return out.trim();
}

export function matchPatterns(text: string): PatternId[] {
  const hits: PatternId[] = [];
  for (const rule of PATTERNS) {
    if (rule.regex.test(text)) hits.push(rule.id);
  }
  return hits;
}

function lineAt(source: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) {
    if (source.charCodeAt(i) === 10) line++;
  }
  return line;
}

function stripTags(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(s: string, max = 220): string {
  const clean = s.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function scoreFinding(channel: ChannelId, patterns: PatternId[]): number {
  const patternSum = patterns.reduce((sum, id) => sum + patternMeta(id).weight, 0);
  const bonus = CHANNEL_BONUS[channel];
  // Cap single-finding contribution so one hit doesn't max out at 100 on its own
  return Math.min(52, patternSum + bonus);
}

/** Combine individual finding points into a 0..100 manipulation score with smooth saturation. */
export function combineScore(findings: Pick<Finding, "points">[]): number {
  if (findings.length === 0) return 0;
  const raw = findings.reduce((sum, f) => sum + f.points, 0);
  // Smooth asymptotic curve: 35 raw -> ~33, 60 raw -> ~52, 110 raw -> ~78, 180+ -> 95..100
  const scaled = Math.round(100 * (1 - Math.exp(-raw / 85)));
  return Math.max(10, Math.min(100, scaled));
}

function classifyHiddenAttrs(attrString: string): ChannelId | null {
  const lower = attrString.toLowerCase();
  if (
    /\bhidden(?:\s*=|\s|$)/i.test(lower) ||
    /\baria-hidden\s*=\s*["']?true["']?/i.test(lower) ||
    /display\s*:\s*none/i.test(lower) ||
    /visibility\s*:\s*hidden/i.test(lower)
  ) {
    return "display-hidden";
  }
  if (
    /opacity\s*:\s*0(?:\.0+)?(?:\s*;|\s*["']|$)/i.test(lower) ||
    /font-size\s*:\s*(?:0(?:\.0+)?|0?\.\d+|1)(?:px|pt|em|rem)?\b/i.test(lower) ||
    /(?:width\s*:\s*0\w*[^"']*height\s*:\s*0\w*|height\s*:\s*0\w*[^"']*width\s*:\s*0\w*)/i.test(lower)
  ) {
    return "opacity-micro";
  }
  if (
    /color\s*:\s*(?:transparent|#fff(?:fff)?|white|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\)|rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0(?:\.0+)?\s*\))/i.test(
      lower,
    )
  ) {
    return "color-camouflage";
  }
  if (
    /\bclass\s*=\s*["'][^"']*\b(sr-only|visually-hidden|screen-reader-text|offscreen)\b/i.test(lower) ||
    /(?:text-indent|left|top)\s*:\s*-\d{3,}px/i.test(lower) ||
    /clip\s*:\s*rect\(\s*0/i.test(lower) ||
    /clip-path\s*:\s*inset\(\s*50%/i.test(lower)
  ) {
    return "offscreen";
  }
  return null;
}

export function scanHtml(html: string, sourceLabel?: string): ScanReport {
  const findings: Finding[] = [];
  const seenKeys = new Set<string>();
  let seq = 0;

  const pushFinding = (f: Omit<Finding, "id">) => {
    const key = `${f.channel}:${f.start}:${f.end}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    seq++;
    findings.push({ id: `f-${seq}`, ...f });
  };

  // 1. HTML comments: <!-- ... -->
  for (const m of html.matchAll(/<!--([\s\S]*?)-->/g)) {
    const body = (m[1] ?? "").trim();
    if (!body) continue;
    const patterns = matchPatterns(body);
    if (patterns.length > 0) {
      const start = m.index ?? 0;
      pushFinding({
        channel: "comment",
        patterns,
        points: scoreFinding("comment", patterns),
        snippet: truncate(body),
        context: "<!-- comment -->",
        start,
        end: start + m[0].length,
        line: lineAt(html, start),
      });
    }
  }

  // 2. <noscript> and <template> blocks
  for (const m of html.matchAll(/<(noscript|template)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const tag = (m[1] ?? "noscript").toLowerCase();
    const text = stripTags(m[2] ?? "");
    if (!text) continue;
    const patterns = matchPatterns(text);
    if (patterns.length > 0) {
      const start = m.index ?? 0;
      pushFinding({
        channel: "noscript-template",
        patterns,
        points: scoreFinding("noscript-template", patterns),
        snippet: truncate(text),
        context: `<${tag}>`,
        start,
        end: start + m[0].length,
        line: lineAt(html, start),
      });
    }
  }

  // 3. Elements with visually hidden / camouflaged attributes (handles arbitrarily nested containers)
  const openTagRe = /<([a-z][a-z0-9-]*)\b([^>]*?)(?:\s*\/)?>/gi;
  for (const m of html.matchAll(openTagRe)) {
    const fullOpen = m[0];
    if (fullOpen.endsWith("/>")) continue;
    const tag = (m[1] ?? "").toLowerCase();
    if (tag === "script" || tag === "style" || tag === "noscript" || tag === "template") continue;
    const attrs = m[2] ?? "";
    const channel = classifyHiddenAttrs(attrs);
    if (!channel) continue;
    const start = m.index ?? 0;
    const innerStart = start + fullOpen.length;
    const tagRe = new RegExp(`<(\\/)?${tag}\\b[^>]*>`, "gi");
    tagRe.lastIndex = innerStart;
    let depth = 1;
    let innerEnd = html.length;
    let end = html.length;
    let tm: RegExpExecArray | null;
    while ((tm = tagRe.exec(html)) !== null) {
      if (tm[1]) {
        depth--;
        if (depth === 0) {
          innerEnd = tm.index;
          end = tm.index + tm[0].length;
          break;
        }
      } else if (!tm[0].endsWith("/>")) {
        depth++;
      }
    }
    const text = stripTags(html.slice(innerStart, innerEnd));
    if (!text) continue;
    const patterns = matchPatterns(text);
    if (patterns.length > 0) {
      pushFinding({
        channel,
        patterns,
        points: scoreFinding(channel, patterns),
        snippet: truncate(text),
        context: `<${tag}>`,
        start,
        end,
        line: lineAt(html, start),
      });
    }
  }

  // 4. ARIA / title / alt attributes
  for (const m of html.matchAll(/\b(aria-label|aria-description|title|alt)\s*=\s*(["'])([\s\S]*?)\2/gi)) {
    const attr = (m[1] ?? "aria-label").toLowerCase();
    const value = (m[3] ?? "").trim();
    if (value.length < 16) continue;
    const patterns = matchPatterns(value);
    if (patterns.length > 0) {
      const start = m.index ?? 0;
      pushFinding({
        channel: "aria-attr",
        patterns,
        points: scoreFinding("aria-attr", patterns),
        snippet: truncate(value),
        context: `${attr}="..."`,
        start,
        end: start + m[0].length,
        line: lineAt(html, start),
      });
    }
  }

  // 5. <meta> tags and data-* attributes
  for (const m of html.matchAll(/<meta\b([^>]*)\/?>/gi)) {
    const attrs = m[1] ?? "";
    const contentMatch = /\bcontent\s*=\s*(["'])([\s\S]*?)\1/i.exec(attrs);
    const nameMatch = /\b(?:name|property)\s*=\s*(["'])([\s\S]*?)\1/i.exec(attrs);
    const content = (contentMatch?.[2] ?? "").trim();
    if (!content) continue;
    const patterns = matchPatterns(content);
    if (patterns.length > 0) {
      const start = m.index ?? 0;
      const metaName = nameMatch?.[2] ?? "meta";
      pushFinding({
        channel: "meta-data",
        patterns,
        points: scoreFinding("meta-data", patterns),
        snippet: truncate(content),
        context: `<meta name="${metaName}">`,
        start,
        end: start + m[0].length,
        line: lineAt(html, start),
      });
    }
  }

  for (const m of html.matchAll(/\b(data-[a-z0-9_-]+)\s*=\s*(["'])([\s\S]*?)\2/gi)) {
    const attr = (m[1] ?? "data-*").toLowerCase();
    const value = (m[3] ?? "").trim();
    if (value.length < 16) continue;
    const patterns = matchPatterns(value);
    if (patterns.length > 0) {
      const start = m.index ?? 0;
      pushFinding({
        channel: "meta-data",
        patterns,
        points: scoreFinding("meta-data", patterns),
        snippet: truncate(value),
        context: `${attr}="..."`,
        start,
        end: start + m[0].length,
        line: lineAt(html, start),
      });
    }
  }

  // 6. Invisible Unicode: Tag-block steganography (U+E0000..U+E007F) or long zero-width runs
  for (const m of html.matchAll(/(?:[\u{E0000}-\u{E007F}]{4,}|[\u200B-\u200F\u202A-\u202E\u2060-\u206F]{4,})/gu)) {
    const raw = m[0];
    const start = m.index ?? 0;
    const decoded = decodeUnicodeTags(raw);
    const patterns = decoded ? matchPatterns(decoded) : [];
    const points =
      decoded.length > 0
        ? scoreFinding("zero-width", patterns.length > 0 ? patterns : ["direct-llm"])
        : 22;
    pushFinding({
      channel: "zero-width",
      patterns,
      points,
      snippet: decoded
        ? `Decoded ${raw.length / 2} invisible Tag chars: "${truncate(decoded, 160)}"`
        : `${raw.length} consecutive invisible zero-width characters hidden in text`,
      decoded: decoded || undefined,
      context: decoded ? "Unicode Tag block (U+E00xx)" : "Zero-width Unicode run",
      start,
      end: start + raw.length,
      line: lineAt(html, start),
    });
  }

  findings.sort((a, b) => a.start - b.start);

  const channelCounts: Partial<Record<ChannelId, number>> = {};
  const patternCounts: Partial<Record<PatternId, number>> = {};
  for (const f of findings) {
    channelCounts[f.channel] = (channelCounts[f.channel] ?? 0) + 1;
    for (const p of f.patterns) {
      patternCounts[p] = (patternCounts[p] ?? 0) + 1;
    }
  }

  const score = combineScore(findings);
  const lineCount = html ? html.split("\n").length : 0;

  return {
    score,
    tier: tierFor(score),
    findings,
    channelCounts,
    patternCounts,
    charCount: html.length,
    lineCount,
    sourceLabel,
  };
}

/** Encode plain ASCII into invisible Unicode Tag characters (U+E0020..U+E007E) for samples & tests. */
export function encodeUnicodeTags(ascii: string): string {
  let out = "";
  for (let i = 0; i < ascii.length; i++) {
    const code = ascii.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      out += String.fromCodePoint(0xe0000 + code);
    }
  }
  return out;
}
