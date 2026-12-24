// Kurulum animasyonu: Arçelik RS 3121 robot süpürge. ÖNCEDEN ÇİZİLDİ, soru anında üretilmez.
// Akış: bütün ürün -> bir anda parçalarına ayrılır (adları yazar) -> Adım 1, 2, 3... kurulur.
// Adım başlıkları ve metinleri catalog.json'daki sabit "steps" alanından gelir.
(() => {
  const SVG = `
<svg class="kr-svg" viewBox="0 0 800 375" role="img" aria-label="RS 3121 robot süpürge kurulum animasyonu">
  
  <g class="kp" data-p="room"><path d="M-600,140H1400V900H-600Z" fill="#b98f62"/><path d="M-600,140H1400" stroke="#f3ebde" stroke-width="7"/>
    <path d="M-600,205H1400M-600,285H1400M130,140L60,450M400,140V450M670,140L740,450" stroke="#a57c51" stroke-width="1.5" opacity=".55"/></g>
  <g class="kp" data-p="zone"><path d="M-190,0A190,205 0 0 0 190,0Z" fill="#fff" opacity=".22"/><path d="M-190,0A190,205 0 0 0 190,0" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 8" stroke-linecap="round"/>
    <path d="M-185,14H-62M62,14H185M0,42V196" stroke="#fff" stroke-width="2.5"/>
    <g class="kr-m"><text x="-124" y="36">1 m</text><text x="124" y="36">1 m</text><text x="30" y="130">2 m</text></g></g>
  <g class="kp" data-p="wifi"><path d="M-26,-14Q0,-38 26,-14M-16,-3Q0,-18 16,-3" fill="none" stroke="#2f7d4f" stroke-width="6" stroke-linecap="round"/><circle cy="9" r="5" fill="#2f7d4f"/><text class="kr-t" y="36">Wi-Fi</text></g>
  <g class="kp" data-p="socket"><rect x="-26" y="-26" width="52" height="52" rx="8" fill="#fbf8f3" stroke="#bfb3a1" stroke-width="2"/><circle r="17" fill="#ebe4d8"/><circle cx="-7" r="3" fill="#5b5146"/><circle cx="7" r="3" fill="#5b5146"/></g>
  <path class="kr-cord" fill="none" stroke="#26221e" stroke-width="4" stroke-linecap="round"/>
  <g class="kp" data-p="dock"><path d="M-54,8H54L66,36H24Q20,22 0,22Q-20,22 -24,36H-66Z" fill="#1c1917"/><rect x="-50" y="-54" width="100" height="66" rx="11" fill="#37322d"/>
    <rect x="-38" y="-45" width="76" height="34" rx="9" fill="#141210"/><circle class="kr-led" cx="0" cy="-28" r="5"/><path d="M-20,10V20M20,10V20" stroke="#e0b25a" stroke-width="6"/><text class="kl" x="62" y="-20" text-anchor="start">Şarj istasyonu</text></g>
  <g class="kp" data-p="adaptor"><path d="M-7,-20V-8M7,-20V-8" stroke="#a9a29a" stroke-width="4"/><rect x="-18" y="-13" width="36" height="32" rx="7" fill="#26221e"/><text class="kl" y="42">Adaptör</text></g>
  <g class="kp" data-p="paspas"><path d="M-62,-6Q0,-34 62,-6L50,18Q0,-2 -50,18Z" fill="#26221e"/><text class="kl" y="42">Paspas aparatı</text></g>
  <g class="kp" data-p="bez"><path d="M-58,-16Q0,-42 58,-16L47,6Q0,-13 -47,6Z" fill="#4a90c4"/><path d="M-58,2Q0,-24 58,2L47,24Q0,5 -47,24Z" fill="#6db0de"/><text class="kl" y="48">Paspas bezleri</text></g>
  <g class="kp" data-p="kumanda"><rect x="-17" y="-38" width="34" height="76" rx="9" fill="#26221e"/><rect x="-11" y="-31" width="22" height="19" rx="3" fill="#8fa89a"/><g fill="#b7aea3"><circle cy="4" r="6"/><circle cx="-8" cy="20" r="3"/><circle cx="8" cy="20" r="3"/><circle cy="28" r="3"/></g><text class="kl" y="60">Kumanda</text></g>
  ${["fircaL", "fircaR"].map((p) => `<g class="kp" data-p="${p}"><g transform="scale(1,.55)"><g class="kr-brush">${[0, 120, 240].map((a) => `<path transform="rotate(${a})" d="M0,0L-7,-48H7Z" fill="#26221e"/><path transform="rotate(${a})" d="M-8,-47L-12,-60M0,-47V-62M8,-47L12,-60" stroke="#26221e" stroke-width="2.5"/>`).join("")}<circle r="11" fill="#ff7a1a"/></g></g><text class="kl" y="50">Yan fırça</text></g>`).join("")}
  <g class="kp" data-p="robot"><ellipse cy="38" rx="122" ry="38" fill="#3b2a18" opacity=".25"/><path d="M-115,0V24A115,42 0 0 0 115,24V0Z" fill="#cfc9c0"/><path d="M-92,28A115,42 0 0 0 92,28V41A115,42 0 0 1 -92,41Z" fill="#211d1a"/>
    <ellipse rx="115" ry="42" fill="#faf8f4" stroke="#c9c1b5" stroke-width="2"/><path d="M-70,-32Q0,-6 70,-32" fill="none" stroke="#ddd6cb" stroke-width="2"/><rect x="-17" y="-6" width="34" height="14" rx="5" fill="#ece6dc" stroke="#c9c1b5"/><circle class="kr-led kr-rled" cy="1" r="3.5"/><text y="27" class="kr-id">RS 3121</text><text class="kl" y="92">Robot gövdesi</text></g>
  ${["sungerL", "sungerR"].map((p) => `<g class="kp" data-p="${p}"><rect x="-13" y="-25" width="26" height="50" rx="5" fill="#e4574c"/><g fill="#c5443a"><circle cx="-5" cy="-13" r="2"/><circle cx="5" cy="-3" r="2"/><circle cx="-4" cy="10" r="2"/><circle cx="6" cy="16" r="2"/></g><text class="kl" y="45">Koruyucu sünger</text></g>`).join("")}
  <g class="kp" data-p="oyuncak"><rect x="-30" y="-14" width="60" height="22" rx="8" fill="#2e9e7e"/><circle cx="-16" cy="10" r="8" fill="#26221e"/><circle cx="16" cy="10" r="8" fill="#26221e"/><path d="M-16,-14L-8,-27H12L18,-14Z" fill="#8fd6c0"/></g>
  <g class="kp" data-p="kablo"><path d="M-50,8C-28,-24 -12,30 8,2S40,-14 50,8" fill="none" stroke="#26221e" stroke-width="5" stroke-linecap="round"/><rect x="45" y="1" width="18" height="13" rx="3" fill="#26221e"/></g>
  <g class="kp" data-p="perde"><path d="M-60,0H60V310Q45,298 30,310Q15,298 0,310Q-15,298 -30,310Q-45,298 -60,310Z" fill="#8d6c93"/><path d="M-30,0V304M0,0V304M30,0V304" stroke="#745579" stroke-width="4"/></g>
  <g class="kp" data-p="ring"><circle r="30" fill="none" stroke="#ff7a1a" stroke-width="6"/></g>
  <g class="kp" data-p="tamam"><circle r="34" fill="#2f7d4f"/><path d="M-15,1L-4,13L17,-12" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>
</svg>
<div class="kr-bar">
  <div class="kr-say" aria-live="polite"><b id="kr-badge"></b><span id="kr-title"></span><p id="kr-text"></p></div>
  <div class="kr-ctl"><button type="button" data-k="prev" aria-label="Önceki adım">‹</button><button type="button" data-k="play">Duraklat</button><button type="button" data-k="next" aria-label="Sonraki adım">›</button></div>
</div>`;

  const box = document.getElementById("anim");
  box.innerHTML = SVG;
  const $k = (s) => box.querySelector(s);
  const P = Object.fromEntries([...box.querySelectorAll(".kp")].map((g) => [g.dataset.p, g]));
  const pos = {};
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Parça durumu: [x, y, ölçek, dönüş, görünürlük]
  function put(state) {
    for (const [n, [x, y, s = 1, r = 0, o = 1]] of Object.entries(state)) {
      pos[n] = [x, y, s];
      P[n].style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;
      P[n].style.opacity = o;
    }
  }
  const HIDE = { room: [0, 0, 1, 0, 0], zone: [400, 125, 1, 0, 0], wifi: [250, 70, 1, 0, 0], socket: [600, 95, 1, 0, 0], dock: [400, 180, 1, 0, 0], adaptor: [600, 95, 1, 0, 0],
    paspas: [400, 230, .4, 0, 0], bez: [400, 230, .4, 0, 0], kumanda: [400, 230, .4, 0, 0], fircaL: [322, 262, 1, 0, 0], fircaR: [478, 262, 1, 0, 0], robot: [400, 225, 1, 0, 0],
    sungerL: [278, 238, 1, 0, 0], sungerR: [522, 238, 1, 0, 0], oyuncak: [230, 290, 1, 0, 0], kablo: [540, 320, 1, 0, 0], perde: [715, 0, 1, 0, 0], ring: [400, 200, .3, 0, 0], tamam: [250, 185, .3, 0, 0] };
  // Robot + ona takılı iki fırça birlikte hareket eder
  const bot = (x, y, s = 1) => ({ robot: [x, y, s], fircaL: [x - 80 * s, y + 38 * s, s], fircaR: [x + 80 * s, y + 38 * s, s] });

  // Sahne = [süre ms, sınıflar, [gecikme ms, işlem], ...]; ilk işlem sahnenin başlangıç duruşudur
  const flag = (c, on = true) => () => box.classList.toggle(c, on);
  const click = (x, y) => () => { put({ ring: [x, y, .3, 0, 0] }); P.ring.classList.remove("hit"); P.ring.style.setProperty("--at", `translate(${x}px,${y}px)`); void P.ring.getBoundingClientRect(); P.ring.classList.add("hit"); };
  const SCENES = [
    { ms: 2600, badge: "Arçelik RS 3121", title: "Kurulu hâli", text: "Önce parçalarına ayıralım.", go: [
      [0, () => { flag("cord")(); flag("led")(); flag("dok")(); put({ ...HIDE, ...bot(400, 225), dock: [400, 165], socket: [600, 95], adaptor: [600, 95], sungerL: [278, 238], sungerR: [522, 238] }); }],
      [2050, flag("shake")]] },
    { ms: 6200, badge: "Parçalar", title: "Kutudan çıkanlar", text: "Kurulumda sırayla bunları kullanacağız.", go: [
      [0, () => { flag("boom")(); flag("names")(); put({ ...HIDE, robot: [400, 190], dock: [400, 72], adaptor: [650, 82], fircaL: [305, 316], fircaR: [495, 316], sungerL: [185, 180], sungerR: [615, 180], kumanda: [85, 95], paspas: [110, 285], bez: [690, 285] }); }]] },
    { ms: 4600, go: [
      [0, () => put({ ...HIDE, robot: [400, 205], sungerL: [278, 218], sungerR: [522, 218] })],
      [1100, () => { click(278, 218)(); put({ sungerL: [135, 190, 1, -22] }); }], [1900, () => { click(522, 218)(); put({ sungerR: [665, 190, 1, 22] }); }],
      [3300, () => put({ sungerL: [60, 150, .8, -40, 0], sungerR: [740, 150, .8, 40, 0] })]] },
    { ms: 5000, go: [
      [0, () => put({ ...HIDE, robot: [400, 150], fircaL: [300, 320], fircaR: [500, 320] })],
      [1000, () => put({ fircaL: [320, 188] })], [1700, click(320, 188)], [2300, () => put({ fircaR: [480, 188] })], [3000, click(480, 188)], [3400, flag("spin")]] },
    { ms: 5400, go: [
      [0, () => put({ ...HIDE, ...bot(150, 270, .62), dock: [410, 235, 1.15], adaptor: [600, 260, 1.1], socket: [640, 105, 1.2] })],
      [1100, () => { flag("cord")(); click(452, 245)(); }], [2300, () => put({ adaptor: [640, 105, 1.1] })], [3000, () => { click(640, 105)(); flag("led")(); }]] },
    { ms: 5600, go: [
      [0, () => { flag("cord")(); flag("led")(); put({ ...HIDE, room: [0, 0], dock: [240, 260, .95], adaptor: [540, 72, .85], socket: [540, 72, .95] }); }],
      [900, () => put({ dock: [400, 122, .85] })], [1900, () => put({ zone: [400, 125] })], [3000, () => put({ wifi: [250, 70] })]] },
    { ms: 4400, go: [
      [0, () => { flag("cord")(); put({ ...HIDE, room: [0, 0], zone: [400, 125, 1, 0, .35], dock: [400, 122, .85], adaptor: [540, 72, .85], socket: [540, 72, .95], ...bot(400, 315, .85) }); }],
      [900, () => put(bot(400, 178, .85))], [2100, () => { click(400, 150)(); flag("led")(); flag("dok")(); }]] },
    { ms: 7000, go: [
      [0, () => { flag("cord")(); flag("led")(); flag("dok")(); put({ ...HIDE, room: [0, 0], dock: [400, 122, .85], adaptor: [540, 72, .85], socket: [540, 72, .95], ...bot(400, 178, .85), oyuncak: [230, 290], kablo: [500, 320], perde: [715, 0] }); }],
      [900, () => put({ oyuncak: [-80, 210, 1, -30] })], [1600, () => put({ kablo: [520, 520, 1, 40, 0] })], [2400, flag("perde-yukari")],
      [3500, () => { flag("spin")(); put(bot(400, 285, .85)); }], [4500, () => put(bot(250, 285, .85))], [5500, () => put({ tamam: [250, 185, 1] })]] },
  ];
  const FLAGS = ["cord", "led", "dok", "shake", "boom", "names", "spin", "perde-yukari"];

  let steps = [], i = 0, timers = [], next = 0, playing = true, raf = 0;
  const clear = () => { timers.forEach(clearTimeout); clearTimeout(next); timers = []; };

  function run(n) {
    clear();
    i = Math.max(0, Math.min(SCENES.length - 1, n));
    const sc = SCENES[i], st = steps[i - 2];
    box.classList.remove(...FLAGS);
    $k("#kr-badge").textContent = st ? `Adım ${i - 1} / ${steps.length}` : sc.badge;
    $k("#kr-title").textContent = st ? st.title : sc.title;
    $k("#kr-text").textContent = st ? st.text : sc.text;
    $k('[data-k="prev"]').disabled = i === 0;
    $k('[data-k="next"]').disabled = i === SCENES.length - 1;
    for (const [t, fn] of sc.go) { if (calm || t === 0) fn(); else timers.push(setTimeout(fn, t)); }
    if (playing && i < SCENES.length - 1) next = setTimeout(() => run(i + 1), sc.ms);
    else if (playing) next = setTimeout(() => setPlay(false), sc.ms);
    label();
  }
  function label() {
    $k('[data-k="play"]').textContent = playing ? "Duraklat" : i === SCENES.length - 1 ? "Baştan" : "Devam";
  }
  function setPlay(on) { playing = on; label(); }

  // Kablo, istasyon ile adaptörün o anki yerini izler
  function cord() {
    const at = (n) => new DOMMatrix(getComputedStyle(P[n]).transform);
    const d = at("dock"), a = at("adaptor");
    const x1 = d.e + 48 * d.a, y1 = d.f, x2 = a.e, y2 = a.f + 16;
    $k(".kr-cord").setAttribute("d", `M${x1},${y1}C${x1 + 50},${y1 + 50} ${x2 - 10},${y2 + 70} ${x2},${y2}`);
    raf = requestAnimationFrame(cord);
  }

  box.addEventListener("click", (e) => {
    const k = e.target.dataset && e.target.dataset.k;
    if (k === "prev") { setPlay(false); run(i - 1); }
    if (k === "next") { setPlay(false); run(i + 1); }
    if (k === "play") {
      if (playing) { clearTimeout(next); setPlay(false); }        // olduğu adımı bitirip bekler
      else { setPlay(true); run(i === SCENES.length - 1 ? 0 : i + 1); }
    }
  });

  window.Kurulum = {
    open(clip) { steps = clip.steps || []; box.hidden = false; playing = !calm; cancelAnimationFrame(raf); cord(); run(0); },
    close() { clear(); cancelAnimationFrame(raf); box.hidden = true; },
  };
})();
