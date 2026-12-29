export type CourseCategory = "par3" | "executive" | "likely-short" | "regulation" | "unverified";

export interface HoleSummary {
  number: number;
  par: number | null;
  yards: number | null;
}

export interface FoundCourse {
  id: string;
  name: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  distanceMiles: number;
  access: string | null;
  holeGeometryAvailable: boolean;
  category: CourseCategory;
  holesCount: number | null;
  totalPar: number | null;
  avgPar: number | null;
  totalYards: number | null;
  minYards: number | null;
  maxYards: number | null;
  par3Count: number;
  par4Count: number;
  par5Count: number;
  holes: HoleSummary[];
  grassyUrl: string;
  source: "golfkit" | "sample";
}

export interface SearchCenter {
  latitude: number;
  longitude: number;
  label: string;
}

export interface ScanResponse {
  center: SearchCenter;
  radiusMiles: number;
  courses: FoundCourse[];
  scannedCount: number;
  holesCheckedCount: number;
  costMicros: number;
  source: "golfkit" | "sample";
}

export type SavedStatus = "want" | "played";

export interface SavedEntry {
  status: SavedStatus;
  updatedAt: number;
}
