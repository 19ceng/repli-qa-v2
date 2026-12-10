from pathlib import Path
from time import perf_counter

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request, url_for
from werkzeug.exceptions import BadRequest, RequestEntityTooLarge, UnsupportedMediaType

from router import CATALOG, fallback, route

load_dotenv(Path(__file__).with_name(".env"))
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8192


@app.get("/")
def index():
    clips = [
        dict(clip, playback_url=url_for("static", filename=clip["media_file"]))
        if clip.get("media_file") else clip for clip in CATALOG
    ]
    return render_template("index.html", clips=clips)


@app.post("/api/route")
def choose_clip():
    started = perf_counter()
    try:
        payload = request.get_json()
    except (BadRequest, RequestEntityTooLarge, UnsupportedMediaType):
        return jsonify(fallback("Soru geçerli bir JSON isteği olarak okunamadı.", started)), 400
    return jsonify(route(payload.get("question") if isinstance(payload, dict) else None))


if __name__ == "__main__":
    app.run()
