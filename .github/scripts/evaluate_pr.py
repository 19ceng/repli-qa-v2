#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
repli-qa · Deterministik PR ve Ödev Değerlendirme Motoru
YZM301 - Yazılım Mühendisliği Gerçekleme ve Test (Dr. Nurettin ŞENYER)

Kullanım:
  1) CI PR modu:
     python3 .github/scripts/evaluate_pr.py --base <BASE_SHA> --head <HEAD_SHA> \
       --report pr_feedback.md --json eval_summary.json
  2) Yerel klasör modu (öğrencinin kendi klasörünü test etmesi için):
     python3 .github/scripts/evaluate_pr.py --dir odev/220101042-hackertubes
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

FOLDER_RE = re.compile(r"^[0-9]{6,}-[a-z0-9-]+$")
SECRET_PATTERNS = [
    ("OpenRouter API Key", re.compile(r"sk-or-v1-[A-Za-z0-9]{20,}")),
    ("OpenAI API Key", re.compile(r"sk-(?:proj-)?[A-Za-z0-9_-]{32,}")),
    ("Google API Key", re.compile(r"AIzaSy[A-Za-z0-9_-]{30,}")),
    ("GitHub PAT", re.compile(r"gh[pousr]_[A-Za-z0-9]{30,}")),
    ("Anthropic API Key", re.compile(r"sk-ant-[A-Za-z0-9_-]{20,}")),
]
CODE_EXTS = {".py", ".js", ".ts", ".mjs", ".cjs", ".html", ".jsx", ".tsx"}


def git_changed_files(base: str, head: str) -> list[str]:
    out = subprocess.check_output(
        ["git", "diff", "--name-only", base, head], text=True
    )
    return [line.strip() for line in out.splitlines() if line.strip()]


def scan_secrets(target_dir: Path, files: list[Path] | None = None) -> list[str]:
    findings = []
    scan_list = files if files is not None else [p for p in target_dir.rglob("*") if p.is_file()]
    for path in scan_list:
        if path.name in (".env", ".env.local") or (path.name.startswith(".env.") and path.name != ".env.example"):
            findings.append(f"Yasaklı ortam dosyası commit edilmiş: `{path.as_posix()}`")
            continue
        if path.suffix.lower() in {".mp4", ".mov", ".webm", ".png", ".jpg", ".jpeg", ".gif", ".zip", ".pdf", ".pptx"}:
            continue
        try:
            content = path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            continue
        for label, regex in SECRET_PATTERNS:
            if regex.search(content):
                findings.append(f"Olası gizli anahtar sızıntısı ({label}): `{path.as_posix()}`")
    return findings


def evaluate_submission_dir(sub_dir: Path) -> dict:
    """Deterministik 100 puanlık ön-değerlendirme."""
    checks = []
    score = 0
    warnings = []
    golden_count = 0

    def add_check(name: str, passed: bool, pts: int, max_pts: int, detail: str):
        nonlocal score
        score += pts
        checks.append({
            "name": name,
            "passed": passed,
            "pts": pts,
            "max_pts": max_pts,
            "detail": detail,
        })

    # 1. SPEC.md (15 puan)
    spec_path = sub_dir / "SPEC.md"
    if spec_path.exists():
        txt = spec_path.read_text(encoding="utf-8", errors="ignore").lower()
        has_json = ("json" in txt) or ("clip_id" in txt)
        has_thresh = any(k in txt for k in ("eşik", "esik", "threshold", "top-1", "%"))
        if len(txt.strip()) >= 150 and has_json and has_thresh:
            add_check("SPEC.md (Sözleşme & Kabul Eşiği)", True, 15, 15, "JSON sözleşmesi ve kabul eşiği mevcut.")
        else:
            add_check("SPEC.md (Sözleşme & Kabul Eşiği)", False, 8, 15, "SPEC.md var ancak JSON sözleşmesi veya kabul eşiği eksik.")
            warnings.append("`SPEC.md` içine kesin JSON şeması (`clip_id`) ve kabul eşiği (%) ekleyin.")
    else:
        add_check("SPEC.md (Sözleşme & Kabul Eşiği)", False, 0, 15, "`SPEC.md` bulunamadı.")
        warnings.append("`SPEC.md` dosyasını oluşturun.")

    # 2. README.md (15 puan)
    readme_path = sub_dir / "README.md"
    if readme_path.exists():
        txt = readme_path.read_text(encoding="utf-8", errors="ignore").lower()
        has_agent = any(k in txt for k in ("ajan", "agent", "beyan"))
        has_run = any(k in txt for k in ("kurulum", "çalıştır", "calistir", "python", "npm", "install", "```"))
        if len(txt.strip()) >= 150 and has_agent and has_run:
            add_check("README.md (Kurulum & AI Ajan Beyanı)", True, 15, 15, "Kurulum komutları ve AI Ajan Beyanı mevcut.")
        else:
            add_check("README.md (Kurulum & AI Ajan Beyanı)", False, 8, 15, "README.md var ancak kurulum veya AI Ajan Beyanı eksik.")
            warnings.append("`README.md` içine 3 komutluk kurulum ve 'AI Ajan Beyanı' bölümünü ekleyin.")
    else:
        add_check("README.md (Kurulum & AI Ajan Beyanı)", False, 0, 15, "`README.md` bulunamadı.")
        warnings.append("`README.md` dosyasını oluşturun.")

    # 3. .env.example (5 puan)
    env_ex = sub_dir / ".env.example"
    if env_ex.exists():
        add_check(".env.example (Ortam Şablonu)", True, 5, 5, "`.env.example` mevcut.")
    else:
        add_check(".env.example (Ortam Şablonu)", False, 0, 5, "`.env.example` bulunamadı.")
        warnings.append("Gerçek anahtar içermeyen bir `.env.example` dosyası ekleyin.")

    # 4. tests/golden_eval.json (30 puan)
    golden_path = sub_dir / "tests" / "golden_eval.json"
    if golden_path.exists():
        try:
            data = json.loads(golden_path.read_text(encoding="utf-8"))
            items = data if isinstance(data, list) else data.get("cases", data.get("items", []))
            golden_count = len(items) if isinstance(items, list) else 0
            types = {str(it.get("type", it.get("category", ""))).lower() for it in items if isinstance(it, dict)}
            has_diverse = len(types) >= 3
            if golden_count >= 25 and has_diverse:
                add_check("Altın Eval Seti (tests/golden_eval.json)", True, 30, 30,
                          f"{golden_count} soru, {len(types)} farklı test tipi.")
            elif golden_count >= 10:
                add_check("Altın Eval Seti (tests/golden_eval.json)", False, 15, 30,
                          f"{golden_count}/25 soru bulundu (en az 25 soru ve 3+ tip gerekli).")
                warnings.append(f"`tests/golden_eval.json` şu an {golden_count} soru içeriyor; en az 25 soruya çıkarın.")
            else:
                add_check("Altın Eval Seti (tests/golden_eval.json)", False, 5, 30,
                          f"Yetersiz test sorusu ({golden_count}/25).")
                warnings.append("`tests/golden_eval.json` içine en az 25 test sorusu ekleyin.")
        except Exception as e:
            add_check("Altın Eval Seti (tests/golden_eval.json)", False, 0, 30, f"Geçersiz JSON: {e}")
            warnings.append("`tests/golden_eval.json` geçerli bir JSON olmalıdır.")
    else:
        add_check("Altın Eval Seti (tests/golden_eval.json)", False, 0, 30, "`tests/golden_eval.json` bulunamadı.")
        warnings.append("`tests/golden_eval.json` dosyasını oluşturun (en az 25 soru).")

    # 5. eval_report.md (15 puan)
    eval_rep = sub_dir / "eval_report.md"
    if eval_rep.exists():
        txt = eval_rep.read_text(encoding="utf-8", errors="ignore").lower()
        has_metrics = ("%" in txt) and any(k in txt for k in ("ms", "gecikme", "latency", "doğruluk", "accuracy"))
        if len(txt.strip()) >= 100 and has_metrics:
            add_check("Eval Raporu (eval_report.md)", True, 15, 15, "Nicel metrikler (%, ms) raporlanmış.")
        else:
            add_check("Eval Raporu (eval_report.md)", False, 7, 15, "eval_report.md var ancak nicel metrikler eksik.")
            warnings.append("`eval_report.md` içine Top-1 (%), p95 gecikme (ms) ve hata analizini yazın.")
    else:
        add_check("Eval Raporu (eval_report.md)", False, 0, 15, "`eval_report.md` bulunamadı.")
        warnings.append("Eval koşucunuzun ürettiği `eval_report.md` dosyasını ekleyin.")

    # 6. Kaynak Kod & Test Dosyaları (20 puan)
    code_files = [p for p in sub_dir.rglob("*") if p.is_file() and p.suffix.lower() in CODE_EXTS]
    if len(code_files) >= 1:
        add_check("Kaynak Kod & Uygulama Dosyaları", True, 20, 20, f"{len(code_files)} kod dosyası tespit edildi.")
    else:
        add_check("Kaynak Kod & Uygulama Dosyaları", False, 0, 20, "Klasörde kaynak kod dosyası (.py/.js/.ts/.html) yok.")
        warnings.append("Çalışan yönlendirici/arayüz kodunuzu klasöre ekleyin.")

    return {
        "folder": sub_dir.name,
        "score": score,
        "golden_count": golden_count,
        "checks": checks,
        "warnings": warnings,
    }


def render_markdown(hard_errors: list[str], result: dict | None, auto_merge_eligible: bool) -> str:
    lines = ["<!-- repli-qa-ci-feedback -->", "## 🤖 `repli-qa` Otomatik Deterministik Değerlendirme Raporu", ""]
    if hard_errors:
        lines.append("### ❌ Sert Kapı İhlali (Merge Bloke Edildi)")
        for err in hard_errors:
            lines.append(f"- {err}")
        lines.append("")

    if result:
        status_badge = "✅ Otomatik Merge İçin Uygun" if auto_merge_eligible else "⚠️ İyileştirme Gerekli"
        lines.append(f"**Klasör:** `odev/{result['folder']}/`  ")
        lines.append(f"**Deterministik Ön-Skor:** **{result['score']} / 100** · **Durum:** {status_badge}")
        lines.append("")
        lines.append("| Kontrol Kalemi | Durum | Puan | Açıklama |")
        lines.append("|---|---|---:|---|")
        for c in result["checks"]:
            icon = "✅" if c["passed"] else "⚠️"
            lines.append(f"| {c['name']} | {icon} | {c['pts']}/{c['max_pts']} | {c['detail']} |")
        lines.append("")
        if result["warnings"]:
            lines.append("### 💡 Hızlı Geliştirme Önerileri")
            for w in result["warnings"]:
                lines.append(f"- {w}")
            lines.append("")

    lines.append("---")
    lines.append("*Bu geri bildirim `.github/workflows/validate-pr.yml` tarafından deterministik olarak üretilmiştir. Değişiklik push'ladıkça otomatik güncellenir.*")
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", help="PR base SHA")
    parser.add_argument("--head", help="PR head SHA")
    parser.add_argument("--dir", help="Yerel test için öğrenci klasörü (örn. odev/220101042-hackertubes)")
    parser.add_argument("--report", help="Markdown rapor çıktı dosyası")
    parser.add_argument("--json", help="JSON özet çıktı dosyası")
    args = parser.parse_args()

    hard_errors: list[str] = []
    target_dir: Path | None = None

    if args.dir:
        target_dir = Path(args.dir).resolve()
        if not target_dir.is_dir():
            hard_errors.append(f"Klasör bulunamadı: `{args.dir}`")
        elif not FOLDER_RE.match(target_dir.name):
            hard_errors.append(f"Klasör adı formatı yanlış: `{target_dir.name}` (Beklenen: `<ogrenci-no>-<kod-adi>`, örn. `220101042-hackertubes`).")
        else:
            hard_errors.extend(scan_secrets(target_dir))
    elif args.base and args.head:
        changed = git_changed_files(args.base, args.head)
        if not changed:
            hard_errors.append("PR içinde hiç değiştirilmiş dosya bulunamadı.")
        outside = [f for f in changed if not f.startswith("odev/")]
        if outside:
            hard_errors.append("`odev/` dışındaki dosyalara dokunmak YASAKTIR: " + ", ".join(f"`{x}`" for x in outside[:10]))

        subfolders = sorted({f.split("/")[1] for f in changed if f.startswith("odev/") and len(f.split("/")) >= 3})
        if len(subfolders) == 0:
            hard_errors.append("Teslim dosyalarınız `odev/<ogrenci-no>-<kod-adi>/` klasöründe olmalıdır.")
        elif len(subfolders) > 1:
            hard_errors.append("Bir PR yalnızca TEK bir öğrenci klasörüne dokunabilir. Bulunanlar: " + ", ".join(f"`{s}`" for s in subfolders))
        else:
            folder_name = subfolders[0]
            if not FOLDER_RE.match(folder_name):
                hard_errors.append(f"Klasör adı formatı yanlış: `{folder_name}` (Beklenen regex: `^[0-9]{{6,}}-[a-z0-9-]+$`, örn. `220101042-hackertubes`).")
            if folder_name == "000000000-hackertubes-ornek":
                hard_errors.append("Referans örnek klasörü (`000000000-hackertubes-ornek`) değiştirilemez. Kendi öğrenci numaranızla yeni klasör açın.")
            target_dir = Path("odev") / folder_name
            changed_paths = [Path(f) for f in changed if Path(f).is_file()]
            hard_errors.extend(scan_secrets(target_dir, changed_paths))
    else:
        parser.error("--dir veya (--base ve --head) parametreleri gereklidir.")

    result = evaluate_submission_dir(target_dir) if (target_dir and target_dir.is_dir()) else None
    auto_merge_eligible = (not hard_errors) and (result is not None) and (result["score"] >= 60)

    md = render_markdown(hard_errors, result, auto_merge_eligible)
    if args.report:
        Path(args.report).write_text(md, encoding="utf-8")
    else:
        print(md)

    summary = {
        "hard_errors": hard_errors,
        "result": result,
        "auto_merge_eligible": auto_merge_eligible,
    }
    if args.json:
        Path(args.json).write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    sys.exit(1 if hard_errors else 0)


if __name__ == "__main__":
    main()
