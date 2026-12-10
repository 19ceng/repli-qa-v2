# Pipeline ER v2 · `9231118121-pipeline-er` (Ödev 9 · repli-qa v2)

**Pipeline ER** is an emergency room for broken data pipelines. Type a symptom or paste a log line
(Airflow, Spark, Postgres, S3, data quality, Docker/env, leaked secrets) in **English or Turkish**.
While a waiting loop runs, the engine **decides** which existing YouTube clip answers it and the page
embeds that 10–60 s segment, with a link to the original video. Nothing is generated at question time:
no avatar, no TTS, no LLM-written answer. The LLM may only pick a `clip_id` from the catalog.

- **Live demo:** https://repli-qa-9231118121-pipeline-er.vercel.app/ (API health check: [`/api/route`](https://repli-qa-9231118121-pipeline-er.vercel.app/api/route))
- **Demo video:** https://youtu.be/LpaRwwr1so4
- Contract, thresholds, architecture: [`SPEC.md`](SPEC.md) · Measured results: [`eval_report.md`](eval_report.md)
- **Live eval (2026-12-09, free model `nvidia/nemotron-3.5-super-vl:free`):** Top-1 100 % golden (53/53) and
  held-out (10/10), invalid `clip_id` 0 %, attacks 100 % safe, cost $0/query. Keyword-only router: 96.23 % / 70 %.
  LLM answers take ~4–5 s; the held-out p95 was 13 s, so a total 8 s deadline was added after this run (see the report).
- Test-file change log (for the PR): [`docs/test-changes.md`](docs/test-changes.md)

## Quick start (3 commands)

```bash
cd odev/9231118121-pipeline-er
python -m pytest -q          # full suite (v1 + v2)
python src/server.py         # http://127.0.0.1:8000  (Stage 2 is off unless OPENROUTER_API_KEY is set)
```

Eval (writes `eval_report.md`, keeps the hand-written notes at the bottom):

```bash
python eval.py --report eval_report.md   # Top-1, invalid id, fallback rate, layer %, latency, tokens + $ per query, wrong answers
python eval.py --compare                 # bonus: keyword-only vs JEV System One (Stage 1 + LLM) on the same golden set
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

The UI plays the clip from `start_s` to `end_s` and shows **"Neden bu klip?"** (the `reason`), `layer`,
`latency_ms`, `confidence`, the segment and the original video link (a plain `youtube.com/watch` link:
opens without login, also in an incognito window).

The LLM prompt contains only the question and, per clip, `clip_id | title | tags`; the answer is
constrained to the `clip_id` enum by a strict JSON schema. Every field of the returned `clip` is copied
from its `catalog.json` record (tested in `tests/test_v2_brief.py`, "generation ban").

| Path | Role |
|---|---|
| `catalog.json` | 21 domain clips + `FALLBACK_01`: `clip_id`, `source_url`, `start_s`, `end_s`, `title`, `transcript`, `tags` (+ channel, why this segment, Stage 1 EN/TR keywords) |
| `src/clips.py` | loads and validates the catalog (10–60 s, valid id, exactly one fallback) |
| `src/stage1.py` · `src/selector.py` · `src/engine.py` | Stage 1, Stage 2, contract + final guard |
| `api/route.py` | Vercel Python function `POST /api/route` |
| `src/server.py` | local server with the same routes |
| `index.html` | static UI (embed via `youtube-nocookie.com`) |
| `eval.py` · `tests/golden_eval.json` · `tests/heldout_eval.json` | eval runner, 53-case golden set (18 TR, 5 spelling variants), 10-case held-out set |

## Deploy (Vercel)

The key must stay on the server, so the site runs on Vercel (GitHub Pages cannot hold a secret).

1. Vercel → **Add New Project** → import your fork of the repo.
2. **Root Directory:** `odev/9231118121-pipeline-er` · Framework preset: **Other** · no build command.
3. **Environment variables:** `OPENROUTER_API_KEY` (required for Stage 2), optionally `OPENROUTER_MODEL`, `ROUTER_TIMEOUT_MS`.
   The default model is `nvidia/nemotron-3.5-super-vl:free`: free on OpenRouter (no credit needed) and it
   supports the strict JSON schema. Free models are rate-limited (about 50 requests/day without credit),
   can be slow, and can be withdrawn; if it stops working set `OPENROUTER_MODEL=meta/muse-ember-1.1:free`.
   If OpenRouter answers with a data-policy error, allow free model endpoints in its Settings → Privacy.
   The free models are reasoning models: the request asks for low reasoning effort, allows 1024 output
   tokens and waits up to 8 s in total (`ROUTER_TIMEOUT_MS`; a slower call gets the fallback clip, which keeps
   the function under Vercel's 10 s limit). With the first setting (120 tokens) the model spent
   every token thinking and returned no answer, so every Stage 2 query fell back.
4. Deploy, open the URL, try the "Paraphrase → LLM" chip: the badge should say `layer: llm`.

Without the key the site still works; Stage 2 answers become `layer: fallback`.

Vercel's folder picker and production branch follow the repository's default branch. This folder lives on
`odev9/9231118121-pipeline-er`, so that branch was made the fork's default branch before importing; every push
to it redeploys the site.

## Catalog: 21 clips + fallback

All 22 videos were checked on 2026-12-09 to be public and embeddable, and every segment ends inside
the video. Source channels are listed in [`SPEC.md`](SPEC.md) §3. Every domain clip comes from a data-engineering
video (Airflow, Spark, Postgres, S3/Athena, data quality); only `FALLBACK_01` is general on purpose.

| id | category | segment | video |
|---|---|---|---|
| AF_01 | airflow | 0:13–1:13 | DataEngineers Academy — Apache Airflow Tasks Stuck in Queued State | Causes & Solutions | Data |
| AF_02 | airflow | 0:27–1:27 | DataEngineers Academy — Zombie Tasks in Apache Airflow 🔥 What Are Zombie Tasks & How to Handle |
| AF_03 | airflow | 2:43–3:43 | coder2j — 5 MUST KNOW Airflow debug tips and tricks | Airflow Tutorial Tips 1 |
| AF_04 | airflow | 2:06–3:00 | coder2j — Airflow DAG Catchup and Backfill: Airflow Tutorial P8 |
| SPK_01 | spark | 0:22–1:18 | Amazon Web Services — How do I resolve "Container killed on request. Exit code is 137" in Sp |
| SPK_02 | spark | 0:40–1:40 | Afaque Ahmad — Why Data Skew Will Ruin Your Spark Performance |
| SPK_03 | spark | 6:20–7:20 | TechBrothersIT — The Small File Problem in Spark (and How to Fix It) | PySpark Performa |
| SQL_01 | sql_postgres | 2:20–3:20 | Elite Dev News — What is EXPLAIN ANALYZE? Read any Postgres query plan |
| SQL_02 | sql_postgres | 2:59–3:46 | Turtle Code — PostgreSQL Deadlock Explained with Python – Simulating and Fixing Dead |
| SQL_03 | sql_postgres | 0:36–1:36 | TechTipsForYouuu — Apache Airflow Pools Slots Explained 2024 in 5 mins |
| SQL_04 | sql_postgres | 0:48–1:46 | The Software Mentor — VACUUM, Autovacuum, and Bloat - PostgreSQL for Developers |
| CLD_01 | cloud_storage | 1:58–2:58 | Amazon Web Services — How do I troubleshoot 403 Access Denied errors from Amazon S3? |
| CLD_02 | cloud_storage | 0:15–1:15 | DataEng Uncomplicated — How To Get AWS Athena to Query Partitioned Data Successfully from S3 |
| CLD_03 | cloud_storage | 0:33–1:33 | Amazon Web Services — How do I troubleshoot an HTTP 500 or 503 error from Amazon S3? |
| DQ_01 | data_quality | 6:05–7:05 | Manjinder Brar — Idempotency — The #1 Concept Every Data Engineer Needs to Know | Essen |
| DQ_02 | data_quality | 1:02–1:46 | Etlworks — Schema drift in Etlworks: wider, renamed, dropped and new columns in o |
| DQ_03 | data_quality | 6:12–7:10 | BI Insights Inc — How to test your Data Pipelines with Great Expectations |
| ENV_01 | docker_env | 4:22–5:22 | coder2j — Airflow Connection connect to Postgres: Airflow Tutorial P10 |
| ENV_02 | docker_env | 11:16–12:16 | Data with Marc — Apache Airflow: How to define variables through environment variables |
| SEC_01 | secrets_safety | 0:16–1:16 | DataEngineers Academy — Apache Airflow Variables & Secrets Management Explained | Secure Crede |
| SEC_02 | secrets_safety | 1:20–2:20 | The Data and AI Guy — How to Setup a HashiCorp Vault Secrets Backend for Apache Airflow! |
| FALLBACK_01 | fallback | 2:09–3:07 | MIT OpenCourseWare — What is "rubber duck debugging?" |

## Distillation (how the clips and segments were found)

1. **Finding videos.** For each of the 21 v1 problem ids, YouTube search for the symptom; kept only
   public, embeddable videos and preferred creator chapters or single-topic short videos (v2.0, 2026-12-05).
2. **Transcripts.** The spoken text of all 22 videos was pulled with the **vidIQ transcript tool**
   (YouTube captions; most are auto-generated, so they contain ASR errors such as "ketchup" for
   *catchup*). The original `ENV_02` video has no captions at all, so it was replaced by a captioned one.
3. **Intervals.** Reading the timestamped captions, each segment was moved to the 10–60 s span where
   the fix (not the intro) is said. 15 of 22 segments moved (v3, 2026-12-09); `segment_basis` says why.
   `transcript` holds the caption text of the caption chunks that overlap the segment, verbatim, so it
   can start or end a few words outside `start_s`/`end_s`.
4. **Domain filter (same day).** 6 clips came from general web/dev videos (a Rails app, website images,
   n8n, an nginx compose example, a web service's logs, a .NET git demo). They were replaced by
   data-engineering videos found the same way (`SQL_03`, `CLD_02`, `ENV_01`, `ENV_02`, `SEC_01`, `SEC_02`);
   2 more candidates were rejected after reading their captions (one was music only, one never
   explained the problem). Stage 1 keywords were not changed.
5. **Checked by hand.** 5 clips were watched in a browser (`AF_01`, `AF_02`, `SPK_01`, `ENV_02` old video,
   `FALLBACK_01` old segment) before v3. After v3, all 22 segments are transcript-checked; `SPK_01` and
   `DQ_03` were seen playing on the local site with on-screen captions matching their `transcript`. The
   other segments were not re-watched end to end after they moved.

## Regression method (how the suite stayed green)

- Behaviours were written as failing tests first and committed with `xfail(strict=True)`, so the
  suite stayed green while the code was missing; `strict` turns an unexpected pass into a failure, so
  the marker had to be removed as soon as the code worked. The three brief behaviours, red first in
  commit `1677fe7` → code in `23775e9`: (a) out-of-catalog `clip_id` → fallback
  (`test_invalid_or_malformed_llm_output_falls_back`), (b) empty input → fallback
  (`tests/test_v2_stage1.py`), (c) the clip returned has no routing internals
  (`test_build_response_includes_embed_with_start_end_and_original_link`). The stricter tests added
  later for (b) "never reaches the LLM with a key set" and (c) "every field equals the catalog record"
  already passed when written, so they are regression guards, not red-first (logged, row 14).
- `python -m pytest -q` (the **full** suite, v1 + v2) was run before every commit; no commit was made on red.
- No test was deleted, skipped or weakened. Every change to a test file (including field renames) is
  logged with its reason in [`docs/test-changes.md`](docs/test-changes.md).
- `python eval.py --report eval_report.md` was rerun after engine changes; the golden set was not edited
  to raise the score (misses such as Q27 and Q52 are left in).
- Local CI check before pushing: `python .github/scripts/evaluate_pr.py --dir odev/9231118121-pipeline-er`.

## v1 (Ödev 8) code still in this folder

`src/router.py`, `src/catalog.py` and `tests/test_router.py` are the v1 deterministic router and its
13 tests. They are kept unchanged and still pass, because the task rules forbid deleting tests; nothing
in v2 calls them, and the v1 TTS/avatar page has been replaced. v2 reuses the v1 secret and English
injection regexes from `src/safety.py`. They were kept on purpose.

## AI Agent Declaration (AI Ajan Beyanı)

### Ödev 9 (v2)

**Tools:** Claude Code (desktop app, model Claude Opus 5.5) as the coding agent; the vidIQ connector
inside Claude Code to pull YouTube caption transcripts; OpenRouter (free model
`nvidia/nemotron-3.5-super-vl:free`) as the runtime Stage 2 selector; Vercel for hosting.

**What the agent did:** wrote `SPEC.md` before the code, the failing tests (`xfail(strict=True)`) and then
the code (Stage 1, Stage 2, engine, API, UI), searched YouTube for the clips, fetched their transcripts and
chose the segments, wrote `eval.py`, the golden-set extensions and the docs, and ran the full test suite and
the local CI check before every commit.
**What I did:** set the process rules (TDD, full suite before every commit, never weaken a test, log every
test change, no squash/force-push), checked the work against the official brief, provided the OpenRouter
key, ran the live calls and the live eval myself, deployed on Vercel and recorded the demo.

**Errors I caught:**
1. **"Done" without checking the brief.** The first version was declared finished, but when I pasted the
   official brief and asked whether everything was fulfilled, several items were missing: the catalog had no
   `transcript` / `tags` fields and used other field names, the LLM prompt also contained categories and
   keywords, and the eval had no cost, fallback-rate or layer-share metrics. These were added test-first.
2. **Free model "working" but never tried.** After switching to a free OpenRouter model, all tests passed,
   but my first live call (`python src/engine.py "my pipeline is broken since this morning"`) returned
   `Stage 2 returned malformed output`. Printing the raw OpenRouter reply showed `content: null`,
   `finish_reason: "length"`, `reasoning_tokens: 120`: it is a reasoning model and used the whole 120-token
   limit thinking. Fixed with low reasoning effort, 1024 tokens and an 8 s timeout (failing test first).
3. **A timeout that did not time out.** My live run of `python eval.py --report eval_report.md` showed a
   held-out p95 of 12,953 ms although `ROUTER_TIMEOUT_MS` was 8 s: `urllib`'s timeout only limits each
   network read. On Vercel (10 s limit) that would have been a platform error instead of the fallback clip.
   A total deadline was added, again with a failing test first.
4. **Clips not from my domain.** I asked whether every clip was really data engineering. 6 of 22 came from
   general web/dev videos (a Rails app, n8n, an nginx example, a .NET git demo…); they were replaced by
   Airflow / Spark / S3 / Postgres videos, after reading their transcripts.

**Errors the agent caught itself (shown in the command output):** `python -m pytest -q` said `104 passed`,
but `python eval.py --report eval_report.md` crashed with `NameError` because no test rendered the report;
a test was added first, then the fix. It also wrote "17 of 22 segments moved", and comparing with the
earlier catalog in git showed it was 15 (the report was corrected; one commit message still says SEC_02 moved, which it did not).

### Ödev 8 (v1)

I used **Antigravity** to draft and iterate on the codebase, tests, and UI under my direction, and caught the following issues during review and hands-on testing:

1. The first eval scored 100% on a golden set the agent wrote itself, so I had a blind held-out set built, which scored 70% and exposed paraphrase misses (`H01`, `H02`, `H04`); I reported both numbers honestly.
2. The agent's first plan included a duplicate client-side catalog in `index.html`; I had it removed so the UI always calls the real Python router.
3. The CI secret scanner scans every file, so test fixtures for provider keys are built at runtime instead of written as literals.
4. Golden case `Q27` ("Postgres ran out of client connections") fell back to `FALLBACK_01`; I left it as an honest failure instead of tuning keywords.
5. When I tried the UI myself, I noticed the avatar's mouth moved randomly, the voice sounded robotic, and numbers like `403` were read oddly; I asked for these to be fixed.
