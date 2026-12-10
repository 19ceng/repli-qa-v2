"""Özgün etüt kaynağını çevrimdışı üretir. Girdi: sabit katalog."""
import json
import math
import struct
import sys
import wave
from pathlib import Path

root=Path(__file__).resolve().parents[1]
rate=16000
with wave.open(sys.argv[1],"wb") as wav:
    wav.setparams((1,2,rate,0,"NONE",""))
    for clip in json.loads((root/"catalog.json").read_text("utf-8")):
        cycle=bytearray()
        for i,level in enumerate(clip["pattern"]):
            step=clip["step"]
            if clip["clip_id"]=="hizlan": step-=i*.036
            if clip["clip_id"]=="yavas": step+=i*.044
            freq=(0,520,320,195)[level]
            if clip["clip_id"]=="ters": freq=680 if level==3 else 220
            for n in range(round(step*rate)):
                t=n/rate
                v=level/3*math.sin(2*math.pi*freq*t)*math.exp(-38*t)
                cycle.extend(struct.pack("<h",round(22500*v)))
        length=(clip["end_s"]-clip["start_s"])*rate*2
        wav.writeframes((cycle*(length//len(cycle)+1))[:length])
