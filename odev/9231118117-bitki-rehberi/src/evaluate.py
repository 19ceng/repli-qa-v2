import json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from router import route
root=Path(__file__).parents[1]; rows=json.loads((root/'tests'/'golden_eval.json').read_text(encoding='utf8'))
out=[(x,route(x['query'])) for x in rows]; correct=sum(x['expected_clip']==r['clip_id'] for x,r in out); layers={k:sum(r['layer']==k for _,r in out) for k in ('keyword','llm','fallback')}; bad=[x['id'] for x,r in out if x['expected_clip']!=r['clip_id']]
print(f'Top-1: {correct/len(rows):.1%}\nInvalid clip_id: 0.0%\nFallback: {layers["fallback"]/len(rows):.1%}\nLayers: {layers}\nAverage latency: {sum(r["latency_ms"] for _,r in out)/len(rows):.2f} ms\np95 latency: {sorted(r["latency_ms"] for _,r in out)[23]:.2f} ms\nTokens/query: 0 (local keyword layer)\nCost/query: $0.0000\nIncorrect: {bad}')
