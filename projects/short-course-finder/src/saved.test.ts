import { describe, expect, it } from "vitest";
import { loadSaved, saveSaved, toggleSavedStatus } from "./saved.ts";

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
}

describe("saved courseId list", () => {
  it("toggles want/played status and removes when clicked again", () => {
    let map = toggleSavedStatus({}, "41793", "want", 100);
    expect(map["41793"]).toEqual({ status: "want", updatedAt: 100 });

    map = toggleSavedStatus(map, "41793", "played", 200);
    expect(map["41793"]).toEqual({ status: "played", updatedAt: 200 });

    map = toggleSavedStatus(map, "41793", "played", 300);
    expect(map["41793"]).toBeUndefined();
  });

  it("round-trips only courseId + status through storage", () => {
    const s = memoryStorage();
    const saved = toggleSavedStatus({}, "44207", "want", 123);
    saveSaved(saved, s);
    expect(loadSaved(s)).toEqual({ "44207": { status: "want", updatedAt: 123 } });
  });
});
