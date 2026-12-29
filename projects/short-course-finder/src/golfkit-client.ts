import type { ScanResponse } from "./types.ts";

export async function checkLiveHealth(): Promise<boolean> {
  try {
    const res = await fetch("/api/golfkit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "health" }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export async function scanArea(params: {
  query?: string;
  latitude?: number;
  longitude?: number;
  label?: string;
  radiusMiles: number;
}): Promise<ScanResponse> {
  const res = await fetch("/api/golfkit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "scan", ...params }),
  });
  const data = (await res.json().catch(() => null)) as (ScanResponse & { error?: string }) | null;
  if (!res.ok || !data) {
    throw new Error(data?.error ?? `Search failed (HTTP ${res.status})`);
  }
  return data;
}
