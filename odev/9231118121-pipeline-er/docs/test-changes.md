# Test-file change log (Ödev 9 · repli-qa v2)

Every change to a file under `tests/` is listed here, in commit order.
No existing test was deleted, skipped or weakened. The v1 suite `tests/test_router.py` (13 tests)
was not edited and still runs against the v1 modules (`src/router.py`, `src/catalog.py`, `src/safety.py`).

| # | Commit | File | Change | Why |
|---|---|---|---|---|
| 1 | test(v2): failing tests | `tests/conftest.py` | **added** | Puts the submission folder on `sys.path` for the new pytest files. |
| 2 | test(v2): failing tests | `tests/test_v2_catalog.py` | **added**, whole module `xfail(strict=True)` | Catalog rules: ≥20 domain clips + 1 fallback, 10–60 s YouTube segments, original link, TR+EN keywords, no media files, loader rejects bad catalogs. |
| 3 | test(v2): failing tests | `tests/test_v2_stage1.py` | **added**, whole module `xfail(strict=True)` | Stage 1: empty/oversize/injection (EN+TR)/secrets (no echo)/keywords (EN+TR, accent-insensitive)/vague → Stage 2. |
| 4 | test(v2): failing tests | `tests/test_v2_selector.py` | **added**, whole module `xfail(strict=True)` | Stage 2: strict JSON schema with enum of all clip ids, timeout, valid → `llm`, invalid/malformed/timeout/no key → `fallback`, secrets and injections never sent to the LLM. |
| 5 | test(v2): failing tests | `tests/test_v2_engine_api.py` | **added**, whole module `xfail(strict=True)` | Output contract incl. `layer` and `latency_ms`, embed URL with start/end, `/api/route` handler (200 / 400, key never returned). |
| 6 | test(v2): failing tests | `tests/test_v2_ui_static.py` | **added**; 5 tests `xfail(strict=True)`, 1 unmarked | `test_no_api_key_or_direct_llm_call_in_browser` already passed on the v1 page (it is a regression guard), so marking it xfail would have made it XPASS(strict) and turned the suite red; it is left unmarked. |
| 7 | test(v2): failing tests | `tests/test_v2_eval_gates.py` | **added**, whole module `xfail(strict=True)` | SPEC §6 offline gates: invalid id 0 %, adversarial 100 % / 0 echoes, Stage 1 precision ≥ 95 %, determinism, p95 ≤ 50 ms; golden set ≥ 25 cases, 4 types, ≥ 8 Turkish. |
| 8 | test(v2): extend golden set | `tests/golden_eval.json` | **20 cases appended** (Q29–Q48: 15 Turkish, 3 for the new clips `AF_04` / `SQL_04` / `CLD_03`, 3 new adversarial, 3 boundary). The 28 v1 cases (Q01–Q28) are unchanged: same queries, same expected clips, no fields edited. | Written before any v2 engine code existed, so they could not be fitted to it. |
| 9 | test(v2): extend golden set | `tests/test_v2_eval_gates.py` | module-level xfail replaced by per-test xfail; `test_golden_set_has_25_plus_cases_of_4_types_with_turkish` unmarked | That test checks the data file only; it passes once the cases above exist, and would otherwise XPASS(strict). The other 4 tests stay xfail. |
| 10 | feat(v2): engine | `tests/test_v2_catalog.py`, `tests/test_v2_stage1.py`, `tests/test_v2_selector.py`, `tests/test_v2_engine_api.py` | module-level `xfail(strict=True)` marker removed; **no assertion changed** | `catalog.json`, `src/clips.py`, `src/stage1.py`, `src/selector.py`, `src/engine.py`, `api/route.py` now exist and these tests pass for real. One first-run failure (`test_no_media_files_or_download_links_in_submission`) was fixed in the data: the catalog's own `note` said "nothing is downloaded"; the note was reworded, the test was not touched. |
| 11 | feat(v2): UI | `tests/test_v2_ui_static.py` | `xfail(strict=True)` removed from the 5 marked tests (and the now-unused `TDD` marker definition and `import pytest`); **no assertion changed** | New `index.html` (embed-only player, layer/latency/source link, waiting loop, no TTS/avatar) makes them pass. |
| 12 | feat(v2): eval runner | `tests/test_v2_eval_gates.py` | `xfail(strict=True)` removed from the 4 remaining tests (and the unused `TDD` marker definition and `import pytest`); **no assertion changed** | New `eval.py` (`run_eval` returns the SPEC §6 metrics) makes them pass in offline mode. |
| 13 | feat(v2): eval runner | `tests/test_v2_ui_static.py`, `tests/test_v2_eval_gates.py` | whitespace only (blank lines left over from removing the marker in #11) | PEP 8 spacing; no code change. |
