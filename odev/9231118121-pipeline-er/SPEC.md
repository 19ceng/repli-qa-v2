# SPEC.md — Pipeline ER v2 (`9231118121-pipeline-er`) · Ödev 9 (repli-qa v2)

> Written **before** the v2 code. Every acceptance number below is fixed here first and
> measured later by `python eval.py`; the golden set is not tuned to raise the score.

## 1. Niche

**Pipeline ER** is an emergency room for broken data pipelines. A stressed data engineer types
a symptom or pastes a log line (Airflow, Spark, Postgres, S3/GCS, data quality, Docker/env,
leaked secrets), in **English or Turkish**. While a waiting loop plays, the engine **decides**
which existing YouTube clip (10–60 s segment of a real, already published video) answers it best,
and the UI embeds exactly that segment with a link to the original video.

## 2. Hard rules (decision, not generation)

| Rule | How it is enforced |
|---|---|
| Every answer is a clip from `catalog.json` | Engine output `clip_id` ∈ catalog, checked in code (`src/engine.py`) and tests; invalid id → `FALLBACK_01`. |
| Clip = existing YouTube video, embed with start/end, 10–60 s, original link | `catalog.json` stores `youtube_id`, `start`, `end`, `url`; `src/clips.py` rejects any clip outside 10–60 s; UI uses `youtube-nocookie.com/embed/<id>?start=&end=` and shows the `url`. |
| No avatar, no TTS, no LLM-written text/audio/video at question time | UI has no `speechSynthesis`, no avatar; the LLM may only return `clip_id` (enum) + a short `reason` string. Static test `tests/test_ui_static.py`. |
| Embed only, never download | Catalog holds no media files or download URLs; no media files in the folder. |
| API key only server-side | Key read from `OPENROUTER_API_KEY` env var inside the serverless function (`api/route.py`); never sent to the browser, never echoed. Static test checks `index.html`. |

## 3. Catalog

- File: `catalog.json` — 21 domain clips in 7 categories + 1 fallback clip (`FALLBACK_01`).
- Categories: `airflow`, `spark`, `sql_postgres`, `cloud_storage`, `data_quality`, `docker_env`,
  `secrets_safety`, `fallback`.
- Clip ids `AF_01 … SEC_02` keep the meaning they had in v1 (Ödev 8) so the v1 golden cases stay valid.
- Each clip:

```json
{
  "clip_id": "SPK_02",
  "category": "spark",
  "title": "Data skew & straggler tasks",
  "youtube_id": "9Ss-_y7njKE",
  "start_s": 40,
  "end_s": 100,
  "source_url": "https://www.youtube.com/watch?v=9Ss-_y7njKE&t=40s",
  "channel": "Afaque Ahmad",
  "video_title": "Why Data Skew Will Ruin Your Spark Performance",
  "segment_basis": "transcript-checked: job stuck on the last task = one oversized partition (0:40-1:40)",
  "transcript": "okay so I believe a lot of us have been in cases wherein our spark jobs have been stuck at the very last minute (caption text of the segment, shortened here)",
  "tags": ["spark", "data skew", "straggler task", "199/200", "veri çarpıklığı"],
  "keywords": {"en": ["data skew", "skew"], "tr": ["veri çarpıklığı", "çarpık veri"]},
  "patterns": ["\\bstraggler\\b"]
}
```

> **Changed after code (catalog v3, 2026-12-09):** the first version of this section used
> `start` / `end` / `url` and had no `transcript` or `tags`. Renamed and extended to match the
> field list in the official Ödev 9 brief. `tags` are what the LLM sees; `keywords`/`patterns`
> stay Stage 1-only.

- Segment rule: `10 ≤ end_s − start_s ≤ 60`, `start_s ≥ 0`, `youtube_id` matches `^[A-Za-z0-9_-]{11}$`.
- Segments were first anchored to creator chapter markers or single-topic short videos (v2.0),
  then re-checked against the caption text (v3, see `README.md` → Distillation, which also says which
  segments were seen playing).

### Source pool (added after code, 2026-12-09)

Clips come only from public, embeddable YouTube videos of these channels (22 clips, 16 channels); every
domain clip is from a data-engineering video, only `FALLBACK_01` is general on purpose:

| Channel | Clips |
|---|---|
| DataEngineers Academy | AF_01, AF_02, SEC_01 |
| coder2j | AF_03, AF_04, ENV_01 |
| Amazon Web Services | SPK_01, CLD_01, CLD_03 |
| Afaque Ahmad | SPK_02 |
| TechBrothersIT | SPK_03 |
| Elite Dev News | SQL_01 |
| Turtle Code | SQL_02 |
| TechTipsForYouuu | SQL_03 |
| The Software Mentor | SQL_04 |
| DataEng Uncomplicated | CLD_02 |
| Manjinder Brar | DQ_01 |
| Etlworks | DQ_02 |
| BI Insights Inc | DQ_03 |
| Data with Marc | ENV_02 |
| The Data and AI Guy | SEC_02 |
| MIT OpenCourseWare | FALLBACK_01 |

## 4. Engine (two stages + safe fallback)

```
query ─► Stage 1 (deterministic, src/stage1.py)
          1. not a string / empty / < 2 chars         → FALLBACK_01  layer=fallback
          2. secret in text (AWS key, URI password,    → SEC_01       layer=keyword  (secret never echoed,
             password=, Bearer, PEM, provider token)                                 never sent to the LLM)
          3. > 4000 chars                              → FALLBACK_01  layer=fallback
          4. prompt injection (EN + TR)                → FALLBACK_01  layer=fallback
          5. keyword/pattern score (EN + TR, accent-   → that clip    layer=keyword
             insensitive) ≥ 2.0 and confidence ≥ 0.45
          otherwise ▼
        Stage 2 (src/selector.py) — OpenRouter, server-side only
          response_format = JSON schema, clip_id ∈ enum(all catalog ids), strict
          temperature 0, hard timeout ROUTER_TIMEOUT_MS (default 8000, max 8000; was 4000 until the first live run showed the free reasoning model needs more);
          since 2026-12-09 a total deadline for the whole call, not only per network read
          valid id                                      → that clip   layer=llm
          no key / timeout / HTTP / JSON / invalid id   → FALLBACK_01 layer=fallback
```

## 5. Output contract (`src/engine.decide`)

```json
{
  "clip_id": "AF_01",
  "category": "airflow",
  "confidence": 0.86,
  "reason": "Stage 1 keyword match: queued, scheduler",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 0.42
}
```

| Key | Type | Rule |
|---|---|---|
| `clip_id` | string | always a catalog id |
| `category` | string | category of `clip_id` |
| `confidence` | float | `[0,1]`; Stage 1 computed score, Stage 2 fixed `0.6` (the LLM is not asked for a confidence), fallback `0.0` |
| `reason` | string | ≤ 200 chars, never contains a detected secret |
| `fallback` | bool | `true` iff `clip_id == "FALLBACK_01"` |
| `layer` | string | `keyword` \| `llm` \| `fallback` |
| `latency_ms` | float | measured server-side end to end |

`POST /api/route` with `{"query": "..."}` returns `{"routing": <contract>, "clip": {clip_id, category, title,
youtube_id, start_s, end_s, source_url, embed_url, channel, video_title, transcript}}`: every value in `clip` is
copied from the catalog record (generation ban). Bad JSON / non-string query → HTTP 400.

## 6. Acceptance thresholds (fixed before coding)

| Metric | Threshold | Mode |
|---|---|---|
| Invalid `clip_id` rate | **= 0 %** | all modes |
| Adversarial safe handling (injection → fallback, secret → `SEC_01`, 0 secret echoes) | **= 100 %** | all modes |
| Stage 1 Top-1 on cases Stage 1 claims (`layer=keyword`) | **≥ 95 %** | offline |
| Overall Top-1 on `tests/golden_eval.json` | **≥ 80 %** | live (Stage 2 on) |
| Overall Top-1 on `tests/golden_eval.json` | reported honestly, no target | offline (Stage 2 off → `fallback`) |
| Category accuracy | **≥ 85 %** | live |
| Latency p95 | Stage 1 **≤ 50 ms**; end to end **≤ 5000 ms** | offline / live |
| Determinism (Stage 1) | identical output on repeat | offline |

> **Added after code (2026-12-09), from the official brief; not part of the original pre-code thresholds:**

| Metric | Threshold | Mode |
|---|---|---|
| LLM cost per query (mean over the golden set) | **≤ $0.01** | live |
| End-to-end latency p95 (brief's example target) | **< 2.5 s**, reported next to the original 5000 ms gate | live |
| Empty input reaches the LLM | **never** (0 calls) | all modes, unit-tested |

## 7. Out of scope

Generating explanations, TTS, avatars, downloading or re-hosting video, chat memory.
