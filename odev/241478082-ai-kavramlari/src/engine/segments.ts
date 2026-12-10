import type { TranscriptSegment } from "../types";

/** `t` anında konuşulan segmentin indeksi; henüz hiçbiri başlamadıysa -1. Segmentler zamana göre sıralıdır. */
export function activeSegmentIndex(segments: readonly TranscriptSegment[], t: number): number {
  let idx = -1;
  for (let i = 0; i < segments.length; i++) {
    if (segments[i].t <= t) idx = i;
    else break;
  }
  return idx;
}
