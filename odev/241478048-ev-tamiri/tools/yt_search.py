#!/usr/bin/env python3
"""Damıtma adım 1: YouTube'da aday video arar (indirmez; yalnızca arama sayfasını okur).

Kullanım: py tools/yt_search.py "musluk damlatıyor tamiri" [--n 8]
Çıktı: video_id | süre | kanal | başlık
"""

from __future__ import annotations

import argparse
import json
import re
import urllib.parse
import urllib.request


def search(query: str, n: int = 8) -> list[dict]:
    url = "https://www.youtube.com/results?hl=tr&gl=TR&search_query=" + urllib.parse.quote(query)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "tr-TR,tr;q=0.9"})
    html = urllib.request.urlopen(req, timeout=20).read().decode("utf-8", "replace")
    m = re.search(r"var ytInitialData = (\{.*?\});</script>", html)
    if not m:
        return []
    data = json.loads(m.group(1))
    out = []

    def walk(node):
        if isinstance(node, dict):
            if "videoRenderer" in node:
                v = node["videoRenderer"]
                out.append({
                    "id": v.get("videoId"),
                    "title": "".join(r.get("text", "") for r in v.get("title", {}).get("runs", [])),
                    "channel": "".join(r.get("text", "") for r in v.get("ownerText", {}).get("runs", [])),
                    "length": v.get("lengthText", {}).get("simpleText", "?"),
                    "views": v.get("viewCountText", {}).get("simpleText", ""),
                })
            for val in node.values():
                walk(val)
        elif isinstance(node, list):
            for val in node:
                walk(val)

    walk(data)
    return out[:n]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("query")
    ap.add_argument("--n", type=int, default=8)
    a = ap.parse_args()
    for v in search(a.query, a.n):
        print(f"{v['id']} | {v['length']:>7} | {v['views']:>18} | {v['channel'][:24]:24} | {v['title'][:80]}")
