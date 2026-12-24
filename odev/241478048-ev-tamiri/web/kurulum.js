// Kurulum animasyonu: katalogdaki HAZIR MP4'ü oynatır, sabit adım saniyelerine atlar. Hiçbir şey üretmez.
(() => {
  const box = document.getElementById("anim");
  let video = null, stops = [], shown = -1;

  const scenes = (a) => [{ at: 0, title: "Kurulu hâli ve parçalar", text: "Önce parçaları tanı, sonra 6 adımda kur." }, ...a.steps];

  function sync() {
    if (!video) return;
    let i = 0;
    while (i + 1 < stops.length && video.currentTime >= stops[i + 1].at) i++;
    if (i === shown) return;
    shown = i;
    box.querySelector(".kr-say b").textContent = i ? `Adım ${i} / ${stops.length - 1}` : "Parçalar";
    box.querySelector(".kr-say span").textContent = stops[i].title;
    box.querySelector(".kr-say p").textContent = stops[i].text;
    box.querySelectorAll(".kr-ctl button").forEach((b, k) => b.setAttribute("aria-current", k === i ? "step" : "false"));
  }

  window.Kurulum = {
    open(clip) {
      const a = clip.animation;
      this.close();
      stops = scenes(a);
      video = Object.assign(document.createElement("video"), { src: a.src, controls: true, muted: true, playsInline: true });
      video.setAttribute("aria-label", `${clip.title}: adım adım 3D animasyon`);
      const bar = document.createElement("div");
      bar.className = "kr-bar";
      bar.innerHTML = '<div class="kr-say" aria-live="polite"><b></b><span></span><p></p><small></small></div><div class="kr-ctl"></div>';
      bar.querySelector("small").textContent = `3D animasyon: ${a.credit}`;
      stops.forEach((s, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = i || "⟲";
        b.setAttribute("aria-label", i ? `Adım ${i}: ${s.title}` : "Baştan");
        b.onclick = () => { video.currentTime = s.at; video.play().catch(() => {}); };
        bar.querySelector(".kr-ctl").append(b);
      });
      box.replaceChildren(video, bar);
      box.hidden = false;
      video.addEventListener("timeupdate", sync);
      video.addEventListener("seeked", sync);
      sync();
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.play().catch(() => {});
    },
    close() {
      if (video) { video.pause(); video.removeAttribute("src"); video.load(); }
      video = null; shown = -1;
      box.replaceChildren();
      box.hidden = true;
    },
  };
})();
