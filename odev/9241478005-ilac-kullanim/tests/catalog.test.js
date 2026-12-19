import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOG_PATH = path.resolve(__dirname, "..", "catalog.json");

test("catalog.json mevcut olmalı ve en az 20 klinik klip + 1 FALLBACK_01 içermeli", () => {
  assert.equal(fs.existsSync(CATALOG_PATH), true, "catalog.json bulunamadı");
  const clips = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  assert.equal(Array.isArray(clips), true, "catalog.json bir dizi olmalıdır");

  const fallbackClips = clips.filter((c) => c.clip_id === "FALLBACK_01" && c.is_fallback === true);
  assert.equal(fallbackClips.length, 1, "Tam olarak 1 adet FALLBACK_01 klibi bulunmalıdır");

  const regularClips = clips.filter((c) => !c.is_fallback);
  assert.ok(
    regularClips.length >= 20,
    `En az 20 klinik klip gerekli, bulunan: ${regularClips.length}`
  );
});

test("catalog.json her klip 10-60 sn aralığında, tekil clip_id ve orijinal YouTube URL ile tanımlı olmalı", () => {
  const clips = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const seenIds = new Set();

  for (const clip of clips) {
    assert.ok(typeof clip.clip_id === "string" && /^[A-Z0-9_]+$/.test(clip.clip_id), `Geçersiz clip_id: ${clip.clip_id}`);
    assert.equal(seenIds.has(clip.clip_id), false, `Tekrarlanan clip_id: ${clip.clip_id}`);
    seenIds.add(clip.clip_id);

    assert.ok(typeof clip.source_url === "string" && clip.source_url.startsWith("https://www.youtube.com/watch?v="), `Geçersiz source_url: ${clip.clip_id}`);
    assert.ok(typeof clip.youtube_id === "string" && /^[A-Za-z0-9_-]{11}$/.test(clip.youtube_id), `Geçersiz youtube_id: ${clip.clip_id}`);
    assert.ok(clip.source_url.includes(clip.youtube_id), `source_url ve youtube_id uyuşmuyor: ${clip.clip_id}`);

    assert.equal(Number.isInteger(clip.start_s) && clip.start_s >= 0, true, `Geçersiz start_s: ${clip.clip_id}`);
    assert.equal(Number.isInteger(clip.end_s) && clip.end_s > clip.start_s, true, `Geçersiz end_s: ${clip.clip_id}`);

    const duration = clip.end_s - clip.start_s;
    assert.ok(
      duration >= 10 && duration <= 60,
      `Klip süresi 10-60 sn arasında olmalıdır (${clip.clip_id}: ${duration} sn)`
    );

    assert.ok(typeof clip.title === "string" && clip.title.trim().length >= 5, `Eksik title: ${clip.clip_id}`);
    assert.ok(typeof clip.channel === "string" && clip.channel.trim().length >= 3, `Eksik channel: ${clip.clip_id}`);
    assert.ok(typeof clip.category === "string" && clip.category.trim().length >= 2, `Eksik category: ${clip.clip_id}`);
    assert.ok(typeof clip.transcript === "string" && clip.transcript.trim().length >= 20, `Eksik transcript: ${clip.clip_id}`);
    assert.ok(Array.isArray(clip.tags) && clip.tags.length >= 3, `En az 3 etiket gerekli: ${clip.clip_id}`);
  }
});
