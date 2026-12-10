import data from "../../catalog.json";
import type { Clip } from "./types";

export const CLIPS: Clip[] = data.clips as Clip[];
export const FALLBACK_ID = "FALLBACK";
const IDS = new Set(CLIPS.map((c) => c.clip_id));
export const isCatalogId = (id: unknown): id is string => typeof id === "string" && IDS.has(id);
/** Seçilebilir (yedek olmayan) klipler. */
export const SELECTABLE: Clip[] = CLIPS.filter((c) => c.role !== "fallback");
export const getClip = (id: string): Clip | undefined => CLIPS.find((c) => c.clip_id === id);
