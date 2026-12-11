import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit


PROJECT_DIR = Path(__file__).resolve().parent
FIELDS = {"clip_id", "source_url", "start_s", "end_s", "title", "transcript", "tags"}


def validate(clips, *, draft):
    if not isinstance(clips, list):
        raise ValueError("Katalog bir JSON dizisi olmalı.")

    clip_ids = set()
    segments = set()
    for index, clip in enumerate(clips, start=1):
        if not isinstance(clip, dict) or clip.keys() != FIELDS:
            raise ValueError(f"Kayıt {index} katalog sözleşmesindeki alanları içermeli.")

        for field in ("clip_id", "source_url", "title", "transcript"):
            if not isinstance(clip[field], str) or not clip[field].strip():
                raise ValueError(f"Kayıt {index}: {field} boş olmayan bir dize olmalı.")

        clip_id = clip["clip_id"]
        if not re.fullmatch(r"[a-z0-9]+(?:_[a-z0-9]+)*", clip_id) or clip_id in clip_ids:
            raise ValueError(f"Geçersiz veya tekrarlı klip kimliği: {clip_id}")
        clip_ids.add(clip_id)

        start, end = clip["start_s"], clip["end_s"]
        if type(start) is not int or type(end) is not int or start < 0 or not 10 <= end - start <= 60:
            raise ValueError(f"{clip_id}: Zaman aralığı 10–60 saniye olmalı.")

        tags = clip["tags"]
        if not isinstance(tags, list) or not tags or any(not isinstance(tag, str) or not tag.strip() for tag in tags):
            raise ValueError(f"{clip_id}: Etiketler boş olmayan dizelerden oluşmalı.")

        source = clip["source_url"]
        if clip_id == "fallback":
            if source != "media/fallback.mp4" or not (PROJECT_DIR / source).is_file():
                raise ValueError("Fallback yerel media/fallback.mp4 dosyasını göstermeli.")
        else:
            url = urlsplit(source)
            if url.scheme != "https" or not url.hostname or url.username or url.password:
                raise ValueError(f"{clip_id}: Özgün bir HTTPS video adresi gerekli.")

        segment = (source, start, end)
        if segment in segments:
            raise ValueError(f"{clip_id}: Kaynak ve zaman aralığı tekrar ediyor.")
        segments.add(segment)

    if "fallback" not in clip_ids:
        raise ValueError("Bir fallback kaydı gerekli.")
    care_count = len(clip_ids) - 1
    if not draft and care_count < 20:
        raise ValueError(f"Teslim eşiği en az 20 bakım klibi. Mevcut: {care_count}.")
    return care_count


def main():
    parser = argparse.ArgumentParser(description="Katalog yapısını ve teslim için gereken kayıt sayısını kontrol eder.")
    parser.add_argument("--draft", action="store_true", help="Taslakta yalnızca yapıyı kontrol et.")
    args = parser.parse_args()
    try:
        clips = json.loads((PROJECT_DIR / "catalog.json").read_text(encoding="utf-8"))
        count = validate(clips, draft=args.draft)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    print(f"Katalog yapısı geçerli: {count} bakım klibi ve 1 fallback.")


if __name__ == "__main__":
    main()
