# Pipeline ER v2 · `9231118121-pipeline-er` (Ödev 9 · repli-qa v2)

**Pipeline ER** is an emergency room for broken data pipelines. Type a symptom or paste a log line
(Airflow, Spark, Postgres, S3, data quality, Docker/env, leaked secrets) in **English or Turkish**.
While a waiting loop runs, the engine **decides** which existing YouTube clip answers it and the page
embeds that 10–60 s segment, with a link to the original video. Nothing is generated at question time:
no avatar, no TTS, no LLM-written answer. The LLM may only pick a `clip_id` from the catalog.

- **Live demo:** _TODO: Vercel URL after deployment (see "Deploy")_
- **Demo video (60–90 s):** _TODO: record for v2 (the v1 video showed the old TTS avatar)_
- Contract, thresholds, architecture: [`SPEC.md`](SPEC.md) · Measured results: [`eval_report.md`](eval_report.md)
- Test-file change log (for the PR): [`docs/test-changes.md`](docs/test-changes.md)

## Quick start (3 commands)

```bash
cd odev/9231118121-pipeline-er
python -m pytest -q          # full suite (v1 + v2)
python src/server.py         # http://127.0.0.1:8000  (Stage 2 is off unless OPENROUTER_API_KEY is set)
```

Eval (writes `eval_report.md`, keeps the hand-written notes at the bottom):

```bash
python eval.py --report eval_report.md
```

Stdlib only; tests need `pytest`. On Windows use `python`, elsewhere `python3` may be needed.

## How a question is answered

```
query ─► Stage 1  src/stage1.py   deterministic, no network
           empty / too short ............ FALLBACK_01  layer=fallback
           secret in text ............... SEC_01       layer=keyword   (secret withheld, never sent to the LLM)
           > 4000 chars ................. FALLBACK_01  layer=fallback
           prompt injection (EN + TR) ... FALLBACK_01  layer=fallback
           keyword / regex hit (EN + TR, accent-insensitive) ... clip  layer=keyword
         ─► Stage 2  src/selector.py  OpenRouter, server-side key only
           strict JSON schema: clip_id ∈ enum(all 22 ids) ...... clip  layer=llm
           no key / timeout / HTTP or JSON error / bad id ...... FALLBACK_01  layer=fallback
```

The UI shows `layer`, `latency_ms`, `confidence`, the `reason`, the segment and the original link.

| Path | Role |
|---|---|
| `catalog.json` | 21 domain clips + `FALLBACK_01` (YouTube id, start, end, original URL, channel, why this segment, EN/TR keywords) |
| `src/clips.py` | loads and validates the catalog (10–60 s, valid id, exactly one fallback) |
| `src/stage1.py` · `src/selector.py` · `src/engine.py` | Stage 1, Stage 2, contract + final guard |
| `api/route.py` | Vercel Python function `POST /api/route` |
| `src/server.py` | local server with the same routes |
| `index.html` | static UI (embed via `youtube-nocookie.com`) |
| `eval.py` · `tests/golden_eval.json` · `tests/heldout_eval.json` | eval runner, 48-case golden set (15 TR), 10-case held-out set |

## Deploy (Vercel)

The key must stay on the server, so the site runs on Vercel (GitHub Pages cannot hold a secret).

1. Vercel → **Add New Project** → import your fork of the repo.
2. **Root Directory:** `odev/9231118121-pipeline-er` · Framework preset: **Other** · no build command.
3. **Environment variables:** `OPENROUTER_API_KEY` (required for Stage 2), optionally `OPENROUTER_MODEL`, `ROUTER_TIMEOUT_MS`.
4. Deploy, open the URL, try the "Paraphrase → LLM" chip: the badge should say `layer: llm`.

Without the key the site still works; Stage 2 answers become `layer: fallback`.

## Catalog: 21 clips + fallback

All videos were checked on 2026-12-05 to be public and embeddable, and every segment ends inside the
video. Segments are anchored to the creator's own chapter markers, or (for single-topic videos under
2 minutes) to the opening. **Spot-checked by playing the segment:** `AF_01`, `AF_02`, `SPK_01`, `ENV_02`
(on topic). **`FALLBACK_01` (0:00–0:45) needs a human check:** at ~0:12 the speaker is still introducing
the debugging class, so the segment may end before the rubber-duck explanation. The other segments
are chapter-anchored but were not watched.

| id | category | segment | video |
|---|---|---|---|
| AF_01 | airflow | 0:04–1:00 | DataEngineers Academy — Tasks Stuck in Queued State |
| AF_02 | airflow | 0:05–1:00 | DataEngineers Academy — Zombie Tasks in Apache Airflow |
| AF_03 | airflow | 0:47–1:47 | coder2j — 5 MUST KNOW Airflow debug tips (chapter "DAG Import Error") |
| AF_04 | airflow | 2:06–3:00 | coder2j — Airflow DAG Catchup and Backfill |
| SPK_01 | spark | 0:22–1:18 | Amazon Web Services — "Container killed on request. Exit code is 137" |
| SPK_02 | spark | 0:40–1:40 | Afaque Ahmad — Why Data Skew Will Ruin Your Spark Performance |
| SPK_03 | spark | 6:25–7:25 | TechBrothersIT — The Small File Problem in Spark |
| SQL_01 | sql_postgres | 2:20–3:20 | Elite Dev News — What is EXPLAIN ANALYZE? |
| SQL_02 | sql_postgres | 0:05–0:50 | Turtle Code — PostgreSQL Deadlock Explained with Python |
| SQL_03 | sql_postgres | 4:26–5:17 | deref — Postgres Ran Out of Connections. 99.9% Were Idle. |
| SQL_04 | sql_postgres | 0:12–1:03 | The Software Mentor — VACUUM, Autovacuum, and Bloat |
| CLD_01 | cloud_storage | 1:58–2:58 | Amazon Web Services — troubleshoot 403 Access Denied from S3 |
| CLD_02 | cloud_storage | 0:37–1:37 | Amazon Web Services — troubleshoot 404 "NoSuchKey" from S3 |
| CLD_03 | cloud_storage | 2:14–3:00 | Amazon Web Services — troubleshoot HTTP 500 or 503 from S3 |
| DQ_01 | data_quality | 6:07–7:07 | Manjinder Brar — Idempotency (chapter "Merge / Upsert") |
| DQ_02 | data_quality | 1:02–1:46 | Etlworks — Schema drift: wider, renamed, dropped and new columns |
| DQ_03 | data_quality | 2:39–3:39 | BI Insights Inc — test your Data Pipelines with Great Expectations |
| ENV_01 | docker_env | 0:23–1:23 | SoloAI Stack — ECONNREFUSED localhost in Docker |
| ENV_02 | docker_env | 0:05–1:00 | vlogize — Pass Environment Variables from Docker-Compose to Python |
| SEC_01 | secrets_safety | 4:05–4:32 | Scale & Deploy — Secrets in Logs (chapter "Already leaked? Rotate it") |
| SEC_02 | secrets_safety | 2:22–3:22 | Claudio Bernasconi — How to Remove Secrets from Git History |
| FALLBACK_01 | fallback | 0:00–0:45 | MIT OpenCourseWare — What is "rubber duck debugging?" |

## v1 (Ödev 8) code still in this folder

`src/router.py`, `src/catalog.py` and `tests/test_router.py` are the v1 deterministic router and its
13 tests. They are kept unchanged and still pass, because the task rules forbid deleting tests; nothing
in v2 calls them, and the v1 TTS/avatar page has been replaced. v2 reuses the v1 secret and English
injection regexes from `src/safety.py`. Removing the v1 router and its tests is a decision for the student.

## AI Agent Declaration (AI Ajan Beyanı)

### Ödev 9 (v2)

_To be written by the student from what actually happened in this session (tools used, and 3–5 errors
the student caught and fixed)._

### Ödev 8 (v1)

I used **Antigravity** to draft and iterate on the codebase, tests, and UI under my direction, and caught the following issues during review and hands-on testing:

1. The first eval scored 100% on a golden set the agent wrote itself, so I had a blind held-out set built, which scored 70% and exposed paraphrase misses (`H01`, `H02`, `H04`); I reported both numbers honestly.
2. The agent's first plan included a duplicate client-side catalog in `index.html`; I had it removed so the UI always calls the real Python router.
3. The CI secret scanner scans every file, so test fixtures for provider keys are built at runtime instead of written as literals.
4. Golden case `Q27` ("Postgres ran out of client connections") fell back to `FALLBACK_01`; I left it as an honest failure instead of tuning keywords.
5. When I tried the UI myself, I noticed the avatar's mouth moved randomly, the voice sounded robotic, and numbers like `403` were read oddly; I asked for these to be fixed.
