/* 小貓頭鷹學習樂園 — 純前端，紀錄只存在 localStorage，不上傳任何資料。 */
(() => {
  "use strict";

  const ROUND = 10;
  const STORE = "kidsLearn.v1";
  const app = document.getElementById("app");
  const celebrateEl = document.getElementById("celebrate");

  // ---------- storage ----------
  const defaults = () => ({ stars: 0, units: {}, timer: false, sound: true, music: false });
  let data;
  try { data = Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE)) || {}); }
  catch (e) { data = defaults(); }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const unitStat = (id) => (data.units[id] = data.units[id] || { answered: 0, correct: 0, rounds: 0, stars: 0, best: null });

  // ---------- helpers ----------
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content; };

  /** n numbers near `ans` inside [lo, hi], always including ans. */
  function nearNumbers(ans, lo, hi, n = 4) {
    const set = new Set([ans]);
    const offsets = shuffle([-1, 1, -2, 2, -3, 3, 10, -10]);
    for (const o of offsets) { if (set.size >= n) break; const v = ans + o; if (v >= lo && v <= hi) set.add(v); }
    while (set.size < n) set.add(rand(lo, hi));
    return shuffle([...set]);
  }

  // ---------- audio ----------
  let actx = null;
  const ctx = () => { if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (C) actx = new C(); } if (actx && actx.state === "suspended") actx.resume(); return actx; };
  function tone(freq, start, dur, type = "sine", vol = 0.18) {
    const c = ctx(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    const t = c.currentTime + start;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  // Optional sound files made with Muse; synthesized fallback if missing.
  const files = {};
  function probeAudio(name, src) {
    const a = new Audio(); a.preload = "auto";
    a.addEventListener("canplaythrough", () => { files[name] = a; if (name === "bgm") syncMusic(); }, { once: true });
    a.addEventListener("error", () => {}, { once: true });
    a.src = src;
  }
  probeAudio("correct", "assets/correct.mp3");
  probeAudio("bgm", "assets/bgm.mp3");
  function playFile(name) {
    const a = files[name]; if (!a) return false;
    try { a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {}); return true; } catch (e) { return false; }
  }
  const sfx = {
    correct() { if (!data.sound) return; if (!playFile("correct")) { tone(784, 0, 0.18, "triangle"); tone(988, 0.1, 0.18, "triangle"); tone(1319, 0.2, 0.35, "triangle"); } },
    gentle() { if (!data.sound) return; tone(440, 0, 0.22, "sine", 0.12); tone(392, 0.16, 0.3, "sine", 0.1); },
    fanfare() { if (!data.sound) return; [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.25, "triangle", 0.16)); },
    tap() { if (!data.sound) return; tone(660, 0, 0.06, "sine", 0.08); },
  };
  function syncMusic() {
    const a = files.bgm; if (!a) return;
    a.loop = true; a.volume = 0.25;
    if (data.music) { const p = a.play(); if (p && p.catch) p.catch(() => {}); } else a.pause();
  }

  // ---------- speech ----------
  let enVoice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const vs = speechSynthesis.getVoices();
    enVoice = vs.find((v) => /en[-_]US/i.test(v.lang) && /female|samantha|aria|jenny|google us/i.test(v.name)) ||
      vs.find((v) => /en[-_]US/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)) || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text) {
    if (!("speechSynthesis" in window) || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US"; u.rate = 0.8; u.pitch = 1.1;
      if (enVoice) u.voice = enVoice;
      speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  // ---------- pictures (drawn in SVG / emoji, no external images) ----------
  const SHAPES = {
    circle: { zh: "圓形", svg: (c) => `<circle cx="50" cy="50" r="40" fill="${c}"/>` },
    square: { zh: "正方形", svg: (c) => `<rect x="12" y="12" width="76" height="76" rx="4" fill="${c}"/>` },
    triangle: { zh: "三角形", svg: (c) => `<polygon points="50,8 92,88 8,88" fill="${c}"/>` },
    rectangle: { zh: "長方形", svg: (c) => `<rect x="4" y="25" width="92" height="50" rx="4" fill="${c}"/>` },
    star: { zh: "星形", svg: (c) => `<polygon points="50,5 61,38 96,38 68,59 79,93 50,72 21,93 32,59 4,38 39,38" fill="${c}"/>` },
    heart: { zh: "愛心", svg: (c) => `<path d="M50 88 C10 60 4 38 16 24 C28 10 46 16 50 30 C54 16 72 10 84 24 C96 38 90 60 50 88Z" fill="${c}"/>` },
    diamond: { zh: "菱形", svg: (c) => `<polygon points="50,5 88,50 50,95 12,50" fill="${c}"/>` },
    oval: { zh: "橢圓形", svg: (c) => `<ellipse cx="50" cy="50" rx="46" ry="30" fill="${c}"/>` },
  };
  const SHAPE_COLORS = ["#ff6b6b", "#4dabf7", "#51cf66", "#fcc419", "#cc5de8", "#ff922b", "#20c997"];
  const shapeSvg = (k, c) => `<svg viewBox="0 0 100 100" role="img" aria-label="${SHAPES[k].zh}">${SHAPES[k].svg(c)}</svg>`;

  function clockSvg(hr, min, size = "") {
    const ha = ((hr % 12) + min / 60) * 30, ma = min * 6;
    let ticks = "";
    for (let i = 1; i <= 12; i++) {
      const a = (i * 30 - 90) * Math.PI / 180;
      ticks += `<text x="${(50 + 36 * Math.cos(a)).toFixed(1)}" y="${(50 + 36 * Math.sin(a) + 4.5).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="#2b3a55">${i}</text>`;
    }
    return `<svg viewBox="0 0 100 100" ${size} role="img" aria-label="時鐘">
      <circle cx="50" cy="50" r="47" fill="#fff" stroke="#ff922b" stroke-width="5"/>
      ${ticks}
      <line x1="50" y1="50" x2="50" y2="22" stroke="#4dabf7" stroke-width="3.5" stroke-linecap="round" transform="rotate(${ma} 50 50)"/>
      <line x1="50" y1="50" x2="50" y2="31" stroke="#e03131" stroke-width="6" stroke-linecap="round" transform="rotate(${ha} 50 50)"/>
      <circle cx="50" cy="50" r="4" fill="#2b3a55"/></svg>`;
  }

  const blobSvg = (fill) => `<svg viewBox="0 0 100 100" role="img" aria-label="顏色"><path d="M50 8 C74 6 94 24 92 50 C90 76 72 94 48 92 C22 90 6 72 8 48 C10 24 26 10 50 8Z" fill="${fill}" stroke="#2b3a55" stroke-width="3"/><ellipse cx="34" cy="32" rx="10" ry="6" fill="#fff" opacity=".45"/></svg>`;

  const NUM_EMOJI = ["🍎", "⭐", "🐟", "🌸", "🚗", "🎈", "🍪", "🐞", "⚽", "🧁"];

  // ---------- English words ----------
  const WORDS = {
    animals: { zh: "動物", icon: "🐶", list: [
      ["cat", "貓", "🐱"], ["dog", "狗", "🐶"], ["bird", "鳥", "🐦"], ["fish", "魚", "🐟"], ["rabbit", "兔子", "🐰"],
      ["pig", "豬", "🐷"], ["cow", "牛", "🐮"], ["duck", "鴨子", "🦆"], ["lion", "獅子", "🦁"], ["elephant", "大象", "🐘"]] },
    colors: { zh: "顏色", icon: "🎨", list: [
      ["red", "紅色", "#e03131"], ["orange", "橘色", "#ff922b"], ["yellow", "黃色", "#ffd43b"], ["green", "綠色", "#40c057"], ["blue", "藍色", "#1c7ed6"],
      ["purple", "紫色", "#9c36b5"], ["pink", "粉紅色", "#f783ac"], ["brown", "咖啡色", "#8d5a2b"], ["black", "黑色", "#212529"], ["white", "白色", "#ffffff"]] },
    fruits: { zh: "水果", icon: "🍎", list: [
      ["apple", "蘋果", "🍎"], ["banana", "香蕉", "🍌"], ["orange", "柳橙", "🍊"], ["grapes", "葡萄", "🍇"], ["strawberry", "草莓", "🍓"],
      ["watermelon", "西瓜", "🍉"], ["pear", "梨子", "🍐"], ["peach", "桃子", "🍑"], ["lemon", "檸檬", "🍋"], ["cherry", "櫻桃", "🍒"]] },
    numbers: { zh: "數字", icon: "🔟", list: [
      ["one", "一", 1], ["two", "二", 2], ["three", "三", 3], ["four", "四", 4], ["five", "五", 5],
      ["six", "六", 6], ["seven", "七", 7], ["eight", "八", 8], ["nine", "九", 9], ["ten", "十", 10]] },
  };
  function wordPic(cat, item, inOption = false) {
    if (cat === "colors") return blobSvg(item[2]);
    if (cat === "numbers") {
      const n = item[2];
      return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="font-size:${inOption ? "1em" : "clamp(90px,24vw,140px)"};font-weight:900;line-height:1">${n}</span><span class="dots" style="font-size:${inOption ? "14px" : "22px"};max-width:${inOption ? "120px" : "200px"}">${"🟠".repeat(n)}</span></div>`;
    }
    return `<span class="${inOption ? "" : "emoji-pic"}">${item[2]}</span>`;
  }

  // ---------- question generators ----------
  // Each returns { prompt (html), options: [{label, value, speak?, cls?}], answer, answerText, speak?, cols?, onShow? }
  const GEN = {
    count() {
      const n = rand(1, 20), e = pick(NUM_EMOJI);
      let cells = "";
      for (let i = 0; i < n; i++) { cells += `<span>${e}</span>`; if (i % 10 === 9 && i !== n - 1) cells += `<span class="gap"></span>`; }
      return {
        prompt: `<div class="q-text">數一數，有幾個 ${e}？</div><div class="count-grid ${n > 10 ? "many" : ""}">${cells}</div>`,
        options: nearNumbers(n, 1, 20).map((v) => ({ label: v, value: v })),
        answer: n, answerText: String(n),
      };
    },
    addsub(max) {
      let a, b, op, ans;
      if (Math.random() < 0.5) {
        op = "+";
        if (max === 10) { a = rand(1, 9); b = rand(1, 10 - a); }
        else { do { a = rand(1, 19); b = rand(1, 20 - a); } while (a + b <= 10); }
        ans = a + b;
      } else {
        op = "−";
        if (max === 10) { a = rand(2, 10); b = rand(1, a); }
        else { a = rand(11, 20); b = rand(1, a); }
        ans = a - b;
      }
      const helper = max === 10
        ? `<div class="dots" aria-hidden="true">${op === "+" ? "🔵".repeat(a) + "🟡".repeat(b) : "🔵".repeat(a - b) + "⚪".repeat(b)}</div>`
        : "";
      return {
        prompt: `<div class="q-text">算一算</div><div class="q-equation">${a} ${op} ${b} = <span class="blank">?</span></div>${helper}`,
        options: nearNumbers(ans, 0, max).map((v) => ({ label: v, value: v })),
        answer: ans, answerText: `${a} ${op} ${b} = ${ans}`,
      };
    },
    compare() {
      const a = rand(1, 20); let b = Math.random() < 0.2 ? a : rand(1, 20);
      if (b === a && Math.random() < 0.5) b = Math.min(20, a + 1);
      const ans = a > b ? ">" : a < b ? "<" : "=";
      const dots = (n) => `<div class="dots" aria-hidden="true" style="max-width:150px;font-size:16px">${"🍓".repeat(n)}</div>`;
      return {
        prompt: `<div class="q-text">比一比，中間要放哪個符號？</div>
          <div class="compare-row">
            <div class="compare-side"><div class="q-big">${a}</div>${dots(a)}</div>
            <div class="compare-box">?</div>
            <div class="compare-side"><div class="q-big">${b}</div>${dots(b)}</div>
          </div>`,
        options: [
          { label: `＞<small style="font-size:.5em">大於</small>`, value: ">" },
          { label: `＝<small style="font-size:.5em">等於</small>`, value: "=" },
          { label: `＜<small style="font-size:.5em">小於</small>`, value: "<" },
        ],
        cols: 3, answer: ans, answerText: `${a} ${ans === ">" ? "＞" : ans === "<" ? "＜" : "＝"} ${b}`,
      };
    },
    shapes() {
      const keys = Object.keys(SHAPES), k = pick(keys);
      const choices = shuffle([k, ...shuffle(keys.filter((x) => x !== k)).slice(0, 3)]);
      if (Math.random() < 0.5) {
        return {
          prompt: `<div class="q-text">這是什麼形狀？</div><div class="pic">${shapeSvg(k, pick(SHAPE_COLORS))}</div>`,
          options: choices.map((c) => ({ label: SHAPES[c].zh, value: c, cls: "word" })),
          answer: k, answerText: SHAPES[k].zh,
        };
      }
      const cols = shuffle(SHAPE_COLORS);
      return {
        prompt: `<div class="q-text">哪一個是「${SHAPES[k].zh}」？</div>`,
        options: choices.map((c, i) => ({ label: shapeSvg(c, cols[i % cols.length]), value: c, cls: "pic-opt" })),
        answer: k, answerText: SHAPES[k].zh,
      };
    },
    clock() {
      const hr = rand(1, 12), min = Math.random() < 0.5 ? 0 : 30;
      const name = (H, M) => `${H} 點${M ? "半" : ""}`;
      const key = (H, M) => `${H}:${M}`;
      const set = new Map([[key(hr, min), [hr, min]]]);
      set.set(key(hr, 30 - min), [hr, 30 - min]);
      while (set.size < 4) { const H = rand(1, 12), M = pick([0, 30]); set.set(key(H, M), [H, M]); }
      const opts = shuffle([...set.values()]);
      if (Math.random() < 0.55) {
        return {
          prompt: `<div class="q-text">時鐘上是幾點？</div><div class="pic">${clockSvg(hr, min)}</div>`,
          options: opts.map(([H, M]) => ({ label: name(H, M), value: key(H, M), cls: "word" })),
          answer: key(hr, min), answerText: name(hr, min),
        };
      }
      return {
        prompt: `<div class="q-text">哪一個時鐘是「${name(hr, min)}」？</div>`,
        options: opts.map(([H, M]) => ({ label: clockSvg(H, M), value: key(H, M), cls: "pic-opt" })),
        answer: key(hr, min), answerText: name(hr, min),
      };
    },
    letters() {
      const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      const L = pick(A.split(""));
      const others = shuffle(A.split("").filter((x) => x !== L)).slice(0, 3);
      const upperFirst = Math.random() < 0.5;
      const show = upperFirst ? L : L.toLowerCase();
      return {
        prompt: `<div class="q-text">找出${upperFirst ? "小寫" : "大寫"}的好朋友！</div>
          <div class="q-big" style="font-family:'Comic Sans MS','Chalkboard SE',Arial,sans-serif">${show}</div>
          <button class="btn speak-btn" data-say="${L}" aria-label="聽發音">🔊</button>`,
        options: shuffle([L, ...others]).map((x) => ({
          label: `<span style="font-family:'Comic Sans MS','Chalkboard SE',Arial,sans-serif">${upperFirst ? x.toLowerCase() : x}</span>`,
          value: x, speak: x,
        })),
        answer: L, answerText: `${L} ${L.toLowerCase()}`, speak: L,
      };
    },
    words(cat) {
      const list = WORDS[cat].list, item = pick(list);
      const choices = shuffle([item, ...shuffle(list.filter((x) => x !== item)).slice(0, 3)]);
      return {
        prompt: `<div class="q-text">這是哪個英文字？</div><div class="pic">${wordPic(cat, item)}</div><div class="zh" data-reveal="${esc(item[1])}"></div>`,
        options: choices.map((c) => ({ label: c[0], value: c[0], speak: c[0], cls: "word" })),
        answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0],
      };
    },
    listen(cat) {
      const list = WORDS[cat].list, item = pick(list);
      const choices = shuffle([item, ...shuffle(list.filter((x) => x !== item)).slice(0, 3)]);
      return {
        prompt: `<div class="q-text">聽一聽，選出正確的圖！</div>
          <button class="btn speak-btn" data-say="${esc(item[0])}" style="font-size:54px;min-height:110px;min-width:150px" aria-label="再聽一次">🔊</button>
          <div class="zh" data-reveal="${esc(item[0])}（${esc(item[1])}）"></div>`,
        options: choices.map((c) => ({ label: wordPic(cat, c, true), value: c[0], cls: "pic-opt", aria: c[1] })),
        answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0], autoSpeak: true,
      };
    },
  };

  // ---------- units ----------
  const UNITS = {
    count: { area: "math", name: "數一數", icon: "🔢", gen: () => GEN.count() },
    add10: { area: "math", name: "10 以內加減", icon: "➕", gen: () => GEN.addsub(10) },
    add20: { area: "math", name: "20 以內加減", icon: "🧮", gen: () => GEN.addsub(20) },
    compare: { area: "math", name: "比大小", icon: "⚖️", gen: () => GEN.compare() },
    shapes: { area: "math", name: "認識形狀", icon: "🔺", gen: () => GEN.shapes() },
    clock: { area: "math", name: "認識時鐘", icon: "🕒", gen: () => GEN.clock() },
    letters: { area: "eng", name: "大小寫配對", icon: "🔤", gen: () => GEN.letters() },
  };
  for (const [cat, w] of Object.entries(WORDS)) {
    UNITS[`words-${cat}`] = { area: "eng", group: "words", cat, name: `看圖選字・${w.zh}`, icon: w.icon, gen: () => GEN.words(cat) };
    UNITS[`listen-${cat}`] = { area: "eng", group: "listen", cat, name: `聽音選圖・${w.zh}`, icon: w.icon, gen: () => GEN.listen(cat) };
  }

  // ---------- celebration ----------
  const PRAISE = ["答對了！", "好棒！", "太厲害了！", "你真聰明！", "Great!", "Good job!", "讚喔！"];
  function celebrate(text) {
    celebrateEl.innerHTML = "";
    celebrateEl.hidden = false;
    celebrateEl.appendChild(h(`<div class="praise">${esc(text || pick(PRAISE))}</div>`));
    const bits = ["⭐", "🌟", "✨", "🎉", "💖", "🎈"];
    for (let i = 0; i < 14; i++) {
      const b = document.createElement("span");
      b.className = "bit"; b.textContent = pick(bits);
      const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 180;
      b.style.left = "50%"; b.style.top = "40%";
      b.style.setProperty("--dx", `${Math.cos(ang) * dist}px`);
      b.style.setProperty("--dy", `${Math.sin(ang) * dist}px`);
      b.style.setProperty("--rot", `${rand(-180, 180)}deg`);
      celebrateEl.appendChild(b);
    }
    clearTimeout(celebrate.t);
    celebrate.t = setTimeout(() => { celebrateEl.hidden = true; celebrateEl.innerHTML = ""; }, 1150);
  }

  // ---------- rendering ----------
  let timerHandle = null;
  const stopTimer = () => { clearInterval(timerHandle); timerHandle = null; };
  const fmtTime = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const starText = (n) => "⭐".repeat(n);

  function render(html) {
    stopTimer();
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    { clearTimeout(celebrate.t); celebrateEl.hidden = true; celebrateEl.innerHTML = ""; }
    app.innerHTML = "";
    app.appendChild(h(html));
    window.scrollTo(0, 0);
  }

  function topbar(title, back) {
    return `<div class="topbar">
      ${back ? `<button class="btn" data-go="${back}" aria-label="回上一頁">⬅️</button>` : ""}
      <div class="title">${title}</div>
      <div class="star-badge" aria-label="星星數">⭐ <span id="starCount">${data.stars}</span></div>
    </div>`;
  }

  const mascotHtml = () => `<img class="mascot" src="assets/mascot.png" alt="小貓頭鷹老師" onerror="this.onerror=null;this.src='data:image/svg+xml,${encodeURIComponent(OWL_SVG)}'">`;
  const OWL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><ellipse cx="100" cy="118" rx="70" ry="74" fill="#b07a4f"/><ellipse cx="100" cy="135" rx="44" ry="50" fill="#f3d9b1"/><path d="M40 60 L58 92 L74 66Z M160 60 L142 92 L126 66Z" fill="#b07a4f"/><circle cx="72" cy="95" r="27" fill="#fff"/><circle cx="128" cy="95" r="27" fill="#fff"/><circle cx="76" cy="98" r="12" fill="#2b3a55"/><circle cx="124" cy="98" r="12" fill="#2b3a55"/><circle cx="80" cy="93" r="4" fill="#fff"/><circle cx="128" cy="93" r="4" fill="#fff"/><path d="M92 118 L108 118 L100 132Z" fill="#ff922b"/><ellipse cx="56" cy="122" rx="9" ry="5" fill="#ff8fab" opacity=".7"/><ellipse cx="144" cy="122" rx="9" ry="5" fill="#ff8fab" opacity=".7"/><rect x="62" y="30" width="76" height="12" rx="3" fill="#2b3a55"/><polygon points="100,14 146,32 100,48 54,32" fill="#2b3a55"/><line x1="138" y1="33" x2="146" y2="58" stroke="#ffd43b" stroke-width="4"/><circle cx="146" cy="60" r="5" fill="#ffd43b"/></svg>`;

  function showHome() {
    render(`
      <div class="topbar"><div class="title"></div><div class="star-badge" aria-label="星星數">⭐ <span id="starCount">${data.stars}</span></div></div>
      <div class="hero">${mascotHtml()}<div><h1>小貓頭鷹學習樂園</h1><p>一起來玩數學和英文吧！</p></div></div>
      <div class="areas">
        <button class="btn area-btn math" data-go="area:math"><span class="big">🔢</span>數學<small>數數・加減・形狀・時鐘</small></button>
        <button class="btn area-btn eng" data-go="area:eng"><span class="big">🔤</span>英文<small>字母・單字・聽一聽</small></button>
      </div>
      <div class="home-tools">
        <button class="btn small toggle" id="tTimer" aria-pressed="${data.timer}">⏱️ 計時挑戰：${data.timer ? "開" : "關"}</button>
        <button class="btn small toggle" id="tSound" aria-pressed="${data.sound}">🔔 音效：${data.sound ? "開" : "關"}</button>
        ${files.bgm ? `<button class="btn small toggle" id="tMusic" aria-pressed="${data.music}">🎵 音樂：${data.music ? "開" : "關"}</button>` : ""}
      </div>
      <button class="btn small parent-link" data-go="parent">👪 家長小角落</button>
    `);
    document.getElementById("tTimer").onclick = () => { data.timer = !data.timer; save(); showHome(); };
    document.getElementById("tSound").onclick = () => { data.sound = !data.sound; save(); sfx.tap(); showHome(); };
    const tm = document.getElementById("tMusic");
    if (tm) tm.onclick = () => { data.music = !data.music; save(); syncMusic(); showHome(); };
  }

  function unitCard(id) {
    const u = UNITS[id], s = data.units[id];
    return `<button class="btn game-btn" data-go="play:${id}" data-unit="${id}">
      <span class="gicon">${u.icon}</span><span class="gname">${u.name.replace(/^.*・/, "")}</span>
      <span class="gstars">${s && s.stars ? `已得 ⭐×${s.stars}` : "還沒玩過"}</span></button>`;
  }

  function showArea(area) {
    if (area === "math") {
      render(`${topbar("🔢 數學", "home")}
        <div class="games math">${Object.keys(UNITS).filter((k) => UNITS[k].area === "math").map(unitCard).join("")}</div>`);
    } else {
      render(`${topbar("🔤 英文", "home")}
        <div class="games eng">
          ${unitCard("letters")}
          <button class="btn game-btn" data-go="cats:words"><span class="gicon">🖼️</span><span class="gname">看圖選字</span><span class="gstars">動物・顏色・水果・數字</span></button>
          <button class="btn game-btn" data-go="cats:listen"><span class="gicon">👂</span><span class="gname">聽音選圖</span><span class="gstars">動物・顏色・水果・數字</span></button>
        </div>`);
    }
  }

  function showCats(group) {
    const title = group === "words" ? "🖼️ 看圖選字" : "👂 聽音選圖";
    render(`${topbar(title, "area:eng")}
      <div class="games eng">${Object.keys(WORDS).map((c) => unitCard(`${group}-${c}`)).join("")}</div>`);
  }

  // ---------- game ----------
  let game = null;

  function startGame(id) {
    const u = UNITS[id];
    game = { id, u, i: 0, correct: 0, start: Date.now(), back: u.group ? `cats:${u.group}` : `area:${u.area}`, seen: new Set() };
    nextQuestion();
  }

  function nextQuestion() {
    const g = game;
    if (g.i >= ROUND) return finishGame();
    let q, tries = 0;
    do { q = g.u.gen(); tries++; } while (g.seen.has(String(q.answer) + q.prompt.length) && tries < 8);
    g.seen.add(String(q.answer) + q.prompt.length);
    g.q = q; g.answered = false;

    const colsCls = q.cols === 3 ? "three" : q.options.length === 4 ? "four" : "";
    render(`
      <div class="topbar">
        <button class="btn" data-go="${g.back}" aria-label="離開">⬅️</button>
        <div class="title">${g.u.icon} ${g.u.name}</div>
        ${data.timer ? `<div class="timer" id="timer">⏱️ 0:00</div>` : ""}
        <div class="qcount">${g.i + 1} / ${ROUND}</div>
      </div>
      <div class="progress" aria-hidden="true"><i style="width:${(g.i / ROUND) * 100}%"></i></div>
      <div class="panel question">${q.prompt}</div>
      <div class="options ${colsCls}" id="opts">
        ${q.options.map((o, k) => `<button class="btn opt ${o.cls || ""}" data-k="${k}" ${o.value === q.answer ? 'data-correct="1"' : ""} ${o.aria ? `aria-label="${esc(o.aria)}"` : ""}>${o.label}</button>`).join("")}
      </div>
      <div class="feedback" id="fb"></div>
      <div class="next-row" id="nextRow"></div>
    `);
    if (data.timer) {
      const t = document.getElementById("timer");
      timerHandle = setInterval(() => { t.textContent = `⏱️ ${fmtTime(Date.now() - g.start)}`; }, 500);
      t.textContent = `⏱️ ${fmtTime(Date.now() - g.start)}`;
    }
    if (q.autoSpeak) setTimeout(() => speak(q.speak), 250);
    document.getElementById("opts").addEventListener("click", onAnswer);
  }

  function onAnswer(ev) {
    const btn = ev.target.closest(".opt");
    const g = game;
    if (!btn || !g || g.answered) return;
    const o = g.q.options[+btn.dataset.k];
    g.answered = true;
    const st = unitStat(g.id);
    st.answered++;
    const ok = o.value === g.q.answer;
    document.querySelectorAll(".opt").forEach((b) => { b.disabled = true; });
    document.querySelectorAll("[data-reveal]").forEach((el) => { el.textContent = el.dataset.reveal; });
    const fb = document.getElementById("fb");
    if (ok) {
      g.correct++; st.correct++;
      btn.classList.add("correct");
      sfx.correct();
      if (g.q.speak) speak(g.q.speak);
      const praise = pick(PRAISE);
      fb.className = "feedback good"; fb.textContent = `🎉 ${praise}`;
      celebrate(praise);
      save();
      g.i++;
      setTimeout(() => { if (game === g) nextQuestion(); }, 1300);
    } else {
      btn.classList.add("tried");
      const right = document.querySelector('.opt[data-correct="1"]');
      if (right) right.classList.add("answer");
      sfx.gentle();
      if (o.speak) speak(o.speak);
      if (g.q.speak) setTimeout(() => { if (game === g) speak(g.q.speak); }, o.speak ? 1300 : 200);
      fb.className = "feedback hint";
      fb.textContent = `沒關係！正確答案是「${g.q.answerText}」喔 💡`;
      save();
      g.i++;
      const nr = document.getElementById("nextRow");
      nr.appendChild(h(`<button class="btn primary" id="nextBtn">下一題 ➜</button>`));
      document.getElementById("nextBtn").onclick = () => nextQuestion();
    }
  }

  function finishGame() {
    const g = game, st = unitStat(g.id);
    const ms = Date.now() - g.start;
    const earned = 1 + (g.correct >= 6 ? 1 : 0) + (g.correct >= 9 ? 1 : 0);
    st.rounds++; st.stars += earned; data.stars += earned;
    let newBest = false;
    if (data.timer && (st.best == null || ms < st.best)) { st.best = ms; newBest = true; }
    save();
    sfx.fanfare();
    const praise = g.correct >= 9 ? "超級厲害！" : g.correct >= 6 ? "做得很好！" : "完成了！繼續加油！";
    render(`
      ${topbar(`${g.u.icon} ${g.u.name}`, g.back)}
      <div class="panel result">
        <h2 style="font-size:clamp(32px,8vw,48px)">${praise}</h2>
        <div class="stars" aria-label="得到 ${earned} 顆星">${[1, 2, 3].map((k) => `<span class="${k <= earned ? "" : "dim"}">⭐</span>`).join("")}</div>
        <div class="line">答對 ${g.correct} / ${ROUND} 題，得到 ${earned} 顆星星！</div>
        ${data.timer ? `<div class="line">⏱️ 用了 ${fmtTime(ms)}${newBest ? "（新紀錄！🏆）" : st.best != null ? `（最快 ${fmtTime(st.best)}）` : ""}</div>` : ""}
        <div class="row-btns">
          <button class="btn primary" data-go="play:${g.id}">🔁 再玩一次</button>
          <button class="btn" data-go="${g.back}">📚 選別的遊戲</button>
          <button class="btn" data-go="home">🏠 回首頁</button>
        </div>
      </div>`);
    game = null;
    celebrate(`+${earned} ⭐`);
  }

  // ---------- parent corner ----------
  function showParent() {
    const rows = Object.entries(UNITS).map(([id, u]) => {
      const s = data.units[id];
      const pct = s && s.answered ? Math.round((s.correct / s.answered) * 100) : null;
      return `<div class="stat-row" data-unit="${id}">
        <div class="sname">${u.icon} ${u.name}</div>
        <div class="pct">${pct == null ? "—" : `${pct}%`}</div>
        <div class="bar"><i style="width:${pct || 0}%"></i></div>
        <div class="smeta">玩過 ${s ? s.rounds : 0} 輪・答對 ${s ? `${s.correct}/${s.answered}` : "0/0"} 題${s && s.best != null ? `・最快 ${fmtTime(s.best)}` : ""}</div>
      </div>`;
    }).join("");
    render(`
      ${topbar("👪 家長小角落", "home")}
      <div class="panel parent">
        <h3 style="font-size:24px">各單元答對率</h3>
        <div class="stat-list">${rows}</div>
        <p>總星星：⭐ ${data.stars}。答對率以每題第一次作答計算；計時挑戰開啟時會記錄最快時間。<br>
        所有紀錄只存在這台裝置的瀏覽器（localStorage），不會上傳、沒有廣告、沒有追蹤。</p>
        <div class="row-btns"><button class="btn" id="resetBtn" style="color:#c92a2a">🗑️ 重設所有紀錄</button></div>
      </div>`);
    document.getElementById("resetBtn").onclick = confirmReset;
  }

  function confirmReset() {
    const back = document.createElement("div");
    back.className = "modal-back";
    back.appendChild(h(`<div class="panel modal" role="dialog" aria-modal="true" aria-labelledby="mTitle">
      <h3 id="mTitle">確定要重設嗎？</h3>
      <p>星星和各單元答對率都會清除，無法復原。</p>
      <div class="row-btns">
        <button class="btn" id="mNo">取消</button>
        <button class="btn" id="mYes" style="background:#c92a2a;color:#fff">確定重設</button>
      </div></div>`));
    document.body.appendChild(back);
    back.querySelector("#mNo").onclick = () => back.remove();
    back.querySelector("#mYes").onclick = () => {
      const keep = { timer: data.timer, sound: data.sound, music: data.music };
      data = Object.assign(defaults(), keep); save(); back.remove(); showParent();
    };
  }

  // ---------- navigation ----------
  function go(dest) {
    if (dest === "home") return showHome();
    if (dest === "parent") return showParent();
    const [kind, arg] = dest.split(":");
    if (kind === "area") return showArea(arg);
    if (kind === "cats") return showCats(arg);
    if (kind === "play" && UNITS[arg]) return startGame(arg);
    showHome();
  }

  document.addEventListener("click", (ev) => {
    ctx(); // unlock audio on first tap (iOS)
    const say = ev.target.closest("[data-say]");
    if (say) { speak(say.dataset.say); return; }
    const nav = ev.target.closest("[data-go]");
    if (nav) { game = null; sfx.tap(); go(nav.dataset.go); }
  });

  // Background illustration from Muse, if present.
  const bg = new Image();
  bg.onload = () => document.body.classList.add("has-bg");
  bg.src = "assets/bg.jpg";

  showHome();
})();
