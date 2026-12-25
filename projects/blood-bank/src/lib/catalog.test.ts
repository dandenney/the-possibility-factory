import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIES, STATUSES, formatShortDate, groupByCategory, sortEntries } from "./catalog.ts";

const ENTRIES_DIR = path.resolve(import.meta.dirname, "../content/entries");

interface RawEntry {
  slug: string;
  frontmatter: Record<string, string | string[]>;
}

function parseSimpleFrontmatter(raw: string): Record<string, string | string[]> {
  const match = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!match) throw new Error("Missing YAML frontmatter block");
  const lines = match[1].split("\n");
  const out: Record<string, string | string[]> = {};
  let currentArrayKey: string | null = null;

  for (const line of lines) {
    if (currentArrayKey && /^\s+-\s+/.test(line)) {
      const value = line.replace(/^\s+-\s+/, "").trim().replace(/^"(.*)"$/, "$1");
      (out[currentArrayKey] as string[]).push(value);
      continue;
    }
    currentArrayKey = null;
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, rawVal] = kv;
    const trimmed = rawVal.trim();
    if (trimmed === "") {
      out[key] = [];
      currentArrayKey = key;
    } else {
      out[key] = trimmed.replace(/^"(.*)"$/, "$1");
    }
  }
  return out;
}

function loadEntries(): RawEntry[] {
  const files = fs.readdirSync(ENTRIES_DIR).filter((f) => f.endsWith(".md")).sort();
  return files.map((file) => ({
    slug: file.replace(/\.md$/, ""),
    frontmatter: parseSimpleFrontmatter(fs.readFileSync(path.join(ENTRIES_DIR, file), "utf8")),
  }));
}

describe("Blood Bank entries on disk", () => {
  const entries = loadEntries();

  it("contains at least 10 curated entries", () => {
    expect(entries.length).toBeGreaterThanOrEqual(10);
  });

  it("validates required fields, enums, URLs, and uniqueness", () => {
    const specimens = new Set<string>();

    for (const { slug, frontmatter: fm } of entries) {
      expect(typeof fm.title, `${slug}: title`).toBe("string");
      expect(String(fm.specimen), `${slug}: specimen`).toMatch(/^BB-\d{3}$/);
      expect(specimens.has(String(fm.specimen)), `${slug}: duplicate specimen ${fm.specimen}`).toBe(false);
      specimens.add(String(fm.specimen));

      expect(CATEGORIES, `${slug}: category`).toContain(fm.category);
      expect(STATUSES, `${slug}: status`).toContain(fm.status);
      expect(String(fm.addedAt), `${slug}: addedAt`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(String(fm.demonstrates).length, `${slug}: demonstrates`).toBeGreaterThanOrEqual(20);
      expect(Array.isArray(fm.tags) && fm.tags.length > 0, `${slug}: tags`).toBe(true);

      for (const urlField of ["creatorUrl", "repo", "demo", "xPost", "media"]) {
        if (fm[urlField]) {
          expect(() => new URL(String(fm[urlField])), `${slug}: valid ${urlField}`).not.toThrow();
        }
      }
    }
  });
});

describe("catalog sorting and grouping", () => {
  const sample = [
    { title: "Zeta", specimen: "BB-003", featured: false, addedAt: "2026-12-25", category: "Ports & CLIs" as const },
    { title: "Alpha", specimen: "BB-001", featured: true, addedAt: "2026-12-22", category: "Desktop Apps" as const },
    { title: "Beta", specimen: "BB-002", featured: true, addedAt: "2026-12-24", category: "Desktop Apps" as const },
  ];

  it("ranks featured first, then newest date", () => {
    expect(sortEntries(sample, "featured").map((x) => x.title)).toEqual(["Beta", "Alpha", "Zeta"]);
  });

  it("ranks newest by date descending", () => {
    expect(sortEntries(sample, "newest").map((x) => x.title)).toEqual(["Zeta", "Beta", "Alpha"]);
  });

  it("groups by canonical category order", () => {
    const grouped = groupByCategory(sortEntries(sample, "category"));
    expect(Array.from(grouped.keys())).toEqual(["Desktop Apps", "Ports & CLIs"]);
    expect(grouped.get("Desktop Apps")?.map((x) => x.title)).toEqual(["Alpha", "Beta"]);
  });

  it("formats short dates cleanly in UTC", () => {
    expect(formatShortDate("2026-12-25")).toBe("Dec 25");
  });
});
