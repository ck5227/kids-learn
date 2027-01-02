/* 小貓頭鷹學習樂園 — 純前端，紀錄只存在 localStorage，不上傳任何資料。 */
(() => {
  "use strict";

  const ROUND = 10;
  const STORE = "kidsLearn.v1";
  const app = document.getElementById("app");
  const celebrateEl = document.getElementById("celebrate");

  // ---------- storage ----------
  const defaults = () => ({ stars: 0, units: {}, stickers: {}, bestStreak: 0, unlockAll: false, hero: null, art: "3d", readAloud: true, daily: null, days: { last: null, streak: 0, total: 0 }, review: [], theme: "meadow", timer: false, sound: true, music: false });
  let data;
  try { data = Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE)) || {}); }
  catch (e) { data = defaults(); }
  // Old wrong answers may still hold spelling choices that are no longer allowed
  if (Array.isArray(data.review)) data.review = data.review.filter((r) => !(r?.q?.options || []).some((o) => ["sex", "dick", "cock", "rapes", "gropes", "poon"].includes(o.value)));
  if (!data.hero && data.buddy && data.buddy !== "owl") data.hero = data.buddy;
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  function unitStat(id) {
    const s = (data.units[id] = data.units[id] || { answered: 0, correct: 0, rounds: 0, stars: 0, best: null });
    s.lv = s.lv || {};
    return s;
  }

  // ---------- helpers ----------
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content; };
  const others = (list, item, n) => shuffle(list.filter((x) => x !== item)).slice(0, n);

  /** n numbers near `ans` inside [lo, hi], always including ans. */
  function nearNumbers(ans, lo, hi, n = 4) {
    const set = new Set([ans]);
    const offsets = shuffle([-1, 1, -2, 2, -3, 3, 10, -10]);
    for (const o of offsets) { if (set.size >= n) break; const v = ans + o; if (v >= lo && v <= hi) set.add(v); }
    while (set.size < n) set.add(rand(lo, hi));
    return shuffle([...set]);
  }
  /** Plausible misspellings of a word, for spelling questions. */
  const BAD_SPELL = new Set(("sex sax sox sux dick cock cok rapes rape for noes bred son aye rein grape noodle cut cot cap cop cup cat bad bid bud bed dig dug pug peg rid rod ton tan tin tow bat bot boot oat beat rain plan lane pane plane read bead tree there thee our fur even seen ear per pea peer lock lick click clack cluck hair char able tale soap disk dusk back lack block buck " +
    "bitch butt bum tit tits ass arse anus poo poop pee piss shit crap fag fat hell damn homo nude porn slut puss whore coon dyke suck kill dead die died " +
    "act cit bard bird berg fash rabbet rabbi pi pag deck dack duc dun caw cwo loon loin leon lin rad red rud orang range green gree rebel bleu blu urple purple ink pin punk pank pine brow brawn black blacks whit write apply ample appel pi par epar each pech lemon leman chary ane tow twa throe tree fave fur seve ate nun nina none nun inn din broad brad braid brea agg ilk mil milk ice race rec ric pizza cooke cooks sup sop soup sou chees noodles arc cur cir cor bas bis bos bus sub trin tran trains tarin plan tame boa bota bait biat boit bout boa bake bik ruck tuck track trick truc racket rocket tax tai texas choir chai chain tabled odor boor dour doer dor dire amp limp lump lamp lap lam cep cloc clocks safa sofas soon spoon spon raser earser easer erase ruer rule book bouk obo coo cook coke cool glee gue gules glu desks doctors docent ductor teach techer former framer firmer armor farm armer polite policed plot pilot singe sanger signer songer senger artiste artis yee oar era ear nisi nos nose moth mooth mouths had and hind hand fot foo feet toot tooth lag log lug elg gel ram erm finer fingers sen sin son usn mono moo omen star tar stir tsar ster loud could clod clad cloud clouds ran ruin rani sow snow now true tee tre trey lower flow flowers fowler rainbows bow gropes gripes gapes dock breed teen moan noose reed ribbit rayon grope").split(" "));
  // Letters in a made-up order must never spell something rude, not even inside a longer string
  const RUDE = /sex|rape|rapi|di[ck]k|dik|cock|cawk|cum|cunt|kunt|coon|tits|titt|ars[es]|anus|anal|poo|piss|fuc|fuk|phuck|shit|shat|shag|fag|slut|slag|whore|porn|nigg|negr|bitch|butt|boob|wank|twat|penis|puss|nude|homo|spic|kike|chink|gook|dyke|turd|pube|prick|suck|semen|jizz|nazi|kill/;
  const cleanWord = (x) => !RUDE.test(x) && !BAD_SPELL.has(x);
  const cleanMix = (letters) => { let l; do { l = shuffle(letters); } while (RUDE.test(l.join(""))); return l; };
  // The letters left around the gaps, and the word each choice would make, must be clean too
  const cleanGaps = (w, ks) => w.split("").map((c, k) => (ks.includes(k) ? " " : c)).join("").split(" ").every((x) => !RUDE.test(x));
  const cleanFill = (w, ks, cs) => { const l = w.split(""); ks.forEach((k, i) => { l[k] = cs[i]; }); return l.join("") === w || cleanWord(l.join("")); };
  function misspell(word, n = 3) {
    const vowels = "aeiou", out = new Set();
    for (let tries = 0; out.size < n && tries < 200; tries++) {
      const w = word.split(""), i = rand(0, w.length - 1), kind = rand(0, 3);
      if (kind === 0 && i < w.length - 1) [w[i], w[i + 1]] = [w[i + 1], w[i]];
      else if (kind === 1 && vowels.includes(w[i])) w[i] = pick(vowels.replace(w[i], "").split(""));
      else if (kind === 2 && w.length > 3) w.splice(i, 1);
      else if (kind === 3) w.splice(i, 0, w[i]);
      else continue;
      const s = w.join("");
      if (s !== word && cleanWord(s)) out.add(s);
    }
    return [...out];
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
  const files = {};
  function probeAudio(name, src) {
    const a = new Audio(); a.preload = "auto";
    a.addEventListener("canplaythrough", () => { files[name] = a; }, { once: true });
    a.addEventListener("error", () => {}, { once: true });
    a.src = src;
  }
  probeAudio("correct", "assets/correct.mp3");
  probeAudio("fanfare", "assets/fanfare.mp3");
  probeAudio("sparkle", "assets/sparkle.mp3");
  const bgm = new Audio(); bgm.preload = "none"; bgm.src = "assets/bgm.mp3"; bgm.loop = true; bgm.volume = 0.25;
  function playFile(name) {
    const a = files[name]; if (!a) return false;
    try { a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {}); return true; } catch (e) { return false; }
  }
  const sfx = {
    correct() { if (!data.sound) return; if (!playFile("correct")) { tone(784, 0, 0.18, "triangle"); tone(988, 0.1, 0.18, "triangle"); tone(1319, 0.2, 0.35, "triangle"); } },
    combo() { if (!data.sound) return; [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.35 + i * 0.07, 0.18, "square", 0.06)); },
    gentle() { if (!data.sound) return; tone(440, 0, 0.22, "sine", 0.12); tone(392, 0.16, 0.3, "sine", 0.1); },
    sparkle() { if (!data.sound) return; if (!playFile("sparkle")) sfx.magic(); },
    fanfare() { if (!data.sound) return; if (playFile("fanfare")) return; [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.25, "triangle", 0.16)); },
    magic() { if (!data.sound) return; [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => tone(f, 0.8 + i * 0.09, 0.4, "sine", 0.1)); },
    tap() { if (!data.sound) return; tone(660, 0, 0.06, "sine", 0.08); },
  };
  function syncMusic() {
    if (data.music) { const p = bgm.play(); if (p && p.catch) p.catch(() => {}); } else bgm.pause();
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
  let zhVoice = null;
  function pickZhVoice() {
    const vs = speechSynthesis.getVoices();
    zhVoice = vs.find((v) => /(zh|cmn)[-_](Hant[-_])?TW/i.test(v.lang) && v.localService) || vs.find((v) => /(zh|cmn)[-_](Hant[-_])?TW/i.test(v.lang)) || vs.find((v) => /zh[-_](CN|Hans)/i.test(v.lang)) || vs.find((v) => /^zh/i.test(v.lang) && !/HK/i.test(v.lang)) || null;
  }
  if ("speechSynthesis" in window) { pickZhVoice(); speechSynthesis.addEventListener?.("voiceschanged", pickZhVoice); }
  const readOn = () => data.readAloud !== false;
  const zhClean = (t) => String(t).replace(/\p{Extended_Pictographic}|\uFE0F/gu, "").replace(/\s*\+\s*/g, " 加 ").replace(/\s*[−-]\s*(?=\d)/g, " 減 ")
    .replace(/\s*=\s*/g, " 等於 ").replace(/\s*×\s*/g, " 乘以 ").replace(/_{2,}|？{2,}|＿+/g, "什麼").trim();
  const canSpeak = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  let sayId = 0, saying = null, primed = false; // `saying` keeps the utterance alive: some browsers drop it half-way otherwise
  function stopSpeech() { sayId++; saying = null; if (canSpeak) speechSynthesis.cancel(); }
  /** Say something. If no sound starts, try once more with the browser's own voice. cb: then (finished or gave up), ok, fail. */
  function say(text, lang, cb = {}) {
    if (!canSpeak || !text) { if (!canSpeak) cb.fail?.(); cb.then?.(); return; }
    const id = ++sayId, zh = lang === "zh";
    const attempt = (n) => {
      if (id !== sayId) return; // something newer is being said
      const t0 = Date.now(), v = n ? null : zh ? zhVoice : enVoice;
      let over = false, began = false, watch = null;
      const end = (good) => {
        if (over || id !== sayId) return;
        over = true; clearTimeout(watch);
        if (!good && !n) { speechSynthesis.cancel(); setTimeout(() => attempt(1), 120); return; }
        if (!good) { speechSynthesis.cancel(); cb.fail?.(); }
        cb.then?.();
      };
      try {
        const u = saying = new SpeechSynthesisUtterance(text);
        u.lang = v ? v.lang.replace("_", "-") : zh ? "zh-TW" : "en-US"; u.rate = zh ? 0.95 : 0.8; u.pitch = 1.1;
        if (v) u.voice = v;
        u.onstart = () => { began = primed = true; clearTimeout(watch); if (id === sayId) cb.ok?.(v); };
        u.onend = () => end(began || Date.now() - t0 > 150); // over at once without starting: nothing was said
        u.onerror = () => end(false);
        speechSynthesis.resume(); speechSynthesis.speak(u);
        watch = setTimeout(() => { if (!began) end(false); }, 3000);
      } catch (e) { end(false); }
    };
    // Speaking right after cancel() is silently dropped by some browsers, so leave a short gap when something was playing
    if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); setTimeout(() => attempt(0), 80); } else attempt(0);
  }
  // iPhone and iPad only allow speech after one utterance made inside a tap
  function primeSpeech(aboutToSpeak) {
    if (primed || !canSpeak) return;
    primed = true;
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      if (aboutToSpeak || speechSynthesis.speaking || speechSynthesis.pending) return;
      const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }
  /** Read Chinese text aloud (when the read-aloud setting is on), then run `then`. */
  function sayZh(text, then) {
    if (!readOn() || !text) { then?.(); return; }
    say(zhClean(text), "zh", { then });
  }
  /** What to check when nothing can be heard. `test` also says a sentence. */
  function voiceHelp(test) {
    document.querySelector(".modal-back.voice")?.remove();
    const back = document.createElement("div");
    back.className = "modal-back voice";
    back.appendChild(h(`<div class="panel modal" role="dialog" aria-modal="true" aria-labelledby="vTitle">
      <h3 id="vTitle">${test ? "🔊 測試聲音" : "🔇 沒有唸出來"}</h3>
      <p id="vState" role="status"></p>
      <ul class="voice-tips">
        <li>把音量調大，關掉靜音，看看是不是接到藍牙耳機。</li>
        <li>從 LINE 或 Facebook 打開的，請改用 Safari 或 Chrome 打開 kid.tox.tw。</li>
        <li>iPhone、iPad：到「設定 → 輔助使用」找朗讀的聲音，下載中文（台灣）。</li>
        <li>Android：在「設定」搜尋「文字轉語音」，安裝中文（台灣）。</li>
      </ul>
      <div class="row-btns"><button class="btn primary" id="vTry">🔊 再試一次</button><button class="btn" id="vClose">關閉</button></div></div>`));
    document.body.appendChild(back);
    const state = back.querySelector("#vState");
    const run = () => {
      state.textContent = "正在唸…";
      say("聽得到嗎？這是唸題目的聲音。", "zh", {
        ok: (v) => { state.textContent = `正在播放${v ? `（${v.name}）` : ""}。如果聽不到，請看下面：`; },
        fail: () => { state.textContent = canSpeak ? "這台裝置沒有唸出來，請看下面：" : "這個瀏覽器不能唸出聲音，請看下面："; },
      });
    };
    back.querySelector("#vTry").onclick = run;
    back.querySelector("#vClose").onclick = () => { stopSpeech(); back.remove(); };
    if (test) run(); else state.textContent = canSpeak ? "這台裝置沒有唸出來，請看下面：" : "這個瀏覽器不能唸出聲音，請看下面：";
  }
  const questionText = () => [...document.querySelectorAll(".question .q-text, .question .story, .question .situ")].map((e) => e.textContent).join(" ") || document.querySelector(".intro-story")?.textContent || "";
  function speak(text) { say(text, "en"); }

  // ---------- pictures ----------
  // Muse-drawn pictures live in assets/pics; if one is missing the emoji is shown instead.
  window.kidsPicFail = (img) => {
    const s = document.createElement("span");
    s.className = `emoji-pic ${img.dataset.size || ""}`;
    s.textContent = img.dataset.emoji;
    s.setAttribute("role", "img"); s.setAttribute("aria-label", img.alt);
    img.replaceWith(s);
  };
  const picImg = (key, emoji, alt, size = "") =>
    `<img class="wpic ${size}" src="assets/pics/${key}.webp" alt="${esc(alt)}" data-emoji="${emoji}" data-size="${size}" onerror="kidsPicFail(this)" draggable="false">`;

  const SHAPES = {
    circle: { zh: "圓形", corners: 0, svg: (c) => `<circle cx="50" cy="50" r="40" fill="${c}"/>` },
    square: { zh: "正方形", corners: 4, svg: (c) => `<rect x="12" y="12" width="76" height="76" rx="2" fill="${c}"/>` },
    triangle: { zh: "三角形", corners: 3, svg: (c) => `<polygon points="50,8 92,88 8,88" fill="${c}"/>` },
    rectangle: { zh: "長方形", corners: 4, svg: (c) => `<rect x="4" y="25" width="92" height="50" rx="2" fill="${c}"/>` },
    star: { zh: "星形", svg: (c) => `<polygon points="50,5 61,38 96,38 68,59 79,93 50,72 21,93 32,59 4,38 39,38" fill="${c}"/>` },
    heart: { zh: "愛心", svg: (c) => `<path d="M50 88 C10 60 4 38 16 24 C28 10 46 16 50 30 C54 16 72 10 84 24 C96 38 90 60 50 88Z" fill="${c}"/>` },
    diamond: { zh: "菱形", corners: 4, svg: (c) => `<polygon points="50,5 88,50 50,95 12,50" fill="${c}"/>` },
    oval: { zh: "橢圓形", corners: 0, svg: (c) => `<ellipse cx="50" cy="50" rx="46" ry="30" fill="${c}"/>` },
    pentagon: { zh: "五邊形", corners: 5, extra: true, svg: (c) => `<polygon points="50,6 94,38 77,92 23,92 6,38" fill="${c}"/>` },
    hexagon: { zh: "六邊形", corners: 6, extra: true, svg: (c) => `<polygon points="27,10 73,10 96,50 73,90 27,90 4,50" fill="${c}"/>` },
  };
  const BASIC_SHAPES = Object.keys(SHAPES).filter((k) => !SHAPES[k].extra);
  const SHAPE_COLORS = ["#ff6b6b", "#4dabf7", "#51cf66", "#fcc419", "#cc5de8", "#ff922b", "#20c997"];
  const shapeSvg = (k, c) => `<svg viewBox="0 0 100 100" role="img" aria-label="${SHAPES[k].zh}">${SHAPES[k].svg(c)}</svg>`;

  let gradId = 0;
  const shade = (pts, col, op) => `<polygon points="${pts}" fill="${col}" opacity="${op}"/>`;
  const SOLIDS = {
    cube: { zh: "正方體", svg: (c) => `<polygon points="18,36 34,20 82,20 66,36 66,84 18,84" fill="${c}"/>${shade("18,36 34,20 82,20 66,36", "#fff", 0.4)}${shade("66,36 82,20 82,68 66,84", "#000", 0.22)}<polygon points="18,36 34,20 82,20 82,68 66,84 18,84" fill="none" stroke="#2b3a55" stroke-width="2"/><polyline points="18,36 66,36 82,20 M66,36 66,84" fill="none" stroke="#2b3a55" stroke-width="2"/><line x1="66" y1="36" x2="66" y2="84" stroke="#2b3a55" stroke-width="2"/>` },
    cuboid: { zh: "長方體", svg: (c) => `<polygon points="6,46 26,30 94,30 74,46 74,80 6,80" fill="${c}"/>${shade("6,46 26,30 94,30 74,46", "#fff", 0.4)}${shade("74,46 94,30 94,64 74,80", "#000", 0.22)}<polygon points="6,46 26,30 94,30 94,64 74,80 6,80" fill="none" stroke="#2b3a55" stroke-width="2"/><polyline points="6,46 74,46 94,30" fill="none" stroke="#2b3a55" stroke-width="2"/><line x1="74" y1="46" x2="74" y2="80" stroke="#2b3a55" stroke-width="2"/>` },
    sphere: { zh: "球體", svg: (c) => { const id = `g${++gradId}`; return `<defs><radialGradient id="${id}" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="${c}"/></radialGradient></defs><circle cx="50" cy="50" r="40" fill="url(#${id})" stroke="#2b3a55" stroke-width="2"/><ellipse cx="50" cy="56" rx="40" ry="10" fill="none" stroke="#2b3a55" stroke-width="1.5" stroke-dasharray="4 4" opacity=".5"/>`; } },
    cylinder: { zh: "圓柱體", svg: (c) => `<ellipse cx="50" cy="80" rx="28" ry="9" fill="${c}" stroke="#2b3a55" stroke-width="2"/><rect x="22" y="20" width="56" height="60" fill="${c}"/><line x1="22" y1="20" x2="22" y2="80" stroke="#2b3a55" stroke-width="2"/><line x1="78" y1="20" x2="78" y2="80" stroke="#2b3a55" stroke-width="2"/><rect x="60" y="20" width="18" height="60" fill="#000" opacity=".15"/><ellipse cx="50" cy="20" rx="28" ry="9" fill="${c}" stroke="#2b3a55" stroke-width="2"/><ellipse cx="50" cy="20" rx="28" ry="9" fill="#fff" opacity=".4"/>` },
    cone: { zh: "圓錐體", svg: (c) => `<ellipse cx="50" cy="80" rx="30" ry="9" fill="${c}" stroke="#2b3a55" stroke-width="2"/><polygon points="50,8 20,80 80,80" fill="${c}"/><polygon points="50,8 62,80 80,80" fill="#000" opacity=".15"/><polyline points="20,80 50,8 80,80" fill="none" stroke="#2b3a55" stroke-width="2"/>` },
    pyramid: { zh: "角錐體", svg: (c) => `<polygon points="50,8 12,76 60,90" fill="${c}"/><polygon points="50,8 60,90 90,72" fill="${c}"/>${shade("50,8 60,90 90,72", "#000", 0.22)}<polygon points="50,8 12,76 60,90 90,72" fill="none" stroke="#2b3a55" stroke-width="2"/><line x1="50" y1="8" x2="60" y2="90" stroke="#2b3a55" stroke-width="2"/>` },
  };
  const solidSvg = (k, c) => `<svg viewBox="0 0 100 100" role="img" aria-label="${SOLIDS[k].zh}">${SOLIDS[k].svg(c)}</svg>`;

  function clockSvg(hr, min) {
    const ha = ((hr % 12) + min / 60) * 30, ma = min * 6;
    let ticks = "";
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue;
      const a = (i * 6 - 90) * Math.PI / 180;
      ticks += `<circle cx="${(50 + 44 * Math.cos(a)).toFixed(1)}" cy="${(50 + 44 * Math.sin(a)).toFixed(1)}" r=".8" fill="#9aa5b8"/>`;
    }
    for (let i = 1; i <= 12; i++) {
      const a = (i * 30 - 90) * Math.PI / 180;
      ticks += `<text x="${(50 + 35 * Math.cos(a)).toFixed(1)}" y="${(50 + 35 * Math.sin(a) + 4.5).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="#2b3a55">${i}</text>`;
    }
    return `<svg viewBox="0 0 100 100" role="img" aria-label="時鐘">
      <circle cx="50" cy="50" r="47" fill="#fff" stroke="#ff922b" stroke-width="5"/>
      ${ticks}
      <line x1="50" y1="50" x2="50" y2="12" stroke="#4dabf7" stroke-width="3.5" stroke-linecap="round" transform="rotate(${ma} 50 50)"/>
      <line x1="50" y1="50" x2="50" y2="28" stroke="#e03131" stroke-width="6" stroke-linecap="round" transform="rotate(${ha} 50 50)"/>
      <circle cx="50" cy="50" r="4" fill="#2b3a55"/></svg>`;
  }

  function blocksSvg(n) {
    const tens = Math.floor(n / 10), ones = n % 10;
    let out = "", x = 4;
    for (let t = 0; t < tens; t++, x += 24) {
      for (let j = 0; j < 10; j++) out += `<rect x="${x}" y="${4 + j * 19}" width="18" height="17" rx="3" fill="#4dabf7" stroke="#1c7ed6" stroke-width="1.5"/>`;
    }
    x += ones ? 10 : 0;
    for (let k = 0; k < ones; k++) out += `<rect x="${x + (k % 2) * 22}" y="${4 + 19 * (9 - Math.floor(k / 2))}" width="18" height="17" rx="3" fill="#ff922b" stroke="#e8590c" stroke-width="1.5"/>`;
    const W = x + (ones ? 44 : 0) + 4;
    return `<svg class="blocks" viewBox="0 0 ${W} 196" style="width:min(100%, ${W * 1.25}px)" role="img" aria-label="積木">${out}</svg>`;
  }

  const blobSvg = (fill) => `<svg viewBox="0 0 100 100" role="img" aria-label="顏色"><path d="M50 8 C74 6 94 24 92 50 C90 76 72 94 48 92 C22 90 6 72 8 48 C10 24 26 10 50 8Z" fill="${fill}" stroke="#2b3a55" stroke-width="3"/><ellipse cx="34" cy="32" rx="10" ry="6" fill="#fff" opacity=".45"/></svg>`;

  const NUM_EMOJI = ["🍎", "⭐", "🐟", "🌸", "🚗", "🎈", "🍪", "🐞", "⚽", "🧁"], THINGS = ["🍎", "⭐", "🎈", "🍪", "⚽", "🧁"]; // THINGS are all counted with 個

  // ---------- English words ----------
  const WORDS = {
    animals: { zh: "動物", icon: "🐶", key: "animal", list: [
      ["cat", "貓", "🐱"], ["dog", "狗", "🐶"], ["bird", "鳥", "🐦"], ["fish", "魚", "🐟"], ["rabbit", "兔子", "🐰"],
      ["pig", "豬", "🐷"], ["cow", "牛", "🐮"], ["duck", "鴨子", "🦆"], ["lion", "獅子", "🦁"], ["elephant", "大象", "🐘"]] },
    colors: { zh: "顏色", icon: "🎨", list: [
      ["red", "紅色", "#e03131"], ["orange", "橘色", "#ff922b"], ["yellow", "黃色", "#ffd43b"], ["green", "綠色", "#40c057"], ["blue", "藍色", "#1c7ed6"],
      ["purple", "紫色", "#9c36b5"], ["pink", "粉紅色", "#f783ac"], ["brown", "咖啡色", "#8d5a2b"], ["black", "黑色", "#212529"], ["white", "白色", "#ffffff"]] },
    fruits: { zh: "水果", icon: "🍎", key: "fruit", list: [
      ["apple", "蘋果", "🍎"], ["banana", "香蕉", "🍌"], ["orange", "柳橙", "🍊"], ["grapes", "葡萄", "🍇"], ["strawberry", "草莓", "🍓"],
      ["watermelon", "西瓜", "🍉"], ["pear", "梨子", "🍐"], ["peach", "桃子", "🍑"], ["lemon", "檸檬", "🍋"], ["cherry", "櫻桃", "🍒"]] },
    numbers: { zh: "數字", icon: "🔟", list: [
      ["one", "一", 1], ["two", "二", 2], ["three", "三", 3], ["four", "四", 4], ["five", "五", 5],
      ["six", "六", 6], ["seven", "七", 7], ["eight", "八", 8], ["nine", "九", 9], ["ten", "十", 10]] },
    food: { zh: "食物", icon: "🍕", key: "food", list: [
      ["bread", "麵包", "🍞"], ["egg", "蛋", "🥚"], ["milk", "牛奶", "🥛"], ["rice", "白飯", "🍚"], ["pizza", "披薩", "🍕"],
      ["cookie", "餅乾", "🍪"], ["soup", "湯", "🍲"], ["cheese", "起司", "🧀"], ["noodles", "麵", "🍜"], ["sandwich", "三明治", "🥪"]] },
    vehicles: { zh: "交通工具", icon: "🚗", key: "vehicle", list: [
      ["car", "汽車", "🚗"], ["bus", "公車", "🚌"], ["train", "火車", "🚂"], ["plane", "飛機", "✈️"], ["boat", "船", "⛵"],
      ["bike", "腳踏車", "🚲"], ["truck", "卡車", "🚚"], ["rocket", "火箭", "🚀"], ["taxi", "計程車", "🚕"], ["helicopter", "直升機", "🚁"]] },
    home: { zh: "家裡的東西", icon: "🛋️", key: "home", list: [
      ["bed", "床", "🛏️"], ["chair", "椅子", "🪑"], ["table", "桌子", "🍽️"], ["door", "門", "🚪"], ["lamp", "檯燈", "💡"],
      ["cup", "杯子", "☕"], ["clock", "時鐘", "🕰️"], ["sofa", "沙發", "🛋️"], ["spoon", "湯匙", "🥄"], ["toothbrush", "牙刷", "🪥"]] },
    school: { zh: "學校用品", icon: "✏️", key: "school", list: [
      ["pencil", "鉛筆", "✏️"], ["eraser", "橡皮擦", "🧽"], ["ruler", "尺", "📏"], ["book", "書", "📖"], ["scissors", "剪刀", "✂️"],
      ["crayon", "蠟筆", "🖍️"], ["glue", "膠水", "🧴"], ["desk", "書桌", "🪑"], ["notebook", "筆記本", "📓"], ["backpack", "書包", "🎒"]] },
    // These have no drawings, only emoji.
    jobs: { zh: "職業", icon: "🧑‍🚒", emoji: true, list: [
      ["doctor", "醫生", "🧑‍⚕️"], ["teacher", "老師", "🧑‍🏫"], ["cook", "廚師", "🧑‍🍳"], ["farmer", "農夫", "🧑‍🌾"], ["police", "警察", "👮"],
      ["firefighter", "消防員", "🧑‍🚒"], ["pilot", "機師", "🧑‍✈️"], ["singer", "歌手", "🧑‍🎤"], ["artist", "畫家", "🧑‍🎨"], ["astronaut", "太空人", "🧑‍🚀"]] },
    body: { zh: "身體", icon: "👀", emoji: true, list: [
      ["eye", "眼睛", "👁️"], ["ear", "耳朵", "👂"], ["nose", "鼻子", "👃"], ["mouth", "嘴巴", "👄"], ["hand", "手", "✋"],
      ["foot", "腳", "🦶"], ["leg", "腿", "🦵"], ["arm", "手臂", "💪"], ["tooth", "牙齒", "🦷"], ["finger", "手指", "☝️"]] },
    nature: { zh: "大自然", icon: "🌳", emoji: true, list: [
      ["sun", "太陽", "☀️"], ["moon", "月亮", "🌙"], ["star", "星星", "⭐"], ["cloud", "雲", "☁️"], ["rain", "雨", "🌧️"],
      ["snow", "雪", "❄️"], ["tree", "樹", "🌳"], ["flower", "花", "🌸"], ["rainbow", "彩虹", "🌈"], ["mountain", "山", "⛰️"]] },
  };
  function wordPic(cat, item, inOption = false) {
    if (cat === "colors") return blobSvg(item[2]);
    if (WORDS[cat].emoji) return `<span class="emoji-pic ${inOption ? "small" : ""}" role="img" aria-label="${esc(item[1])}">${item[2]}</span>`;
    if (cat === "numbers") {
      const n = item[2];
      return `<div class="numpic ${inOption ? "small" : ""}"><span>${n}</span><span class="dots">${"🟠".repeat(n)}</span></div>`;
    }
    return picImg(`${WORDS[cat].key}-${item[0]}`, item[2], item[1], inOption ? "small" : "");
  }
  // Words with drawings: used for phonics, spelling, memory and stickers.
  const PICTURED = ["animals", "fruits", "food", "vehicles", "home", "school"].flatMap((c) => WORDS[c].list.map((i) => [c, i]));
  const STICKERS = PICTURED.map(([cat, i]) => ({ key: `${WORDS[cat].key}-${i[0]}`, cat, item: i }));

  // Original princesses and idols drawn by Muse — friends unlocked by total stars.
  const PRINCESSES = [
    { key: "princess-1", name: "雪花公主", emoji: "❄️", stars: 0 },
    { key: "princess-2", name: "花辮長髮公主", emoji: "🌸", stars: 0 },
    { key: "princess-3", name: "玫瑰花園公主", emoji: "🌹", stars: 0 },
    { key: "magic-1", name: "愛心魔法少女小莓", emoji: "💗", stars: 0, magic: true },
    { key: "idol-1", name: "星光主唱", emoji: "🎤", stars: 6 },
    { key: "princess-9", name: "森林精靈公主", emoji: "🍃", stars: 12 },
    { key: "magic-2", name: "水滴魔法少女小海", emoji: "💧", stars: 16, magic: true },
    { key: "princess-4", name: "星光偶像英雄", emoji: "⭐", stars: 20 },
    { key: "idol-2", name: "節奏舞者", emoji: "💃", stars: 28 },
    { key: "princess-13", name: "櫻花和風公主", emoji: "🌸", stars: 32 },
    { key: "princess-5", name: "海洋珍珠公主", emoji: "🐚", stars: 36 },
    { key: "magic-3", name: "星光魔法少女小光", emoji: "🌟", stars: 40, magic: true },
    { key: "princess-10", name: "雲朵天空公主", emoji: "☁️", stars: 45 },
    { key: "princess-14", name: "蝴蝶花園公主", emoji: "🦋", stars: 50 },
    { key: "idol-3", name: "彩虹守護者", emoji: "🌈", stars: 55 },
    { key: "princess-6", name: "太陽花公主", emoji: "🌻", stars: 66 },
    { key: "magic-4", name: "花草魔法少女小葉", emoji: "🍀", stars: 72, magic: true },
    { key: "princess-19", name: "草莓甜心公主", emoji: "🍓", stars: 76, only3d: true },
    { key: "princess-11", name: "音樂鋼琴公主", emoji: "🎹", stars: 80 },
    { key: "princess-15", name: "魔法圖書館公主", emoji: "📚", stars: 88 },
    { key: "princess-20", name: "星空天文公主", emoji: "🔭", stars: 92, only3d: true },
    { key: "princess-7", name: "月亮星星公主", emoji: "🌙", stars: 95 },
    { key: "magic-5", name: "星空魔法少女小夜", emoji: "🔮", stars: 105, magic: true },
    { key: "princess-25", name: "檸檬夏日公主", emoji: "🍋", stars: 110, only3d: true },
    { key: "princess-12", name: "彩虹獨角獸公主", emoji: "🦄", stars: 115 },
    { key: "princess-16", name: "極光騎士公主", emoji: "🛡️", stars: 125 },
    { key: "princess-21", name: "芭蕾舞蹈公主", emoji: "🩰", stars: 135, only3d: true },
    { key: "princess-8", name: "甜點糖果公主", emoji: "🧁", stars: 140 },
    { key: "princess-17", name: "楓葉秋天公主", emoji: "🍁", stars: 155 },
    { key: "princess-26", name: "薰衣草公主", emoji: "💜", stars: 165, only3d: true },
    { key: "princess-18", name: "貓咪公主", emoji: "🐱", stars: 175 },
    { key: "princess-22", name: "蘑菇森林公主", emoji: "🍄", stars: 190, only3d: true },
    { key: "princess-23", name: "冬日禮物公主", emoji: "🎁", stars: 210, only3d: true },
    { key: "princess-24", name: "彩虹雨天公主", emoji: "☔", stars: 230, only3d: true },
    { key: "princess-27", name: "熱氣球冒險公主", emoji: "🎈", stars: 250, only3d: true },
    { key: "princess-28", name: "鬱金香花田公主", emoji: "🌷", stars: 270, only3d: true },
    { key: "princess-29", name: "吉他音樂公主", emoji: "🎸", stars: 290, only3d: true },
    { key: "princess-30", name: "小白兔公主", emoji: "🐰", stars: 310, only3d: true },
    { key: "princess-31", name: "海豚海洋公主", emoji: "🐬", stars: 330, only3d: true },
    { key: "princess-32", name: "向日葵公主", emoji: "🌻", stars: 350, only3d: true },
    { key: "princess-33", name: "蛋糕烘焙公主", emoji: "🎂", stars: 370, only3d: true },
    { key: "princess-34", name: "小熊貓公主", emoji: "🦝", stars: 390, only3d: true },
    { key: "princess-35", name: "花火祭典公主", emoji: "🎆", stars: 410, only3d: true },
    { key: "princess-36", name: "恐龍探險公主", emoji: "🦕", stars: 430, only3d: true },
    { key: "princess-37", name: "蜂蜜蜜蜂公主", emoji: "🐝", stars: 450, only3d: true },
    { key: "princess-38", name: "航海船長公主", emoji: "⛵", stars: 470, only3d: true },
    { key: "princess-39", name: "小畫家公主", emoji: "🎨", stars: 490, only3d: true },
    { key: "princess-40", name: "太空探險公主", emoji: "🚀", stars: 510, only3d: true },
    { key: "princess-41", name: "南瓜豐收公主", emoji: "🎃", stars: 530, only3d: true },
    { key: "princess-42", name: "孔雀羽毛公主", emoji: "🦚", stars: 550, only3d: true },
    { key: "princess-43", name: "玫瑰花園公主", emoji: "🌹", stars: 570, only3d: true },
    { key: "princess-44", name: "小狐狸公主", emoji: "🦊", stars: 590, only3d: true },
    { key: "princess-45", name: "小偵探公主", emoji: "🔎", stars: 610, only3d: true },
    { key: "princess-46", name: "叢林鸚鵡公主", emoji: "🦜", stars: 630, only3d: true },
    { key: "princess-47", name: "寶石魔法公主", emoji: "💎", stars: 650, only3d: true },
    { key: "princess-48", name: "下午茶公主", emoji: "🫖", stars: 670, only3d: true },
    { key: "princess-49", name: "小提琴公主", emoji: "🎻", stars: 690, only3d: true },
    { key: "princess-50", name: "企鵝公主", emoji: "🐧", stars: 710, only3d: true },
    { key: "princess-51", name: "魔法藥水公主", emoji: "🧪", stars: 730, only3d: true },
    { key: "princess-52", name: "森林小鹿公主", emoji: "🦌", stars: 750, only3d: true },
    { key: "princess-53", name: "風車花田公主", emoji: "🌾", stars: 770, only3d: true },
    { key: "princess-54", name: "彩虹馬戲公主", emoji: "🎪", stars: 790, only3d: true },
    { key: "princess-55", name: "繡球花公主", emoji: "💠", stars: 810, only3d: true },
    { key: "princess-56", name: "小熊蜂蜜茶公主", emoji: "🧸", stars: 830, only3d: true },
    { key: "princess-57", name: "珍珠貝殼公主", emoji: "🐚", stars: 850, only3d: true },
    { key: "princess-58", name: "滑板運動公主", emoji: "🛹", stars: 870, only3d: true },
    { key: "princess-59", name: "燈籠節公主", emoji: "🏮", stars: 890, only3d: true },
    { key: "princess-60", name: "雲朵飛行公主", emoji: "☁️", stars: 910, only3d: true },
    { key: "princess-61", name: "薑餅屋公主", emoji: "🏠", stars: 930, only3d: true },
    { key: "princess-62", name: "小龍寶寶公主", emoji: "🐲", stars: 950, only3d: true },
    { key: "princess-63", name: "紫藤花公主", emoji: "🪻", stars: 970, only3d: true },
    { key: "princess-64", name: "貓頭鷹學者公主", emoji: "🦉", stars: 990, only3d: true },
    { key: "princess-65", name: "甜甜圈公主", emoji: "🍩", stars: 1010, only3d: true },
    { key: "princess-66", name: "網球公主", emoji: "🎾", stars: 1030, only3d: true },
    { key: "princess-67", name: "鈴蘭公主", emoji: "🔔", stars: 1050, only3d: true },
    { key: "princess-68", name: "小廚師公主", emoji: "🧑‍🍳", stars: 1070, only3d: true },
    { key: "princess-69", name: "火車站長公主", emoji: "🚉", stars: 1090, only3d: true },
    { key: "princess-70", name: "水母燈海公主", emoji: "🪼", stars: 1110, only3d: true },
    { key: "princess-71", name: "小馬騎士公主", emoji: "🐴", stars: 1130, only3d: true },
    { key: "princess-72", name: "遊樂園公主", emoji: "🎡", stars: 1150, only3d: true },
    { key: "princess-73", name: "牡丹花公主", emoji: "🌺", stars: 1170, only3d: true },
    { key: "princess-74", name: "小獅子公主", emoji: "🦁", stars: 1190, only3d: true },
    { key: "princess-75", name: "魔法郵差公主", emoji: "💌", stars: 1210, only3d: true },
    { key: "princess-76", name: "棉花糖公主", emoji: "🍭", stars: 1230, only3d: true },
    { key: "princess-77", name: "古箏樂師公主", emoji: "🎶", stars: 1250, only3d: true },
    { key: "princess-78", name: "花式輪鞋公主", emoji: "🛼", stars: 1270, only3d: true },
    { key: "princess-79", name: "藍莓果醬公主", emoji: "🫐", stars: 1290, only3d: true },
    { key: "princess-80", name: "小刺蝟公主", emoji: "🦔", stars: 1310, only3d: true },
    { key: "princess-81", name: "噴泉公主", emoji: "⛲", stars: 1330, only3d: true },
    { key: "princess-82", name: "馴鹿鈴鐺公主", emoji: "🦌", stars: 1350, only3d: true },
    { key: "princess-83", name: "手風琴公主", emoji: "🪗", stars: 1370, only3d: true },
    { key: "princess-84", name: "寶藏考古公主", emoji: "🏺", stars: 1390, only3d: true },
    { key: "princess-85", name: "櫻桃公主", emoji: "🍒", stars: 1410, only3d: true },
    { key: "princess-86", name: "小松鼠公主", emoji: "🐿️", stars: 1430, only3d: true },
    { key: "princess-87", name: "豎琴公主", emoji: "🎶", stars: 1450, only3d: true },
    { key: "princess-88", name: "機器人發明家公主", emoji: "🤖", stars: 1470, only3d: true },
    { key: "princess-89", name: "聖誕星光公主", emoji: "🎄", stars: 1490, only3d: true },
    { key: "princess-90", name: "毛線編織公主", emoji: "🧶", stars: 1510, only3d: true },
    { key: "princess-91", name: "泡泡公主", emoji: "🧼", stars: 1530, only3d: true },
    { key: "princess-92", name: "芒果公主", emoji: "🥭", stars: 1550, only3d: true },
    { key: "princess-93", name: "天鵝公主", emoji: "🦢", stars: 1570, only3d: true },
    { key: "princess-94", name: "小狗公主", emoji: "🐕", stars: 1590, only3d: true },
    { key: "princess-95", name: "新春公主", emoji: "🧧", stars: 1610, only3d: true },
    { key: "princess-96", name: "小醫生公主", emoji: "🩺", stars: 1630, only3d: true },
    { key: "princess-97", name: "鳳梨公主", emoji: "🍍", stars: 1650, only3d: true },
    { key: "princess-98", name: "小雞公主", emoji: "🐥", stars: 1670, only3d: true },
    { key: "princess-99", name: "長頸鹿公主", emoji: "🦒", stars: 1690, only3d: true },
    { key: "princess-100", name: "積木公主", emoji: "🧩", stars: 1710, only3d: true },
    { key: "princess-101", name: "小消防員公主", emoji: "🚒", stars: 1730, only3d: true },
    { key: "princess-102", name: "珍珠奶茶公主", emoji: "🧋", stars: 1750, only3d: true },
    { key: "princess-103", name: "葡萄公主", emoji: "🍇", stars: 1770, only3d: true },
    { key: "princess-104", name: "無尾熊公主", emoji: "🐨", stars: 1790, only3d: true },
    { key: "princess-105", name: "小瓢蟲公主", emoji: "🐞", stars: 1810, only3d: true },
    { key: "princess-106", name: "小烏龜公主", emoji: "🐢", stars: 1830, only3d: true },
    { key: "princess-107", name: "抹茶公主", emoji: "🍵", stars: 1850, only3d: true },
    { key: "princess-108", name: "體操公主", emoji: "🤸", stars: 1870, only3d: true },
    { key: "princess-109", name: "海獺公主", emoji: "🦦", stars: 1890, only3d: true },
    { key: "princess-110", name: "番茄公主", emoji: "🍅", stars: 1910, only3d: true },
    { key: "princess-111", name: "小羊公主", emoji: "🐑", stars: 1930, only3d: true },
    { key: "princess-112", name: "摺紙公主", emoji: "🎏", stars: 1950, only3d: true },
    { key: "princess-113", name: "小鼓手公主", emoji: "🥁", stars: 1970, only3d: true },
    { key: "princess-114", name: "爆米花公主", emoji: "🍿", stars: 1990, only3d: true },
    { key: "princess-115", name: "奇異果公主", emoji: "🥝", stars: 2010, only3d: true },
    { key: "princess-116", name: "麵包師公主", emoji: "🥐", stars: 2030, only3d: true },
    { key: "princess-117", name: "章魚公主", emoji: "🐙", stars: 2050, only3d: true },
    { key: "princess-118", name: "羽毛球公主", emoji: "🏸", stars: 2070, only3d: true },
    { key: "princess-119", name: "銀杏公主", emoji: "🍂", stars: 2090, only3d: true },
    { key: "princess-120", name: "小倉鼠公主", emoji: "🐹", stars: 2110, only3d: true },
    { key: "princess-121", name: "西瓜公主", emoji: "🍉", stars: 2130, only3d: true },
    { key: "princess-122", name: "熊貓公主", emoji: "🐼", stars: 2150, only3d: true },
    { key: "princess-123", name: "蒲公英公主", emoji: "🌼", stars: 2170, only3d: true },
    { key: "princess-124", name: "小象公主", emoji: "🐘", stars: 2190, only3d: true },
    { key: "princess-125", name: "飛行員公主", emoji: "🛩️", stars: 2210, only3d: true },
    { key: "princess-126", name: "巧克力公主", emoji: "🍫", stars: 2230, only3d: true },
    { key: "princess-127", name: "橘子公主", emoji: "🍊", stars: 2250, only3d: true },
    { key: "princess-128", name: "小豬公主", emoji: "🐷", stars: 2270, only3d: true },
    { key: "princess-129", name: "山茶花公主", emoji: "🌺", stars: 2290, only3d: true },
    { key: "princess-130", name: "仙人掌公主", emoji: "🌵", stars: 2310, only3d: true },
    { key: "princess-131", name: "彩色鉛筆公主", emoji: "🖍️", stars: 2330, only3d: true },
    { key: "princess-132", name: "藍鯨公主", emoji: "🐳", stars: 2350, only3d: true },
    { key: "princess-133", name: "小乳牛公主", emoji: "🐮", stars: 2370, only3d: true },
    { key: "princess-134", name: "冰淇淋車公主", emoji: "🍦", stars: 2390, only3d: true },
    { key: "princess-135", name: "小園丁公主", emoji: "🪴", stars: 2410, only3d: true },
    { key: "princess-136", name: "足球公主", emoji: "⚽", stars: 2430, only3d: true },
    { key: "princess-137", name: "鬆餅公主", emoji: "🧇", stars: 2450, only3d: true },
    { key: "princess-138", name: "青蛙公主", emoji: "🐸", stars: 2470, only3d: true },
  ];
  window.__PRINCESS_STARS = PRINCESSES.map((p) => p.stars); // read by tests/play-all.mjs
  const THEMES = [
    { key: "meadow", name: "彩虹草原", img: "assets/bg.jpg", music: "assets/bgm.mp3", stars: 0, bits: ["⭐", "🌟", "✨", "🎉", "💖", "🎈"] },
    { key: "ice", name: "冰雪城堡", img: "assets/bg-ice.jpg", music: "assets/bgm-ice.mp3", stars: 5, bits: ["❄️", "✨", "💎", "⭐", "🌟", "💠"] },
    { key: "stage", name: "星光舞台", img: "assets/bg-stage.jpg", music: "assets/bgm-stage.mp3", stars: 20, bits: ["🎤", "🎵", "💖", "✨", "⭐", "🎶"] },
    { key: "adventure", name: "冒險王國", img: "assets/bg-adventure.jpg", music: "assets/bgm-adventure.mp3", stars: 45, bits: ["🪙", "⭐", "💎", "✨", "🌟", "🏆"] },
  ];
  const theme = () => THEMES.find((t) => t.key === data.theme && data.stars >= t.stars) || THEMES[0];
  function applyTheme() {
    const t = theme(), img = new Image();
    img.onload = () => { document.body.style.setProperty("--bg", `url("${t.img}")`); document.body.classList.add("has-bg"); };
    img.src = t.img;
    document.body.dataset.theme = t.key;
    // Each background has its own music.
    if (!bgm.src.endsWith(t.music)) { const was = !bgm.paused; bgm.src = t.music; if (was) syncMusic(); }
  }
  // Princess art styles: 3D movie or hand-painted.
  const ARTS = [{ key: "3d", name: "3D 動畫", dir: "3d/" }, { key: "paint", name: "手繪水彩", dir: "paint/" }];
  const art = () => ARTS.find((a) => a.key === data.art) || ARTS[0];
  const princessImg = (p, size = "") => picImg((p.only3d ? "3d/" : art().dir) + p.key, p.emoji, p.name, size); // newer princesses are drawn in 3D only
  const artPicker = () => `<div class="arts">${ARTS.map((a) => `<button class="btn small art-pick" data-art="${a.key}" aria-pressed="${art() === a}">${art() === a ? "✔ " : ""}<img src="assets/pics/${a.dir}princess-1.webp" alt="" onerror="this.remove()">${a.name}</button>`).join("")}</div>`;
  const princessesFor = (stars) => PRINCESSES.filter((p) => stars >= p.stars);

  // ---------- question generators ----------
  // Each returns { prompt (html), options: [{label, value, speak?, cls?, aria?}], answer, answerText, speak?, cols?, autoSpeak? }
  const eq = (html) => `<div class="q-equation">${html}</div>`;
  const BLANK = `<span class="blank">?</span>`;
  const numOpts = (ans, lo, hi) => nearNumbers(ans, lo, hi).map((v) => ({ label: v, value: v }));

  function addsubBasic(max) {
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
    return { prompt: `<div class="q-text">算一算</div>${eq(`${a} ${op} ${b} = ${BLANK}`)}${helper}`, options: numOpts(ans, 0, max), answer: ans, answerText: `${a} ${op} ${b} = ${ans}` };
  }

  const STORY_ADD = [
    (a, b) => `小兔有 ${a} 根紅蘿蔔，又拔了 ${b} 根，現在有幾根？`,
    (a, b) => `公主的花園開了 ${a} 朵玫瑰，今天又開了 ${b} 朵，一共有幾朵？`,
    (a, b) => `蛋糕店早上賣了 ${a} 個蛋糕，下午賣了 ${b} 個，一共賣了幾個？`,
    (a, b) => `城堡裡有 ${a} 位客人，又來了 ${b} 位，現在有幾位客人？`,
    (a, b) => `魔法少女收集了 ${a} 顆星星，又找到 ${b} 顆，一共有幾顆？`,
    (a, b) => `公主串了 ${a} 顆紅珠子和 ${b} 顆藍珠子，一共串了幾顆？`,
    (a, b) => `池塘裡有 ${a} 隻鴨子，又游來 ${b} 隻，現在有幾隻？`,
    (a, b) => `姐姐摺了 ${a} 隻紙鶴，妹妹摺了 ${b} 隻，兩人一共摺了幾隻？`,
    (a, b) => `盒子裡有 ${a} 片餅乾，媽媽又放進 ${b} 片，現在有幾片？`,
    (a, b) => `公車上有 ${a} 個人，到站後又上來 ${b} 個人，現在有幾個人？`,
    (a, b) => `草地上有 ${a} 隻白蝴蝶和 ${b} 隻黃蝴蝶，一共有幾隻蝴蝶？`,
    (a, b) => `公主昨天讀了 ${a} 頁故事書，今天讀了 ${b} 頁，一共讀了幾頁？`,
  ];
  const STORY_SUB = [
    (a, b) => `樹上有 ${a} 隻小鳥，飛走了 ${b} 隻，還剩幾隻？`,
    (a, b) => `公主有 ${a} 顆珍珠，送給朋友 ${b} 顆，還剩幾顆？`,
    (a, b) => `圖書館有 ${a} 本故事書，借走了 ${b} 本，還剩幾本？`,
    (a, b) => `盤子裡有 ${a} 顆草莓，吃掉了 ${b} 顆，還剩幾顆？`,
    (a, b) => `公主有 ${a} 個氣球，飛走了 ${b} 個，還剩幾個？`,
    (a, b) => `舞會有 ${a} 位客人，${b} 位先回家了，還有幾位？`,
    (a, b) => `魔法少女要打敗 ${a} 隻小怪獸，已經打敗 ${b} 隻，還剩幾隻？`,
    (a, b) => `公主有 ${a} 張貼紙，妹妹有 ${b} 張，公主比妹妹多幾張？`,
    (a, b) => `紅花有 ${a} 朵，黃花有 ${b} 朵，黃花比紅花少幾朵？`,
    (a, b) => `一本書有 ${a} 頁，公主讀完 ${b} 頁了，還有幾頁沒讀？`,
    (a, b) => `停車場有 ${a} 輛車，開走了 ${b} 輛，還剩幾輛？`,
    (a, b) => `公主想收集 ${a} 顆寶石，已經有 ${b} 顆，還差幾顆？`,
  ];
  // Two-step stories: [make numbers, text, answer, working]
  const STORY_TWO = [
    [() => [rand(10, 40), rand(5, 30), rand(2, 9)], (a, b, c) => `公主有 ${a} 顆糖果，爸爸給她 ${b} 顆，她吃了 ${c} 顆，現在有幾顆？`, (a, b, c) => [a + b - c, `${a} + ${b} − ${c}`]],
    [() => [rand(30, 60), rand(5, 20), rand(5, 30)], (a, b, c) => `公車上有 ${a} 人，下車 ${b} 人，又上車 ${c} 人，現在有幾人？`, (a, b, c) => [a - b + c, `${a} − ${b} + ${c}`]],
    [() => [rand(40, 90), rand(5, 18), rand(5, 18)], (a, b, c) => `公主有 ${a} 顆珍珠，送給姐姐 ${b} 顆，又送給妹妹 ${c} 顆，還剩幾顆？`, (a, b, c) => [a - b - c, `${a} − ${b} − ${c}`]],
    [() => [rand(5, 30), rand(5, 30), rand(5, 30)], (a, b, c) => `花園裡有 ${a} 朵紅花、${b} 朵黃花和 ${c} 朵白花，一共有幾朵？`, (a, b, c) => [a + b + c, `${a} + ${b} + ${c}`]],
    [() => [rand(10, 40), rand(2, 15)], (a, b) => `姐姐有 ${a} 張貼紙，妹妹比姐姐多 ${b} 張，妹妹有幾張？`, (a, b) => [a + b, `${a} + ${b}`]],
    [() => [rand(20, 50), rand(2, 15)], (a, b) => `公主撿了 ${a} 個貝殼，王子比公主少 ${b} 個，王子撿了幾個？`, (a, b) => [a - b, `${a} − ${b}`]],
    [() => [rand(5, 25), rand(2, 10)], (a, b) => `公主做了 ${a} 個蛋糕，姐姐比她多做 ${b} 個，兩人一共做了幾個？`, (a, b) => [a + a + b, `${a} + ${a + b}`]],
    [() => [rand(2, 9), pick([2, 5])], (a, b) => `有 ${a} 位公主，每位有 ${b} 朵花，一共有幾朵花？`, (a, b) => [a * b, `${a} 個 ${b}`]],
    [() => [rand(2, 9)], (a) => `一盒有 10 枝魔法蠟筆，${a} 盒一共有幾枝？`, (a) => [a * 10, `${a} 個 10`]],
    [() => [rand(2, 5), rand(2, 9)], (a, b) => `一串有 10 顆珠子，公主有 ${a} 串，另外還有 ${b} 顆，一共有幾顆？`, (a, b) => [a * 10 + b, `${a * 10} + ${b}`]],
    [() => [rand(11, 45)], (a) => `一個冰淇淋 ${a} 元，公主付 50 元，要找回幾元？`, (a) => [50 - a, `50 − ${a}`]],
    [() => [rand(10, 40), rand(10, 40)], (a, b) => `皇冠 ${a} 元，魔法棒 ${b} 元，公主有 100 元，兩樣都買後還剩幾元？`, (a, b) => [100 - a - b, `100 − ${a} − ${b}`]],
  ];

  function compareQ(leftHtml, rightHtml, lv, ans, text, dotsL = "", dotsR = "") {
    return {
      prompt: `<div class="q-text">比一比，中間要放哪個符號？</div>
        <div class="compare-row ${lv === 4 ? "both" : ""}">
          <div class="compare-side"><div class="${lv >= 3 ? "q-mid" : "q-big"}">${leftHtml}</div>${dotsL}</div>
          <div class="compare-box">?</div>
          <div class="compare-side"><div class="${lv === 4 ? "q-mid" : "q-big"}">${rightHtml}</div>${dotsR}</div>
        </div>`,
      options: [
        { label: `＞<small style="font-size:.5em">大於</small>`, value: ">" },
        { label: `＝<small style="font-size:.5em">等於</small>`, value: "=" },
        { label: `＜<small style="font-size:.5em">小於</small>`, value: "<" },
      ],
      cols: 3, answer: ans, answerText: text,
    };
  }
  const sym = (a, b) => (a > b ? ">" : a < b ? "<" : "=");
  const fullSym = { ">": "＞", "<": "＜", "=": "＝" };

  // Never offer a square when asking for a rectangle or a diamond, nor a cube when asking for a cuboid
  const SHAPE_KIN = { rectangle: "square", diamond: "square", cuboid: "cube" };
  function pickNameQ(kind, pool, k, svgFn, nameOf) {
    const choices = shuffle([k, ...others(pool.filter((x) => x !== SHAPE_KIN[k]), k, 3)]);
    const cols = shuffle(SHAPE_COLORS);
    if (Math.random() < 0.5) {
      return {
        prompt: `<div class="q-text">這是什麼${kind}？</div><div class="pic">${svgFn(k, pick(SHAPE_COLORS))}</div>`,
        options: choices.map((c) => ({ label: nameOf(c), value: c, cls: "word" })),
        answer: k, answerText: nameOf(k),
      };
    }
    return {
      prompt: `<div class="q-text">哪一個是「${nameOf(k)}」？</div>`,
      options: choices.map((c, i) => ({ label: svgFn(c, cols[i % cols.length]), value: c, cls: "pic-opt", aria: nameOf(c) })),
      answer: k, answerText: nameOf(k),
    };
  }

  function clockQ(hr, min, name, distract) {
    const key = (H, M) => `${H}:${M}`;
    const set = new Map([[key(hr, min), [hr, min]]]);
    for (const [H, M] of distract) if (set.size < 4 && H >= 1 && H <= 12 && M >= 0 && M < 60) set.set(key(H, M), [H, M]);
    while (set.size < 4) { const H = rand(1, 12), M = min % 30 === 0 ? pick([0, 30]) : rand(0, 11) * 5; set.set(key(H, M), [H, M]); }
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
      options: opts.map(([H, M]) => ({ label: clockSvg(H, M), value: key(H, M), cls: "pic-opt", aria: name(H, M) })),
      answer: key(hr, min), answerText: name(hr, min),
    };
  }
  const halfName = (H, M) => `${H} 點${M ? "半" : ""}`;
  const minName = (H, M) => (M === 0 ? `${H} 點整` : `${H} 點 ${M} 分`);
  const wrapH = (H) => ((H - 1 + 1200) % 12) + 1;

  const fontKid = "font-family:'Comic Sans MS','Chalkboard SE','Segoe Print',Arial,sans-serif";
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  const GEN = {
    count(lv) {
      if (lv === 2) {
        const n = rand(11, 50);
        return {
          prompt: `<div class="q-text">一條是 10 個，總共有幾個？</div>${blocksSvg(n)}`,
          options: numOpts(n, 10, 59), answer: n, answerText: `${Math.floor(n / 10)} 個十和 ${n % 10} 個一，是 ${n}`,
        };
      }
      if (lv === 3) {
        if (Math.random() < 0.5) {
          const step = pick([2, 5, 10]), start = step * rand(0, Math.floor((100 - step * 4) / step));
          const seq = [0, 1, 2, 3].map((i) => start + i * step), ans = start + 4 * step;
          const set = new Set([ans, ans + step, ans - 1, ans + 1].filter((v) => v >= 0 && v <= 105));
          while (set.size < 4) set.add(ans + rand(-9, 9));
          return {
            prompt: `<div class="q-text">找規律：下一個是多少？</div><div class="q-equation seq">${seq.join(", ")}, ${BLANK}</div>`,
            options: shuffle([...set]).map((v) => ({ label: v, value: v })), answer: ans, answerText: `每次多 ${step}，是 ${ans}`,
          };
        }
        const base = rand(11, 89), d = pick([1, -1, 10, -10]), ans = base + d;
        const word = `${d > 0 ? "多" : "少"} ${Math.abs(d)}`;
        const set = new Set([ans, base - d, base + (Math.abs(d) === 1 ? d * 10 : d / 10), base]);
        while (set.size < 4) set.add(ans + rand(-5, 5));
        return {
          prompt: `<div class="q-text">比 ${base} ${word}，是多少？</div>${eq(`${base} ${d > 0 ? "+" : "−"} ${Math.abs(d)} = ${BLANK}`)}`,
          options: shuffle([...set]).map((v) => ({ label: v, value: v })), answer: ans, answerText: `${ans}`,
        };
      }
      const n = rand(1, 20), e = pick(NUM_EMOJI), unit = { "🐟": "隻", "🐞": "隻", "🚗": "輛", "🌸": "朵" }[e] || "個";
      let cells = "";
      for (let i = 0; i < n; i++) { cells += `<span>${e}</span>`; if (i % 10 === 9 && i !== n - 1) cells += `<span class="gap"></span>`; }
      return {
        prompt: `<div class="q-text">數一數，有幾${unit} ${e}？</div><div class="count-grid ${n > 10 ? "many" : ""}">${cells}</div>`,
        options: numOpts(n, 1, 20), answer: n, answerText: String(n),
      };
    },
    add10(lv) {
      if (lv === 2) {
        const c = rand(3, 10), a = rand(1, c - 1), b = c - a, t = rand(0, 2);
        const [html, ans] = t === 0 ? [`${a} + ${BLANK} = ${c}`, b] : t === 1 ? [`${BLANK} + ${b} = ${c}`, a] : [`${c} − ${BLANK} = ${a}`, b];
        return { prompt: `<div class="q-text">? 要填多少？</div>${eq(html)}`, options: numOpts(ans, 0, 10), answer: ans, answerText: html.replace(BLANK, ans) };
      }
      if (lv === 3) {
        let a, b, c, o1, o2, ans, mid;
        do {
          a = rand(1, 12); b = rand(1, 9); c = rand(1, 9); o1 = pick(["+", "−"]); o2 = pick(["+", "−"]);
          mid = o1 === "+" ? a + b : a - b; ans = o2 === "+" ? mid + c : mid - c;
        } while (mid < 0 || mid > 20 || ans < 0 || ans > 20);
        const text = `${a} ${o1} ${b} ${o2} ${c}`;
        return { prompt: `<div class="q-text">三個數，一步一步算</div><div class="q-equation long">${text} = ${BLANK}</div>`, options: numOpts(ans, 0, 20), answer: ans, answerText: `${text} = ${ans}` };
      }
      return addsubBasic(10);
    },
    add20(lv) {
      if (lv === 2) {
        let a, b, op, ans;
        if (Math.random() < 0.5) { op = "+"; a = rand(10, 91); b = rand(2, 9); ans = a + b; }
        else { op = "−"; a = rand(20, 99); b = rand(2, 9); ans = a - b; }
        return { prompt: `<div class="q-text">算一算</div>${eq(`${a} ${op} ${b} = ${BLANK}`)}`, options: numOpts(ans, 0, 100), answer: ans, answerText: `${a} ${op} ${b} = ${ans}` };
      }
      if (lv === 3) {
        const add = Math.random() < 0.5;
        let a, b;
        if (add) { a = rand(10, 80); b = rand(10, 99 - a); } else { a = rand(30, 99); b = rand(10, a - 5); }
        const ans = add ? a + b : a - b, op = add ? "+" : "−";
        const story = Math.random() < 0.45;
        const prompt = story
          ? `<div class="q-text">應用題</div><div class="story">${pick(add ? STORY_ADD : STORY_SUB)(a, b)}</div>`
          : `<div class="q-text">算一算</div>${eq(`${a} ${op} ${b} = ${BLANK}`)}`;
        return { prompt, options: numOpts(ans, 0, 100), answer: ans, answerText: `${a} ${op} ${b} = ${ans}` };
      }
      return addsubBasic(20);
    },
    compare(lv) {
      if (lv === 2) {
        const a = rand(10, 99), r = Math.random();
        const b = r < 0.15 ? a : r < 0.6 ? Math.floor(a / 10) * 10 + rand(0, 9) : rand(10, 99);
        return compareQ(a, b, lv, sym(a, b), `${a} ${fullSym[sym(a, b)]} ${b}`);
      }
      if (lv === 3) {
        let a, b, op, val;
        do { a = rand(2, 15); b = rand(1, 9); op = pick(["+", "−"]); val = op === "+" ? a + b : a - b; } while (val < 0 || val > 20);
        const right = Math.max(0, val + pick([-2, -1, 0, 0, 1, 2]));
        return compareQ(`${a} ${op} ${b}`, right, lv, sym(val, right), `${a} ${op} ${b} = ${val}，所以 ${a} ${op} ${b} ${fullSym[sym(val, right)]} ${right}`);
      }
      const a = rand(1, 20); let b = Math.random() < 0.2 ? a : rand(1, 20);
      if (b === a && Math.random() < 0.5) b = Math.min(20, a + 1);
      const dots = (n) => `<div class="dots" aria-hidden="true" style="max-width:150px;font-size:16px">${"🍓".repeat(n)}</div>`;
      return compareQ(a, b, lv, sym(a, b), `${a} ${fullSym[sym(a, b)]} ${b}`, dots(a), dots(b));
    },
    shapes(lv) {
      if (lv === 2) {
        const keys = Object.keys(SOLIDS).filter((x) => x !== "pyramid"); // 角錐 comes in grade 5
        return pickNameQ("立體形狀", keys, pick(keys), solidSvg, (k) => SOLIDS[k].zh);
      }
      if (lv === 3) {
        const pool = Object.keys(SHAPES).filter((k) => SHAPES[k].corners != null);
        const k = pick(pool), sides = Math.random() < 0.5 && SHAPES[k].corners > 0;
        const ans = SHAPES[k].corners;
        const opts = shuffle([ans, ...others([0, 3, 4, 5, 6], ans, 3)]);
        return {
          prompt: `<div class="q-text">這個${SHAPES[k].zh}有幾${sides ? "條邊" : "個角"}？</div><div class="pic">${shapeSvg(k, pick(SHAPE_COLORS))}</div>`,
          options: opts.map((v) => ({ label: v, value: v })), answer: ans, answerText: `${SHAPES[k].zh}有 ${ans} ${sides ? "條邊" : "個角"}`,
        };
      }
      return pickNameQ("形狀", BASIC_SHAPES, pick(BASIC_SHAPES), shapeSvg, (k) => SHAPES[k].zh);
    },
    clock(lv) {
      if (lv === 2) {
        const hr = rand(1, 12), min = rand(1, 11) * 5;
        return clockQ(hr, min, minName, shuffle([[hr, min / 5], [wrapH(hr + 1), min], [hr, (min + 30) % 60], [wrapH(hr - 1), min]]));
      }
      if (lv === 3) {
        const hr = rand(1, 12), min = pick([0, 30]);
        const d = pick([{ m: 60, t: "1 小時" }, { m: 120, t: "2 小時" }, { m: 180, t: "3 小時" }, { m: 30, t: "半小時" }]);
        const tot = (hr % 12) * 60 + min + d.m, eh = wrapH(Math.floor(tot / 60) % 12 || 12), em = tot % 60;
        const key = (H, M) => `${H}:${M}`;
        const set = new Map([[key(eh, em), [eh, em]]]);
        for (const [H, M] of [[hr, min], [wrapH(eh + 1), em], [wrapH(eh - 1), em], [eh, 30 - em]]) if (set.size < 4) set.set(key(H, M), [H, M]);
        return {
          prompt: `<div class="q-text">現在是 ${halfName(hr, min)}，再過 ${d.t}是幾點？</div><div class="pic">${clockSvg(hr, min)}</div>`,
          options: shuffle([...set.values()]).map(([H, M]) => ({ label: halfName(H, M), value: key(H, M), cls: "word" })),
          answer: key(eh, em), answerText: halfName(eh, em),
        };
      }
      const hr = rand(1, 12), min = pick([0, 30]);
      return clockQ(hr, min, halfName, [[hr, 30 - min]]);
    },
    letters(lv) {
      if (lv === 2) {
        const [cat, item] = pick(PICTURED), L = item[0][0].toUpperCase();
        return {
          prompt: `<div class="q-text">聽一聽，它是哪個字母開頭？</div><div class="pic">${wordPic(cat, item)}</div>
            <button class="btn speak-btn" data-say="${item[0]}" aria-label="再聽一次">🔊</button><div class="zh" data-reveal="${item[0]}（${item[1]}）"></div>`,
          options: shuffle([L, ...others(LETTERS.filter((x) => !({ C: "KS", S: "C", K: "C", E: "I" }[L] || "").includes(x)), L, 3)]).map((x) => ({ label: `<span style="${fontKid}">${x} ${x.toLowerCase()}</span>`, value: x, cls: "word" })),
          answer: L, answerText: `${item[0]} 是 ${L} 開頭`, speak: item[0], autoSpeak: true,
        };
      }
      if (lv === 3) {
        const [cat, item] = pick(PICTURED), w = item[0], i = pick([...w].map((_, k) => k).filter((k) => cleanGaps(w, [k]))), L = w[i];
        const shown = w.split("").map((c, k) => (k === i ? `<span class="miss">_</span>` : c)).join("");
        const pool = "abcdefghijklmnopqrstuvwxyz".split("").filter((c) => c !== L && cleanFill(w, [i], [c]));
        return {
          prompt: `<div class="q-text">缺了哪個字母？</div><div class="pic small">${wordPic(cat, item)}</div>
            <div class="spell" style="${fontKid}">${shown}</div><button class="btn speak-btn" data-say="${w}" aria-label="聽發音">🔊</button>`,
          options: shuffle([L, ...shuffle(pool).slice(0, 3)]).map((x) => ({ label: `<span style="${fontKid}">${x}</span>`, value: x })),
          answer: L, answerText: `${w}（${item[1]}）`, speak: w,
        };
      }
      const L = pick(LETTERS), upperFirst = Math.random() < 0.5;
      return {
        prompt: `<div class="q-text">找出${upperFirst ? "小寫" : "大寫"}的好朋友！</div>
          <div class="q-big" style="${fontKid}">${upperFirst ? L : L.toLowerCase()}</div>
          <button class="btn speak-btn" data-say="${L}" aria-label="聽發音">🔊</button>`,
        options: shuffle([L, ...others(LETTERS, L, 3)]).map((x) => ({ label: `<span style="${fontKid}">${upperFirst ? x.toLowerCase() : x}</span>`, value: x, speak: x })),
        answer: L, answerText: `${L} ${L.toLowerCase()}`, speak: L,
      };
    },
    words(cat, lv) {
      const list = WORDS[cat].list, item = pick(list);
      if (lv === 2) {
        return {
          prompt: `<div class="q-text">哪一個拼字是對的？</div><div class="pic">${wordPic(cat, item)}</div><div class="zh" data-reveal="${esc(item[1])}"></div>`,
          options: shuffle([item[0], ...misspell(item[0])]).map((w) => ({ label: `<span style="${fontKid}">${w}</span>`, value: w, cls: "word" })),
          answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0],
        };
      }
      if (lv === 3) {
        const choices = shuffle([item, ...others(list, item, 3)]);
        return {
          prompt: `<div class="q-text">讀讀看，選出這個字的圖！</div><div class="spell" style="${fontKid}">${item[0]}</div><div class="zh" data-reveal="${esc(item[1])}"></div>`,
          options: choices.map((c) => ({ label: wordPic(cat, c, true), value: c[0], cls: "pic-opt", aria: c[1] })),
          answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0],
        };
      }
      const choices = shuffle([item, ...others(list, item, 3)]);
      return {
        prompt: `<div class="q-text">這是哪個英文字？</div><div class="pic">${wordPic(cat, item)}</div><div class="zh" data-reveal="${esc(item[1])}"></div>`,
        options: choices.map((c) => ({ label: c[0], value: c[0], speak: c[0], cls: "word" })),
        answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0],
      };
    },
    listen(cat, lv) {
      const list = WORDS[cat].list, item = pick(list);
      const head = (t) => `<div class="q-text">${t}</div>
        <button class="btn speak-btn big-speak" data-say="${esc(item[0])}" aria-label="再聽一次">🔊</button>
        <div class="zh" data-reveal="${esc(item[0])}（${esc(item[1])}）"></div>`;
      if (lv === 3) {
        return {
          prompt: head("聽一聽，哪一個拼字是對的？"),
          options: shuffle([item[0], ...misspell(item[0])]).map((w) => ({ label: `<span style="${fontKid}">${w}</span>`, value: w, cls: "word" })),
          answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0], autoSpeak: true,
        };
      }
      const n = lv === 2 ? 5 : 3;
      return {
        prompt: head("聽一聽，選出正確的圖！"),
        options: shuffle([item, ...others(list, item, n)]).map((c) => ({ label: wordPic(cat, c, true), value: c[0], cls: "pic-opt", aria: c[1] })),
        answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0], autoSpeak: true, cols: lv === 2 ? 3 : undefined,
      };
    },
  };

  // ---------- new mini-games: money, patterns, spelling (memory has its own screen) ----------
  const COIN = { 1: ["#e8b27a", "#b9783f"], 5: ["#e6e9ed", "#9aa5b1"], 10: ["#d9dde2", "#7d8794"], 50: ["#f6d365", "#c99a1d"] };
  const coinSvg = (v) => {
    const [fill, edge] = COIN[v], size = { 1: 34, 5: 38, 10: 42, 50: 48 }[v];
    return `<svg class="coin" viewBox="0 0 48 48" width="${size}" height="${size}" role="img" aria-label="${v} 元"><circle cx="24" cy="24" r="22" fill="${fill}" stroke="${edge}" stroke-width="3"/><circle cx="24" cy="24" r="16" fill="none" stroke="${edge}" stroke-width="1.5" opacity=".6"/><text x="24" y="${v >= 10 ? 30 : 31}" text-anchor="middle" font-size="${v >= 10 ? 17 : 20}" font-weight="900" fill="#5a3b12">${v}</text></svg>`;
  };
  const coinsHtml = (list) => `<div class="coins">${list.slice().sort((a, b) => b - a).map(coinSvg).join("")}</div>`;
  const makeCoins = (total) => { const out = []; for (const c of [50, 10, 5, 1]) while (total >= c) { out.push(c); total -= c; } return out; };
  const SHOP = [
    { key: "item-cake", zh: "蛋糕", emoji: "🍰" }, { key: "item-teddy", zh: "小熊", emoji: "🧸" }, { key: "item-icecream", zh: "冰淇淋", emoji: "🍦" },
    { key: "fruit-apple", zh: "蘋果", emoji: "🍎" }, { key: "fruit-strawberry", zh: "草莓", emoji: "🍓" }, { key: "fruit-watermelon", zh: "西瓜", emoji: "🍉" },
    { key: "fruit-banana", zh: "香蕉", emoji: "🍌" }, { key: "fruit-cherry", zh: "櫻桃", emoji: "🍒" },
  ];
  const shopItem = (it, price) => `<div class="shop-item">${picImg(it.key, it.emoji, it.zh, "small")}<span class="price">${price} 元</span></div>`;
  const GEMS = [
    { k: "gem-heart", e: "💗", zh: "粉紅愛心寶石" }, { k: "gem-diamond", e: "💎", zh: "藍鑽石" }, { k: "gem-emerald", e: "🟩", zh: "綠寶石" }, { k: "gem-amethyst", e: "🟣", zh: "紫水晶" },
    { k: "gem-star", e: "⭐", zh: "星星寶石" }, { k: "gem-moon", e: "🌙", zh: "月亮寶石" }, { k: "gem-pearl", e: "⚪", zh: "珍珠" }, { k: "gem-ruby", e: "🔴", zh: "紅寶石" },
  ];
  const gemImg = (g) => picImg(g.k, g.e, g.zh, "gem-img");

  Object.assign(GEN, {
    money(lv) {
      if (lv === 1) {
        let coins, total;
        do { coins = Array.from({ length: rand(2, 6) }, () => pick([1, 1, 5, 5, 10])); total = coins.reduce((a, b) => a + b, 0); } while (total > 40);
        return { prompt: `<div class="q-text">${heroName()}的錢包裡有多少錢？</div>${coinsHtml(coins)}`, options: numOpts(total, 1, 60), answer: total, answerText: `${total} 元` };
      }
      if (lv === 2) {
        const it = pick(SHOP), price = rand(6, 95);
        const totals = new Set([price]);
        for (const d of shuffle([1, -1, 5, -5, 10, -10])) if (totals.size < 4 && price + d > 0) totals.add(price + d);
        return {
          prompt: `<div class="q-text">買${it.zh}要 ${price} 元，哪一組錢剛好？</div>${shopItem(it, price)}`,
          options: shuffle([...totals]).map((t) => ({ label: coinsHtml(makeCoins(t)), value: t, cls: "coin-opt", aria: `${t} 元` })),
          answer: price, answerText: `${price} 元`,
        };
      }
      if (Math.random() < 0.5) {
        const pay = pick([50, 100]), it = pick(SHOP), price = rand(Math.floor(pay / 5), pay - 1), ans = pay - price;
        return {
          prompt: `<div class="q-text">${it.zh}賣 ${price} 元，${heroName()}付了 ${pay} 元，要找回多少錢？</div>${shopItem(it, price)}${coinsHtml(makeCoins(pay))}`,
          options: numOpts(ans, 0, 100), answer: ans, answerText: `${pay} − ${price} = ${ans} 元`,
        };
      }
      const [a, b] = shuffle(SHOP).slice(0, 2), pa = rand(5, 60), pb = rand(5, 95 - pa), ans = pa + pb;
      return {
        prompt: `<div class="q-text">買${a.zh}和${b.zh}，一共要幾元？</div><div class="shop-row">${shopItem(a, pa)}${shopItem(b, pb)}</div>`,
        options: numOpts(ans, 0, 100), answer: ans, answerText: `${pa} + ${pb} = ${ans} 元`,
      };
    },
    pattern(lv) {
      const gems = shuffle(GEMS);
      const units = lv === 1 ? [[0, 1]] : [[0, 1, 2], [0, 0, 1], [0, 1, 1], [0, 1, 2, 1]];
      const unit = pick(units).map((i) => gems[i]);
      const len = lv === 1 ? 6 : lv === 2 ? 7 : 8;
      const seq = Array.from({ length: len }, (_, i) => unit[i % unit.length]);
      if (lv === 3 && Math.random() < 0.35) {
        const step = rand(2, 5), start = rand(step * 4 + 2, 40), nums = [0, 1, 2, 3].map((i) => start - i * step), ans = start - 4 * step;
        return { prompt: `<div class="q-text">魔法數字越來越小，下一個是多少？</div><div class="q-equation seq">${nums.join(", ")}, ${BLANK}</div>`, options: numOpts(ans, 0, 40), answer: ans, answerText: `每次少 ${step}，是 ${ans}` };
      }
      const blank = lv === 3 ? rand(2, len - 2) : len - 1, ans = seq[blank];
      const shown = seq.map((g, i) => (i === blank ? `<span class="gem-blank">?</span>` : `<span>${gemImg(g)}</span>`)).join("");
      const opts = shuffle([ans, ...shuffle(gems.filter((x) => x !== ans)).slice(0, 3)]);
      return {
        prompt: `<div class="q-text">${lv === 3 ? "魔法項鍊中間掉了一顆寶石，是哪一顆？" : `幫${heroName()}串項鍊：下一顆是什麼？`}</div><div class="gems">${shown}</div>`,
        options: opts.map((g) => ({ label: gemImg(g), value: g.k, aria: g.zh, cls: "pic-opt" })), answer: ans.k, answerText: ans.zh,
      };
    },
    spell(lv) {
      const pool = [...PICTURED, ...WORDS.colors.list.map((i) => ["colors", i])].filter(([, i]) => {
        const n = i[0].length; return lv === 1 ? n <= 4 : lv === 2 ? n >= 4 && n <= 6 : n >= 5;
      });
      const [cat, item] = pick(pool), w = item[0];
      const extra = lv === 3 ? shuffle("abcdefghijklmnopqrstuvwxyz".split("").filter((c) => !w.includes(c))).slice(0, 2) : [];
      return {
        type: "spell", word: w, tiles: cleanMix([...w.split(""), ...extra]), options: [],
        prompt: `<div class="q-text">按字母拼出魔法咒語！</div><div class="pic small">${wordPic(cat, item)}</div>
          <button class="btn speak-btn" data-say="${w}" aria-label="聽發音">🔊</button><div class="zh" data-reveal="${esc(item[1])}"></div>`,
        answer: w, answerText: `${w}（${item[1]}）`, speak: w, autoSpeak: true,
      };
    },
  });

  // ---------- princess mini-games 2: lineup, candy, wardrobe, days ----------
  const ORD = ["", "第一", "第二", "第三", "第四", "第五", "第六", "第七"];
  const guestPic = (item, cls = "small") => picImg(`animal-${item[0]}`, item[2], item[1], cls);
  const CANDY = picImg("candy", "🍬", "糖果", "candy-img");
  const candyRow = (n, empty = 0) => `<div class="candies">${`<span>${CANDY}</span>`.repeat(n)}${'<span class="empty-c"></span>'.repeat(empty)}</div>`;

  const CLOTHES = [
    ["dress", "洋裝", (c) => `<path d="M38 14 h24 l4 22 l20 52 H14 l20 -52 Z" fill="${c}" stroke="#2b3a55" stroke-width="3" stroke-linejoin="round"/><path d="M38 14 l-6 -8 M62 14 l6 -8" stroke="#2b3a55" stroke-width="3"/><path d="M34 36 h32" stroke="#2b3a55" stroke-width="3"/>`],
    ["crown", "皇冠", (c) => `<path d="M12 72 L16 28 L34 50 L50 18 L66 50 L84 28 L88 72 Z" fill="${c}" stroke="#2b3a55" stroke-width="3" stroke-linejoin="round"/><rect x="12" y="72" width="76" height="12" rx="3" fill="${c}" stroke="#2b3a55" stroke-width="3"/><circle cx="50" cy="60" r="6" fill="#fff" opacity=".8"/>`],
    ["shoes", "鞋子", (c) => `<path d="M10 66 C10 52 22 50 30 48 L44 34 C50 30 56 34 56 40 L56 50 C66 54 84 58 90 68 L90 76 H10 Z" fill="${c}" stroke="#2b3a55" stroke-width="3" stroke-linejoin="round"/><path d="M76 76 v12 M70 88 h12" stroke="#2b3a55" stroke-width="4"/>`],
    ["hat", "帽子", (c) => `<ellipse cx="50" cy="66" rx="44" ry="13" fill="${c}" stroke="#2b3a55" stroke-width="3"/><path d="M28 64 C28 34 72 34 72 64 Z" fill="${c}" stroke="#2b3a55" stroke-width="3"/><path d="M29 56 h42" stroke="#fff" stroke-width="6" opacity=".6"/>`],
    ["bag", "包包", (c) => `<path d="M32 40 C32 18 68 18 68 40" fill="none" stroke="#2b3a55" stroke-width="5"/><rect x="16" y="38" width="68" height="48" rx="10" fill="${c}" stroke="#2b3a55" stroke-width="3"/><rect x="42" y="46" width="16" height="10" rx="3" fill="#fff" opacity=".8"/>`],
    ["bow", "蝴蝶結", (c) => `<path d="M50 50 L12 26 L12 74 Z M50 50 L88 26 L88 74 Z" fill="${c}" stroke="#2b3a55" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="50" r="10" fill="${c}" stroke="#2b3a55" stroke-width="3"/>`],
    ["skirt", "裙子", (c) => `<rect x="30" y="18" width="40" height="10" rx="3" fill="${c}" stroke="#2b3a55" stroke-width="3"/><path d="M30 28 h40 l18 56 H12 Z" fill="${c}" stroke="#2b3a55" stroke-width="3" stroke-linejoin="round"/><path d="M40 28 l-8 56 M60 28 l8 56" stroke="#2b3a55" stroke-width="2" opacity=".5"/>`],
    ["necklace", "項鍊", (c) => `<path d="M16 18 C20 66 80 66 84 18" fill="none" stroke="#c99a1d" stroke-width="4"/>${[0.1, 0.25, 0.4, 0.6, 0.75, 0.9].map((t) => { const x = 16 + 68 * t, y = 18 + 40 * Math.sin(Math.PI * t); return `<circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="#2b3a55" stroke-width="2"/>`; }).join("")}<path d="M50 62 l10 12 l-10 12 l-10 -12 Z" fill="${c}" stroke="#2b3a55" stroke-width="3"/>`],
  ];
  const DEFAULT_COLOR = { dress: "#f783ac", crown: "#ffd43b", shoes: "#9c36b5", hat: "#ff922b", bag: "#1c7ed6", bow: "#e03131", skirt: "#40c057", necklace: "#f783ac" };
  const clothSvg = (item, color) => `<svg class="cloth" viewBox="0 0 100 100" role="img" aria-label="${item[1]}">${item[2](color || DEFAULT_COLOR[item[0]])}</svg>`;
  const CLOTH_COLORS = WORDS.colors.list.filter((c) => !["white", "black", "brown"].includes(c[0]));
  const DAYS = [["Monday", "星期一"], ["Tuesday", "星期二"], ["Wednesday", "星期三"], ["Thursday", "星期四"], ["Friday", "星期五"], ["Saturday", "星期六"], ["Sunday", "星期日"]];
  const dayOpts = (ans) => shuffle([ans, ...others(DAYS, ans, 3)]).map((d) => ({ label: `<span style="${fontKid}">${d[0]}</span>`, value: d[0], speak: d[0], cls: d[0].length >= 8 ? "word long" : "word" }));

  Object.assign(GEN, {
    lineup(lv) {
      const n = lv === 1 ? 5 : 7, guests = shuffle(WORDS.animals.list).slice(0, n);
      const row = `<div class="lineup"><span class="door">🏰<small>門口</small></span>${guests.map((gi) => guestPic(gi)).join("")}</div>`;
      if (lv === 3) {
        const k = rand(1, n - 2), who = guests[k];
        if (Math.random() < 0.5) {
          return { prompt: `<div class="q-text">排隊進城堡舞會！${who[1]}的前面（靠門口）有幾位客人？</div>${row}`, options: numOpts(k, 0, n), answer: k, answerText: `${k} 位` };
        }
        const ans = n - 1 - k;
        return { prompt: `<div class="q-text">排隊進城堡舞會！${who[1]}的後面有幾位客人？</div>${row}`, options: numOpts(ans, 0, n), answer: ans, answerText: `${ans} 位` };
      }
      const pos = rand(1, n), fromBack = lv === 2 && Math.random() < 0.5;
      const idx = fromBack ? n - pos : pos - 1, ans = guests[idx];
      const choices = shuffle([ans, ...shuffle(guests.filter((x) => x !== ans)).slice(0, 3)]);
      return {
        prompt: `<div class="q-text">${heroName()}在門口迎接客人：${fromBack ? "從<b>最後面</b>數" : "從門口數"}，${ORD[pos]}位是誰？</div>${row}`,
        options: choices.map((c) => ({ label: guestPic(c), value: c[0], cls: "pic-opt", aria: c[1] })),
        answer: ans[0], answerText: `${ans[1]}（${fromBack ? "從後面" : "從門口"}數${ORD[pos]}位）`,
      };
    },
    candy(lv) {
      if (lv === 1) {
        const have = rand(1, 9), ans = 10 - have;
        return { prompt: `<div class="q-text">${heroName()}的魔法盒子要裝滿 10 顆糖，已經有 ${have} 顆，還要幾顆？</div>${candyRow(have, ans)}`, options: numOpts(ans, 0, 10), answer: ans, answerText: `${have} + ${ans} = 10` };
      }
      if (lv === 2) {
        const kids = pick([2, 3, 4]), each = rand(2, kids === 2 ? 8 : 5), total = kids * each;
        return { prompt: `<div class="q-text">${total} 顆糖果平分給 ${kids} 位公主，每位公主有幾顆？</div>${candyRow(total)}<div class="sharers">${"👸".repeat(kids)}</div>`, options: numOpts(each, 1, 12), answer: each, answerText: `每位 ${each} 顆` };
      }
      if (Math.random() < 0.5) {
        const step = pick([2, 5, 10]), start = step * rand(1, 4), seq = [0, 1, 2].map((i) => start + i * step), ans = start + 3 * step;
        return { prompt: `<div class="q-text">公主們在數糖果，每次數一樣多。下一個數是多少？</div><div class="q-equation seq">${seq.join(", ")}, ${BLANK}</div>`, options: numOpts(ans, 0, 60), answer: ans, answerText: `${step} 個一數，是 ${ans}` };
      }
      const groups = rand(2, 5), each = rand(2, 5), ans = groups * each;
      return {
        prompt: `<div class="q-text">${groups} 位公主，每位有 ${each} 顆糖果，一共有幾顆？</div><div class="groups">${Array.from({ length: groups }, () => `<span class="group">${CANDY.repeat(each)}</span>`).join("")}</div>`,
        options: numOpts(ans, 0, 30), answer: ans, answerText: `${Array(groups).fill(each).join(" + ")} = ${ans}`,
      };
    },
    wardrobe(lv) {
      const item = pick(CLOTHES);
      if (lv === 1) {
        return {
          prompt: `<div class="q-text">${heroName()}要去舞會，這是什麼的英文？</div><div class="pic">${clothSvg(item)}</div><div class="zh" data-reveal="${esc(item[1])}"></div>`,
          options: shuffle([item, ...others(CLOTHES, item, 3)]).map((c) => ({ label: `<span style="${fontKid}">${c[0]}</span>`, value: c[0], speak: c[0], cls: "word" })),
          answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0],
        };
      }
      if (lv === 2) {
        return {
          prompt: `<div class="q-text">聽一聽，${heroName()}要拿哪一件？</div><button class="btn speak-btn big-speak" data-say="${item[0]}" aria-label="再聽一次">🔊</button><div class="zh" data-reveal="${item[0]}（${esc(item[1])}）"></div>`,
          options: shuffle([item, ...others(CLOTHES, item, 3)]).map((c) => ({ label: clothSvg(c), value: c[0], cls: "pic-opt", aria: c[1] })),
          answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0], autoSpeak: true,
        };
      }
      const color = pick(CLOTH_COLORS), phrase = `${color[0]} ${item[0]}`;
      const pool = new Map([[phrase, [item, color]]]);
      while (pool.size < 4) {
        const it = Math.random() < 0.5 ? item : pick(CLOTHES), co = it === item ? pick(CLOTH_COLORS) : Math.random() < 0.5 ? color : pick(CLOTH_COLORS);
        pool.set(`${co[0]} ${it[0]}`, [it, co]);
      }
      return {
        prompt: `<div class="q-text">讀一讀，幫${heroName()}找出：</div><div class="spell" style="${fontKid}">${phrase}</div><div class="zh" data-reveal="${esc(color[1] + "的" + item[1])}"></div>`,
        options: shuffle([...pool]).map(([k, [it, co]]) => ({ label: clothSvg(it, co[2]), value: k, cls: "pic-opt", aria: `${co[1]}${it[1]}` })),
        answer: phrase, answerText: `${phrase}（${color[1]}的${item[1]}）`, speak: phrase,
      };
    },
    days(lv) {
      const k = rand(0, 6), d = DAYS[k];
      if (lv === 1) {
        return {
          prompt: `<div class="q-text">${heroName()}的舞會在<b>${d[1]}</b>，英文怎麼說？</div><div class="week">${DAYS.map((x, i) => `<span class="${i === k ? "today" : ""}">${x[1].slice(-1)}</span>`).join("")}</div>`,
          options: dayOpts(d), answer: d[0], answerText: `${d[0]}（${d[1]}）`, speak: d[0],
        };
      }
      if (lv === 2) {
        const after = Math.random() < 0.6, j = (k + (after ? 1 : 6)) % 7, ans = DAYS[j];
        return {
          prompt: `<div class="q-text">${after ? "後一天" : "前一天"}是星期幾？</div><div class="spell" style="${fontKid}">${d[0]}</div><button class="btn speak-btn" data-say="${d[0]}" aria-label="聽發音">🔊</button><div class="zh" data-reveal="${d[1]}的${after ? "後一天" : "前一天"}是${ans[1]}"></div>`,
          options: dayOpts(ans), answer: ans[0], answerText: `${ans[0]}（${ans[1]}）`, speak: ans[0],
        };
      }
      const tomorrow = Math.random() < 0.5, j = (k + (tomorrow ? 1 : 6)) % 7, ans = DAYS[j];
      const sentence = `Today is ${d[0]}. ${tomorrow ? "Tomorrow is" : "Yesterday was"} ___.`;
      return {
        prompt: `<div class="q-text">讀一讀，填空：</div><div class="sentence" style="${fontKid}">${sentence.replace("___", BLANK)}</div><button class="btn speak-btn" data-say="${esc(`Today is ${d[0]}`)}" aria-label="聽發音">🔊</button><div class="zh" data-reveal="今天是${d[1]}，${tomorrow ? "明天" : "昨天"}是${ans[1]}"></div>`,
        options: dayOpts(ans), answer: ans[0], answerText: `${ans[0]}（${ans[1]}）`, speak: `${tomorrow ? "Tomorrow is" : "Yesterday was"} ${ans[0]}`,
      };
    },
  });

  // ---------- three new modules with fixed question banks (20+ per level, no repeats until the bank is used up) ----------
  const decks = {};
  function deal(key, bank) {
    if (!decks[key] || !decks[key].length) decks[key] = shuffle(bank.map((_, i) => i));
    return bank[decks[key].pop()];
  }
  const sayBtn = (t) => `<button class="btn speak-btn" data-say="${esc(t)}" aria-label="聽發音">🔊</button>`;
  const enText = (t, cls = "spell") => `<div class="${cls}" style="${fontKid}">${esc(t)}</div>`;
  const revealZh = (t) => `<div class="zh" data-reveal="${esc(t)}"></div>`;
  const wordOpts = (ans, pool, n = 3, cls = "word") =>
    shuffle([ans, ...others([...new Set(pool)], ans, n)]).map((w) => ({ label: esc(w), value: w, speak: w, cls: w.length >= 9 ? `${cls} long` : cls }));

  // 1) English numbers one–twenty and English sums
  const NUMW = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
    "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
  const NUMZH = (n) => (n <= 10 ? "零一二三四五六七八九十"[n] : n === 20 ? "二十" : `十${"一二三四五六七八九"[n - 11]}`);
  const dotsPic = (n) => `<div class="tenrows" aria-hidden="true">${[0, 10].filter((s) => s < n).map((s) =>
    `<div>${Array.from({ length: Math.min(10, n - s) }, () => `<i></i>`).join("")}</div>`).join("")}</div>`;
  const numBank = (lo, hi) => { const b = []; for (let n = lo; n <= hi; n++) b.push([n, "read"], [n, "pic"]); return b; };
  const NUM_BANK = { 1: numBank(1, 10), 2: numBank(11, 20), 3: [] };
  for (let a = 1; a <= 9; a++) for (let b = 1; b <= 9; b++) {
    if (a + b <= 10) NUM_BANK[3].push([a, b, "plus"]);
    if (a > b && a <= 10) NUM_BANK[3].push([a, b, "minus"]);
  }
  // 3) Princess sentences. Sentences in the same group could all fit one situation, so they are never wrong options for each other.
  const SENT1_GROUPS = [["Hello!", "Good morning!", "Good afternoon!", "How are you?", "Nice to meet you!"], ["Goodbye!", "Good night!"],
    ["Hello!", "Come in, please.", "Sit down, please."], ["Are you OK?", "Can I help you?", "Can you help me?", "How are you?"], ["Thank you!", "I love you!"], ["Good job!", "Good luck!"],
    ["I'm sorry.", "Please say it again.", "Excuse me."], ["Excuse me.", "Wait for me!"],
    ["Happy birthday!", "Happy New Year!", "Merry Christmas!"], ["I'm sorry.", "Are you OK?", "Excuse me."], ["Let's play!", "Let's eat!"]];
  const sent1Clash = (a, b) => SENT1_GROUPS.some((g) => g.includes(a) && g.includes(b));
  const SENT1 = [
    ["🌅", "早上起床，看到媽媽", "Good morning!"], ["🌙", "晚上要睡覺了", "Good night!"], ["🎁", "朋友送你一個禮物", "Thank you!"],
    ["😣", "不小心撞到朋友", "I'm sorry."], ["👋", "遇到新朋友，打招呼", "Hello!"], ["🏫", "放學了，跟老師說再見", "Goodbye!"],
    ["🎂", "今天是朋友的生日", "Happy birthday!"], ["🙂", "朋友跟你說謝謝，你回答", "You're welcome."], ["☀️", "下午看到老師", "Good afternoon!"],
    ["🤔", "想問朋友：你好嗎？", "How are you?"], ["😊", "朋友問你好嗎，你回答：我很好", "I'm fine, thank you."], ["📛", "想知道朋友叫什麼名字", "What's your name?"],
    ["🎈", "想知道朋友幾歲", "How old are you?"], ["🚶", "要從別人旁邊走過去，請他讓一讓", "Excuse me."], ["🧧", "過新年了", "Happy New Year!"],
    ["😢", "朋友跌倒了，關心他", "Are you OK?"], ["👏", "朋友畫得好棒，稱讚他", "Good job!"], ["⚽", "邀請朋友一起玩", "Let's play!"],
    ["🍚", "大家一起開動吃飯", "Let's eat!"], ["🖍️", "想跟朋友借蠟筆，有禮貌地說", "Can I have a crayon, please?"], ["🎄", "聖誕節到了", "Merry Christmas!"],
    ["🥤", "口渴了，告訴媽媽", "I'm thirsty."], ["🚪", "朋友在門口，請他進來", "Come in, please."], ["🧳", "東西太重，請別人幫忙", "Can you help me?"],
    ["🤝", "看到同學需要幫忙，問問他", "Can I help you?"], ["🚽", "上課想去廁所，問老師", "May I go to the bathroom?"], ["👂", "沒聽清楚，請老師再說一次", "Please say it again."],
    ["🤗", "第一次認識新朋友，說很高興認識你", "Nice to meet you!"], ["🤫", "妹妹在睡覺，請大家安靜", "Be quiet, please."], ["⏳", "朋友走太快，請他等你", "Wait for me!"],
    ["🍀", "朋友要比賽了，祝他好運", "Good luck!"], ["🪑", "請客人坐下", "Sit down, please."], ["❤️", "抱抱媽媽，告訴她我愛你", "I love you!"],
  ];
  const SENT2 = [
    ["🏊", "I can swim.", "我會游泳。"], ["🏃", "I can run.", "我會跑步。"], ["👏", "I can clap.", "我會拍手。"], ["💃", "I can dance.", "我會跳舞。"],
    ["🎤", "I can sing.", "我會唱歌。"], ["🎨", "I can draw.", "我會畫畫。"], ["📖", "I can read.", "我會讀書。"], ["🚲", "I can ride a bike.", "我會騎腳踏車。"],
    ["🪁", "I can fly a kite.", "我會放風箏。"], ["😊", "I am happy.", "我很開心。"], ["😢", "I am sad.", "我很難過。"], ["😋", "I am hungry.", "我肚子餓了。"],
    ["😴", "I am sleepy.", "我想睡覺。"], ["🥵", "I am hot.", "我好熱。"], ["🥶", "I am cold.", "我好冷。"], ["😠", "I am angry.", "我生氣了。"],
    ["🤒", "I am sick.", "我生病了。"], ["🍎", "I like apples.", "我喜歡蘋果。"], ["🍦", "I like ice cream.", "我喜歡冰淇淋。"], ["🐱", "I like cats.", "我喜歡貓。"],
    ["🌸", "I like flowers.", "我喜歡花。"], ["🎵", "I like music.", "我喜歡音樂。"], ["🐶", "I have a dog.", "我有一隻狗。"], ["🎒", "I have a bag.", "我有一個書包。"],
    ["🧗", "I can climb.", "我會攀爬。"], ["✍️", "I can write.", "我會寫字。"], ["🍳", "I can cook.", "我會煮東西。"], ["🎹", "I can play the piano.", "我會彈鋼琴。"],
    ["⚽", "I can play soccer.", "我會踢足球。"], ["🥤", "I am thirsty.", "我口渴了。"], ["😨", "I am scared.", "我很害怕。"], ["🍕", "I like pizza.", "我喜歡披薩。"],
    ["🍌", "I like bananas.", "我喜歡香蕉。"], ["🐰", "I like rabbits.", "我喜歡兔子。"], ["🌈", "I like rainbows.", "我喜歡彩虹。"], ["🐟", "I have a fish.", "我有一條魚。"],
    ["🎈", "I have a balloon.", "我有一個氣球。"], ["🧸", "I have a teddy bear.", "我有一隻泰迪熊。"], ["☂️", "I have an umbrella.", "我有一把雨傘。"], ["👑", "I have a crown.", "我有一頂皇冠。"],
  ];
  // Pictures that could fit more than one of these sentences: never offer them together.
  const SENT2_GROUPS = [["I like music.", "I can sing.", "I can play the piano.", "I can dance."], ["I can read.", "I can write.", "I can draw."],
    ["I am hungry.", "I can cook.", "I like pizza.", "I like apples.", "I like bananas.", "I like ice cream.", "I am happy."], ["I am thirsty.", "I am hot."], ["I am hot.", "I am sick."],
    ["I am sad.", "I am scared.", "I am angry.", "I am sick.", "I am cold."]];
  const sent2Clash = (a, b) => SENT2_GROUPS.some((g) => g.includes(a) && g.includes(b));
  const BE = ["am", "is", "are"], ART = ["a", "an", "are"], HAVE = ["have", "has", "am"], PRON = ["He", "She", "It"];
  const SENT3 = [
    ["I ___ happy.", "am", BE, "我很開心。"], ["She ___ my sister.", "is", BE, "她是我的姊妹。"], ["They ___ my friends.", "are", BE, "他們是我的朋友。"],
    ["We ___ in the park.", "are", BE, "我們在公園裡。"], ["He ___ a doctor.", "is", BE, "他是醫生。"], ["It ___ a dog.", "is", BE, "牠是一隻狗。"],
    ["You ___ my best friend.", "are", BE, "你是我最好的朋友。"], ["I ___ six years old.", "am", BE, "我六歲。"],
    ["This is ___ apple.", "an", ART, "這是一顆蘋果。"], ["This is ___ cat.", "a", ART, "這是一隻貓。"], ["I have ___ egg.", "an", ART, "我有一顆蛋。"],
    ["She has ___ ball.", "a", ART, "她有一顆球。"], ["It is ___ orange.", "an", ART, "這是一顆柳橙。"], ["I see ___ bird.", "a", ART, "我看到一隻鳥。"],
    ["I ___ a red bag.", "have", HAVE, "我有一個紅色的包包。"], ["She ___ a pink dress.", "has", HAVE, "她有一件粉紅色洋裝。"], ["He ___ two dogs.", "has", HAVE, "他有兩隻狗。"],
    ["We ___ a big house.", "have", HAVE, "我們有一間大房子。"], ["👩 ___ is my mom.", "She", PRON, "她是我的媽媽。"], ["👨 ___ is my dad.", "He", PRON, "他是我的爸爸。"],
    ["🎈 Look at the balloon. ___ is red.", "It", PRON, "看那個氣球，它是紅色的。"], ["Are you happy? Yes, I ___.", "am", BE, "你開心嗎？是的，我很開心。"],
    ["Is it a cat? Yes, it ___.", "is", BE, "牠是貓嗎？是的，牠是。"], ["👧 ___ is my friend Mia.", "She", PRON, "她是我的朋友 Mia。"],
    ["The sky ___ blue.", "is", BE, "天空是藍色的。"], ["My shoes ___ new.", "are", BE, "我的鞋子是新的。"], ["The cats ___ sleeping.", "are", BE, "貓咪們在睡覺。"],
    ["Mom ___ cooking.", "is", BE, "媽媽在煮飯。"], ["My name ___ Amy.", "is", BE, "我的名字是 Amy。"], ["I ___ a student.", "am", BE, "我是學生。"],
    ["I want ___ ice cream.", "an", ART, "我想要一個冰淇淋。"], ["That is ___ umbrella.", "an", ART, "那是一把雨傘。"], ["He is ___ boy.", "a", ART, "他是一個男孩。"], ["I eat ___ banana.", "a", ART, "我吃一根香蕉。"],
    ["They ___ a new car.", "have", HAVE, "他們有一輛新車。"], ["My cat ___ a long tail.", "has", HAVE, "我的貓有一條長尾巴。"], ["You ___ nice hair.", "have", HAVE, "你的頭髮很漂亮。"], ["The dog ___ big ears.", "has", HAVE, "那隻狗有大耳朵。"],
    ["👦 ___ is my brother.", "He", PRON, "他是我的兄弟。"], ["☀️ Look at the sun. ___ is hot.", "It", PRON, "看太陽，它好熱。"], ["👵 ___ is my grandma.", "She", PRON, "她是我的奶奶。"],
  ];
  // 2) Colours and shapes in English
  const EN_SHAPES = BASIC_SHAPES; // circle, square, triangle, rectangle, star, heart, diamond, oval
  const EN_COLORS = WORDS.colors.list.filter((c) => c[0] !== "white");
  const SHAPE_BANK = { 1: EN_SHAPES.flatMap((s) => [[s, "pic"], [s, "listen"], [s, "read"]]), 2: [], 3: [] };
  EN_COLORS.forEach((c, ci) => EN_SHAPES.forEach((s, si) => { if ((ci + si) % 3 === 0) SHAPE_BANK[2].push([c, s]); if ((ci * 2 + si) % 3 === 1) SHAPE_BANK[3].push([c, s]); }));
  const cShape = (s, c) => shapeSvg(s, c[2]).replace(`aria-label="${SHAPES[s].zh}"`, `aria-label="${c[1]}${SHAPES[s].zh}"`);

  // Opposites: [word, Chinese, emoji, opposite]
  const OPP = [["big", "大", "🐘", "small"], ["small", "小", "🐭", "big"], ["hot", "熱", "🔥", "cold"], ["cold", "冷", "🧊", "hot"],
    ["happy", "開心", "😊", "sad"], ["sad", "難過", "😢", "happy"], ["up", "上", "⬆️", "down"], ["down", "下", "⬇️", "up"],
    ["fast", "快", "🐇", "slow"], ["slow", "慢", "🐢", "fast"], ["day", "白天", "☀️", "night"], ["night", "晚上", "🌙", "day"],
    ["young", "年輕", "👶", "old"], ["old", "老", "👵", "young"], ["left", "左", "⬅️", "right"], ["right", "右", "➡️", "left"],
    ["loud", "大聲", "📢", "quiet"], ["quiet", "安靜", "🤫", "loud"], ["heavy", "重", "🏋️", "light"], ["light", "輕", "🪶", "heavy"],
    ["good", "好", "👍", "bad"], ["bad", "不好", "👎", "good"], ["yes", "是", "✅", "no"], ["no", "不是", "❌", "yes"]];
  // Pictures that could also pass as the opposite
  const OPP_AVOID = { yes: ["bad"], good: ["no"], no: ["good"], bad: ["yes"], light: ["big", "night"], heavy: ["small"], cold: ["day"], hot: ["night"], right: ["no"], left: ["yes"], big: ["young"], small: ["old"], young: ["big"], old: ["small"], happy: ["bad"], sad: ["good"] };
  const oppOf = (w) => OPP.find((x) => x[0] === w);
  const OPP3 = [
    ["The elephant is big. The mouse is ___.", "small", "大象很大，老鼠很小。"], ["Fire is hot. Ice is ___.", "cold", "火很熱，冰很冷。"],
    ["The rabbit is fast. The turtle is ___.", "slow", "兔子很快，烏龜很慢。"], ["We play in the day. We sleep at ___.", "night", "我們白天玩，晚上睡覺。"],
    ["The baby is young. Grandpa is ___.", "old", "小嬰兒年紀很小，爺爺年紀很大。"], ["The lion is loud. The mouse is ___.", "quiet", "獅子很大聲，老鼠很安靜。"],
    ["The rock is heavy. The feather is ___.", "light", "石頭很重，羽毛很輕。"], ["I lost my toy. I am not happy. I am ___.", "sad", "我的玩具不見了，我不開心，我很難過。"],
    ["The bird goes up. The ball goes ___.", "down", "小鳥往上飛，球往下掉。"], ["This is my right hand. This is my ___ hand.", "left", "這是我的右手，這是我的左手。"],
    ["Thumbs up is good. Thumbs down is ___.", "bad", "比讚是好，倒讚是不好。"], ["Is it a dog? ___, it is a cat.", "No", "牠是狗嗎？不是，牠是貓。"],
    ["Is it a cat? ___, it is a cat.", "Yes", "牠是貓嗎？是的，牠是貓。"], ["Summer is hot. Winter is ___.", "cold", "夏天很熱，冬天很冷。"],
    ["The car is fast. The snail is ___.", "slow", "汽車很快，蝸牛很慢。"], ["Mom is big. The baby is ___.", "small", "媽媽個子大，小嬰兒個子小。"],
    ["Go up the stairs, then come ___.", "down", "走上樓梯，再走下來。"], ["The drum is loud. A whisper is ___.", "quiet", "鼓聲很大聲，悄悄話很安靜。"],
    ["I got a gift. I am not sad. I am ___.", "happy", "我收到禮物，我不難過，我很開心。"], ["The bag is light. The box is ___.", "heavy", "袋子很輕，箱子很重。"],
    ["The soup is hot. The ice cream is ___.", "cold", "湯很熱，冰淇淋很冷。"], ["Grandma is old. The kitten is ___.", "young", "奶奶年紀很大，小貓年紀很小。"],
    ["Turn left, then turn ___.", "right", "先左轉，再右轉。"], ["We sleep at night. We play in the ___.", "day", "我們晚上睡覺，白天玩。"],
  ];
  const oppLabel = (x) => `<span class="opp"><span class="big-emoji">${x[2]}</span><span class="opp-w" style="${fontKid}">${x[0]}</span></span>`;
  // Picture graphs: which fruits, how many of each
  const CHART_FRUITS = ["apple", "banana", "strawberry", "grapes", "peach", "cherry"].map((k) => WORDS.fruits.list.find((x) => x[0] === k));
  // ---------- rhymes: [word, Chinese, emoji, rhyme group] ----------
  const RHYME = [["cat", "貓", "🐱", "at"], ["hat", "帽子", "🎩", "at"], ["bat", "蝙蝠", "🦇", "at"],
    ["dog", "狗", "🐶", "og"], ["frog", "青蛙", "🐸", "og"], ["log", "木頭", "🪵", "og"],
    ["bee", "蜜蜂", "🐝", "ee"], ["tree", "樹", "🌳", "ee"], ["key", "鑰匙", "🔑", "ee"],
    ["cake", "蛋糕", "🎂", "ake"], ["snake", "蛇", "🐍", "ake"], ["star", "星星", "⭐", "ar"], ["car", "汽車", "🚗", "ar"],
    ["fox", "狐狸", "🦊", "ox"], ["box", "箱子", "📦", "ox"], ["socks", "襪子", "🧦", "ox"],
    ["boat", "船", "⛵", "oat"], ["goat", "山羊", "🐐", "oat"], ["coat", "外套", "🧥", "oat"],
    ["mouse", "老鼠", "🐭", "ouse"], ["house", "房子", "🏠", "ouse"], ["moon", "月亮", "🌙", "oon"], ["spoon", "湯匙", "🥄", "oon"],
    ["fish", "魚", "🐟", "ish"], ["dish", "盤子", "🍽️", "ish"], ["ring", "戒指", "💍", "ing"], ["king", "國王", "🤴", "ing"],
    ["bear", "熊", "🐻", "air"], ["pear", "西洋梨", "🍐", "air"], ["chair", "椅子", "🪑", "air"],
    ["rain", "雨", "🌧️", "ain"], ["train", "火車", "🚆", "ain"], ["bed", "床", "🛏️", "ed"], ["red", "紅色", "🟥", "ed"]];
  // Level 3: picture + "_at"; only words whose ending is spelled the same way
  const RHYME3 = RHYME.filter((r) => r[0].endsWith(r[3]) && r[0].length - r[3].length === 1);
  const rhymeLabel = (x) => `<span class="opp"><span class="big-emoji">${x[2]}</span><span class="opp-w" style="${fontKid}">${x[0]}</span></span>`;
  // ---------- number bonds ----------
  const tenFrame = (n, total = 10, icon = "🍓") => `<div class="tf" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<span>${i < n ? icon : ""}</span>`).join("")}</div>`;
  const tensOnes = (t, o) => `<div class="tens" aria-hidden="true">${`<span class="ten">${"<i></i>".repeat(10)}</span>`.repeat(t)}${o ? `<span class="ones">${"<i></i>".repeat(o)}</span>` : ""}</div>`;

  // ---------- ruler: lengths in centimetres ----------
  const PENCILS = [["紅色", "#ff6b6b"], ["藍色", "#4dabf7"], ["綠色", "#51cf66"], ["紫色", "#b197fc"]];
  const CM = 26, RX = 14; // pixels per cm, left margin
  const pencil = (x0, len, col, y) => { const x1 = x0 + len * CM; return `<g><rect x="${x0}" y="${y}" width="${Math.max(4, len * CM - 14)}" height="16" rx="3" fill="${col}" stroke="#2b3a55" stroke-width="2"/><polygon points="${x1 - 14},${y} ${x1},${y + 8} ${x1 - 14},${y + 16}" fill="#ffe8cc" stroke="#2b3a55" stroke-width="2"/><polygon points="${x1 - 5},${y + 5} ${x1},${y + 8} ${x1 - 5},${y + 11}" fill="#2b3a55"/></g>`; };
  const rulerSvg = (max) => `<rect x="${RX - 8}" y="40" width="${max * CM + 16}" height="40" rx="6" fill="#fff3bf" stroke="#c99a1d" stroke-width="2"/>` +
    Array.from({ length: max * 2 + 1 }, (_, i) => { const x = RX + (i * CM) / 2, whole = i % 2 === 0; return `<line x1="${x}" y1="40" x2="${x}" y2="${whole ? 56 : 49}" stroke="#2b3a55" stroke-width="${whole ? 2 : 1}"/>${whole ? `<text x="${x}" y="74" font-size="16" font-weight="800" text-anchor="middle" fill="#2b3a55">${i / 2}</text>` : ""}`; }).join("");
  const RULER_MAX = 10;
  const measureSvg = (start, len, col) => `<svg class="ruler" viewBox="0 0 ${RULER_MAX * CM + 28} 86" role="img" aria-label="尺">${pencil(RX + start * CM, len, col, 12)}<line x1="${RX + start * CM}" y1="28" x2="${RX + start * CM}" y2="40" stroke="#e8590c" stroke-width="2" stroke-dasharray="3 2"/><line x1="${RX + (start + len) * CM}" y1="28" x2="${RX + (start + len) * CM}" y2="40" stroke="#e8590c" stroke-width="2" stroke-dasharray="3 2"/>${rulerSvg(RULER_MAX)}</svg>`;

  // ---------- positions: in / on / under / next to ----------
  const POS_ANIMALS = [["cat", "貓", "🐱"], ["dog", "狗", "🐶"], ["rabbit", "兔子", "🐰"], ["bear", "熊", "🐻"], ["frog", "青蛙", "🐸"],
    ["duck", "鴨子", "🦆"], ["pig", "豬", "🐷"], ["mouse", "老鼠", "🐭"], ["fox", "狐狸", "🦊"], ["panda", "熊貓", "🐼"]];
  const POS_ZH = { in: "裡面", on: "上面", under: "下面", "next to": "旁邊" };
  const POS_OBJ = { box: { zh: "箱子", pos: ["in", "on", "next to"] }, table: { zh: "桌子", pos: ["on", "under", "next to"] } };
  const POS_BANK = POS_ANIMALS.flatMap((a) => Object.keys(POS_OBJ).flatMap((o) => POS_OBJ[o].pos.map((p) => [a, o, p])));
  function posSvg(a, obj, pos, second) {
    const at = (w) => (x, y, size = 42) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle">${w[2]}</text>`, e = at(a);
    const floor = `<line x1="4" y1="124" x2="216" y2="124" stroke="#adb5bd" stroke-width="3"/>`;
    let out;
    if (obj === "box") {
      const back = `<rect x="66" y="70" width="68" height="54" fill="#c98a4b" stroke="#2b3a55" stroke-width="2"/>`;
      const front = `<rect x="66" y="84" width="68" height="40" fill="#e0a868" stroke="#2b3a55" stroke-width="2"/><path d="M66 84 L54 70 M134 84 L146 70" stroke="#2b3a55" stroke-width="2"/>`;
      out = pos === "in" ? back + e(100, 88) + front : `<rect x="66" y="70" width="68" height="54" fill="#e0a868" stroke="#2b3a55" stroke-width="2"/><path d="M66 82 H134 M100 70 V82" stroke="#2b3a55" stroke-width="2"/>` + (pos === "on" ? e(100, 66) : e(182, 120));
    } else {
      const table = `<rect x="44" y="70" width="112" height="9" rx="2" fill="#a0673a" stroke="#2b3a55" stroke-width="2"/><rect x="52" y="79" width="8" height="45" fill="#a0673a" stroke="#2b3a55" stroke-width="2"/><rect x="140" y="79" width="8" height="45" fill="#a0673a" stroke="#2b3a55" stroke-width="2"/>`;
      out = table + (pos === "on" ? e(100, 66) : pos === "under" ? e(100, 120, 38) : e(190, 120));
    }
    if (second) { // a second animal: the caller never combines in + on the box
      const [b, p2] = second, e2 = at(b);
      if (p2 === "in") out = `<rect x="66" y="70" width="68" height="54" fill="#c98a4b" stroke="#2b3a55" stroke-width="2"/>${e2(100, 88)}<rect x="66" y="84" width="68" height="40" fill="#e0a868" stroke="#2b3a55" stroke-width="2"/>${e(182, 120)}`;
      else out += p2 === "on" ? e2(100, 66) : p2 === "under" ? e2(100, 120, 38) : e2(obj === "box" ? 182 : 190, 120);
    }
    return `<svg class="pos-svg" viewBox="0 24 220 106" role="img" aria-label="${a[1]}在${POS_OBJ[obj].zh}${POS_ZH[pos]}">${floor}${out}</svg>`;
  }
  const posSentence = (a, obj, pos) => `The ${a[0]} is ${pos} the ${obj}.`;

  const STORY_BANK = [...STORY_ADD.map((f) => [f, "+"]), ...STORY_SUB.map((f) => [f, "−"])];
  // ---------- reading: [emoji, story, Chinese, [[question, right answer, wrong, wrong], ...]] ----------
  const READ = {
    1: [
      ["🐱", "Mimi is a cat. She is white.", "咪咪是一隻貓。牠是白色的。", [["What is Mimi?", "a cat", "a dog", "a bird"], ["What color is Mimi?", "white", "black", "brown"]]],
      ["🎒", "I have a new bag. It is red.", "我有一個新包包。它是紅色的。", [["What is new?", "the bag", "the hat", "the bike"], ["What color is it?", "red", "blue", "green"]]],
      ["🐶", "The dog is big. It can run fast.", "這隻狗很大。牠跑得很快。", [["Is the dog small?", "No, it is big.", "Yes, it is small.", "It is a cat."], ["What can the dog do?", "run fast", "fly", "sing"]]],
      ["🍎", "Ann has three apples. She eats one.", "安有三顆蘋果。她吃了一顆。", [["What does Ann eat?", "an apple", "a banana", "a cake"], ["How many apples does she have at first?", "three", "one", "five"]]],
      ["🐟", "A fish is in the water. It is orange.", "一條魚在水裡。牠是橘色的。", [["Where is the fish?", "in the water", "on the bed", "in a tree"], ["What color is the fish?", "orange", "pink", "black"]]],
      ["👸", "The princess has a crown. She is happy.", "公主有一頂皇冠。她很開心。", [["What does she have?", "a crown", "a ball", "a kite"], ["How is she?", "happy", "sad", "angry"]]],
      ["🥛", "Tom is thirsty. He drinks milk.", "湯姆口渴了。他喝牛奶。", [["Who is thirsty?", "Tom", "Ann", "Mom"], ["What does he drink?", "milk", "juice", "soup"]]],
      ["🐰", "The rabbit is under the table. It is sleeping.", "兔子在桌子下面。牠在睡覺。", [["Where is the rabbit?", "under the table", "on the table", "in the box"], ["What is it doing?", "sleeping", "eating", "jumping"]]],
      ["🚌", "I go to school by bus. The bus is yellow.", "我搭公車上學。公車是黃色的。", [["How do I go to school?", "by bus", "by bike", "by train"], ["What color is the bus?", "yellow", "white", "blue"]]],
      ["🎂", "Today is my birthday. I am six.", "今天是我的生日。我六歲。", [["What is today?", "my birthday", "Christmas", "New Year's Day"], ["How old am I?", "six", "four", "nine"]]],
    ],
    2: [
      ["🌧️", "It is rainy today. Lily has an umbrella. She walks to school with her brother.", "今天下雨。莉莉有一把雨傘。她和哥哥一起走路上學。", [["How is the weather?", "It is rainy.", "It is sunny.", "It is snowy."], ["What does Lily have?", "an umbrella", "a kite", "a ball"], ["Who walks with Lily?", "her brother", "her mom", "her teacher"]]],
      ["🍪", "Ben makes cookies with Grandma. They make ten cookies. Ben gives two to his sister.", "班和奶奶一起做餅乾。他們做了十塊。班給妹妹兩塊。", [["Who helps Ben?", "Grandma", "Dad", "his friend"], ["How many cookies do they make?", "ten", "two", "eight"], ["Who gets two cookies?", "his sister", "his dog", "his teacher"]]],
      ["🐸", "A green frog sits on a leaf. It sees a fly. The frog jumps, but the fly goes away.", "一隻綠色青蛙坐在葉子上。牠看到一隻蒼蠅。青蛙跳起來，但是蒼蠅飛走了。", [["Where does the frog sit?", "on a leaf", "on a rock", "in a box"], ["What does the frog see?", "a fly", "a fish", "a duck"], ["Does the frog get the fly?", "No, the fly goes away.", "Yes, it eats the fly.", "Yes, it eats a leaf."]]],
      ["🏖️", "On Sunday, we go to the beach. I swim and Dad makes a sandcastle. Then we eat ice cream.", "星期天我們去海邊。我游泳，爸爸堆沙堡。然後我們吃冰淇淋。", [["When do we go to the beach?", "on Sunday", "on Monday", "on Friday"], ["Who makes a sandcastle?", "Dad", "Mom", "I do"], ["What do we eat?", "ice cream", "pizza", "noodles"]]],
      ["🧸", "Emma can't find her teddy bear. She looks under the bed. It is not there. It is in the bag!", "艾瑪找不到她的泰迪熊。她看了床底下，不在那裡。原來在包包裡！", [["What does Emma look for?", "her teddy bear", "her shoes", "her book"], ["Where does she look first?", "under the bed", "in the bag", "on the chair"], ["Where is the bear?", "in the bag", "under the bed", "at school"]]],
      ["🌻", "Mia plants a seed. She gives it water every day. Now it is a tall yellow flower.", "米雅種了一顆種子。她每天澆水。現在它是一朵高高的黃花。", [["What does Mia plant?", "a seed", "a tree", "a carrot"], ["What does she give it every day?", "water", "milk", "candy"], ["What is it now?", "a yellow flower", "a red apple", "a green frog"]]],
      ["🎨", "Leo likes to draw. He draws a blue car for Dad and a pink flower for Mom.", "里歐喜歡畫畫。他畫了一輛藍色車子給爸爸，一朵粉紅色的花給媽媽。", [["What does Leo like to do?", "draw", "swim", "cook"], ["Who gets the car picture?", "Dad", "Mom", "Leo's friend"], ["What color is the flower?", "pink", "blue", "yellow"]]],
      ["🦆", "Five ducks swim in the lake. Two ducks fly away. Three ducks stay and eat bread.", "五隻鴨子在湖裡游泳。兩隻飛走了。三隻留下來吃麵包。", [["Where do the ducks swim?", "in the lake", "in the sea", "in the bath"], ["How many ducks fly away?", "two", "three", "five"], ["What do the ducks eat?", "bread", "fish", "rice"]]],
    ],
    3: [
      ["🐉", "A little dragon lives on a hill. He wants a friend, but everyone is scared of him. One day he helps a girl find her lost kitten. Now the girl visits him every day.", "一隻小龍住在山丘上。他想要朋友，但大家都怕他。有一天，他幫一個女孩找到走失的小貓。現在女孩每天都來看他。", [["What does the dragon want?", "a friend", "some food", "a new house"], ["What does he help the girl find?", "her kitten", "her shoes", "her mom"], ["Why is the dragon alone at first?", "Everyone is scared of him.", "He likes to be alone.", "He is always asleep."]]],
      ["🎹", "Nina plays the piano every evening. At first she makes many mistakes. She practices for a month. At the party, she plays very well and everyone claps.", "妮娜每天晚上彈鋼琴。一開始她常常彈錯。她練習了一個月。在派對上她彈得很好，大家都拍手。", [["When does Nina play the piano?", "every evening", "every morning", "only on Sunday"], ["How long does she practice?", "a month", "a day", "a year"], ["Why does everyone clap?", "She plays very well.", "She sings a song.", "It is her birthday."]]],
      ["⛄", "The children make a snowman in the garden. They give him a hat and a carrot nose. The next day is sunny and warm. The snowman is gone, but the hat is still there.", "孩子們在花園堆雪人。他們給他一頂帽子和紅蘿蔔鼻子。隔天又晴朗又溫暖。雪人不見了，但帽子還在。", [["What is the snowman's nose?", "a carrot", "a stone", "a button"], ["How is the weather the next day?", "sunny and warm", "cold and snowy", "rainy"], ["Why is the snowman gone?", "He melted in the sun.", "He walked away.", "A dog took him."]]],
      ["🚲", "Sam gets a new bike. He falls down two times, but he does not cry. His dad holds the bike for him. In the afternoon, Sam can ride all by himself.", "山姆有了一台新腳踏車。他跌倒兩次，但沒有哭。爸爸幫他扶著車。下午，山姆就能自己騎了。", [["What does Sam get?", "a new bike", "a new ball", "a new dog"], ["How many times does he fall?", "two times", "three times", "one time"], ["Who helps Sam?", "his dad", "his sister", "his teacher"]]],
      ["🐘", "Ella the elephant is too big for the slide. She feels sad. Then the monkeys get dirty in the mud. Ella washes them with her long nose, and they all laugh.", "大象艾拉太大了，不能玩溜滑梯。她很難過。後來猴子們在泥巴裡弄髒了。艾拉用長鼻子幫牠們沖水，大家都笑了。", [["Why can't Ella use the slide?", "She is too big.", "She is too tired.", "The slide is wet."], ["How do the monkeys get dirty?", "in the mud", "in the paint", "in the sand"], ["What does Ella wash them with?", "her long nose", "a big towel", "her ears"]]],
      ["🏰", "Princess Ivy hears a noise in the castle at night. She takes a lamp and walks down the stairs. In the kitchen, she finds a mouse eating cheese. She smiles and gives it some bread.", "艾薇公主晚上聽到城堡裡有聲音。她拿著燈走下樓梯。她在廚房發現一隻老鼠在吃起司。她笑了，還給牠一些麵包。", [["What does the princess take?", "a lamp", "a book", "an umbrella"], ["Where is the mouse?", "in the kitchen", "in the garden", "in her bed"], ["Who makes the noise?", "a mouse", "a cat", "the king"]]],
      ["📚", "Kate goes to the library on Saturday. She wants a book about stars, but it is not there. The librarian finds a book about the moon. Kate reads it and loves it.", "凱特星期六去圖書館。她想找關於星星的書，但是沒有。館員找到一本關於月亮的書。凱特讀了，非常喜歡。", [["When does Kate go to the library?", "on Saturday", "on Sunday", "on Monday"], ["What does Kate want at first?", "a book about stars", "a book about cats", "a book about cars"], ["What book does she read?", "a book about the moon", "a book about stars", "a book about fish"]]],
      ["🥕", "Grandpa has a garden. He grows carrots and tomatoes. A rabbit comes at night and eats the carrots. Grandpa is not angry. He plants more carrots for the rabbit.", "爺爺有一個菜園。他種紅蘿蔔和番茄。兔子晚上來吃紅蘿蔔。爺爺沒有生氣。他為兔子多種了一些紅蘿蔔。", [["What does Grandpa grow?", "carrots and tomatoes", "apples and pears", "rice and corn"], ["When does the rabbit come?", "at night", "in the morning", "at lunch"], ["What does Grandpa do for the rabbit?", "He plants more carrots.", "He builds a wall.", "He gives it milk."]]],
    ],
    4: [
      ["☂️", "Amy looks out of the window. The sky is dark and people are running. She puts on her boots and takes her umbrella. \"I am ready!\" she says.", "艾咪看向窗外。天空很暗，人們在跑。她穿上靴子、拿了雨傘。「我準備好了！」她說。", [["What is the weather like?", "It is raining.", "It is sunny.", "It is very hot."], ["What will Amy do next?", "go outside", "go to bed", "take a bath"], ["Why does she wear boots?", "to keep her feet dry", "to run in a race", "to dance at a party"]]],
      ["🎈", "There is a big cake on the table with seven candles. Jack's friends all bring gifts. Everyone sings a song, and Jack closes his eyes and makes a wish.", "桌上有一個大蛋糕，插著七根蠟燭。傑克的朋友都帶了禮物。大家唱歌，傑克閉上眼睛許願。", [["What special day is it?", "Jack's birthday", "the first day of school", "a sports day"], ["How old is Jack now?", "seven", "five", "ten"], ["What will Jack do next?", "blow out the candles", "do his homework", "wash the car"]]],
      ["🐕", "Max waits by the door every afternoon. When he hears the school bus, he wags his tail. Lucy comes in and gives him a big hug. Then they play with a ball.", "麥克斯每天下午在門邊等。他一聽到校車就搖尾巴。露西進門給他一個大擁抱。然後他們一起玩球。", [["What is Max?", "a dog", "a boy", "a bus driver"], ["Where was Lucy?", "at school", "at the beach", "in bed"], ["How does Max feel when Lucy comes home?", "happy", "angry", "scared"]]],
      ["🌙", "The stars are out. Mom reads the last page and closes the book. Rosie's eyes are almost closed. Mom turns off the lamp and says softly, \"Sweet dreams.\"", "星星出來了。媽媽讀完最後一頁，合上書。蘿西的眼睛快閉上了。媽媽關掉燈，輕輕說：「祝你好夢。」", [["What time of day is it?", "night", "morning", "noon"], ["Where is Rosie?", "in bed", "at school", "in the park"], ["How does Rosie feel?", "sleepy", "hungry", "angry"]]],
      ["🏃", "Tina and Hugo have a race. Hugo runs very fast, but he stops to play with a cat. Tina is slow, but she never stops. She gets to the finish line first.", "蒂娜和雨果賽跑。雨果跑得很快，但是停下來和貓玩。蒂娜很慢，但是從不停下。她先到終點。", [["Who wins the race?", "Tina", "Hugo", "the cat"], ["Why does Hugo lose?", "He stops to play.", "He runs too slowly.", "He falls down."], ["What can we learn?", "Keep going and don't stop.", "Never play with cats.", "Fast people always win."]]],
      ["🍲", "Zoe looks at the pot. She takes a small spoon and tries the soup. \"Ouch!\" she says. She waits for five minutes and tries again. \"Yummy!\"", "柔伊看著鍋子。她拿小湯匙試喝湯。「好痛！」她說。她等了五分鐘再試一次。「好喝！」", [["Why does Zoe say \"Ouch\"?", "The soup is too hot.", "The soup is too sweet.", "She drops the spoon."], ["Why does she wait?", "so the soup can cool down", "so her friend can come", "so she can sleep"], ["Does she like the soup?", "Yes, she does.", "No, she doesn't.", "She doesn't try it."]]],
      ["🎁", "Lena has only one cookie left. Her little brother dropped his on the floor and he is crying. Lena breaks her cookie into two pieces. Soon they are both smiling.", "蓮娜只剩一塊餅乾。弟弟的餅乾掉到地上，他在哭。蓮娜把餅乾分成兩半。很快他們都笑了。", [["Why is her brother crying?", "He dropped his cookie.", "He is sick.", "He lost his toy."], ["What does Lena do with her cookie?", "She shares it.", "She hides it.", "She throws it away."], ["What kind of girl is Lena?", "kind", "lazy", "angry"]]],
    ],
  };
  const READ_BANK = Object.fromEntries(Object.entries(READ).map(([lv, list]) => [lv, list.flatMap(([e, t, zh, qs]) => qs.map((q) => [e, t, zh, ...q]))]));
  const TIMES = []; for (let a = 2; a <= 9; a++) for (let b = 2; b <= 9; b++) TIMES.push([a, b]);
  const timesOpts = (a, b) => { // wrong answers are the neighbours in the times table
    const ans = a * b, set = new Set([ans]);
    for (const v of shuffle([ans + a, ans - a, ans + b, ans - b, ans + 1, ans - 1])) if (set.size < 4 && v > 0) set.add(v);
    return shuffle([...set]).map((v) => ({ label: v, value: v }));
  };

  // ---------- fractions ----------
  const FRZH = (a, b) => `${NUMZH(b)}分之${NUMZH(a)}`;
  const frac = (a, b) => `<span class="frac"><b>${a}</b><b>${b}</b></span>`;
  function pizza(k, n) { // k of n equal slices are left on the plate
    const pt = (i) => { const t = (i / n) * 2 * Math.PI - Math.PI / 2; return `${(50 + 42 * Math.cos(t)).toFixed(1)} ${(50 + 42 * Math.sin(t)).toFixed(1)}`; };
    const slices = Array.from({ length: n }, (_, i) => {
      const on = i < k, mid = ((i + 0.5) / n) * 2 * Math.PI - Math.PI / 2, r = n > 5 ? 28 : 25;
      return `<path d="M50 50 L${pt(i)} A42 42 0 0 1 ${pt(i + 1)} Z" fill="${on ? "#ffc94d" : "#f1f3f5"}" stroke="#a0522d" stroke-width="2.5" stroke-linejoin="round" ${on ? "" : 'stroke-dasharray="3 3"'}/>${on ? `<circle cx="${(50 + r * Math.cos(mid)).toFixed(1)}" cy="${(50 + r * Math.sin(mid)).toFixed(1)}" r="5" fill="#e8463a"/>` : ""}`;
    }).join("");
    return `<svg class="pizza" viewBox="0 0 100 100" role="img" aria-label="${n} 等份裡有 ${k} 份">${slices}</svg>`;
  }
  const FRACS = []; for (let n = 2; n <= 8; n++) for (let k = 1; k < n; k++) FRACS.push([k, n]);
  /** Other fractions with different sizes, so 1/2 and 2/4 are never both offered. */
  const fracOthers = (k, n, pool, count) => {
    const out = [[k, n]];
    for (const [a, b] of shuffle(pool)) if (out.length <= count && out.every(([c, d]) => a * d !== c * b)) out.push([a, b]);
    return out;
  };
  // ---------- actions: [base, -ing, -s, rest of the phrase, Chinese, emoji] ----------
  const ACTS = [["run", "running", "runs", "", "跑步", "🏃‍♀️"], ["swim", "swimming", "swims", "", "游泳", "🏊‍♀️"], ["sleep", "sleeping", "sleeps", "", "睡覺", "😴"], ["read", "reading", "reads", "a book", "看書", "📖"],
    ["sing", "singing", "sings", "a song", "唱歌", "🎤"], ["dance", "dancing", "dances", "", "跳舞", "💃"], ["paint", "painting", "paints", "a picture", "畫畫", "🎨"], ["cook", "cooking", "cooks", "", "煮東西", "🍳"],
    ["ride", "riding", "rides", "a bike", "騎腳踏車", "🚴‍♀️"], ["climb", "climbing", "climbs", "", "攀岩", "🧗‍♀️"], ["ski", "skiing", "skis", "", "滑雪", "⛷️"], ["surf", "surfing", "surfs", "", "衝浪", "🏄‍♀️"],
    ["write", "writing", "writes", "a letter", "寫信", "✍️"], ["cry", "crying", "cries", "", "哭", "😭"], ["laugh", "laughing", "laughs", "", "大笑", "😂"], ["walk", "walking", "walks", "", "走路", "🚶‍♀️"],
    ["fish", "fishing", "fishes", "", "釣魚", "🎣"], ["play", "playing", "plays", "soccer", "踢足球", "⚽"], ["fly", "flying", "flies", "a kite", "放風箏", "🪁"], ["brush", "brushing", "brushes", "her teeth", "刷牙", "🪥"],
    ["take", "taking", "takes", "a bath", "洗澡", "🛀"], ["eat", "eating", "eats", "an apple", "吃蘋果", "🍎"], ["drink", "drinking", "drinks", "milk", "喝牛奶", "🥛"], ["ride", "riding", "rides", "a horse", "騎馬", "🏇"]];
  const act = (form, a) => (a[3] ? `${form} ${a[3]}` : form);

  // ---------- study-ahead games (grades 2-4) ----------
  /** Number options: the answer plus the first believable wrong answers from `cands`. */
  const nOpts = (ans, cands) => {
    const set = new Set([ans]);
    for (const v of shuffle(cands)) if (set.size < 4 && v >= 0 && Number.isInteger(v)) set.add(v);
    for (let d = 1; set.size < 4; d++) set.add(ans + d);
    return shuffle([...set]).map((v) => ({ label: v, value: v }));
  };
  const sOpts = (ans, wrong, cls = "word") => shuffle([...new Set([ans, ...wrong])].slice(0, 4)).map((x) => ({ label: esc(x), value: x, cls }));
  const qText = (t) => `<div class="q-text">${t}</div>`;
  const gridSvg = (cells) => { // cells: [col, row] squares of 1 cm
    const w = Math.max(...cells.map((c) => c[0])) + 1, h = Math.max(...cells.map((c) => c[1])) + 1;
    return `<svg class="grid-svg" viewBox="-2 -2 ${w * 20 + 4} ${h * 20 + 4}" style="max-width:${w * 38}px" role="img" aria-label="方格圖">${cells.map(([x, y]) => `<rect x="${x * 20}" y="${y * 20}" width="20" height="20" fill="#ffd8e4" stroke="#c2255c" stroke-width="1.5"/>`).join("")}</svg>`;
  };
  const rectCells = (w, h) => Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)]);
  const rectSvg = (w, h, tw, th, max = Math.max(w, h)) => { // a rectangle with its side lengths written on it
    const k = 120 / max, W = w * k, H = h * k;
    return `<svg class="grid-svg" viewBox="0 0 ${W + 70} ${H + 34}" style="--w:${W + 70}" role="img" aria-label="長方形"><rect x="60" y="4" width="${W}" height="${H}" fill="#d0ebff" stroke="#1c5fb0" stroke-width="3"/><text x="${60 + W / 2}" y="${H + 26}" font-size="16" font-weight="800" text-anchor="middle" fill="#2b3a55">${tw}</text><text x="52" y="${H / 2 + 9}" font-size="16" font-weight="800" text-anchor="end" fill="#2b3a55">${th}</text></svg>`;
  };

  // Past tense: [base, past, a wrong form, rest of the sentence, Chinese]
  const PAST = [["go", "went", "goed", "to the zoo", "去動物園"], ["eat", "ate", "eated", "a big cake", "吃了大蛋糕"], ["see", "saw", "seed", "a rainbow", "看到彩虹"], ["run", "ran", "runned", "in the park", "在公園跑步"],
    ["play", "played", "plaied", "with my friend", "和朋友玩"], ["watch", "watched", "watchd", "a movie", "看電影"], ["make", "made", "maked", "a card", "做卡片"], ["drink", "drank", "drinked", "some juice", "喝果汁"],
    ["write", "wrote", "writed", "a letter", "寫信"], ["swim", "swam", "swimmed", "in the sea", "在海裡游泳"], ["sing", "sang", "singed", "a song", "唱歌"], ["buy", "bought", "buyed", "a new hat", "買新帽子"],
    ["find", "found", "finded", "a gold coin", "找到金幣"], ["give", "gave", "gived", "Mom a flower", "送媽媽一朵花"], ["take", "took", "taked", "a bus", "搭公車"], ["sleep", "slept", "sleeped", "in a tent", "睡在帳篷裡"],
    ["ride", "rode", "rided", "a horse", "騎馬"], ["cook", "cooked", "cookked", "some soup", "煮湯"], ["walk", "walked", "walkt", "to school", "走路上學"], ["visit", "visited", "visitted", "Grandma", "拜訪奶奶"],
    ["study", "studied", "studyed", "English", "讀英文"], ["draw", "drew", "drawed", "a castle", "畫城堡"], ["wear", "wore", "weared", "a red dress", "穿紅洋裝"], ["read", "read", "readed", "two books", "讀了兩本書"]].filter((x) => x[0] !== x[1]);
  // Plurals: [one, many, wrong, wrong, Chinese, emoji]
  const PLURAL = [["box", "boxes", "boxs", "boxies", "箱子", "📦"], ["bus", "buses", "buss", "busies", "公車", "🚌"], ["dish", "dishes", "dishs", "dishies", "盤子", "🍽️"], ["watch", "watches", "watchs", "watchies", "手錶", "⌚"],
    ["baby", "babies", "babys", "babyes", "嬰兒", "👶"], ["strawberry", "strawberries", "strawberrys", "strawberryes", "草莓", "🍓"], ["cherry", "cherries", "cherrys", "cherryes", "櫻桃", "🍒"], ["butterfly", "butterflies", "butterflys", "butterflyes", "蝴蝶", "🦋"],
    ["leaf", "leaves", "leafs", "leafes", "葉子", "🍃"], ["knife", "knives", "knifes", "knifs", "刀子", "🔪"], ["wolf", "wolves", "wolfs", "wolfes", "狼", "🐺"], ["child", "children", "childs", "childrens", "小孩", "🧒"],
    ["tooth", "teeth", "tooths", "teeths", "牙齒", "🦷"], ["foot", "feet", "foots", "feets", "腳", "🦶"], ["mouse", "mice", "mouses", "mices", "老鼠", "🐭"], ["man", "men", "mans", "mens", "男人", "👨"],
    ["woman", "women", "womans", "womens", "女人", "👩"], ["goose", "geese", "gooses", "geeses", "鵝", "🪿"], ["key", "keys", "keies", "keyes", "鑰匙", "🔑"], ["toy", "toys", "toies", "toyes", "玩具", "🧸"],
    ["potato", "potatoes", "potatos", "potaties", "馬鈴薯", "🥔"], ["tomato", "tomatoes", "tomatos", "tomaties", "番茄", "🍅"], ["fox", "foxes", "foxs", "foxies", "狐狸", "🦊"], ["sandwich", "sandwiches", "sandwichs", "sandwichies", "三明治", "🥪"]];
  // [sentence, right answer, wrong, wrong, Chinese hint]
  const PRONOUN = [["Tom is my brother. ___ is seven.", "He", "She", "It", "Tom 是男生，用 He"], ["Amy likes milk. ___ drinks it every day.", "She", "He", "They", "Amy 是女生，用 She"], ["The dog is hungry. ___ wants food.", "It", "They", "We", "一隻狗，用 It"],
    ["Ben and Lily are friends. ___ play together.", "They", "He", "She", "兩個人，用 They"], ["Mom and I like cooking. ___ make soup every Sunday.", "We", "They", "She", "媽媽和我，用 We"], ["This is my dad. I love ___.", "him", "he", "his", "放在動詞後面，he 變成 him"],
    ["Grandma is here. Let's help ___.", "her", "she", "hers", "放在動詞後面，she 變成 her"], ["The books are heavy. Please carry ___.", "them", "they", "their", "放在動詞後面，they 變成 them"], ["Can you help ___? I can't open the box.", "me", "I", "my", "放在動詞後面，I 變成 me"], ["We are lost. Please help ___.", "us", "we", "our", "放在動詞後面，we 變成 us"],
    ["That is Jack. ___ bike is blue.", "His", "He", "Him", "Jack 的：His"], ["Lucy has a cat. ___ cat is white.", "Her", "She", "He", "Lucy 的：Her"], ["We have a house. ___ house is big.", "Our", "We", "Us", "我們的：Our"], ["The bird is in ___ nest.", "its", "it", "it's", "牠的：its"],
    ["The girls have ___ own room.", "their", "they", "them", "她們的：their"], ["I have a doll. ___ doll is pretty.", "My", "I", "Me", "我的：My"], ["You are kind. I like ___ smile.", "your", "you", "yours", "你的：your"], ["This crown is not yours. It is ___.", "mine", "my", "me", "我的（後面沒有東西）：mine"],
    ["Is this Anna's bag? Yes, it is ___.", "hers", "her", "she", "她的（後面沒有東西）：hers"], ["Sam and I are twins. Mom loves ___.", "us", "we", "our", "放在動詞後面，用 us"]];
  const LITTLE = [["___ are three cats in the box.", "There", "This", "It", "有三隻貓：There are"], ["There ___ a book on the desk.", "is", "are", "am", "一本書，用 is"], ["There ___ five birds in the tree.", "are", "is", "be", "五隻鳥，用 are"], ["___ you like ice cream?", "Do", "Does", "Are", "問 you 用 Do"],
    ["___ she play the piano?", "Does", "Do", "Is", "問 she 用 Does"], ["He ___ like carrots.", "doesn't", "don't", "isn't", "he 用 doesn't"], ["They ___ have a car.", "don't", "doesn't", "aren't", "they 用 don't"], ["___ shoes are mine.", "These", "This", "That", "很多個、很近：These"],
    ["___ is my pencil.", "This", "These", "Those", "一個、很近：This"], ["How ___ apples are there?", "many", "much", "old", "數得出來，用 many"], ["How ___ milk do you want?", "much", "many", "tall", "數不出來，用 much"], ["___ is your birthday? It is in May.", "When", "Where", "Who", "問什麼時候：When"],
    ["___ is my hat? It is on the bed.", "Where", "When", "Who", "問在哪裡：Where"], ["___ is that boy? He is my cousin.", "Who", "Where", "When", "問是誰：Who"], ["___ are you crying? I lost my toy.", "Why", "Who", "Where", "問為什麼：Why"], ["I am tired, ___ I will go to bed.", "so", "but", "or", "所以：so"],
    ["I like dogs, ___ I don't like snakes.", "but", "so", "because", "但是：but"], ["I am happy ___ it is my birthday.", "because", "but", "or", "因為：because"], ["Do you want tea ___ juice?", "or", "but", "so", "還是：or"], ["She gets up ___ seven o'clock.", "at", "on", "in", "幾點鐘用 at"], ["We go to the park ___ Sunday.", "on", "at", "in", "星期幾用 on"], ["My birthday is ___ July.", "in", "on", "at", "月份用 in"]];
  const COMPAR = [["An elephant is ___ than a dog.", "bigger", "big", "biggest", "兩個比：bigger"], ["A mouse is ___ than a cat.", "smaller", "small", "smallest", "兩個比：smaller"], ["A cheetah is the ___ animal on land.", "fastest", "faster", "fast", "最快：the fastest"], ["A giraffe is ___ than a horse.", "taller", "tall", "tallest", "兩個比：taller"],
    ["Mount Everest is the ___ mountain in the world.", "highest", "higher", "high", "最高：the highest"], ["Summer is ___ than spring.", "hotter", "hot", "hottest", "兩個比：hotter"], ["This is the ___ day of the year.", "coldest", "colder", "cold", "最冷：the coldest"], ["A train is ___ than a car.", "longer", "long", "longest", "兩個比：longer"],
    ["My bag is heavy, but yours is even ___.", "heavier", "heavy", "heaviest", "y 改成 ier"], ["She is the ___ girl in the class.", "happiest", "happier", "happy", "最開心：the happiest"], ["This flower is ___ than that one.", "more beautiful", "beautifuler", "most beautiful", "長的字用 more"], ["It is the ___ book in the library.", "most interesting", "interestingest", "more interesting", "長的字用 most"],
    ["My cake is good, but yours is even ___.", "better", "gooder", "best", "good → better → best"], ["This is the ___ party ever!", "best", "goodest", "better", "good → better → best"], ["The rain is ___ today than yesterday.", "worse", "badder", "worst", "bad → worse → worst"], ["He is as ___ as his brother.", "tall", "taller", "tallest", "as … as 中間用原來的字"],
    ["Is a lemon ___ than an orange?", "more sour", "sourest", "most sour", "兩個比：more sour"], ["The moon is ___ than the sun.", "smaller", "smallest", "small", "兩個比：smaller"], ["Of the three sisters, Ivy is the ___.", "youngest", "younger", "young", "三個裡面最：the youngest"], ["A turtle is ___ than a rabbit.", "slower", "slow", "slowest", "兩個比：slower"]];
  const blankQ = (title, [sent, ans, w1, w2, why], pic = "") => ({
    prompt: `${qText(title)}${pic}<div class="sentence" style="${fontKid}">${esc(sent).replace("___", BLANK)}</div>${revealZh(why)}`,
    options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${sent.replace("___", ans)}（${why}）`, speak: sent.replace("___", ans), cols: 1,
  });

  // ---------- harder English ----------
  // Passages: one question per level: detail / reason / inference / word meaning. [question, answer, wrong, wrong, Chinese explanation]
  const DETECT = [
    ["🏕️", "Lucy and her dad went camping by the lake. They put up a tent before lunch. In the afternoon, dark clouds came and the wind grew strong. Dad looked up and said, \"Let's move everything inside the tent!\" Soon they heard drops on the roof.",
      ["Where did they go camping?", "By the lake", "On a beach", "In the mountains", "第一句：by the lake"], ["Why did they move their things?", "Because a storm was coming", "Because they were going home", "Because lunch was ready", "烏雲和強風，要下雨了"], ["What were the drops on the roof?", "Rain", "Stones", "Birds", "烏雲之後，屋頂上的滴答聲是雨"], ["\"The wind grew strong\" means the wind ___.", "became strong", "stopped", "felt warm", "grew 在這裡是「變得」"]],
    ["🐢", "Every morning, Ben feeds his turtle, Rocky. Today the box was empty and the back door was open. Ben looked under the sofa, behind the plants, and in the kitchen. At last, he saw small wet footprints going to the garden pond.",
      ["When does Ben feed Rocky?", "Every morning", "Every night", "On Sundays", "第一句：Every morning"], ["How did Rocky get out of the house?", "Through the back door", "Through a window", "In Ben's bag", "後門是開著的"], ["Where is Rocky, most likely?", "In the pond", "Under the sofa", "In the kitchen", "濕濕的腳印走向池塘"], ["\"At last\" means ___.", "finally", "never", "yesterday", "at last 是「終於」"]],
    ["🎻", "Mia wanted to play the violin in the school show. At first, it sounded terrible, and her brother covered his ears. She practiced for thirty minutes every day. Three months later, everyone stood up and clapped for her.",
      ["What did Mia play?", "The violin", "The piano", "The drums", "第一句：the violin"], ["Why did her brother cover his ears?", "The music sounded bad", "He was cold", "He was sleeping", "一開始聲音很難聽"], ["What does the story teach us?", "Practice makes you better", "Brothers are always kind", "Music is easy", "每天練習就會進步"], ["\"Terrible\" means ___.", "very bad", "very loud", "very pretty", "terrible 是「很糟糕」"]],
    ["🐝", "Bees are small, but they do a big job. They fly from flower to flower to drink sweet juice called nectar. While they drink, yellow powder sticks to their legs. They carry it to other flowers, and this helps plants make fruit and seeds.",
      ["What do bees drink?", "Nectar", "Milk", "Rain water", "花的甜汁叫 nectar"], ["How do bees help plants?", "They carry powder to other flowers", "They water the plants", "They eat the leaves", "把花粉帶到別的花"], ["What might happen with no bees?", "There would be less fruit", "There would be more flowers", "Plants would grow faster", "沒有蜜蜂幫忙，果實會變少"], ["\"Sticks to their legs\" means it ___.", "stays on their legs", "hurts their legs", "falls off their legs", "stick to 是「黏在」"]],
    ["🧁", "Anna baked twelve cupcakes for her class. She put them on the table and went to get a box. When she came back, there were only ten. Her little brother Leo smiled at her. There was pink cream on his nose.",
      ["How many cupcakes did Anna bake?", "Twelve", "Ten", "Two", "第一句：twelve cupcakes"], ["Why did Anna leave the table?", "To get a box", "To call Leo", "To buy cream", "她去拿盒子"], ["What happened to two cupcakes?", "Leo ate them", "Anna sold them", "They fell down", "Leo 鼻子上有粉紅色奶油"], ["\"Baked\" means she cooked them in ___.", "an oven", "a river", "a cup", "bake 是用烤箱烤"]],
    ["🐧", "Penguins are birds, but they cannot fly. Their wings are short and strong, like paddles. They use them to swim quickly and catch fish. On cold days, hundreds of penguins stand close together. They take turns standing in the warm middle.",
      ["What do penguins catch?", "Fish", "Birds", "Seeds", "catch fish"], ["Why do penguins stand close together?", "To keep warm", "To learn to fly", "To hide their food", "很冷的時候，靠在一起取暖"], ["Taking turns in the middle shows that penguins ___.", "share with each other", "are afraid of water", "like to be alone", "輪流到溫暖的中間，是互相分享"], ["\"Quickly\" means ___.", "fast", "slowly", "quietly", "quickly 是「很快地」"]],
    ["🔑", "Grandpa gave Ivy an old key and a note. The note said, \"I open something that ticks but has no heart.\" Ivy looked at the door, the piano, and the toy box. Then she ran to the tall clock in the hall. Inside, she found a gold ring.",
      ["Who gave Ivy the key?", "Grandpa", "Her teacher", "Her sister", "第一句：Grandpa"], ["Why did Ivy run to the clock?", "Because a clock ticks", "Because she was late", "Because it was broken", "謎語說「會滴答響」"], ["How did Ivy find the ring?", "She solved the riddle", "She asked her mom", "She bought it", "她解開了謎語"], ["A \"hall\" is a part of ___.", "a house", "a tree", "a ring", "hall 是走廊、門廳"]],
    ["🌱", "Tim and Zoe each planted a bean. Tim put his pot by the sunny window and watered it every two days. Zoe put hers in a dark closet and forgot about it. After two weeks, one pot had a tall green plant. The other pot still had only soil.",
      ["Where did Tim put his pot?", "By the window", "In a closet", "In the garden", "by the sunny window"], ["Why didn't Zoe's bean grow?", "It had no light or water", "It was too big", "Tim took it", "放在黑暗的櫃子，又忘了澆水"], ["Whose plant was tall and green?", "Tim's", "Zoe's", "Their teacher's", "有陽光和水的是 Tim 的"], ["\"Soil\" is ___.", "the dirt plants grow in", "a kind of bean", "a small window", "soil 是土壤"]],
    ["🚲", "Sam's bike was too small, so he put a sign on it: \"FREE.\" The next morning, the bike was gone. On the step was a jar of cookies and a card with a child's drawing. In the drawing, a girl was riding a blue bike and smiling.",
      ["What was wrong with the bike?", "It was too small", "It was too old", "It was too fast", "第一句：too small"], ["Why was there a sign on the bike?", "Sam wanted to give it away", "Sam wanted to sell it", "Sam lost it", "FREE 是「免費送」"], ["Who left the cookies, most likely?", "The family who took the bike", "The police", "Sam's teacher", "拿到腳踏車的人來道謝"], ["\"The bike was gone\" means it was ___.", "not there anymore", "broken", "painted blue", "gone 是「不見了」"]],
    ["🌙", "The moon does not make its own light. It shines because light from the sun hits it. The moon seems to change its shape, but it is always a ball. We just see different parts of it lit up each night.",
      ["What shape is the moon?", "A ball", "A square", "A flat plate", "it is always a ball"], ["Why does the moon shine?", "The sun's light hits it", "It is on fire", "It has lamps", "月亮反射太陽光"], ["What is the best title?", "Why the Moon Shines", "How to Build a Rocket", "My Trip to the Sun", "整篇在講月亮為什麼會亮"], ["\"Seems to change\" means it ___.", "looks like it changes", "never moves", "wants to change", "seem 是「看起來好像」"]],
    ["🎒", "Emma was new at school and sat alone at lunch. She looked down at her sandwich. Then a girl named Kim sat next to her and said, \"I was new last year. Do you like drawing?\" By the end of lunch, they were laughing together.",
      ["Who sat next to Emma?", "Kim", "A teacher", "Her brother", "a girl named Kim"], ["Why did Kim understand Emma?", "Kim was new last year, too", "Kim was her sister", "Kim was hungry", "Kim 去年也是新同學"], ["How did Emma's feelings change?", "From lonely to happy", "From happy to angry", "From sleepy to scared", "從孤單變開心"], ["\"Alone\" means ___.", "with no one", "very early", "with many friends", "alone 是「自己一個人」"]],
    ["🐙", "An octopus has eight arms and three hearts. It has no bones, so it can squeeze through very small holes. When a shark comes near, it can change color to look like the rocks. It can also shoot dark ink and swim away.",
      ["How many hearts does an octopus have?", "Three", "Eight", "One", "three hearts"], ["Why can it go through small holes?", "It has no bones", "It has eight arms", "It is very fast", "沒有骨頭，身體很軟"], ["Why does it change color near a shark?", "To hide", "To play", "To get warm", "變得像石頭，是為了躲起來"], ["\"Squeeze through\" means to ___.", "push into a small space", "jump very high", "sing a song", "squeeze 是「擠過去」"]],
  ];
  // [right, wrong, wrong, Chinese]
  const CRAFT = {
    1: [["She always brushes her teeth before bed.", "She brushes always before bed her teeth.", "Always her teeth she brushes before bed.", "她睡前總是會刷牙。"], ["My mom gave me a big red apple.", "My mom gave me a red big apple.", "My mom me gave a big red apple.", "媽媽給我一顆大紅蘋果。"], ["We played in the park yesterday.", "We yesterday in the park played.", "Played we in the park yesterday.", "我們昨天在公園玩。"], ["The little cat is sleeping on my bed.", "The cat little is sleeping on my bed.", "The little cat sleeping is on my bed.", "小貓正在我的床上睡覺。"],
      ["He can speak English very well.", "He can English speak very well.", "He speak can very well English.", "他英文說得很好。"], ["I have never seen a whale.", "I never have a whale seen.", "I have seen never a whale.", "我從來沒看過鯨魚。"], ["There are many books on the shelf.", "Many books there on are the shelf.", "There many are books on the shelf.", "書架上有很多書。"], ["They are not going to school today.", "They not are going to school today.", "They are going not to school today.", "他們今天不去上學。"],
      ["I usually get up at seven o'clock.", "I get usually up at seven o'clock.", "Usually I up get at seven o'clock.", "我通常七點起床。"], ["She put the flowers in a blue vase.", "She put in a blue vase flowers the.", "She the flowers put in a vase blue.", "她把花放進藍色花瓶。"], ["Please turn off the light.", "Please the light off turn.", "Turn please the off light.", "請關燈。"], ["My sister and I like the same song.", "My sister and I the same like song.", "I and like my sister the same song.", "我和姐姐喜歡同一首歌。"]],
    2: [["What time does the movie start?", "What time the movie does start?", "What time does the movie starts?", "電影幾點開始？"], ["Where did you find my key?", "Where you did find my key?", "Where did you found my key?", "你在哪裡找到我的鑰匙？"], ["How many brothers do you have?", "How many do you have brothers?", "How much brothers do you have?", "你有幾個兄弟？"], ["Can your sister ride a bike?", "Can ride your sister a bike?", "Can your sister rides a bike?", "你姐姐會騎腳踏車嗎？"],
      ["Why is the baby crying?", "Why the baby is crying?", "Why does the baby crying?", "寶寶為什麼在哭？"], ["Do they live near the school?", "Are they live near the school?", "Do they lives near the school?", "他們住在學校附近嗎？"], ["What are you going to do tomorrow?", "What you are going to do tomorrow?", "What are you going do tomorrow?", "你明天要做什麼？"], ["Did she call you last night?", "Did she called you last night?", "Does she called you last night?", "她昨晚有打給你嗎？"],
      ["How long is the river?", "How long the river is?", "How long does the river?", "這條河有多長？"], ["Whose umbrella is this?", "Who umbrella is this?", "Whose is umbrella this?", "這是誰的雨傘？"], ["Have you ever been to Japan?", "Have you ever be to Japan?", "Did you ever been to Japan?", "你去過日本嗎？"], ["Would you like some more tea?", "Would you like some more tea to?", "Would like you some more tea?", "你還要再喝點茶嗎？"]],
    3: [["He doesn't like spiders.", "He don't like spiders.", "He doesn't likes spiders.", "he 用 doesn't，後面用原來的動詞"], ["I saw two mice in the barn.", "I saw two mouses in the barn.", "I seed two mice in the barn.", "mouse → mice，see → saw"], ["She is taller than me.", "She is more tall than me.", "She is tallest than me.", "短的字加 er：taller"], ["There are five children here.", "There is five children here.", "There are five childs here.", "很多個用 are，child → children"],
      ["We went to the zoo last week.", "We go to the zoo last week.", "We goed to the zoo last week.", "last week 用過去式 went"], ["An owl can see in the dark.", "A owl can see in the dark.", "An owl can sees in the dark.", "owl 是母音開頭用 an，can 後面用原來的動詞"], ["My feet are cold.", "My foots are cold.", "My feet is cold.", "foot → feet，兩隻用 are"], ["Tom and I are good friends.", "Tom and I am good friends.", "Tom and I is good friends.", "兩個人用 are"],
      ["She has two dogs and a cat.", "She have two dogs and a cat.", "She has two dog and a cat.", "she 用 has，兩隻要加 s"], ["I am good at drawing.", "I am good at draw.", "I good at drawing.", "at 後面的動詞加 ing"], ["He ate an orange and an egg.", "He ate a orange and an egg.", "He eated an orange and an egg.", "orange、egg 都用 an，eat → ate"], ["This is the best day of my life.", "This is the most good day of my life.", "This is the goodest day of my life.", "good → better → best"]],
    4: [["The box is too heavy to carry.", "The box is easy to carry.", "Nobody wants the box.", "The box is so heavy that I can't carry it.", "too … to … 是「太…所以不能…」"], ["I have no more money.", "I will buy more things.", "I found some money.", "I spent all my money.", "錢都花光了，就是沒有錢了"], ["Tom is the tallest boy in his class.", "Tom is shorter than one boy.", "Tom's class has no tall boys.", "No boy in the class is taller than Tom.", "沒有人比他高，就是最高的"], ["It is not cheap.", "It is free.", "It is very small.", "It costs a lot of money.", "很貴，就是不便宜"],
      ["She started to cry.", "She stopped crying.", "She told a joke.", "She burst into tears.", "burst into tears 是「突然哭出來」"], ["I like tea more than milk.", "I like milk more than tea.", "I never drink tea.", "I prefer tea to milk.", "prefer A to B：比較喜歡 A"], ["Mom finished cooking, and then we ate.", "We ate, and then Mom cooked.", "Mom ate without us.", "We ate after Mom finished cooking.", "after 後面的事先發生"], ["He almost missed the bus.", "He missed the bus.", "He drove the bus.", "He got on the bus just in time.", "剛好趕上，就是差一點沒趕上"],
      ["Let's go home.", "Let's stay longer.", "Let's build a house.", "Shall we go home?", "Shall we…？是邀請大家一起做"], ["Both girls can swim.", "Only Amy can swim.", "The girls hate water.", "Amy can swim, and so can Lily.", "so can Lily：Lily 也會"], ["Be quiet, please.", "Please speak louder.", "Please open the door.", "Please don't make any noise.", "不要出聲，就是安靜"], ["The cat is under the table.", "The table is under the cat.", "The cat is beside the table.", "The table is above the cat.", "桌子在貓上面，貓就在桌子下面"]],
  };
  // English definitions: [word, definition, Chinese]
  const DEFS = [["library", "a place where you can borrow books", "圖書館"], ["dentist", "a person who takes care of your teeth", "牙醫"], ["breakfast", "the first meal of the day", "早餐"], ["umbrella", "a thing that keeps you dry in the rain", "雨傘"], ["island", "land with water all around it", "島"], ["winter", "the coldest season of the year", "冬天"], ["pilot", "a person who flies a plane", "飛行員"], ["desert", "a dry place with lots of sand", "沙漠"], ["museum", "a building where you can see old and special things", "博物館"], ["neighbor", "a person who lives near you", "鄰居"], ["cousin", "your aunt's or uncle's child", "堂（表）兄弟姐妹"], ["calendar", "a chart that shows the days and months", "月曆"],
    ["mirror", "a piece of glass that shows your face", "鏡子"], ["pillow", "a soft thing under your head in bed", "枕頭"], ["volcano", "a mountain that can shoot out hot rock", "火山"], ["bakery", "a shop that sells bread and cakes", "麵包店"], ["farmer", "a person who grows food and keeps animals", "農夫"], ["bridge", "a road that goes over a river", "橋"], ["ladder", "steps you climb to reach high places", "梯子"], ["author", "a person who writes books", "作者"], ["thirsty", "how you feel when you need water", "口渴的"], ["midnight", "twelve o'clock at night", "午夜"], ["passport", "a small book you need to visit other countries", "護照"], ["recipe", "steps that tell you how to cook something", "食譜"]];
  // [word, same meaning, wrong, wrong, wrong, Chinese]
  const SYN = [["begin", "start", "stop", "forget", "carry", "開始"], ["large", "big", "tiny", "round", "empty", "大的"], ["quick", "fast", "heavy", "slow", "late", "快的"], ["glad", "happy", "sad", "hungry", "angry", "高興的"], ["shut", "close", "open", "break", "push", "關上"], ["smart", "clever", "lazy", "noisy", "weak", "聰明的"], ["tidy", "neat", "messy", "dirty", "loud", "整齊的"], ["scared", "afraid", "brave", "tired", "proud", "害怕的"], ["gift", "present", "ticket", "letter", "party", "禮物"], ["easy", "simple", "difficult", "long", "sharp", "簡單的"],
    ["choose", "pick", "lose", "throw", "borrow", "選擇"], ["reply", "answer", "question", "listen", "whisper", "回答"], ["ill", "sick", "healthy", "young", "strong", "生病的"], ["enormous", "huge", "little", "narrow", "thin", "巨大的"], ["silent", "quiet", "noisy", "bright", "busy", "安靜的"], ["repair", "fix", "break", "paint", "sell", "修理"]];
  // [sentence with ___, right, wrong, wrong, Chinese]
  const AFFIX = [["He is not happy. He is ___.", "unhappy", "rehappy", "happyless", "un- 是「不」"], ["This story has many mistakes. Please ___ it.", "rewrite", "unwrite", "writeful", "re- 是「再一次」"], ["Be ___! The glass is hot.", "careful", "careless", "uncare", "-ful 是「充滿」：小心的"], ["He broke three cups. He is so ___.", "careless", "careful", "carely", "-less 是「沒有」：粗心的"], ["A person who teaches is a ___.", "teacher", "teaching", "teachful", "-er 是「做這件事的人」"], ["The sky has no clouds. It is ___.", "cloudless", "cloudy", "uncloud", "-less 是「沒有」"], ["She sings very ___.", "beautifully", "beautiful", "beauty", "-ly 說明「怎麼做」"], ["Did you ___ your shoelaces? They are loose now.", "untie", "tieless", "tieful", "un- 是「解開、相反」"], ["This knife is ___. It helps me a lot.", "useful", "useless", "reuse", "-ful：有用的"], ["The broken pen is ___. Throw it away.", "useless", "useful", "user", "-less：沒有用的"],
    ["I lost the game, so I want to ___ it.", "replay", "unplay", "player", "re- 是「再一次」"], ["That is not fair! It is ___.", "unfair", "refair", "fairly", "un- 是「不」"], ["A person who paints is a ___.", "painter", "painting", "painted", "-er 是「做這件事的人」"], ["The turtle walks ___.", "slowly", "slow", "slowness", "-ly 說明「怎麼做」"], ["It rained all day. It was a ___ day.", "rainy", "rainless", "raining", "-y：多雨的"], ["Thank you for your ___.", "kindness", "kindly", "unkind", "-ness 把形容詞變成名詞"]];
  const CTX = [["I was ___ after running for an hour, so I lay down.", "exhausted", "excited", "polite", "跑了一小時要躺下：累壞的"], ["The soup was so ___ that nobody wanted more.", "awful", "delicious", "fresh", "沒有人想再喝：很難喝"], ["Don't ___ the baby. She just fell asleep.", "disturb", "invite", "decorate", "剛睡著，不要打擾"], ["We ___ the tree with lights and stars.", "decorated", "borrowed", "swallowed", "用燈和星星裝飾"], ["The puppy was ___, so it hid behind me.", "frightened", "curious", "proud", "躲起來：害怕的"], ["Please ___ me to call Grandma. I always forget.", "remind", "surprise", "follow", "總是忘記，請提醒我"], ["The old bridge is ___. Do not walk on it.", "dangerous", "famous", "comfortable", "不要走：很危險"], ["He was ___ about the box and wanted to look inside.", "curious", "sleepy", "angry", "想看裡面：好奇的"], ["Dinosaurs ___ from the Earth long ago.", "disappeared", "arrived", "practiced", "很久以前就消失了"], ["The two boys had an ___, but then they said sorry.", "argument", "elevator", "adventure", "後來道歉：吵架"],
    ["Wait in line and be ___. Your turn will come.", "patient", "jealous", "noisy", "排隊等待：有耐心"], ["Plants cannot ___ without water.", "survive", "whisper", "travel", "沒有水不能存活"], ["She ___ her hand because she knew the answer.", "raised", "dropped", "washed", "知道答案，舉手"], ["The magician made the coin ___. Nobody could see it.", "vanish", "appear", "melt", "沒人看得到：消失"], ["My uncle ___ stamps. He has over a thousand.", "collects", "delivers", "forgets", "有一千多張：收集"], ["The path was so ___ that only one person could pass.", "narrow", "wide", "smooth", "只能過一個人：很窄"]];
  const fd = (t) => (t / 10).toFixed(1); // decimals are kept as whole tenths, so no rounding surprises
  const dOpts = (ans, cands, u = "") => nOpts(ans, cands.filter((v) => v > 0)).map((o) => ({ label: `${fd(o.value)}${u}`, value: o.value, cls: u ? "word long" : "" }));
  const candyBar = (t) => `<div class="tenths" role="img" aria-label="${t} 小格">${Array.from({ length: Math.ceil(t / 10) }, (_, b) => `<span>${Array.from({ length: 10 }, (_, i) => `<i class="${b * 10 + i < t ? "on" : ""}"></i>`).join("")}</span>`).join("")}</div>`;

  // Dialogues: [what they say, right reply, wrong, wrong, Chinese]
  const DIALOG = {
    1: [["How was your weekend?", "It was great. I went hiking.", "It is on the table.", "I will be eight.", "問週末過得如何"], ["What's the matter?", "I have a headache.", "I like apples.", "It is Monday.", "問怎麼了、哪裡不舒服"], ["What does your father do?", "He is a cook.", "He is in the kitchen.", "He is tall.", "問職業"], ["What does she look like?", "She has long black hair.", "She likes cats.", "She is at home.", "問長什麼樣子"], ["How do you go to school?", "By bus.", "At eight o'clock.", "With a pencil.", "問怎麼去"], ["How often do you swim?", "Twice a week.", "In the pool.", "For one hour.", "問多久一次"],
      ["Whose jacket is this?", "It's my brother's.", "It's red.", "It's in the box.", "問是誰的"], ["What are you doing?", "I'm drawing a map.", "I'm nine years old.", "I'm fine, thank you.", "問正在做什麼"], ["What's the weather like?", "It's cloudy and cool.", "It's half past two.", "It's my umbrella.", "問天氣"], ["Why are you late?", "Because I missed the bus.", "At nine o'clock.", "To the library.", "問原因"], ["Do you want to play chess?", "Sure, let's play!", "Yes, I was.", "No, he doesn't.", "邀請你一起玩"], ["Which do you like better, tea or milk?", "I like milk better.", "Yes, I do.", "It is hot.", "二選一，不能只回答 yes"]],
    2: [["May I help you?", "Yes, I'm looking for a scarf.", "Yes, I helped him.", "No, it isn't mine.", "店員問需要幫忙嗎"], ["How much is this hat?", "It's fifteen dollars.", "It's very old.", "There are three.", "問價錢"], ["What size do you wear?", "Small, please.", "Blue, please.", "Tomorrow, please.", "問尺寸"], ["Are you ready to order?", "Yes, I'd like the noodles.", "Yes, I ate it.", "No, it's not a table.", "餐廳問要點餐了嗎"], ["For here or to go?", "To go, please.", "I go by train.", "Here is my dog.", "內用還是外帶"], ["Would you like anything to drink?", "Just water, please.", "Yes, it is cold.", "I drank it last week.", "問要喝什麼"],
      ["Can I try these shoes on?", "Of course. The mirror is there.", "Of course. They taste good.", "No, I can't swim.", "問能不能試穿"], ["Here is your change.", "Thank you.", "I'm sorry to hear that.", "You're tall.", "店員找零錢給你"], ["This shirt is too big.", "Shall I get you a smaller one?", "Shall I get you a bigger one?", "Shall we dance?", "太大了，要換小一點的"], ["How would you like to pay?", "With cash, please.", "With milk, please.", "With my cousin.", "問付款方式"], ["Excuse me, where is the restroom?", "Go straight and turn left.", "It opens the door.", "I am from Taiwan.", "問路"], ["Is this seat taken?", "No, please sit down.", "No, I didn't take a photo.", "Yes, it is a chair.", "問有沒有人坐"]],
    3: [["Would you mind closing the window?", "Not at all. I'll close it.", "Yes, I am a window.", "It was closed by me yesterday.", "Would you mind… 回答 Not at all 表示願意"], ["I'm sorry I broke your pencil.", "That's all right.", "You're welcome.", "Congratulations!", "回應道歉"], ["I won first prize!", "Congratulations!", "Never mind.", "Get well soon!", "恭喜別人"], ["My grandma is in the hospital.", "I'm sorry to hear that.", "Good for you!", "You're welcome.", "聽到壞消息"], ["Thank you for helping me.", "My pleasure.", "Me, neither.", "I'm sorry.", "回應感謝"], ["Hello, may I speak to Amy?", "Hold on, please.", "I speak English.", "She is a girl.", "電話：請稍等"],
      ["I have a fever today.", "You should see a doctor.", "You should eat ice cream.", "You should run faster.", "給建議"], ["I don't like snakes.", "Me, neither.", "Me, too.", "So do I.", "否定句的「我也是」用 neither"], ["I love chocolate.", "So do I.", "Me, neither.", "Neither do I.", "肯定句的「我也是」用 So do I"], ["Could you do me a favor?", "Sure. What is it?", "Yes, it's my favorite.", "No, I'm not a flower.", "請你幫個忙"], ["Can you come to my party?", "I'd love to, but I'm busy.", "I came here in 2020.", "Yes, it was fun.", "有禮貌地拒絕"], ["I have a big test tomorrow.", "Good luck!", "Happy birthday!", "Good night, Dad.", "祝別人好運"]],
    4: [["This test was a piece of cake!", "It was very easy.", "It was about food.", "It was very long.", "a piece of cake：很簡單"], ["It's raining cats and dogs.", "It's raining very hard.", "Pets are falling.", "It's sunny outside.", "下傾盆大雨"], ["I'm all ears.", "I'm listening carefully.", "My ears are big.", "I can't hear you.", "洗耳恭聽"], ["Break a leg!", "Good luck!", "Be careful, it hurts!", "Go away!", "上台前的「祝好運」"], ["He is a night owl.", "He stays up late.", "He has wings.", "He sleeps early.", "夜貓子"], ["I'm feeling under the weather.", "I feel a little sick.", "I am outside.", "I like rain.", "身體不舒服"],
      ["Time flies!", "Time passes quickly.", "The clock is broken.", "I like planes.", "時間過得真快"], ["She let the cat out of the bag.", "She told a secret.", "She bought a cat.", "She lost her bag.", "不小心說出祕密"], ["Hit the books!", "Study hard!", "Throw the books!", "Read slowly!", "用功讀書"], ["My sister is as busy as a bee.", "She has a lot to do.", "She likes honey.", "She is very small.", "非常忙碌"], ["I have butterflies in my stomach.", "I'm nervous.", "I'm full.", "I'm catching insects.", "很緊張"], ["We see eye to eye.", "We agree with each other.", "We need glasses.", "We are the same height.", "看法一樣"]],
  };
  // [sentence with ___, right, wrong, wrong, Chinese]
  const TENSE = {
    1: [["___ it was raining, we stayed home.", "Because", "Although", "Unless", "因為"], ["___ he is small, he is very strong.", "Although", "Because", "Unless", "雖然"], ["Wash your hands ___ you eat.", "before", "until", "but", "吃之前"], ["I was sleeping ___ the phone rang.", "when", "so", "or", "當…的時候"], ["Wait here ___ I come back.", "until", "because", "although", "直到"], ["Hurry up, ___ you will miss the bus.", "or", "because", "so", "否則"], ["She was sick, ___ she didn't go to school.", "so", "because", "although", "所以"], ["___ I finished my homework, I watched TV.", "After", "Or", "But", "做完以後"], ["I like both cats ___ dogs.", "and", "or", "but", "both A and B：兩個都"], ["You can have either cake ___ ice cream.", "or", "and", "so", "either A or B：二選一"],
      ["Neither Tom ___ Ben can swim.", "nor", "and", "but", "neither A nor B：兩個都不"], ["He sang ___ he was washing the dishes.", "while", "so", "or", "一邊…一邊"]],
    2: [["I have ___ this movie three times.", "seen", "saw", "seeing", "have ＋ 過去分詞：see → seen"], ["She has ___ her homework.", "done", "did", "doing", "do → done"], ["They have lived here ___ 2015.", "since", "for", "at", "從某個時間開始用 since"], ["We have been friends ___ five years.", "for", "since", "in", "一段時間用 for"], ["Have you ___ eaten snails?", "ever", "since", "ago", "問「曾經」用 ever"], ["The bus hasn't come ___.", "yet", "already", "ever", "還沒：否定句用 yet"], ["He ___ lost his key.", "has", "have", "is", "he 用 has"], ["I have never ___ to France.", "been", "be", "went", "去過：have been to"], ["She has ___ a letter to her aunt.", "written", "wrote", "writing", "write → written"], ["Have you ___ your lunch?", "eaten", "ate", "eating", "eat → eaten"],
      ["My dad has ___ a new car.", "bought", "buyed", "buying", "buy → bought"], ["We ___ known each other for years.", "have", "has", "are", "we 用 have"]],
    3: [["If it rains tomorrow, we ___ stay home.", "will", "did", "were", "If 現在式，後面用 will"], ["If you ___ hard, you will pass the test.", "study", "will study", "studied", "If 後面用現在式"], ["If she ___ late, we will start without her.", "is", "will be", "are", "she 用 is"], ["You will get wet if you ___ an umbrella.", "don't take", "won't take", "didn't took", "if 後面用現在式"], ["If you heat ice, it ___.", "melts", "melt", "melting", "一定會發生的事，用現在式"], ["If I ___ a bird, I would fly.", "were", "am", "will be", "假裝的事用 were"], ["If I had wings, I ___ fly to you.", "would", "will", "can", "假裝的事用 would"], ["We won't go unless it ___ sunny.", "is", "will be", "are", "unless 後面用現在式"], ["If he ___ me, I will tell him.", "asks", "will ask", "ask", "he 後面動詞加 s"], ["What ___ you do if you were a queen?", "would", "will", "are", "假裝的事用 would"],
      ["If they win, they ___ be happy.", "will", "were", "are", "後面用 will"], ["Tell me if you ___ help.", "need", "needs", "will needs", "you 用 need"]],
    4: [["This cake was ___ by my mom.", "made", "make", "making", "被做：was made"], ["English is ___ in many countries.", "spoken", "spoke", "speaking", "被說：is spoken"], ["The window was ___ by a ball.", "broken", "broke", "breaking", "被打破：was broken"], ["The letters ___ sent yesterday.", "were", "was", "are", "很多封、昨天：were"], ["The song was sung ___ my sister.", "by", "at", "from", "被誰：by"], ["Milk is ___ from cows.", "taken", "took", "taking", "take → taken"], ["The house ___ built in 1990.", "was", "is", "were", "一間、過去：was"], ["The girl ___ is singing is my cousin.", "who", "which", "where", "說人用 who"], ["The book ___ I bought is funny.", "that", "who", "where", "說東西用 that"], ["This is the park ___ we first met.", "where", "which", "who", "說地方用 where"],
      ["The room is ___ every day.", "cleaned", "clean it", "cleaning", "被打掃：is cleaned"], ["The thief was ___ by the police.", "caught", "catched", "catching", "catch → caught"]],
  };
  const numQ = (q, ans, wrong, why, pic = "") => { const w = shuffle([...new Set(wrong)].filter((v) => v !== ans)).slice(0, 3); return { prompt: `${qText(q)}${pic}`, options: shuffle([ans, ...w]).map((v) => ({ label: v, value: v })), answer: ans, answerText: why }; };
  const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const hm = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  const span = (d) => `${d >= 60 ? `${Math.floor(d / 60)} 小時` : ""}${d >= 60 && d % 60 ? " " : ""}${d % 60 ? `${d % 60} 分鐘` : ""}`;
  const ampm = (t) => (t < 720 ? `上午 ${hm(t)}` : t < 780 ? `中午 ${hm(t)}` : `下午 ${hm(t - 720)}`);

  // Everyday reading: [title, lines, questions]; a question is [question, right, wrong, wrong, Chinese explanation]
  const DAILY = {
    1: [["🎂 You're invited!", ["Who: Lily is turning 8!", "When: Saturday, May 6, 2:00 to 5:00 p.m.", "Where: Green Park, by the big slide", "Please bring a hat. Lunch is not served."],
        [["What is the invitation for?", "A birthday party", "A school trip", "A wedding", "turning 8：滿八歲"], ["How long is the party?", "Three hours", "Two hours", "Five hours", "2 點到 5 點是 3 小時"], ["What should guests do before they come?", "Eat lunch", "Buy a slide", "Call the park", "Lunch is not served：沒有午餐"], ["What should guests bring?", "A hat", "A cake", "A chair", "Please bring a hat"]]],
      ["🐕 LOST DOG", ["Name: Coco. Small, brown, with one white ear.", "Last seen on Monday near the bakery.", "She is shy but does not bite.", "Reward: $50. Call Mr. Lee: 555-0123."],
        [["What does Coco look like?", "Brown with a white ear", "White with a brown ear", "Big and black", "brown, with one white ear"], ["Where was Coco last seen?", "Near the bakery", "At the school", "In Mr. Lee's car", "near the bakery"], ["What will you get if you find her?", "Fifty dollars", "A new dog", "Some bread", "Reward 是「獎金、答謝」"], ["Which is true about Coco?", "She is shy", "She bites people", "She is very big", "She is shy"]]],
      ["🏊 Pool Rules", ["No running near the water.", "Children under 10 must swim with an adult.", "No food or drinks in the pool area.", "The pool closes at 8 p.m."],
        [["Who must swim with an adult?", "A nine-year-old", "A twelve-year-old", "Nobody", "under 10：未滿十歲"], ["Which is allowed?", "Swimming at 7 p.m.", "Eating by the pool", "Running to the water", "晚上 8 點才關門"], ["Why is running not allowed, most likely?", "The floor is wet", "The pool is small", "It is too loud", "地板濕濕的，容易滑倒"], ["\"Adult\" means ___.", "a grown-up", "a baby", "a swimming teacher", "adult 是大人"]]]],
    2: [["🍽️ Sunny Café Menu", ["Soup $4 / Salad $5 / Noodles $8", "Juice $3 / Milk $2", "Lunch Set (noodles + juice): $9", "Kids under 6 eat free on Mondays."],
        [["How much do soup and milk cost together?", "$6", "$7", "$4", "4 + 2 = 6"], ["How much do you save with the Lunch Set?", "$2", "$1", "$9", "8 + 3 = 11，11 − 9 = 2"], ["When can a five-year-old eat free?", "On Mondays", "Every day", "On Sundays", "on Mondays"], ["You have $5. What can you buy?", "Salad", "Noodles", "The Lunch Set", "Salad 剛好 $5"]]],
      ["🎪 Fair Tickets", ["Adult: $10 / Child (3 to 12): $6", "Children under 3: free", "Family pass (2 adults + 2 children): $28", "Rides cost $1 each."],
        [["How much is a ticket for a ten-year-old?", "$6", "$10", "Free", "3 到 12 歲是 child"], ["Who does not need to pay?", "A two-year-old", "A four-year-old", "A grandmother", "under 3：free"], ["How much does the family pass save?", "$4", "$2", "$28", "10×2 + 6×2 = 32，32 − 28 = 4"], ["How much do five rides cost?", "$5", "$1", "$6", "一次 $1"]]],
      ["🛍️ Weekend Sale", ["T-shirts: $10, buy one get one free!", "Shoes: were $40, now half price", "Caps: $7 each", "Sale ends Sunday at 6 p.m."],
        [["How much are two T-shirts?", "$10", "$20", "$5", "買一送一"], ["How much are the shoes now?", "$20", "$40", "$10", "half price：半價"], ["How much are three caps?", "$21", "$7", "$14", "7 × 3 = 21"], ["When can you NOT get the sale price?", "On Monday", "On Saturday", "On Sunday at noon", "星期日晚上 6 點結束"]]]],
    3: [["🚌 Bus 12 Timetable", ["Town Hall 9:00 → Zoo 9:20 → Beach 9:45", "Town Hall 10:00 → Zoo 10:20 → Beach 10:45", "No buses on Tuesdays.", "Dogs may ride in a bag."],
        [["How long is the ride from Town Hall to the Beach?", "45 minutes", "20 minutes", "One hour", "9:00 到 9:45"], ["You reach Town Hall at 9:10. When will you get to the Zoo?", "At 10:20", "At 9:20", "At 10:45", "要等 10:00 那班車"], ["On which day can't you take Bus 12?", "Tuesday", "Thursday", "Sunday", "No buses on Tuesdays"], ["How can a dog ride the bus?", "In a bag", "On a seat", "It cannot ride", "in a bag"]]],
      ["🏕️ Summer Camp Day", ["8:00 Breakfast / 9:00 Hiking", "12:00 Lunch / 1:00 Quiet time", "2:00 Art or swimming (choose one)", "6:00 Dinner / 7:30 Campfire songs"],
        [["What do campers do right after lunch?", "Have quiet time", "Go hiking", "Sing songs", "12:00 之後是 1:00 Quiet time"], ["Can you do art AND swimming on the same day?", "No, you choose one", "Yes, both", "Only after dinner", "choose one：選一個"], ["How long is it from dinner to the songs?", "An hour and a half", "Half an hour", "Two hours", "6:00 到 7:30"], ["Which comes first?", "Hiking", "Art", "Dinner", "9:00 最早"]]],
      ["🌤️ This Week's Weather", ["Mon: sunny, 28°C / Tue: cloudy, 25°C", "Wed: rainy, 21°C / Thu: rainy, 19°C", "Fri: windy, 22°C", "Sat and Sun: sunny, 27°C"],
        [["Which day is the coldest?", "Thursday", "Wednesday", "Friday", "19°C 最低"], ["Which day is best for flying a kite?", "Friday", "Wednesday", "Thursday", "windy：有風"], ["On how many days will you need an umbrella?", "Two", "One", "Four", "星期三和四下雨"], ["How much cooler is Tuesday than Monday?", "3 degrees", "5 degrees", "7 degrees", "28 − 25 = 3"]]]],
    4: [["🥞 Easy Pancakes", ["1. Mix two cups of flour, two eggs, and one cup of milk.", "2. Heat a pan and add a little butter.", "3. Pour in the mix. Flip it when you see bubbles.", "Makes 6 pancakes. Ask an adult to use the stove."],
        [["When should you flip the pancake?", "When bubbles appear", "Before you add butter", "When it is cold", "when you see bubbles"], ["How many eggs do you need for 12 pancakes?", "Four", "Two", "Six", "6 片要 2 顆，12 片要 4 顆"], ["Why should you ask an adult for help?", "The stove is hot", "Eggs are expensive", "Milk is heavy", "爐子很燙，危險"], ["\"Pour\" is how you move ___.", "liquid", "a chair", "a stone", "pour 是「倒液體」"]]],
      ["✉️ A Letter from Camp", ["Dear Mom, the first night I cried a little. I missed my bed.", "But now I have three friends, and we built a boat!", "Please don't come early on Friday.", "We race our boats that afternoon. Love, Nina"],
        [["How did Nina feel on the first night?", "Homesick", "Excited", "Angry", "missed my bed：想家"], ["Why does Nina ask Mom not to come early?", "She wants to race her boat", "She is sick", "She lost her bed", "下午有船賽"], ["How does Nina feel about camp now?", "She enjoys it", "She hates it", "She is bored", "有朋友又蓋了船"], ["Who wrote the letter?", "Nina", "Mom", "A camp teacher", "最後的署名"]]],
      ["📚 Library Notice", ["You may borrow 5 books for 14 days.", "Late books: 10 cents a day for each book.", "If you lose a book, you must pay for it.", "Closed for repairs from July 1 to July 7."],
        [["You return 2 books 3 days late. How much do you pay?", "60 cents", "30 cents", "20 cents", "10 × 2 × 3 = 60"], ["Why is the library closed in July?", "It is being fixed", "It has no books", "It is a holiday", "repairs：修理"], ["You borrow a book on June 1. When is it due?", "June 15", "June 5", "June 30", "1 + 14 = 15"], ["\"Borrow\" means you must ___.", "give it back", "buy it", "write in it", "borrow 是借，要還"]]]],
  };
  const DAILY_Q = Object.fromEntries(Object.entries(DAILY).map(([l, docs]) => [l, docs.flatMap(([title, lines, qs]) => qs.map((q) => [title, lines, ...q]))]));
  // Spelling: [right, wrong, wrong, Chinese]
  const BEE = [["beautiful", "beutiful", "beautifull", "美麗的"], ["because", "becuase", "becouse", "因為"], ["friend", "freind", "frend", "朋友"], ["Wednesday", "Wensday", "Wedsday", "星期三"], ["February", "Febuary", "Februery", "二月"], ["different", "diffrent", "diferent", "不同的"], ["tomorrow", "tommorow", "tomorow", "明天"], ["restaurant", "restarant", "restaraunt", "餐廳"], ["library", "libary", "librery", "圖書館"], ["favorite", "favrite", "favorit", "最喜歡的"],
    ["chocolate", "choclate", "chocolat", "巧克力"], ["vegetable", "vegtable", "vegetible", "蔬菜"], ["dangerous", "dangeros", "dangerus", "危險的"], ["neighbor", "nieghbor", "neibor", "鄰居"], ["believe", "beleive", "belive", "相信"], ["surprise", "suprise", "surprize", "驚喜"], ["temperature", "temprature", "tempereture", "溫度"], ["interesting", "intresting", "interasting", "有趣的"], ["breakfast", "brekfast", "breakfest", "早餐"], ["knowledge", "knowlege", "nowledge", "知識"], ["language", "langauge", "languege", "語言"], ["separate", "seperate", "seprate", "分開"], ["calendar", "calender", "calandar", "月曆"], ["thousand", "thousend", "thosand", "一千"]];
  // [word with a gap, missing letters, wrong, wrong, whole word, Chinese]
  const GAP = [["n__t", "igh", "ite", "eit", "night", "夜晚"], ["bri__", "dge", "ge", "gde", "bridge", "橋"], ["__ife", "kn", "gn", "nk", "knife", "刀子"], ["dau__ter", "gh", "ph", "ch", "daughter", "女兒"], ["ele__ant", "ph", "gh", "ff", "elephant", "大象"], ["__ite", "wr", "rw", "rr", "write", "寫"], ["fount__n", "ai", "ei", "ay", "fountain", "噴泉"], ["c__sin", "ou", "uo", "aw", "cousin", "堂（表）兄弟姐妹"], ["sta__", "tion", "shun", "sion", "station", "車站"], ["televi__", "sion", "tion", "shun", "television", "電視"], ["pic__", "ture", "cher", "tcher", "picture", "圖畫"], ["th__sty", "ir", "ur", "er", "thirsty", "口渴的"], ["n__se", "ur", "ir", "or", "nurse", "護理師"], ["l__gh", "au", "af", "ou", "laugh", "大笑"], ["mount__n", "ai", "ei", "ie", "mountain", "高山"], ["__ale", "wh", "hw", "ww", "whale", "鯨魚"]];
  // Words that sound alike
  const HOMO = [["They forgot ___ umbrellas.", "their", "there", "they're", "their：他們的"], ["Put the box over ___.", "there", "their", "they're", "there：那裡"], ["___ going to be late!", "They're", "Their", "There", "They're = They are"], ["I can ___ the birds sing.", "hear", "here", "hair", "hear：聽見"], ["Come ___, please.", "here", "hear", "hair", "here：這裡"], ["___ shoes are these?", "Whose", "Who's", "Hoos", "Whose：誰的"], ["The wind ___ my hat away.", "blew", "blue", "blow", "blew 是 blow 的過去式"], ["She ate the ___ pizza by herself.", "whole", "hole", "hall", "whole：整個"], ["We ___ the race!", "won", "one", "own", "won 是 win 的過去式"], ["I ___ the answer.", "know", "no", "now", "know：知道"],
    ["The ___ is shining.", "sun", "son", "soon", "sun：太陽"], ["Would you like a ___ of cake?", "piece", "peace", "peas", "a piece of：一塊"], ["The dog wagged ___ tail.", "its", "it's", "it is", "its：牠的"], ["I want to come, ___.", "too", "to", "two", "too：也"], ["We have to ___ for the bus.", "wait", "weight", "white", "wait：等"], ["The ___ in the forest ran away.", "deer", "dear", "door", "deer：鹿"]];
  const raysSvg = (deg, turn) => {
    const pt = (d, r) => `${(70 + r * Math.cos((d * Math.PI) / 180)).toFixed(1)} ${(70 - r * Math.sin((d * Math.PI) / 180)).toFixed(1)}`;
    const ends = [turn, turn + deg].map((d) => pt(d, 60).split(" ").map(Number)), xs = [52, 88, ...ends.map((e) => e[0])], ys = [52, 88, ...ends.map((e) => e[1])];
    const x0 = Math.min(...xs) - 5, y0 = Math.min(...ys) - 5, w = Math.max(...xs) + 5 - x0, h = Math.max(...ys) + 5 - y0;
    return `<svg class="angle-svg" viewBox="${x0} ${y0} ${w} ${h}" style="width:${(w * 1.5).toFixed(0)}px" role="img" aria-label="一個角"><path d="M${pt(turn, 18)} A18 18 0 0 0 ${pt(turn + deg, 18)}" fill="none" stroke="#e8590c" stroke-width="4"/><path d="M${pt(turn, 60)} L70 70 L${pt(turn + deg, 60)}" fill="none" stroke="#1c5fb0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  };
  const triSvg = (a, b, labels) => { // a triangle with base angles a, b, drawn to scale
    const ra = (a * Math.PI) / 180, rb = (b * Math.PI) / 180, W = 200, x = (W * Math.tan(rb)) / (Math.tan(ra) + Math.tan(rb)), h = x * Math.tan(ra), k = Math.min(1, 150 / h);
    const P = [[0, h * k], [W * k, h * k], [x * k, 0]], c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3];
    return `<svg class="tri-svg" viewBox="-6 -6 ${(W * k + 12).toFixed(0)} ${(h * k + 12).toFixed(0)}" role="img" aria-label="三角形"><path d="M${P.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join(" L")} Z" fill="#d3f9d8" stroke="#2b8a3e" stroke-width="4" stroke-linejoin="round"/>${P.map((q, i) => `<text x="${(q[0] + (c[0] - q[0]) * 0.4).toFixed(1)}" y="${(q[1] + (c[1] - q[1]) * 0.4 + 5).toFixed(1)}" font-size="15" font-weight="800" text-anchor="middle" fill="#2b3a55">${labels[i]}</text>`).join("")}</svg>`;
  };

  // Phrases. Levels 1, 2, 4: [sentence with ___, right, wrong, wrong, Chinese]; level 3: [idiom, sentence, meaning, wrong, wrong, Chinese]
  const PHRASE = {
    1: [["It's dark. Please turn ___ the light.", "on", "off", "down", "turn on：打開"], ["Please pick ___ the trash on the floor.", "up", "off", "out", "pick up：撿起來"], ["It's cold outside. Put ___ your coat.", "on", "off", "out", "put on：穿上"], ["I wake ___ at seven every morning.", "up", "on", "down", "wake up：醒來"], ["I lost my key. Help me look ___ it.", "for", "after", "up", "look for：尋找"], ["Mom works, so I feed and look ___ my baby brother.", "after", "for", "up", "look after：照顧"], ["Don't give ___! You can do it!", "up", "on", "out", "give up：放棄"], ["The plane will take ___ in ten minutes.", "off", "on", "up", "take off：起飛"], ["We ran ___ of milk, so I went to buy some.", "out", "off", "up", "run out of：用完"], ["The old car broke ___ on the road.", "down", "up", "for", "break down：故障"], ["Hurry ___, or we will miss the bus!", "up", "off", "out", "hurry up：快一點"], ["You look tired. Sit ___ and rest.", "down", "off", "out", "sit down：坐下"], ["The fire is out of control! Firefighters must put it ___.", "out", "on", "up", "put out：撲滅"], ["What do you want to be when you grow ___?", "up", "out", "down", "grow up：長大"]],
    2: [["She is good ___ drawing.", "at", "in", "of", "be good at：擅長"], ["He is afraid ___ spiders.", "of", "at", "for", "be afraid of：害怕"], ["I am interested ___ dinosaurs.", "in", "at", "on", "be interested in：對…有興趣"], ["The box is full ___ toys.", "of", "with", "by", "be full of：裝滿"], ["This town is famous ___ its cakes.", "for", "of", "at", "be famous for：以…聞名"], ["Your bag is different ___ mine.", "from", "for", "of", "be different from：和…不同"], ["Wait ___ me! I'm coming!", "for", "to", "at", "wait for：等待"], ["She listens ___ music after school.", "to", "at", "for", "listen to：聽"], ["Thank you ___ your help.", "for", "to", "of", "thank you for：謝謝你的…"], ["This story is ___ a brave girl.", "about", "at", "to", "about：關於"], ["He is ready ___ the test.", "for", "at", "of", "be ready for：準備好"], ["The mountain is covered ___ flowers.", "with", "at", "to", "be covered with：覆蓋著"], ["I agree ___ you. That is a great idea!", "with", "at", "for", "agree with：同意"], ["This toy belongs ___ my sister.", "to", "of", "for", "belong to：屬於"]],
    3: [["a piece of cake", "The math test was a piece of cake!", "It was very easy", "It was sweet", "It was very long", "像吃蛋糕一樣簡單"], ["raining cats and dogs", "Take an umbrella. It's raining cats and dogs!", "It is raining a lot", "Animals are falling", "The pets are wet", "傾盆大雨"], ["under the weather", "Amy is under the weather, so she stayed in bed.", "She feels sick", "She is outside", "She likes rain", "身體不舒服"], ["break a leg", "Break a leg in the show tonight!", "Good luck", "Be careful", "Please sit down", "祝你表演順利"], ["hit the books", "I have a test tomorrow. I must hit the books.", "I must study hard", "I must throw books", "I must buy books", "用功讀書"], ["once in a blue moon", "He lives far away. We meet once in a blue moon.", "Almost never", "Every night", "Every month", "很難得才一次"], ["all ears", "Tell me your story. I'm all ears!", "I am listening", "I have big ears", "I am too tired", "洗耳恭聽"], ["hit the sack", "It's late and I'm sleepy. Time to hit the sack.", "Go to bed", "Do some boxing", "Pack a bag", "上床睡覺"], ["in hot water", "Tom broke the window. Now he is in hot water.", "He is in trouble", "He is taking a bath", "He is thirsty", "惹上麻煩"], ["have butterflies in my stomach", "I have butterflies in my stomach before the show.", "I am nervous", "I am hungry", "I ate too much", "緊張到肚子怪怪的"], ["let the cat out of the bag", "It was a secret, but Ben let the cat out of the bag!", "He told the secret", "He lost his cat", "He opened a bag", "洩漏祕密"], ["lend a hand", "The boxes are heavy. Can you lend a hand?", "Can you help", "Can you wave", "Can you wait", "幫個忙"]],
    4: [["I studied a lot, so the quiz was ___.", "a piece of cake", "in hot water", "all ears", "a piece of cake：很簡單"], ["Don't tell Mom about the party! Don't ___.", "let the cat out of the bag", "hit the sack", "hit the books", "洩漏祕密"], ["Leo has a fever today. He feels ___.", "under the weather", "all ears", "a piece of cake", "身體不舒服"], ["You are going on stage now. ___!", "Break a leg", "Hit the sack", "Hit the books", "祝你表演順利"], ["The exam is tomorrow, and we haven't studied yet. Let's ___ now.", "hit the books", "hit the sack", "rain cats and dogs", "用功讀書"], ["I can't keep my eyes open. I'll ___.", "hit the sack", "hit the books", "lend a hand", "上床睡覺"], ["She hates fast food. She eats it ___.", "once in a blue moon", "every day", "all the time", "很難得才一次"], ["We can't play outside. It's ___!", "raining cats and dogs", "a piece of cake", "under the weather", "傾盆大雨"], ["Tell me what happened. I'm ___.", "all ears", "in hot water", "once in a blue moon", "洗耳恭聽"], ["He lied to his teacher, and she found out. He's ___.", "in hot water", "all ears", "a piece of cake", "惹上麻煩"], ["This table is too heavy for me. Please ___.", "lend a hand", "break a leg", "hit the sack", "幫個忙"], ["It's my first speech. I have ___.", "butterflies in my stomach", "a piece of cake", "cats and dogs", "很緊張"]],
  };
  // Guess the word in capitals: [sentence, meaning, wrong, wrong, Chinese]
  const MYSTERY = {
    1: [["The elephant is ENORMOUS. It is bigger than a car!", "very big", "very small", "very fast", "enormous：巨大的"], ["I was EXHAUSTED after the race, so I slept all day.", "very tired", "very happy", "very hungry", "exhausted：精疲力盡"], ["The soup is DELICIOUS! May I have more?", "tasting very good", "too salty", "very cold", "delicious：美味的"], ["The baby is asleep, so please WHISPER.", "speak very quietly", "sing loudly", "run fast", "whisper：說悄悄話"], ["The kitten is TINY. It fits in my hand!", "very small", "very old", "very heavy", "tiny：迷你的"], ["He was FURIOUS and shouted at everyone.", "very angry", "very sleepy", "very kind", "furious：氣炸了"], ["The ice made the road SLIPPERY, and I fell down.", "easy to slide on", "easy to see", "dry and warm", "slippery：滑滑的"], ["It was FREEZING, so we wore coats and gloves.", "very cold", "very hot", "very late", "freezing：冷死了"], ["This box is FRAGILE. The glass inside can break!", "easy to break", "easy to open", "hard to lose", "fragile：易碎的"], ["The street was SILENT. I could not hear a sound.", "very quiet", "very busy", "very bright", "silent：寂靜的"], ["The desert is ARID. It almost never rains there.", "very dry", "very wet", "very green", "arid：乾燥的"], ["She is GENEROUS. She always shares her snacks.", "happy to give", "afraid to talk", "slow to learn", "generous：大方的"]],
    2: [["The magician made the rabbit VANISH. We could not see it anymore!", "disappear", "jump", "grow", "vanish：消失"], ["Bears HIBERNATE and wake up again in spring.", "sleep all winter", "swim in summer", "eat all night", "hibernate：冬眠"], ["The bridge COLLAPSED in the storm, so no one can cross it.", "fell down", "was painted", "got longer", "collapse：倒塌"], ["I was RELUCTANT to jump. I stood there for ten minutes.", "not wanting to", "very excited to", "too tall to", "reluctant：不情願"], ["My grandpa COLLECTS stamps. He has over a thousand!", "gets and keeps many", "throws away", "draws and paints", "collect：收集"], ["We must PROTECT the baby birds from the cat.", "keep safe", "give food to", "run away from", "protect：保護"], ["The two answers are IDENTICAL. I can't find any difference.", "exactly the same", "both wrong", "very different", "identical：一模一樣"], ["She HESITATED at the door, then slowly walked in.", "stopped to think", "ran quickly", "fell asleep", "hesitate：猶豫"], ["Owls are NOCTURNAL. They hunt after the sun goes down.", "active at night", "afraid of the dark", "good at swimming", "nocturnal：夜行性的"], ["The path was so NARROW that we had to walk one by one.", "not wide", "not long", "not clean", "narrow：狹窄的"], ["Dad REPAIRED my broken bike. Now I can ride it again.", "fixed", "sold", "washed", "repair：修理"], ["The castle is ANCIENT. It was built 900 years ago.", "very old", "very new", "very tall", "ancient：古老的"]],
    3: [["At first she was timid, but now she is BOLD. She sings alone on stage!", "brave", "shy", "sleepy", "bold：大膽的"], ["Unlike his messy brother, Sam keeps his room TIDY.", "neat and clean", "dark and cold", "full of toys", "tidy：整齊的"], ["The plan was RISKY. Someone could get hurt.", "dangerous", "boring", "cheap", "risky：有風險的"], ["Water is SCARCE here, so people save every drop.", "not enough", "everywhere", "very dirty", "scarce：稀少的"], ["He was so STUBBORN that nobody could change his mind.", "not willing to change", "always laughing", "easy to teach", "stubborn：固執的"], ["The medicine RELIEVED her pain, and she could smile again.", "made it less", "made it worse", "made it louder", "relieve：減輕"], ["The team was VICTORIOUS. They took home the gold cup!", "winning", "losing", "late", "victorious：勝利的"], ["Plants ABSORB water through their roots.", "take in", "push out", "clean up", "absorb：吸收"], ["The movie was so TEDIOUS that half of us fell asleep.", "long and boring", "short and funny", "loud and scary", "tedious：冗長無聊"], ["Instead of buying a cake, we made a HOMEMADE one.", "made at home", "bought in a shop", "made by a machine", "homemade：自製的"], ["The puppy was ABANDONED. Its owner left and never came back.", "left alone", "given a bath", "taught a trick", "abandoned：被拋棄的"], ["Lisa is OPTIMISTIC. Even on bad days, she thinks things will get better.", "always hopeful", "often angry", "never on time", "optimistic：樂觀的"]],
    4: [["I ___ the plants. / May I have a glass of ___?", "water", "drink", "grow", "water：澆水；水"], ["Let's ___ outside. / We watched a funny ___ on stage.", "play", "run", "movie", "play：玩；戲劇"], ["She looked at her ___. / We ___ TV at night.", "watch", "clock", "see", "watch：手錶；看"], ["This bag is ___, not heavy. / Turn on the ___, please.", "light", "small", "lamp", "light：輕的；燈"], ["The ___ sleeps in a cave. / He hit the ball with a ___.", "bat", "bear", "stick", "bat：蝙蝠；球棒"], ["She wears a gold ___. / I heard the phone ___.", "ring", "crown", "call", "ring：戒指；鈴響"], ["I wrote a ___ to Grandma. / B is the second ___.", "letter", "card", "word", "letter：信；字母"], ["Leaves turn red in ___. / Be careful, don't ___ down!", "fall", "autumn", "drop", "fall：秋天；跌倒"], ["She is very ___ to animals. / What ___ of music do you like?", "kind", "nice", "type", "kind：親切的；種類"], ["Turn ___, not right. / He ___ home at seven this morning.", "left", "back", "went", "left：左邊；離開"], ["Dad can ___ the car here. / We fly kites in the ___.", "park", "drive", "field", "park：停車；公園"], ["___ goodbye to your friend. / A big ___ hit the boat.", "wave", "say", "rock", "wave：揮手；海浪"], ["Your answer is ___! / Raise your ___ hand, not your left.", "right", "wrong", "good", "right：正確；右邊"], ["He lit a candle with a ___. / Our team won the tennis ___.", "match", "game", "lamp", "match：火柴；比賽"]],
  };
  const isoSvg = (hs) => { // hs[y][x]: height of each pile of cubes, tallest at the back
    const f = (pts, c) => `<path d="M${pts.map((q) => `${(q[0] * 17.3).toFixed(1)} ${(q[1] * 10).toFixed(1)}`).join(" L")} Z" fill="${c}"/>`, P = (x, y, z) => [x - y, x + y - 2 * z], out = [];
    const D = hs.length, W = hs[0].length, H = Math.max(...hs.flat());
    for (let k = 0; k <= D + W - 2; k++) for (let y = 0; y < D; y++) { const x = k - y; if (x < 0 || x >= W) continue;
      for (let z = 0; z < hs[y][x]; z++) out.push(f([P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], "#ffe3ec") + f([P(x, y + 1, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y + 1, z), P(x, y + 1, z)], "#ff9dbd") + f([P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y + 1, z), P(x + 1, y, z)], "#e8638f")); }
    const x0 = -D * 17.3 - 3, y0 = -H * 20 - 3, w = (D + W) * 17.3 + 6, h = (D + W) * 10 + H * 20 + 6;
    return `<svg class="iso-svg" viewBox="${x0.toFixed(1)} ${y0} ${w.toFixed(1)} ${h}" style="max-width:${Math.round(w * 2)}px" role="img" aria-label="疊起來的方塊" stroke="#8a2347" stroke-width="1.4" stroke-linejoin="round">${out.join("")}</svg>`;
  };
  const hundredSvg = (n) => `<svg class="hundred-svg" viewBox="-1 -1 102 102" role="img" aria-label="一百格的圖">${Array.from({ length: 100 }, (_, i) => `<rect x="${(i % 10) * 10}" y="${Math.floor(i / 10) * 10}" width="10" height="10" fill="${i < n ? "#ff7aa8" : "#fff"}" stroke="#c2255c" stroke-width=".7"/>`).join("")}</svg>`;
  const pOpts = (ans, cands) => nOpts(ans, cands.filter((v) => v > 0 && v <= 100)).map((o) => ({ label: `${o.value}%`, value: o.value }));
  const emo = (e) => `<div class="scene-emoji" aria-hidden="true">${e}</div>`;

  // Science reading: same shape as DAILY
  const SCIENCE = {
    1: [["🐙 The Octopus", ["An octopus has eight arms and three hearts.", "Its blood is blue!", "It can change color to hide from danger.", "It has no bones, so it can fit into tiny holes."],
        [["How many hearts does an octopus have?", "Three", "One", "Eight", "three hearts：三顆心臟"], ["Why does an octopus change color?", "To hide", "To sleep", "To eat", "to hide from danger：躲避危險"], ["Why can it fit into tiny holes?", "It has no bones", "It has blue blood", "It has three hearts", "沒有骨頭，所以很軟"], ["What color is its blood?", "Blue", "Red", "Green", "Its blood is blue"]]],
      ["🐝 Busy Bees", ["Honey bees visit flowers to drink sweet nectar.", "They turn the nectar into honey.", "A bee dances to tell its friends where the flowers are.", "All the worker bees are female."],
        [["What do bees make from nectar?", "Honey", "Milk", "Flowers", "turn the nectar into honey"], ["Why does a bee dance?", "To show where flowers are", "To stay warm", "To scare a bear", "告訴朋友花在哪裡"], ["Which is true about worker bees?", "They are all girls", "They are all boys", "They never leave home", "female：雌性的"], ["\"Nectar\" is a ___.", "sweet drink in flowers", "kind of bee", "small dance", "nectar 是花蜜"]]],
      ["🐧 Emperor Penguins", ["Emperor penguins live in Antarctica.", "The father keeps the egg warm on his feet.", "He does not eat for about two months!", "Penguins can't fly, but they swim very well."],
        [["Who keeps the egg warm?", "The father", "The mother", "The baby", "The father keeps the egg warm"], ["Where is the egg?", "On his feet", "In a tree", "Under the snow", "on his feet：放在腳上"], ["What is hard for the father?", "He can't eat for a long time", "He can't stand up", "He can't see the egg", "大約兩個月不能吃東西"], ["What are penguins good at?", "Swimming", "Flying", "Climbing", "swim very well"]]]],
    2: [["💧 The Water Cycle", ["The sun heats the sea, and water goes up into the air.", "High in the sky, it cools and becomes clouds.", "When the drops get heavy, they fall as rain.", "Rivers carry the water back to the sea."],
        [["What heats the sea?", "The sun", "The clouds", "The rivers", "The sun heats the sea"], ["When does rain fall?", "When the drops get heavy", "When rivers are full", "When the sea is cold", "水滴變重就會掉下來"], ["What happens right after water cools in the sky?", "It becomes clouds", "It becomes a river", "It becomes salt", "cools and becomes clouds"], ["Why is it called a \"cycle\"?", "It happens again and again", "It has two wheels", "It happens only once", "cycle：循環，一直重複"]]],
      ["🌋 Volcanoes", ["Deep under the ground, rock is so hot that it melts.", "This melted rock is called magma.", "When it comes out of a volcano, we call it lava.", "Lava cools down and makes new land."],
        [["What is magma?", "Melted rock underground", "Cold rock", "Hot water", "地底下熔化的岩石"], ["When do we call it lava?", "When it comes out", "When it is underground", "When it is a cloud", "跑出火山後叫 lava"], ["What does lava make when it cools?", "New land", "New rain", "New stars", "makes new land"], ["Why does the rock melt?", "It is very hot", "It is very wet", "It is very old", "so hot that it melts"]]],
      ["⛈️ Thunder and Lightning", ["Lightning is a giant spark of electricity.", "It heats the air very fast, and that makes thunder.", "We see lightning first because light is faster than sound.", "In a storm, go inside. Never stand under a tree!"],
        [["What makes thunder?", "Air that is heated very fast", "Two clouds talking", "Heavy rain", "閃電讓空氣一下子變熱"], ["Why do we see lightning before we hear thunder?", "Light is faster than sound", "Thunder is faster", "Our ears are closed", "光比聲音快"], ["What should you do in a storm?", "Go inside", "Stand under a tree", "Fly a kite", "go inside：進到室內"], ["What is lightning?", "Electricity", "Fire from the sun", "Falling ice", "a giant spark of electricity"]]]],
    3: [["🌱 How Plants Eat", ["Plants make their own food in their leaves.", "They need sunlight, water, and air.", "Leaves look green because of something called chlorophyll.", "While making food, plants give out oxygen for us to breathe."],
        [["Where do plants make food?", "In their leaves", "In their roots", "In the soil", "in their leaves：在葉子裡"], ["What do plants NOT need to make food?", "Candy", "Sunlight", "Water", "需要陽光、水和空氣"], ["Why are plants important to us?", "They give out oxygen", "They give out sunlight", "They make rain stop", "oxygen：氧氣"], ["What makes leaves green?", "Chlorophyll", "Oxygen", "Air", "chlorophyll：葉綠素"]]],
      ["❤️ Your Amazing Heart", ["Your heart is a muscle about the size of your fist.", "It pushes blood to every part of your body.", "When you run, your muscles need more oxygen.", "So your heart beats faster."],
        [["How big is your heart?", "Like your fist", "Like your head", "Like your thumb", "about the size of your fist"], ["What does the heart push?", "Blood", "Food", "Bones", "It pushes blood"], ["Why does your heart beat faster when you run?", "Muscles need more oxygen", "You are afraid", "Your fist is bigger", "肌肉需要更多氧氣"], ["What kind of body part is the heart?", "A muscle", "A bone", "A tooth", "Your heart is a muscle"]]],
      ["😴 Why We Sleep", ["Children need about 9 to 12 hours of sleep each night.", "While you sleep, your body grows and fixes itself.", "Your brain saves what you learned that day.", "Bright screens before bed make it harder to fall asleep."],
        [["Which is enough sleep for a child?", "Ten hours", "Five hours", "Seven hours", "9 到 12 小時"], ["What does your brain do while you sleep?", "Saves what you learned", "Stops working", "Forgets everything", "把學到的東西存起來"], ["What should you do before bed?", "Turn off the tablet", "Watch a bright screen", "Play a video game", "亮亮的螢幕會讓人睡不著"], ["Why is sleep good before a test?", "It helps you remember", "It makes the test short", "It makes you hungry", "大腦會存好學過的內容"]]]],
    4: [["🌙 The Moon", ["The Moon does not make its own light. It reflects sunlight.", "It takes about 27 days to go around the Earth.", "There is no air or wind there.", "So footprints left by astronauts can stay for millions of years."],
        [["Why does the Moon shine?", "It reflects sunlight", "It is on fire", "It has lamps", "reflect：反射"], ["Why do the footprints stay so long?", "There is no wind", "The ground is wet", "People clean them", "沒有風，不會被吹掉"], ["What happens in about 27 days?", "The Moon circles the Earth", "The Sun circles the Moon", "The Moon disappears", "繞地球一圈"], ["Could you fly a kite on the Moon?", "No, there is no air", "Yes, it is windy", "Yes, but only at night", "沒有空氣就沒有風"]]],
      ["🪐 Mars, the Red Planet", ["Mars looks red because its soil has a lot of rust.", "It is colder than Earth because it is farther from the Sun.", "A day on Mars is only about 40 minutes longer than ours.", "Robots called rovers are exploring it now."],
        [["Why does Mars look red?", "Its soil has rust", "It is very hot", "It has red trees", "rust：鐵鏽"], ["Why is Mars colder than Earth?", "It is farther from the Sun", "It has more snow", "It is bigger", "離太陽比較遠"], ["About how long is a day on Mars?", "24 hours and 40 minutes", "40 minutes", "40 hours", "比地球多 40 分鐘左右"], ["What is a rover?", "A robot", "A planet", "A kind of soil", "Robots called rovers"]]],
      ["🩹 A Lucky Idea", ["In 1920, Earle Dickson's wife often cut her fingers while cooking.", "He put small pieces of clean cotton on sticky tape for her.", "Now she could cover a cut by herself.", "His company liked the idea and began to sell it."],
        [["What did Earle Dickson invent?", "A sticky bandage", "A kitchen knife", "A cooking pot", "就是 OK 繃"], ["Why did he make it?", "To help his wife", "To win a race", "To clean the kitchen", "太太常常切到手"], ["What was in the middle of the tape?", "Clean cotton", "Glass", "Paper money", "clean cotton：乾淨的棉花"], ["What happened in the end?", "People could buy it", "His wife stopped eating", "The company closed", "公司開始賣"]]]],
  };
  const SCIENCE_Q = Object.fromEntries(Object.entries(SCIENCE).map(([l, docs]) => [l, docs.flatMap(([title, lines, qs]) => qs.map((q) => [title, lines, ...q]))]));
  // Questions. Level 2: [answer they gave, right question, wrong, wrong, Chinese]
  const ASKING = {
    1: [["___ your sister like carrots?", "Does", "Do", "Is", "一個人現在的習慣：Does"], ["___ you see the rainbow yesterday?", "Did", "Do", "Are", "yesterday 是過去：Did"], ["___ they play tennis every Sunday?", "Do", "Does", "Are", "they 用 Do"], ["___ he sleeping now?", "Is", "Does", "Did", "正在睡覺：Is he sleeping"], ["___ you ever been to Japan?", "Have", "Do", "Did", "Have you ever been：去過嗎"], ["___ your parents at home now?", "Are", "Is", "Do", "parents 是兩個人：Are"], ["Where ___ she live?", "does", "do", "is", "she 用 does"], ["What ___ you eat last night?", "did", "do", "were", "last night 是過去：did"], ["What ___ they doing now?", "are", "do", "did", "正在做：are they doing"], ["___ it rain tomorrow?", "Will", "Did", "Was", "tomorrow 是未來：Will"], ["___ you tired last night?", "Were", "Did", "Are", "tired 是形容詞，過去用 Were"], ["How many books ___ Tom have?", "does", "do", "is", "Tom 是一個人：does"], ["___ there any milk in the fridge?", "Is", "Are", "Does", "milk 不能數：Is there"], ["Why ___ the baby cry last night?", "did", "does", "was", "last night：did"]],
    2: [["She goes to school by bus.", "How does she go to school?", "When does she go to school?", "Why does she go to school?", "by bus 是「怎麼去」：How"], ["It takes twenty minutes.", "How long does it take?", "How much is it?", "How old is it?", "花多久：How long"], ["Because he was sick.", "Why did he stay home?", "Where did he stay?", "Who stayed home?", "Because 回答 Why"], ["It's Emma's.", "Whose umbrella is this?", "Who is this?", "Where is the umbrella?", "Emma 的：Whose"], ["I brush my teeth twice a day.", "How often do you brush your teeth?", "How long are your teeth?", "Where do you brush your teeth?", "一天兩次：How often"], ["They are 300 dollars.", "How much are the shoes?", "How many shoes are there?", "What size are the shoes?", "問價錢：How much"], ["He's tall and he has curly hair.", "What does he look like?", "What does he like?", "How is he?", "長什麼樣子：look like"], ["She's a nurse.", "What does she do?", "What is she doing?", "How does she do it?", "問職業：What does she do"], ["I'd like some noodles, please.", "What would you like to eat?", "Do you like noodles?", "What are you eating?", "想吃什麼：would you like"], ["It's about two kilometers away.", "How far is the station?", "How fast is the train?", "How long is the train?", "問距離：How far"], ["The blue one.", "Which cup do you want?", "Whose cup is that?", "Is the cup blue?", "選哪一個：Which"], ["At half past six.", "What time do you have dinner?", "How long is dinner?", "What do you have for dinner?", "問幾點：What time"]],
    3: [["You are hungry, ___?", "aren't you", "are you", "don't you", "前面 are，後面 aren't"], ["She can swim, ___?", "can't she", "can she", "doesn't she", "前面 can，後面 can't"], ["He doesn't like fish, ___?", "does he", "doesn't he", "is he", "前面否定，後面肯定"], ["They live here, ___?", "don't they", "do they", "aren't they", "live 是動作，用 don't"], ["It's a lovely day, ___?", "isn't it", "is it", "doesn't it", "It's = It is，後面 isn't"], ["You didn't tell anyone, ___?", "did you", "didn't you", "do you", "前面 didn't，後面 did"], ["Tom went home, ___?", "didn't he", "did he", "doesn't he", "went 是過去，用 didn't"], ["We aren't late, ___?", "are we", "aren't we", "do we", "前面 aren't，後面 are"], ["Your mom works here, ___?", "doesn't she", "isn't she", "does she", "works 用 doesn't"], ["You have finished, ___?", "haven't you", "have you", "didn't you", "have finished，用 haven't"], ["The movie was great, ___?", "wasn't it", "was it", "didn't it", "前面 was，後面 wasn't"], ["You won't forget, ___?", "will you", "won't you", "do you", "前面 won't，後面 will"]],
    4: [["Do you know where ___?", "the library is", "is the library", "the library", "長問句裡，順序是 the library is"], ["Can you tell me what time ___?", "it is", "is it", "it does", "長問句裡，順序是 it is"], ["I wonder why ___.", "she is crying", "is she crying", "she crying", "I wonder 後面用一般順序"], ["Could you tell me how much ___?", "this costs", "does this cost", "costs this", "後面不用 does：this costs"], ["Do you know who ___?", "that girl is", "is that girl", "that girl", "順序是 that girl is"], ["I don't know where ___.", "he lives", "does he live", "he live", "後面不用 does：he lives"], ["Can you tell me when ___?", "the train leaves", "does the train leave", "the train leave", "順序是 the train leaves"], ["Do you remember what ___?", "she said", "did she say", "she did say it", "後面不用 did：she said"], ["I'm not sure how old ___.", "he is", "is he", "he has", "順序是 he is"], ["Let me ask if ___.", "it is open", "is it open", "does it open", "if 後面用一般順序"], ["Tell me what ___.", "you want", "do you want", "are you want", "後面不用 do：you want"], ["Do you know how ___?", "this works", "does this work", "this work", "後面不用 does：this works"]],
  };

  // Short passages with gaps: [title, text]; a gap is [right|wrong|wrong|Chinese explanation]
  const CLOZE = {
    1: [["🐶 My Puppy", "I have a puppy. [His|Her|Its|後面說 he，所以用 His] name is Max, and he loves balls. Every morning, he [wakes|wake|waking|he 一個，動詞加 s] me up. He is small, [but|because|or|前後相反，用 but] he can run very fast. I [love|loves|loving|I 後面用原形] him so much!"],
      ["🏖️ A Day at the Beach", "Last Sunday, we [went|go|will go|Last Sunday 是過去] to the beach. The sun was hot, [so|but|or|前面是原因，後面是結果] we wore hats. My brother [built|builds|building|過去的事，build 變 built] a big sandcastle. Then a wave came [and|or|because|接著發生，用 and] knocked it down!"],
      ["🍰 Baking with Grandma", "Grandma is teaching [me|I|my|動詞後面用 me] to bake. First, we wash [our|we|us|我們的手：our] hands. Then we mix the eggs [with|at|of|和…混合：mix with] sugar. The cake is in the oven now, and it [smells|smell|smelling|it 一個，動詞加 s] wonderful!"]],
    2: [["🎁 The Secret Gift", "Tomorrow [is|was|were|Tomorrow 是未來，不能用過去式] Dad's birthday. Mia wants to give [him|he|his|動詞後面用 him] a surprise. She has [saved|save|saving|has 後面用過去分詞] money for two months. She will hide the gift [under|between|during|在床底下] the bed tonight."],
      ["🚲 Learning to Ride", "When I was five, I [couldn't|can't|don't|When I was five 是過去] ride a bike. I fell [off|on|in|fall off：從…跌下來] many times. My dad told me [to try|try|tried|tell 人 to 做事] again. After a week, I could ride all by [myself|me|mine|by myself：自己一個人]!"],
      ["🦉 The Owl in the Tree", "There [is|are|have|an owl 是一隻，用 There is] an owl in our tree. It sleeps [during|while|when|後面是名詞 the day，用 during] the day and hunts at night. I have [never|ever|yet|從來沒有：never] seen it fly. Tonight I will stay up [until|by|since|一直到十點：until] ten to watch it."]],
    3: [["🏫 A New Student", "A new girl joined our class today. She looked nervous [because|although|unless|後面是原因] she didn't know anyone. I asked her [if|that|what|問「是不是」用 if] she wanted to sit with me. She smiled and said yes. [By the end|In the end|At end|到…結束前：By the end of] of the day, we were laughing [as if|even|so that|好像：as if] we were old friends."],
      ["🌳 Saving the Old Tree", "The town wanted to cut down a tree [that|who|where|tree 是東西，用 that] was 200 years old. The children were upset, so they [wrote|written|writing|過去式：wrote] letters to the mayor. The mayor was moved [by|from|at|被感動：moved by] their words. In the end, the tree was [saved|save|saving|被救了：was saved]."],
      ["🏃 The Big Race", "Ken had trained for months, [but|so|because|和想的相反] on race day he hurt his foot. [Instead of|Because|Although|沒有回家，而是…] going home, he stayed to cheer for his team. His friends ran [faster|fast|fastest|後面有 than，用比較級] than ever. \"We won because of [you|your|yours|because of 後面用 you]!\" they told him."]],
    4: [["🧭 The Lost Map", "[Although|Despite|So|雖然很暗，還是繼續走] it was getting dark, the twins kept walking. The map, [which|who|what|補充說明東西，用 which] was very old, had a hole in it. \"If we [had|have|will have|想像不是真的：If we had] a light, we could read it,\" said Leo. Just then, the moon came out, [as though|in spite|even|好像：as though] it had heard him."],
      ["🎻 The Quiet Violin", "Nora used to [practice|practiced|practicing|used to 後面用原形] the violin every day. One day she stopped, for she was tired of [making|make|made|of 後面用 V-ing] mistakes. Her teacher said, \"Everyone makes mistakes. [What|That|Which|What matters：重要的是] matters is trying again.\" Nora picked up the violin and [has played|plays|play|since then：從那時到現在] it every day since then."],
      ["🌊 The Message in a Bottle", "The bottle must have [been|be|being|must have been：一定已經…] in the sea for years. Inside was a letter [written|wrote|writing|被寫的信：written] by a boy in Spain. \"[Whoever|Whatever|Whenever|不管是誰：Whoever] finds this, please write back,\" it said. Anna was so excited [that|than|what|so…that：太…以至於] she started writing at once."]],
  };
  const CLOZE_Q = Object.fromEntries(Object.entries(CLOZE).map(([l, docs]) => [l, docs.flatMap(([title, text]) => {
    const parts = text.split(/\[([^\]]+)\]/), gaps = parts.map((x) => x.split("|")), out = [];
    for (let i = 1; i < parts.length; i += 2) { const at = (blank) => gaps.map((g, k) => (k % 2 === 0 ? parts[k] : k === i ? blank : g[0])).join(""); out.push([title, at("___"), ...gaps[i], at(gaps[i][0])]); }
    return out;
  })]));
  const MODIFY = {
    1: [["She sings ___.", "beautifully", "beautiful", "beauty", "形容「怎麼唱」，用 beautifully"], ["He is a ___ driver.", "careful", "carefully", "care", "形容人（driver），用 careful"], ["Please walk ___ on the ice.", "carefully", "careful", "care", "形容「怎麼走」，用 carefully"], ["The turtle moves ___.", "slowly", "slow", "slowness", "形容「怎麼動」，用 slowly"], ["This is an ___ question.", "easy", "easily", "ease", "形容 question，用 easy"], ["He plays the piano very ___.", "well", "good", "goodly", "good 的副詞是 well"], ["The children laughed ___.", "happily", "happy", "happiness", "形容「怎麼笑」，用 happily"], ["Your soup tastes ___.", "good", "well", "goodly", "taste 後面接形容詞 good"], ["The lion roared ___.", "loudly", "loud", "loudness", "形容「怎麼吼」，用 loudly"], ["The baby has a ___ voice.", "soft", "softly", "softness", "形容 voice，用 soft"], ["The bus came late, but we got there ___.", "safely", "saving", "safety", "形容「怎麼到」，用 safely"], ["You look ___ today. Are you okay?", "sad", "sadly", "sadness", "look 後面接形容詞 sad"]],
    2: [["The movie was so ___ that I fell asleep.", "boring", "bored", "bore", "電影「讓人無聊」：boring"], ["I am ___. Let's play a game!", "bored", "boring", "bore", "人「覺得無聊」：bored"], ["We were ___ to hear the good news.", "excited", "exciting", "excite", "人「覺得興奮」：excited"], ["What an ___ game! I couldn't stop watching.", "exciting", "excited", "excite", "比賽「讓人興奮」：exciting"], ["She was ___ by the loud noise.", "frightened", "frightening", "frighten", "人「被嚇到」：frightened"], ["The long walk was ___.", "tiring", "tired", "tire", "走路「讓人累」：tiring"], ["He felt ___ after the long walk.", "tired", "tiring", "tire", "人「覺得累」：tired"], ["It is an ___ book about the sea.", "interesting", "interested", "interest", "書「讓人有興趣」：interesting"], ["Are you ___ in space?", "interested", "interesting", "interest", "人「有興趣」：interested in"], ["The magic show was ___!", "amazing", "amazed", "amaze", "表演「令人驚奇」：amazing"], ["I was ___ when I read the rules. I didn't understand.", "confused", "confusing", "confuse", "人「被搞糊塗」：confused"], ["The test score was ___. I wanted to do better.", "disappointing", "disappointed", "disappoint", "分數「讓人失望」：disappointing"]],
    3: [["This box is ___ heavy for me to carry.", "too", "enough", "such", "太…而不能：too … to"], ["He is tall ___ to reach the shelf.", "enough", "too", "so", "夠高：tall enough"], ["It was ___ a funny story!", "such", "so", "very", "後面有 a + 名詞，用 such"], ["The cake was ___ sweet that I couldn't finish it.", "so", "such", "too", "so … that：太…以至於"], ["We don't have ___ chairs for everyone.", "enough", "too", "much", "足夠的椅子：enough chairs"], ["There are too ___ cars on this road.", "many", "much", "very", "cars 可以數：too many"], ["Don't put too ___ salt in the soup.", "much", "many", "few", "salt 不能數：too much"], ["She is ___ young to drive a car.", "too", "enough", "such", "太小不能開車：too young to"], ["They are ___ kind people!", "such", "so", "enough", "後面有名詞 people，用 such"], ["I only have ___ minutes, so let's hurry.", "a few", "a little", "much", "minutes 可以數：a few"], ["There is ___ milk left. We can share it.", "a little", "a few", "many", "milk 不能數：a little"], ["The water isn't warm ___ to swim in.", "enough", "too", "so", "不夠暖：not warm enough"]],
    4: [["Tina runs ___ than her brother.", "faster", "fastest", "more fast", "than 前面用比較級 faster"], ["Please speak ___. I can't follow you.", "more slowly", "slowlier", "most slow", "slowly 的比較級是 more slowly"], ["He is as ___ as his father now.", "tall", "taller", "tallest", "as … as 中間用原形"], ["Of all the students, Amy sings the ___.", "best", "better", "well", "所有人裡「最好」：the best"], ["The more you read, the ___ you learn.", "more", "most", "much", "the more …, the more …：越…越…"], ["This test is ___ harder than the last one.", "much", "very", "many", "加強比較級用 much"], ["Your drawing is ___ good as mine.", "just as", "just", "more", "一樣好：just as good as"], ["It is getting ___. Let's go inside.", "colder and colder", "cold and colder", "more cold", "越來越冷：colder and colder"], ["My bag isn't as heavy ___ yours.", "as", "than", "like", "not as … as：不像…那麼"], ["She is one of the ___ singers in the world.", "greatest", "greater", "great", "one of the + 最高級"], ["He jumped the ___ of the three boys.", "highest", "higher", "high", "三個人裡最高：the highest"], ["I like apples ___ than pears.", "better", "best", "good", "than 前面用 better"]],
  };
  const circleSvg = (label, whole) => `<svg class="angle-svg" viewBox="0 0 140 140" role="img" aria-label="圓形"><circle cx="70" cy="70" r="62" fill="#e5dbff" stroke="#6741d9" stroke-width="4"/><path d="M${whole ? 8 : 70} 70 H132" stroke="#e8590c" stroke-width="4"/><circle cx="70" cy="70" r="4" fill="#2b3a55"/><text x="${whole ? 70 : 101}" y="60" font-size="17" font-weight="800" text-anchor="middle" fill="#2b3a55">${label}</text></svg>`;
  const piOpts = (ans, cands) => nOpts(ans, cands).map((o) => ({ label: `${o.value / 100}`, value: o.value })); // values are hundredths
  const BALLS = [["粉紅", "🩷"], ["藍", "💙"], ["黃", "💛"], ["綠", "💚"]];

  // Story order. 1: [two sentences, ending, wrong, wrong, Chinese]; 2: [before, after, middle, wrong, wrong, Chinese]; 3: [topic, odd one, three that belong, Chinese]; 4: four sentences in order
  const CHAIN = {
    1: [["Ben planted a seed. He watered it every day.", "Soon a small green plant came up.", "Then he ate the water.", "The seed was a cat.", "澆水以後，種子發芽"], ["It started to rain. Lily opened her bag.", "She took out her umbrella.", "She turned off the rain.", "She put on her sunglasses.", "下雨要拿雨傘"], ["The baby was crying. Mom gave him some milk.", "He stopped crying and smiled.", "He drove to work.", "The milk was crying, too.", "喝了奶就不哭了"], ["Tom forgot to set his alarm. He woke up at nine.", "He was late for school.", "He was the first at school.", "He woke up at six.", "太晚起床，所以遲到"], ["We made a big snowman. Then the sun came out.", "The snowman began to melt.", "The snowman grew taller.", "The snow was hot.", "太陽出來，雪人融化"], ["Anna practiced the song for weeks. At last it was the day of the show.", "She sang it perfectly.", "She had never heard the song.", "She forgot she had a dog.", "練習很久，所以唱得很好"], ["The cat saw a fish on the table. No one was in the kitchen.", "The cat jumped up and ate it.", "The fish ate the cat.", "The cat washed the dishes.", "沒人看到，貓就偷吃了"], ["Dad's car had no gas. He looked for a gas station.", "He filled up the car and drove home.", "He put milk in the car.", "The car swam home.", "找到加油站，加滿油回家"], ["Mia lost her tooth. She put it under her pillow.", "In the morning, she found a coin there.", "In the morning, it was still last night.", "The pillow lost its teeth.", "牙仙子的故事"], ["The power went out. The room was dark.", "We lit some candles.", "We watched TV.", "We turned on the lights.", "停電了，只能點蠟燭"], ["Sam dropped his ice cream. He looked very sad.", "His sister shared hers with him.", "The ice cream was very sad.", "He dropped the floor.", "姐姐分他吃"], ["The bus was full. There were no empty seats.", "We had to stand.", "We sat down in the back.", "We slept in a bed.", "沒位子，只好站著"]],
    2: [["Emma wanted to make lemonade.", "Then she added sugar and cold water.", "First, she squeezed some lemons.", "Finally, she drank it all.", "She went to bed.", "先擠檸檬，再加糖和水"], ["Jack's shoes were too small.", "The new ones fit perfectly.", "So his dad took him to a shoe shop.", "So he wore them every day.", "His feet got smaller.", "去鞋店買新的"], ["We heard a strange noise in the garden.", "It was only a hedgehog looking for food.", "We went out with a flashlight to look.", "We heard nothing at all.", "The garden was sold.", "拿手電筒去看"], ["The library book was missing.", "It was under the sofa all along!", "I looked for it everywhere.", "I gave it back last week.", "I read it on the bus today.", "到處找"], ["Nina was afraid of the water.", "By August, she could swim across the pool.", "All summer, she took swimming lessons.", "She never went to the pool.", "She sold her swimsuit.", "上了一個夏天的課"], ["The class wanted to help the homeless dogs.", "They gave all the money to the dog shelter.", "They sold cookies at school.", "They forgot about the dogs.", "They ate all the cookies themselves.", "賣餅乾賺錢"], ["A bird hit our window and fell.", "An hour later, it flew away.", "We put it in a box to rest.", "We closed our eyes.", "The window flew away.", "讓牠在盒子裡休息"], ["Leo's kite got stuck in a tree.", "\"Thank you!\" said Leo, holding his kite again.", "A tall man reached up and got it down.", "The tree ran away.", "Leo bought a goldfish.", "高個子的人幫忙拿下來"], ["Grandpa could not find his glasses.", "\"They're on your head!\" she laughed.", "He asked Grandma to help him look.", "He bought a new hat.", "He read the newspaper easily.", "請奶奶幫忙找"], ["The two friends had a fight.", "Now they are best friends again.", "The next day, they both said sorry.", "They never spoke again.", "They fought every day after that.", "互相道歉"], ["Our team was losing by one goal.", "The game ended two to one, and we won!", "In the last minutes, Amy scored twice.", "The other team scored again.", "We all went home early.", "Amy 進了兩球"], ["I wrote a letter to my pen pal in Canada.", "I read her answer again and again.", "Three weeks later, a letter came for me.", "I forgot to write the letter.", "I threw away my pen.", "收到回信"]],
    3: [["🐘 Elephants", "Pizza comes from Italy.", "Elephants live in family groups.", "They use their trunks to drink.", "A baby elephant is called a calf.", "其他三句都在說大象"], ["🦷 Brushing Your Teeth", "My bike is blue.", "Brush for two minutes.", "Don't forget the back teeth.", "Change your toothbrush every three months.", "其他三句都在說刷牙"], ["🌧️ A Rainy Day", "Camels live in the desert.", "Rain hit the windows all morning.", "We stayed inside and played cards.", "Later, we jumped in the puddles.", "其他三句都在說下雨天"], ["🎂 Dad's Birthday", "The bus stops at eight o'clock.", "We baked a cake for Dad.", "He blew out all the candles.", "He loved the scarf we gave him.", "其他三句都在說爸爸生日"], ["🍎 Eating Well", "I lost my red pencil.", "Fruit and vegetables keep you healthy.", "Drink water, not soda.", "Don't eat too much candy.", "其他三句都在說健康飲食"], ["🏕️ Our Camping Trip", "Our classroom has 25 desks.", "We put up the tent by the lake.", "At night, we told ghost stories.", "We cooked fish over a fire.", "其他三句都在說露營"], ["🐢 Sea Turtles", "Kittens love to play with string.", "Sea turtles lay their eggs on beaches.", "The babies run to the sea at night.", "Some live for more than 50 years.", "其他三句都在說海龜"], ["🚀 Astronauts", "The bakery opens at six.", "Astronauts float inside the space station.", "They sleep in bags tied to the wall.", "They exercise every day to stay strong.", "其他三句都在說太空人"], ["🎹 My Piano Lesson", "Sharks have many rows of teeth.", "My teacher comes on Fridays.", "I am learning a new song.", "My fingers get tired sometimes.", "其他三句都在說鋼琴課"], ["♻️ Saving the Earth", "My uncle is very tall.", "Turn off lights you don't need.", "Bring your own bag when you shop.", "Recycle paper and bottles.", "其他三句都在說愛地球"], ["🌻 Growing Sunflowers", "The movie starts at seven.", "Plant the seeds in spring.", "They need lots of sun.", "Some grow taller than a man.", "其他三句都在說種向日葵"], ["🚒 Firefighters", "Butterflies drink from flowers.", "Firefighters wear heavy coats.", "They climb long ladders.", "They hurry when the bell rings.", "其他三句都在說消防員"]],
    4: [["One morning, Rosa found an egg in the grass.", "She put it in a warm box.", "After three weeks in the box, the egg cracked.", "A yellow chick looked out at her."], ["Max woke up feeling hot.", "Mom called the doctor.", "The doctor gave him some medicine.", "Two days later, he was well again."], ["First, fill a pot with water.", "Next, heat it until it boils.", "Then put the noodles in.", "Finally, take them out and eat."], ["We bought tickets at the station.", "Then we got on the train.", "Two hours later, we got off at the beach.", "We swam there until sunset."], ["Kim wanted a new bike.", "She washed cars to make money.", "By summer, she had enough.", "She rode her new bike home from the shop."], ["A crow was very thirsty and found a jar.", "The water in it was too low to reach.", "So the crow dropped stones into the jar.", "The water rose, and the crow drank it."], ["Tim built a paper boat.", "He put it in the river.", "The boat floated far away.", "A girl down the river picked it up and smiled."], ["It snowed all night.", "In the morning, school was closed.", "We ran outside to build a snowman.", "Afterwards, we warmed up with hot chocolate."], ["Ella wrote a story about a dragon.", "She sent it to a magazine.", "A month later, the magazine wrote back.", "\"We will print your story!\" the letter said."], ["The lion caught a little mouse.", "\"Let me go, and I will help you one day,\" the mouse said, so he did.", "Later, the lion was trapped in a net.", "The mouse came and cut the net with her teeth."], ["We found our seats in the theater.", "The lights went down and the curtain opened.", "The actors told their story.", "At the end, everyone stood up and clapped."]],
  };
  const VERBS = {
    1: [["I want ___ a doctor.", "to be", "being", "be", "want 後面用 to"], ["She enjoys ___ in the rain.", "dancing", "to dance", "dance", "enjoy 後面用 V-ing"], ["We hope ___ you soon.", "to see", "seeing", "see", "hope 後面用 to"], ["He finished ___ his homework.", "doing", "to do", "do", "finish 後面用 V-ing"], ["They decided ___ home.", "to go", "going", "go", "decide 後面用 to"], ["Please keep ___. You're almost there!", "walking", "to walk", "walk", "keep 後面用 V-ing"], ["I need ___ some water.", "to drink", "drinking", "drinks", "need 後面用 to"], ["Do you mind ___ the window?", "opening", "to open", "open", "mind 後面用 V-ing"], ["He promised ___ me.", "to help", "helping", "help", "promise 後面用 to"], ["She practices ___ every day.", "singing", "to sing", "sing", "practice 後面用 V-ing"], ["We plan ___ a party.", "to have", "having", "have", "plan 後面用 to"], ["My dad gave up ___ soda.", "drinking", "to drink", "drink", "give up 後面用 V-ing"]],
    2: [["The sad movie made me ___.", "cry", "to cry", "crying", "make 人 + 原形"], ["Mom let us ___ up late.", "stay", "to stay", "staying", "let 人 + 原形"], ["My teacher told me ___ quiet.", "to be", "be", "being", "tell 人 + to"], ["I saw a bird ___ over the lake.", "flying", "to fly", "flew", "see 人事物 + V-ing"], ["She asked him ___ the door.", "to close", "closing", "closed", "ask 人 + to"], ["Can you hear someone ___?", "singing", "to sing", "sang", "hear 人 + V-ing"], ["Dad had me ___ the dishes.", "wash", "to wash", "washed", "have 人 + 原形"], ["I want you ___ happy.", "to be", "be", "being", "want 人 + to"], ["The coach taught us ___ the ball.", "to throw", "throw", "threw", "teach 人 + to"], ["Don't make the baby ___!", "laugh", "to laugh", "laughing", "make 人 + 原形"], ["Let me ___ that for you.", "carry", "to carry", "carrying", "let 人 + 原形"], ["Mom warned us not ___ the stove.", "to touch", "touching", "touch", "warn 人 not to"]],
    3: [["Thank you for ___ me.", "helping", "help", "to help", "for 後面用 V-ing"], ["She is good at ___ cakes.", "making", "make", "to make", "at 後面用 V-ing"], ["___ is good for your health.", "Swimming", "Swim", "Swims", "動詞當主角，用 V-ing"], ["It is fun ___ in the snow.", "to play", "plays", "played", "It is … to …"], ["Wash your hands before ___ lunch.", "eating", "eat", "to eat", "before 後面用 V-ing"], ["I'm looking forward to ___ you.", "seeing", "see", "saw", "look forward to 後面用 V-ing"], ["He left without ___ goodbye.", "saying", "say", "to say", "without 後面用 V-ing"], ["How about ___ a movie tonight?", "watching", "watch", "to watch", "How about 後面用 V-ing"], ["I went to the store ___ some eggs.", "to buy", "buying", "bought", "為了買：to buy"], ["___ early every day is hard for me.", "Getting up", "Get up", "Gets up", "動詞當主角，用 V-ing"], ["It takes an hour ___ there by bus.", "to get", "getting", "gets", "It takes … to …"], ["She is tired of ___ the same food.", "eating", "eat", "to eat", "of 後面用 V-ing"]],
    4: [["I'm full. I had to stop ___.", "eating", "to eat", "eat", "stop V-ing：停止做這件事"], ["We were tired, so we stopped ___ a rest.", "to have", "having", "have", "stop to：停下來去做"], ["Don't forget ___ the door when you leave.", "to lock", "locking", "lock", "forget to：忘了要去做"], ["I remember ___ him last year at the zoo.", "meeting", "to meet", "meet", "remember V-ing：記得做過"], ["Remember ___ your lunch tomorrow!", "to bring", "bringing", "brought", "remember to：記得要去做"], ["I'll never forget ___ my first whale last summer.", "seeing", "to see", "see", "forget V-ing：忘記做過的事"], ["When I was little, I used to ___ dolls.", "collect", "collecting", "collected", "used to + 原形：以前常常"], ["Now I am used to ___ up early.", "getting", "get", "got", "be used to + V-ing：習慣了"], ["You had better ___ a coat. It's cold!", "wear", "to wear", "wearing", "had better + 原形"], ["I would rather ___ at home than go out.", "stay", "to stay", "staying", "would rather + 原形"], ["I'm sorry. I didn't mean ___ your feelings.", "to hurt", "hurting", "hurt", "mean to：故意要"], ["We spent two hours ___ the puzzle.", "doing", "to do", "do", "spend 時間 + V-ing"]],
  };
  const neg = (v) => (v < 0 ? `−${-v}` : `${v}`), par = (v) => (v < 0 ? `(−${-v})` : `${v}`);
  const zOpts = (ans, cands, u = "") => { const set = new Set([ans]); for (const v of shuffle(cands)) if (set.size < 4) set.add(v); for (let d = 1; set.size < 4; d++) set.add(ans + d); return shuffle([...set]).map((v) => ({ label: `${neg(v)}${u}`, value: v })); };
  const lineSvg = (at) => { // number line from -10 to 10, only -10, -5, 0, 5, 10 are written
    const X = (v) => 170 + v * 15;
    return `<svg class="line-svg" viewBox="0 0 340 92" role="img" aria-label="數線"><path d="M8 56 H332" stroke="#2b3a55" stroke-width="3"/>${Array.from({ length: 21 }, (_, i) => i - 10).map((v) => `<path d="M${X(v)} ${v % 5 ? 50 : 45} V${v % 5 ? 62 : 67}" stroke="#2b3a55" stroke-width="2"/>${v % 5 ? "" : `<text x="${X(v)}" y="86" font-size="16" font-weight="800" text-anchor="middle" fill="#2b3a55">${neg(v)}</text>`}`).join("")}<path d="M${X(at)} 42 l-9 -16 h18 Z" fill="#e8590c"/><path d="M${X(at)} 28 V6" stroke="#e8590c" stroke-width="5"/></svg>`;
  };

  // Prepositions. 1: time; 2: place and movement; 3: since, for, until, by; 4: with, by, despite ...
  const PREP = {
    1: [["My birthday is ___ May.", "in", "on", "at", "月份前面用 in"], ["The party is ___ Saturday.", "on", "in", "at", "星期幾前面用 on"], ["I get up ___ seven o'clock.", "at", "on", "in", "幾點鐘前面用 at"], ["We have art class ___ Monday morning.", "on", "in", "at", "有說星期幾的早上，用 on"], ["It often snows here ___ winter.", "in", "on", "at", "季節前面用 in"], ["Owls hunt ___ night.", "at", "on", "in", "at night：在晚上"], ["She was born ___ 2018.", "in", "on", "at", "年份前面用 in"], ["School starts ___ September 1st.", "on", "in", "at", "幾月幾日前面用 on"], ["I do my homework ___ the afternoon.", "in", "on", "at", "in the afternoon：在下午"], ["We eat lunch ___ noon.", "at", "on", "in", "at noon：在中午"], ["We open our presents ___ Christmas Day.", "on", "in", "at", "有 Day 的節日用 on"], ["Hurry! The bus will leave ___ ten minutes.", "in", "on", "at", "in ten minutes：再過十分鐘"]],
    2: [["The train went ___ the dark tunnel.", "through", "between", "above", "through：從裡面穿過"], ["He swam ___ the river to the other side.", "across", "between", "into", "across：橫越到另一邊"], ["The little house stands ___ two tall trees.", "between", "into", "through", "between：在兩個中間"], ["The cat jumped ___ the box and fell asleep in it.", "into", "out of", "off", "into：進到裡面"], ["The bridge goes ___ the river, and boats sail below it.", "over", "under", "into", "over：在上面跨過"], ["She opened her bag and took a book ___ it.", "out of", "into", "onto", "out of：從裡面出來"], ["We walked ___ the beach, looking for shells.", "along", "between", "into", "along：沿著"], ["The plane flew ___ the clouds, so we saw only white below us.", "above", "below", "under", "above：在上方"], ["The moon moves ___ the Earth.", "around", "into", "between", "around：繞著"], ["He fell ___ his bike and hurt his knee.", "off", "up", "in", "fall off：從上面摔下來"], ["Our teacher stands ___ us, so we can all see her face.", "in front of", "behind", "under", "in front of：在前面"], ["The mouse ran ___ the sofa to hide from the cat.", "under", "above", "among", "under：在下面"]],
    3: [["I have lived here ___ three years.", "for", "since", "at", "for + 多久"], ["She has been sick ___ Monday.", "since", "for", "in", "since + 從什麼時候開始"], ["Please wait here ___ I come back.", "until", "by", "during", "until：一直到"], ["You must finish it ___ Friday. Don't be late!", "by", "until", "since", "by：最晚在這之前"], ["I fell asleep ___ the movie.", "during", "while", "since", "during + 名詞：在…期間"], ["The shop is open ___ nine to six.", "from", "since", "by", "from … to …：從…到…"], ["We stayed up ___ midnight.", "until", "by", "since", "until：一直到"], ["I have known her ___ we were five.", "since", "for", "during", "since：從那時候到現在"], ["He slept ___ ten hours last night.", "for", "since", "by", "for + 多久"], ["Someone called ___ you were in the shower.", "while", "during", "by", "while + 句子：當…的時候"], ["The baby cried ___ the flight.", "during", "while", "at", "during + 名詞：在…期間"], ["It has rained ___ last night.", "since", "for", "until", "since：從昨晚到現在"]],
    4: [["This table is made ___ wood.", "of", "by", "at", "be made of：用…材料做的"], ["We went to Tainan ___ train.", "by", "on", "with", "by + 交通工具"], ["She cut the cake ___ a knife.", "with", "by", "of", "with + 工具"], ["The picture was painted ___ my sister.", "by", "at", "from", "by + 誰做的"], ["The game was cancelled ___ the rain.", "because of", "because", "so", "because of + 名詞"], ["I like all fruit ___ bananas. I hate them!", "except", "including", "because of", "except：除了…以外"], ["He drank his tea ___ sugar, so it wasn't sweet.", "without", "with", "from", "without：沒有加"], ["I'll have juice ___ milk. I can't drink milk.", "instead of", "because of", "full of", "instead of：代替"], ["The girl ___ long hair is my cousin.", "with", "has", "by", "with：有著…的"], ["The man ___ the black hat is my teacher.", "in", "at", "of", "in + 穿戴的東西"], ["___ the cold, we still went swimming.", "Despite", "Because of", "Although", "despite + 名詞：儘管"], ["What is this tool used ___?", "for", "of", "at", "be used for：用來做…"]],
  };
  // Longer stories: [text, detail, reason, best title, inference], each question [question, answer, wrong, wrong, Chinese]
  const NOVEL = [
    ["Lena found a small key in her grandmother's garden. It was old and covered with mud. She tried it on every door in the house, but it fit none of them. That evening, Grandma picked up her jewelry box and sighed. \"I haven't been able to lock this for forty years,\" she said. Lena smiled and held out the key.",
      ["Where did Lena find the key?", "In the garden", "In a jewelry box", "Behind a door", "在花園裡找到鑰匙"], ["Why did Lena try the key on every door?", "She wanted to know what it opened.", "She was locked out of the house.", "Grandma told her to do it.", "她想知道鑰匙是開什麼的"], ["The Key in the Garden", "How to Paint a Door", "Grandma's New House", "整篇都在說花園裡的鑰匙"], ["What will probably happen next?", "The key will fit the jewelry box.", "Lena will throw the key away.", "Grandma will buy a new house.", "鑰匙應該就是珠寶盒的"]],
    ["Owen was the slowest runner in his class. Every morning before school, he ran around the park with his dog, Pepper. At first, he had to stop after five minutes. By spring, he could run for half an hour. On Sports Day, he came third. He had never felt so proud, and Pepper barked louder than anyone.",
      ["How long could Owen run by spring?", "Half an hour", "Five minutes", "Three hours", "春天時能跑半小時"], ["Why did Owen get better at running?", "He practiced every morning.", "He got new shoes.", "His dog pulled him.", "因為他每天早上練習"], ["Owen Keeps Running", "The Dog Who Got Lost", "A Rainy Sports Day", "整篇都在說 Owen 練跑步"], ["What can we learn from Owen?", "Keep trying, and you will improve.", "Only the winner should be happy.", "It is too late to start.", "一直努力就會進步"]],
    ["A small island had no bridge. Each day, Mr. Bell took the children to school in his yellow boat. One winter morning, the fog was so thick that he could not see the land. The children began to sing. Their teacher on the shore heard them and rang the school bell. Mr. Bell followed the sound and brought everyone safely to land.",
      ["How did the children get to school?", "By boat", "By bus", "Over a bridge", "每天坐船上學"], ["Why couldn't Mr. Bell see the land?", "The fog was too thick.", "It was the middle of the night.", "He had lost his glasses.", "因為霧太濃了"], ["Lost in the Fog", "The New Bridge", "Summer on the Island", "整篇都在說霧裡迷路"], ["Why did the teacher ring the bell?", "To show the boat where to go", "To stop the children from singing", "To tell them lunch was ready", "用鐘聲告訴船往哪裡走"]],
    ["Bees do a special dance. When a bee finds flowers full of food, she flies home and dances for her sisters. The way she moves tells them which direction to fly. If she dances for a long time, the flowers are far away. The other bees feel the dance in the dark hive. Then they fly out and find the flowers.",
      ["What does a long dance mean?", "The flowers are far away.", "The flowers are red.", "The bee is tired.", "跳得久，代表花很遠"], ["Why does the bee dance?", "To tell the others where food is", "To keep warm in winter", "To scare other animals", "告訴大家食物在哪裡"], ["The Bees' Secret Message", "How to Bake a Honey Cake", "Why Flowers Smell Good", "整篇都在說蜜蜂怎麼傳消息"], ["What would happen if bees didn't dance?", "They would find food more slowly.", "The flowers would fly away.", "The hive would be full of light.", "沒有跳舞，找食物會比較慢"]],
    ["Ruby's best friend, Mei, was moving to another city. On the last day, Ruby gave Mei a notebook. The first page was full of Ruby's writing. \"Write on the next page and mail it back to me,\" she said. The notebook traveled between the two cities for years, until every page was full.",
      ["What did Ruby give Mei?", "A notebook", "A train ticket", "A photo", "送她一本筆記本"], ["Why did the two girls have to say goodbye?", "Mei was moving away.", "Mei was angry with Ruby.", "Ruby was sick.", "因為 Mei 要搬家了"], ["The Traveling Notebook", "The Lost Letter", "A Trip to the Sea", "整篇都在說寄來寄去的筆記本"], ["How do we know they stayed friends?", "They kept writing for years.", "They lived in the same house.", "They never used the notebook.", "她們寫了好幾年"]],
    ["Long ago, a king asked, \"Who can fill my great hall with something that costs only one coin?\" One man bought straw, but it covered only the floor. Another man bought feathers, but they filled only one corner. Then a girl bought a candle. She lit it, and its light reached every part of the hall.",
      ["What did the girl buy?", "A candle", "Some straw", "Some feathers", "女孩買了蠟燭"], ["Why did the straw fail?", "There wasn't enough of it.", "It cost too much.", "It caught fire.", "稻草只夠鋪滿地板"], ["A Hall Full of Light", "The King Who Lost His Gold", "A Cold Night on the Farm", "最後用光裝滿了大廳"], ["Which word best describes the girl?", "Clever", "Lazy", "Rude", "她想到好方法，很聰明"]],
    ["Emperor penguins live in Antarctica, the coldest place on Earth. After the mother lays one egg, she goes to sea to find food. The father keeps the egg warm on his feet for about two months. He eats nothing during that time. The fathers stand close together and take turns in the warm middle.",
      ["Where does the father keep the egg?", "On his feet", "In the snow", "Under a rock", "放在腳上保暖"], ["Why do the fathers stand close together?", "To stay warm", "To catch fish", "To learn to fly", "靠在一起才不會冷"], ["Penguin Dads at Work", "How Birds Learn to Fly", "Fishing in Warm Seas", "整篇都在說企鵝爸爸顧蛋"], ["How does the father feel when the mother returns?", "Very hungry", "Very full", "Very hot", "兩個月沒吃東西，一定很餓"]],
    ["Theo got up early to make a lemon cake for the baking contest. In his hurry, he used salt instead of sugar. The judges took one bite and reached for their water. Theo's face turned red. Then he laughed and wrote a new name for his cake: \"Ocean Cake.\" Everyone laughed too, and he won the prize for the funniest cake.",
      ["What did Theo put in by mistake?", "Salt", "Sugar", "Water", "他把鹽當成糖"], ["Why did the judges reach for their water?", "The cake was too salty.", "The cake was on fire.", "They wanted to wash their hands.", "因為蛋糕太鹹了"], ["The Salty Lemon Cake", "A Swim in the Ocean", "The Sweetest Cake Ever", "整篇都在說鹹鹹的蛋糕"], ["What is Theo like?", "He can laugh at his mistakes.", "He gets angry easily.", "He never tries new things.", "做錯了也能笑一笑"]],
    ["Our town library was going to close because few people used it. Zoe and her friends made a plan. Every Saturday, they dressed up as characters from books and read stories to younger children. Ten children came the first week. A month later, there were no empty seats. The mayor came to see, and the library stayed open.",
      ["When did Zoe and her friends read stories?", "Every Saturday", "Every night", "Once a year", "每個星期六"], ["Why was the library going to close?", "Few people used it.", "The roof was broken.", "It had no books.", "因為很少人去"], ["How Zoe Saved the Library", "The Mayor's Birthday", "A Quiet, Empty Room", "整篇都在說 Zoe 救圖書館"], ["Why did the library stay open in the end?", "Many people were using it again.", "The mayor bought all the books.", "Zoe paid for a new building.", "又有很多人來了"]],
    ["The Moon has no air and no wind. When astronauts walked there more than fifty years ago, they left footprints in the dust. Those footprints are still there today. The Moon also has weaker gravity than Earth, so everything feels lighter. If you weigh 30 kilograms here, you would feel like only 5 there!",
      ["What did the astronauts leave in the dust?", "Footprints", "Flowers", "Their shoes", "留下了腳印"], ["Why does everything feel lighter there?", "The gravity is weaker.", "The wind lifts it up.", "The dust is soft.", "月球的重力比較小"], ["What Is the Moon Like?", "How to Fly a Plane", "A Windy Day on the Moon", "整篇都在介紹月球"], ["Why are the footprints still there?", "No wind can blow them away.", "People make new ones every year.", "They were painted on rocks.", "沒有風，腳印不會被吹走"]],
    ["Every night, something ate the carrots in Mr. Reed's garden. He blamed the rabbits next door and built a high fence. The next morning, more carrots were gone! So he hid behind a tree and waited. At midnight, his kitchen door opened. Out came his own dog, Biscuit, who pulled up a carrot and ate it happily.",
      ["Who ate the carrots?", "Mr. Reed's dog", "The rabbits", "Mr. Reed", "是他自己的狗吃的"], ["Why did Mr. Reed build a fence?", "To keep the rabbits out", "To keep the wind out", "To keep his dog warm", "想擋住隔壁的兔子"], ["The Midnight Carrot Thief", "The Rabbits' New Home", "How to Build a House", "整篇都在找偷蘿蔔的小偷"], ["Why didn't the fence help?", "The thief was already inside.", "The fence was too low.", "The rabbits flew over it.", "小偷本來就住在裡面"]],
    ["Ina was chosen to sing alone at the school concert. When she walked onto the stage, her knees shook, and she forgot the first line. The room was silent. Then, from the back row, her little brother softly began the song. Ina took a deep breath and joined in. By the last line, the whole room was singing with her.",
      ["Who began the song?", "Ina's little brother", "Ina's teacher", "Ina's mother", "弟弟先開始唱"], ["Why didn't Ina start singing at first?", "She forgot the words.", "She lost her voice.", "The music was too loud.", "她忘記第一句歌詞"], ["Help from the Back Row", "The Broken Piano", "Ina Stays Home", "後排的弟弟幫了她"], ["How did Ina feel when she walked onto the stage?", "Nervous", "Bored", "Angry", "膝蓋發抖，很緊張"]],
  ];
  const xy = (x, y) => `(${neg(x)}, ${neg(y)})`;
  const xyOpts = (x, y, l) => { const s = [[x, y]]; for (const [a, b] of [...shuffle(l), [x + 1, y], [x, y + 1], [x + 1, y + 1], [x - 1, y]]) if (s.length < 4 && s.every(([p, q]) => p !== a || q !== b)) s.push([a, b]); return shuffle(s).map(([a, b]) => ({ label: xy(a, b), value: xy(a, b), cls: "word" })); };
  const mapSvg = (pts, lo = 0, hi = 6) => { // coordinate map; pts: [x, y, emoji]
    const u = 264 / (hi - lo), X = (v) => 26 + (v - lo) * u, Y = (v) => 278 - (v - lo) * u, ns = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i), t = (x, y, v) => `<text x="${x}" y="${y}" font-size="15" font-weight="800" text-anchor="middle" fill="#2b3a55">${neg(v)}</text>`;
    return `<svg class="map-svg" viewBox="0 0 304 304" role="img" aria-label="座標地圖"><rect x="26" y="14" width="264" height="264" fill="#f1fbf4"/>${ns.map((v) => `<path d="M${X(v)} 14 V278 M26 ${Y(v)} H290" stroke="#b7d9c4" stroke-width="1.5"/>`).join("")}<path d="M${X(0)} 14 V278 M26 ${Y(0)} H290" stroke="#2b3a55" stroke-width="3"/>${ns.map((v) => (lo < 0 && v % 2 ? "" : v === 0 ? t(X(0) - 11, Y(0) + 18, 0) : t(X(v), Y(0) + 18, v) + t(X(0) - 13, Y(v) + 5, v))).join("")}${pts.map(([x, y, e]) => `<text x="${X(x)}" y="${Y(y) + 9}" font-size="26" text-anchor="middle">${e}</text>`).join("")}</svg>`;
  };

  // Easy games for kindergarten to grade 2
  const CVC = [["cat", "🐱", "貓"], ["dog", "🐶", "狗"], ["pig", "🐷", "豬"], ["sun", "☀️", "太陽"], ["bus", "🚌", "公車"], ["bed", "🛏️", "床"], ["cup", "☕", "杯子"], ["hat", "🎩", "帽子"], ["pen", "🖊️", "筆"], ["box", "📦", "箱子"], ["fox", "🦊", "狐狸"], ["bug", "🐛", "蟲"], ["leg", "🦵", "腿"], ["map", "🗺️", "地圖"], ["bag", "👜", "包包"], ["web", "🕸️", "蜘蛛網"], ["hen", "🐔", "母雞"], ["nut", "🥜", "堅果"]];
  const DIGRAPH = [["ship", "sh", "🚢", "大船"], ["fish", "sh", "🐟", "魚"], ["shoe", "sh", "👟", "鞋子"], ["sheep", "sh", "🐑", "綿羊"], ["chair", "ch", "🪑", "椅子"], ["cheese", "ch", "🧀", "起司"], ["chick", "ch", "🐤", "小雞"], ["cherry", "ch", "🍒", "櫻桃"], ["three", "th", "3️⃣", "三"], ["tooth", "th", "🦷", "牙齒"], ["bath", "th", "🛁", "泡澡"], ["whale", "wh", "🐳", "鯨魚"]];
  const SIMON = [["Clap your hands.", "👏", "拍拍手"], ["Wave your hand.", "👋", "揮揮手"], ["Close your eyes.", "😌", "閉上眼睛"], ["Be quiet.", "🤫", "安靜"], ["Run fast.", "🏃", "快快跑"], ["Go to sleep.", "😴", "去睡覺"], ["Read a book.", "📖", "看書"], ["Eat an apple.", "🍎", "吃蘋果"], ["Brush your teeth.", "🪥", "刷牙"], ["Ride a bike.", "🚲", "騎腳踏車"], ["Wash your hands.", "🧼", "洗手"], ["Sing a song.", "🎤", "唱歌"]];
  const MYBODY = [["I see with my ___.", "eyes", "ears", "feet", "用眼睛看", "👀"], ["I hear with my ___.", "ears", "nose", "legs", "用耳朵聽", "🎵"], ["I smell with my ___.", "nose", "eyes", "hands", "用鼻子聞", "🌹"], ["I eat with my ___.", "mouth", "ears", "legs", "用嘴巴吃", "🍕"], ["I kick a ball with my ___.", "foot", "nose", "ear", "用腳踢球", "⚽"], ["I write with my ___.", "hand", "foot", "ear", "用手寫字", "✏️"], ["I have ten ___.", "fingers", "noses", "heads", "有十根手指", "🖐️"], ["I wear a hat on my ___.", "head", "foot", "arm", "帽子戴在頭上", "🎩"], ["I wear shoes on my ___.", "feet", "hands", "ears", "鞋子穿在腳上", "👟"], ["I brush my ___ every day.", "teeth", "eyes", "legs", "每天刷牙", "🪥"], ["I wear glasses on my ___.", "face", "foot", "arm", "眼鏡戴在臉上", "👓"], ["I walk with my ___.", "legs", "ears", "eyes", "用腿走路", "🚶"]];
  const SEE = [["cat", "🐱"], ["dog", "🐶"], ["pig", "🐷"], ["cow", "🐮"], ["duck", "🦆"], ["bird", "🐦"], ["lion", "🦁"], ["rabbit", "🐰"], ["apple", "🍎"], ["banana", "🍌"], ["car", "🚗"], ["star", "⭐"]];
  // Riddles: [text, answer picture, wrong pictures, Chinese] and [text, answer word, wrong, wrong, picture, Chinese]
  // A duck is a bird and a lion is a big cat, so these never stand in for each other
  const SEE_ZH = { cat: "貓", dog: "狗", pig: "豬", cow: "牛", duck: "鴨子", bird: "小鳥", lion: "獅子", rabbit: "兔子", apple: "蘋果", banana: "香蕉", car: "汽車", star: "星星" };
  const seeKin = (x, y) => ["duck bird", "bird duck", "lion cat", "cat lion"].includes(`${x[0]} ${y[0]}`);
  const RIDDLE = [["It is big. It has a long nose.", "🐘", ["🐱", "🐟", "🐰"], "大象的鼻子很長"], ["It has long ears. It can jump.", "🐰", ["🐟", "🐘", "🐷"], "兔子耳朵長，會跳"], ["It is long and yellow. Monkeys like it.", "🍌", ["🍎", "🍇", "🍓"], "香蕉長長黃黃的"], ["It lives in the water. It can swim.", "🐟", ["🐱", "🐰", "🦁"], "魚住在水裡"], ["It is a very big cat. It says, \"Roar!\"", "🦁", ["🐱", "🐷", "🐰"], "獅子會吼"], ["It says, \"Quack!\" It can swim.", "🦆", ["🐶", "🐮", "🐱"], "鴨子呱呱叫"], ["It says, \"Moo!\" It gives us milk.", "🐮", ["🦆", "🐶", "🐱"], "牛會給我們牛奶"], ["It is green outside. It is red inside.", "🍉", ["🍌", "🍇", "🍋"], "西瓜外綠內紅"], ["It is very long. It has no legs.", "🐍", ["🐶", "🐮", "🐤"], "蛇沒有腳"], ["It is small. It makes honey.", "🐝", ["🐘", "🐟", "🐷"], "蜜蜂會做蜂蜜"], ["It is green. It can jump and swim.", "🐸", ["🐷", "🐤", "🐘"], "青蛙是綠色的"], ["It is yellow. It is hot. It is in the sky.", "☀️", ["🌙", "🌧️", "❄️"], "太陽黃黃熱熱的"]];
  const RIDDLE2 = [["You sleep in it at night.", "bed", "cup", "car", "🌙", "晚上睡在床上"], ["You use it in the rain.", "umbrella", "spoon", "ball", "🌧️", "下雨要用雨傘"], ["It tells you the time.", "clock", "chair", "apple", "⏳", "時鐘告訴你時間"], ["You write with it.", "pencil", "banana", "shoe", "✍️", "用鉛筆寫字"], ["It has many pages. You read it.", "book", "cake", "door", "🤓", "書有很多頁"], ["You open the door with it.", "key", "egg", "hat", "🚪", "用鑰匙開門"], ["You wear it on your head.", "hat", "shoe", "desk", "👧", "帽子戴在頭上"], ["You sit on it.", "chair", "pen", "milk", "🏫", "坐在椅子上"], ["You drink it. It is white.", "milk", "bread", "ball", "🥣", "牛奶白白的"], ["Many children ride it to school.", "bus", "bed", "book", "🏫", "坐公車上學"], ["You can kick it and throw it.", "ball", "lamp", "soup", "🏃", "球可以踢、可以丟"], ["You carry your books in it.", "backpack", "cookie", "moon", "📚", "書包裝書"]];
  const WEEK = ["日", "一", "二", "三", "四", "五", "六"], NICE = ["🍓", "🍪", "🌟", "🦋", "🌸", "🎈"];
  const wkOpts = (d) => shuffle([d, ...shuffle([0, 1, 2, 3, 4, 5, 6].filter((x) => x !== d)).slice(0, 3)]).map((x) => ({ label: `星期${WEEK[x]}`, value: x, cls: "word" }));
  const calSvg = (first, days, mark) => { // month calendar; first = weekday of day 1
    const X = (i) => 25 + i * 45, cells = Array.from({ length: days }, (_, i) => { const k = first + i, x = X(k % 7), y = 74 + Math.floor(k / 7) * 34; return `${i + 1 === mark ? `<circle cx="${x}" cy="${y - 6}" r="16" fill="#ffe066" stroke="#e8590c" stroke-width="3"/>` : ""}<text x="${x}" y="${y}" font-size="19" font-weight="700" text-anchor="middle" fill="${k % 7 === 0 ? "#e03131" : "#2b3a55"}">${i + 1}</text>`; }).join("");
    return `<svg class="cal-svg" viewBox="0 0 320 ${66 + Math.ceil((first + days) / 7) * 34}" role="img" aria-label="月曆"><rect x="1" y="1" width="318" height="40" rx="10" fill="#ffc9de"/>${WEEK.map((w, i) => `<text x="${X(i)}" y="28" font-size="20" font-weight="800" text-anchor="middle" fill="${i ? "#2b3a55" : "#e03131"}">${w}</text>`).join("")}${cells}</svg>`;
  };
  const tenSvg = (a, b = 0, split = false) => { // ten frames: a red, then b yellow (split: yellow starts in the second frame)
    const two = split || a + b > 10, dot = (i, c) => `<circle cx="${22 + (i % 5) * 34 + (i > 9 ? 190 : 0)}" cy="${22 + Math.floor((i % 10) / 5) * 34}" r="13" fill="${c}"/>`;
    const box = (o) => Array.from({ length: 10 }, (_, i) => `<rect x="${o + 5 + (i % 5) * 34}" y="${5 + Math.floor(i / 5) * 34}" width="34" height="34" fill="#fff" stroke="#2b3a55" stroke-width="2.5"/>`).join("");
    return `<svg class="ten-svg${two ? " two" : ""}" viewBox="0 0 ${two ? 370 : 180} 78" role="img" aria-label="十格框">${box(0)}${two ? box(190) : ""}${Array.from({ length: a }, (_, i) => dot(i, "#f06595")).join("")}${Array.from({ length: b }, (_, i) => dot(split ? 10 + i : a + i, "#fcc419")).join("")}</svg>`;
  };
  const ROOM = [["🐱", "小貓"], ["🐶", "小狗"], ["🐰", "兔子"], ["🐷", "小豬"], ["🦆", "鴨子"], ["🐸", "青蛙"], ["🐻", "小熊"], ["🦊", "狐狸"], ["🐼", "熊貓"], ["🐵", "猴子"]];
  const roomHtml = (cells, cols) => `<div class="room" style="grid-template-columns:repeat(${cols},auto)">${cells.map((c) => `<span role="img" aria-label="${c[1]}">${c[0]}</span>`).join("")}</div>`;

  // Easy games, second set
  const KINDS = [["動物", ["🐱", "🐶", "🐰", "🐘", "🦁", "🐷"]], ["水果", ["🍎", "🍌", "🍇", "🍓", "🍉", "🍊"]], ["交通工具", ["🚗", "🚌", "🚂", "🚕", "🚲", "🚚"]], ["穿在身上的東西", ["👗", "👕", "🧦", "👟", "🧤", "👖"]], ["文具", ["✏️", "📏", "🖍️", "✂️", "📓", "🖊️"]], ["天上看得到的", ["☀️", "🌙", "⭐", "☁️", "🌈", "⚡"]]];
  const FIND1 = [["哪一個會飛？", "🦋", "🐘", "🐢", "🐷", "蝴蝶會飛"], ["哪一個住在水裡？", "🐟", "🐱", "🐔", "🐰", "魚住在水裡"], ["哪一個吃起來冰冰的？", "🍦", "🍞", "🍜", "🍪", "冰淇淋是冰的"], ["下雨天要用哪一個？", "☂️", "🕶️", "⚽", "📖", "下雨要撐雨傘"], ["哪一個有輪子？", "🚲", "⛵", "👟", "🛏️", "腳踏車有輪子"], ["哪一個可以剪紙？", "✂️", "✏️", "🥄", "🔑", "剪刀可以剪紙"], ["哪一個有四隻腳？", "🐶", "🐟", "🐍", "🐦", "小狗有四隻腳"], ["哪一個會發光？", "💡", "🧦", "🍎", "📦", "燈泡會發光"], ["哪一個是圓圓的？", "⚽", "📕", "🚪", "📏", "球是圓的"], ["哪一個可以喝？", "🥛", "🍪", "🥕", "🧀", "牛奶可以喝"], ["冬天戴在手上的是哪一個？", "🧤", "🧦", "👒", "👖", "手套戴在手上"], ["哪一個會長大？", "🌱", "🪨", "🪑", "🧸", "小樹苗會長大"]];
  const FIND2 = [["是動物，可是沒有腳。", "🐍", "🐶", "🐦", "🍌", "蛇是動物，沒有腳"], ["是黃色的水果。", "🍌", "🍓", "🐤", "🍇", "香蕉是黃色的水果"], ["會飛，可是不是動物。", "✈️", "🐦", "🚗", "🦋", "飛機會飛，不是動物"], ["住在水裡，有八隻腳。", "🐙", "🐟", "🕷️", "🐳", "章魚有八隻腳"], ["是紅色的，可以吃。", "🍓", "🍌", "🚒", "🥦", "草莓紅紅的，可以吃"], ["有輪子，在軌道上跑。", "🚂", "🚗", "🚲", "⛵", "火車在軌道上跑"], ["是動物，脖子很長。", "🦒", "🐷", "🐭", "🌳", "長頸鹿的脖子很長"], ["可以吃，也是綠色的。", "🥦", "🍎", "🐸", "🥕", "綠花椰菜是綠色的"], ["晚上看得到，彎彎的。", "🌙", "☀️", "🍌", "🌈", "月亮彎彎的"], ["穿在腳上，沒有鞋帶。", "🧦", "👟", "🧤", "🧢", "襪子穿在腳上"], ["是動物，背著殼。", "🐢", "🐰", "🐸", "🥚", "烏龜背著殼"], ["會飛，還會做蜂蜜。", "🐝", "🦋", "🐜", "🍯", "蜜蜂會做蜂蜜"]];
  const SIGHT = [["the", "這個、那個"], ["see", "看見"], ["like", "喜歡"], ["go", "去"], ["you", "你"], ["and", "和"], ["is", "是"], ["my", "我的"], ["we", "我們"], ["play", "玩"], ["look", "看"], ["come", "來"], ["big", "大的"], ["little", "小的"]];
  const SIGHT2 = [["I ___ to school.", "go", "is", "big", "我去上學", "🏫"], ["I can ___ a bird.", "see", "my", "the", "我看得到一隻鳥", "🐦"], ["This is ___ mom.", "my", "you", "go", "這是我的媽媽", "👩"], ["The elephant is ___.", "big", "go", "and", "大象很大", "🐘"], ["I like milk ___ cookies.", "and", "is", "see", "牛奶和餅乾", "🥛"], ["___ are my friend.", "You", "My", "Go", "你是我的朋友", "👭"], ["We ___ in the park.", "play", "big", "the", "我們在公園玩", "🛝"], ["The mouse is ___.", "little", "we", "go", "老鼠小小的", "🐭"], ["___ at the moon!", "Look", "Is", "My", "看看月亮", "🌙"], ["She ___ my sister.", "is", "and", "go", "她是我的姐姐", "👧"], ["I ___ ice cream.", "like", "big", "the", "我喜歡冰淇淋", "🍦"], ["Please ___ here.", "come", "is", "my", "請過來這裡", "👋"]];
  const SIGHT3 = [["I like my dog.", "Like dog my I.", "My like I dog.", "我喜歡我的狗", "🐶"], ["The cat is big.", "Big the is cat.", "Is big cat the.", "這隻貓很大", "🐱"], ["I can see the sun.", "See I sun can the.", "The can sun I see.", "我看得到太陽", "☀️"], ["We go to school.", "School go we to.", "To we school go.", "我們去上學", "🏫"], ["This is my book.", "Book is my this.", "My this book is.", "這是我的書", "📖"], ["I have a red ball.", "Red I a ball have.", "Have ball red a I.", "我有一顆紅色的球", "🔴"], ["She is my mom.", "Mom my is she.", "My she mom is.", "她是我的媽媽", "👩"], ["I can ride a bike.", "Bike a can ride I.", "Ride I bike can a.", "我會騎腳踏車", "🚲"], ["The fish can swim.", "Swim the can fish.", "Can swim fish the.", "魚會游泳", "🐟"], ["Look at the bird.", "Bird the at look.", "The at bird look.", "看那隻鳥", "🐦"], ["I want some milk.", "Milk want some I.", "Some I milk want.", "我想要牛奶", "🥛"], ["It is a big cake.", "Cake it big a is.", "A big is cake it.", "這是一個大蛋糕", "🎂"]];
  const BEVERB = [["I ___ seven years old.", "am", "is", "are", "I 後面用 am", "🎂"], ["She ___ my teacher.", "is", "am", "are", "She 後面用 is", "👩‍🏫"], ["They ___ dogs.", "are", "is", "am", "They 後面用 are", "🐶"], ["We ___ at school.", "are", "is", "am", "We 後面用 are", "🏫"], ["He ___ tall.", "is", "am", "are", "He 後面用 is", "🧍"], ["You ___ my friend.", "are", "is", "am", "You 後面用 are", "👭"], ["The cat ___ black.", "is", "are", "am", "一隻貓用 is", "🐈‍⬛"], ["It ___ a book.", "is", "are", "am", "It 後面用 is", "📖"], ["The birds ___ in the tree.", "are", "is", "am", "很多隻鳥用 are", "🌳"], ["I ___ happy.", "am", "are", "is", "I 後面用 am", "😀"], ["My mom ___ at home.", "is", "are", "am", "一個人用 is", "🏠"], ["The apples ___ red.", "are", "is", "am", "很多蘋果用 are", "🍎"]];
  const MOOD = [["It is sunny.", "☀️", "出太陽", 1], ["It is rainy.", "🌧️", "下雨", 2], ["It is cloudy.", "☁️", "多雲", 2], ["It is snowy.", "❄️", "下雪", 3], ["It is windy.", "🌬️", "颳風", 4], ["It is hot.", "🥵", "很熱", 1], ["It is cold.", "🥶", "很冷", 3], ["I am happy.", "😀", "我很開心", 5], ["I am sad.", "😢", "我很難過", 6], ["I am angry.", "😡", "我很生氣", 7], ["I am sleepy.", "😴", "我想睡覺", 8], ["I am scared.", "😱", "我很害怕", 9], ["I am sick.", "🤒", "我生病了", 6]]; // the last number: pictures with the same number are never shown together
  const NEED = [["It is rainy. I need my ___.", "umbrella", "ice cream", "bed", "下雨要帶雨傘", "🌧️"], ["It is cold. I wear my ___.", "coat", "swimsuit", "shorts", "天氣冷要穿外套", "🥶"], ["It is hot. I want some ___.", "ice cream", "hot soup", "gloves", "天氣熱想吃冰淇淋", "🥵"], ["It is snowy. I make a ___.", "snowman", "sandcastle", "kite", "下雪可以堆雪人", "❄️"], ["It is windy. I fly my ___.", "kite", "fish", "shoes", "颳風可以放風箏", "🌬️"], ["I am sleepy. I go to ___.", "bed", "school", "the zoo", "想睡覺就上床", "😴"], ["I am hungry. I eat some ___.", "rice", "books", "socks", "肚子餓要吃飯", "🍽️"], ["I am thirsty. I drink some ___.", "water", "bread", "paper", "口渴要喝水", "🥤"], ["I am sick. I see a ___.", "doctor", "singer", "pilot", "生病要看醫生", "🤒"], ["It is sunny. I wear my ___.", "sunglasses", "raincoat", "pajamas", "出太陽戴太陽眼鏡", "☀️"], ["It is dark. I turn on the ___.", "light", "chair", "cake", "天黑了要開燈", "🌃"], ["My hands are dirty. I use ___.", "soap", "milk", "glue", "手髒了要用肥皂", "🖐️"]];
  const FEEL = [["It is my birthday! I am ___.", "happy", "sad", "sick", "生日很開心", "🎂"], ["I lost my toy. I am ___.", "sad", "happy", "hungry", "玩具不見了很難過", "🧸"], ["I see a big spider. I am ___.", "scared", "hungry", "sleepy", "看到大蜘蛛很害怕", "🕷️"], ["I ran and ran. I am ___.", "tired", "cold", "angry", "跑很久很累", "🏃"], ["I did not eat lunch. I am ___.", "hungry", "happy", "full", "沒吃午餐肚子餓", "🍱"], ["It is very late. I am ___.", "sleepy", "hungry", "angry", "很晚了想睡覺", "🌙"], ["He broke my toy car. I am ___.", "angry", "sleepy", "full", "玩具被弄壞很生氣", "🚗"], ["I ate three pizzas. I am ___.", "full", "hungry", "cold", "吃三個披薩很飽", "🍕"], ["I am in the snow. I am ___.", "cold", "hot", "full", "在雪裡很冷", "☃️"], ["I need some water. I am ___.", "thirsty", "full", "happy", "想喝水是口渴", "🥤"], ["I have a cold. I am ___.", "sick", "full", "hungry", "感冒是生病了", "🤧"], ["The sun is so strong. I am ___.", "hot", "cold", "sad", "太陽好大很熱", "🥵"]];
  const CAFE = [["an apple", "apples", "🍎", "蘋果"], ["a banana", "bananas", "🍌", "香蕉"], ["an egg", "eggs", "🥚", "蛋"], ["a cookie", "cookies", "🍪", "餅乾"], ["some milk", "milk", "🥛", "牛奶"], ["some bread", "bread", "🍞", "麵包"], ["some rice", "rice", "🍚", "白飯"], ["some pizza", "pizza", "🍕", "披薩"], ["some cheese", "cheese", "🧀", "起司"], ["some grapes", "grapes", "🍇", "葡萄"], ["a sandwich", "sandwiches", "🥪", "三明治"], ["a cake", "cakes", "🎂", "蛋糕"]];
  const seesawSvg = (a, b, tilt) => { // tilt < 0: left side is down (heavier); 0: level
    const d = Math.sign(tilt) * 22, yl = 78 - d, yr = 78 + d;
    return `<svg class="cal-svg" viewBox="0 0 320 140" role="img" aria-label="翹翹板"><path d="M160 84 l-24 48 h48 Z" fill="#ffa94d"/><path d="M36 ${yl + 6} L284 ${yr + 6}" stroke="#7048e8" stroke-width="9" stroke-linecap="round"/><text x="60" y="${yl}" font-size="44" text-anchor="middle">${a}</text><text x="260" y="${yr}" font-size="44" text-anchor="middle">${b}</text></svg>`;
  };
  const towerSvg = (l) => `<svg class="cal-svg" viewBox="0 0 320 200" role="img" aria-label="積木">${l.map(([e, h], i) => { const w = 320 / l.length, x = w * i + w / 2; return `${Array.from({ length: h }, (_, k) => `<rect x="${x - 21}" y="${174 - k * 22}" width="42" height="20" rx="4" fill="${["#ffa8a8", "#ffd43b", "#8ce99a", "#74c0fc"][i]}" stroke="#2b3a55" stroke-width="1.5"/>`).join("")}<text x="${x}" y="${188 - h * 22}" font-size="38" text-anchor="middle">${e}</text>`; }).join("")}</svg>`;
  const hopSvg = (lo, step, at, every = 1) => `<svg class="hop-svg" viewBox="0 0 340 100" role="img" aria-label="數線"><path d="M10 64 H330" stroke="#2b3a55" stroke-width="3"/>${Array.from({ length: 11 }, (_, i) => `<path d="M${20 + i * 30} 56 V72" stroke="#2b3a55" stroke-width="2.5"/>${i % every ? "" : `<text x="${20 + i * 30}" y="92" font-size="16" font-weight="800" text-anchor="middle" fill="#2b3a55">${lo + i * step}</text>`}`).join("")}<text x="${20 + ((at - lo) / step) * 30}" y="50" font-size="34" text-anchor="middle">🐰</text></svg>`;
  const boardHtml = (rows) => `<div class="num-board" style="grid-template-columns:repeat(${rows[0].length},auto)">${rows.flat().map((v) => `<span class="${v === "?" ? "ask" : ""}">${v}</span>`).join("")}</div>`;
  const emoOpts = (l) => shuffle(l).map((x) => ({ label: `<span class="big-emoji">${x}</span>`, value: x, aria: x }));

  // Easy games, third set
  const STEPS = [[["🥚", "一顆雞蛋"], ["🐣", "小雞破殼了"], ["🐔", "長成母雞"]], [["🌱", "冒出小芽"], ["🌿", "長出葉子"], ["🌻", "開出大花"]], [["🌅", "早上，太陽剛出來"], ["☀️", "中午太陽高高的"], ["🌙", "月亮出來了"]], [["👶", "小寶寶"], ["👧", "長成小女孩"], ["👵", "變成老奶奶"]], [["🧦", "穿上襪子"], ["👟", "穿上鞋子"], ["🚶", "出門散步"]], [["🛒", "買蛋糕材料"], ["🥣", "攪拌麵糊"], ["🎂", "蛋糕烤好了"]], [["👚", "換上睡衣"], ["🛏️", "躺上床"], ["😴", "睡著了"]], [["☁️", "烏雲來了"], ["🌧️", "下大雨"], ["🌈", "雨停了，有彩虹"]], [["🎁", "收到禮物"], ["🎀", "解開緞帶"], ["🧸", "拿出小熊"]], [["🌳", "樹上長滿蘋果"], ["🧺", "把蘋果摘下來"], ["🥧", "做成蘋果派"]], [["❄️", "下雪了"], ["⛄", "堆好雪人"], ["💧", "雪人融化了"]], [["✉️", "寫好一封信"], ["📮", "投進郵筒"], ["📬", "朋友收到信"]]];
  const DAY = [["I get up.", "⏰", "我起床"], ["I brush my teeth.", "🪥", "我刷牙"], ["I eat breakfast.", "🍳", "我吃早餐"], ["I go to school.", "🏫", "我去上學"], ["I read a book.", "📖", "我看書"], ["I play with my friends.", "👭", "我和朋友玩"], ["I go home.", "🏠", "我回家"], ["I do my homework.", "✏️", "我寫功課"], ["I take a bath.", "🛁", "我洗澡"], ["I watch TV.", "📺", "我看電視"], ["I go to bed.", "🛏️", "我上床睡覺"], ["I feed my dog.", "🐶", "我餵小狗"]];
  const DAYTIME = [["I get up", [6, 7], "起床"], ["I eat breakfast", [7, 8], "吃早餐"], ["I go to school", [7, 8], "上學"], ["I eat lunch", [12], "吃午餐"], ["I play in the park", [3, 4, 5], "在公園玩"], ["I go home", [4, 5], "回家"], ["I eat dinner", [6, 7], "吃晚餐"], ["I take a bath", [7, 8], "洗澡"], ["I read a book", [2, 8], "看書"], ["I go to bed", [9, 10], "上床睡覺"], ["I have a snack", [3, 10], "吃點心"]];
  const DAY4 = [["I eat breakfast in the ___.", "morning", "evening", "afternoon", "早上吃早餐", "🍳"], ["I see the moon at ___.", "night", "noon", "lunch", "晚上看得到月亮", "🌙"], ["I ___ up at seven.", "get", "do", "eat", "get up：起床", "⏰"], ["I ___ my teeth.", "brush", "drink", "read", "brush：刷", "🪥"], ["I ___ to bed at nine.", "go", "eat", "play", "go to bed：上床睡覺", "🛏️"], ["I ___ a bath at night.", "take", "eat", "go", "take a bath：洗澡", "🛁"], ["I eat ___ at noon.", "lunch", "breakfast", "night", "中午吃午餐", "🍱"], ["I ___ my homework.", "do", "go", "eat", "do homework：寫功課", "✏️"], ["After school, I go ___.", "home", "night", "teeth", "放學回家", "🏠"], ["I ___ TV with my dad.", "watch", "brush", "ride", "watch TV：看電視", "📺"], ["I ___ my hands.", "wash", "read", "eat", "wash：洗", "🧼"], ["We eat ___ in the evening.", "dinner", "breakfast", "morning", "傍晚吃晚餐", "🍽️"]];
  const HESHE = [["___ is a boy.", "He", "She", "They", "男生用 He", "👦"], ["___ is a girl.", "She", "He", "They", "女生用 She", "👧"], ["___ is my grandpa.", "He", "She", "They", "爺爺用 He", "👴"], ["___ is my grandma.", "She", "He", "They", "奶奶用 She", "👵"], ["___ is a ball.", "It", "They", "We", "一個東西用 It", "⚽"], ["___ are cats.", "They", "It", "She", "很多隻用 They", "🐱🐱"], ["___ is my mom.", "She", "He", "They", "媽媽用 She", "👩"], ["___ is my dad.", "He", "She", "They", "爸爸用 He", "👨"], ["___ is an apple.", "It", "They", "We", "一個東西用 It", "🍎"], ["___ are my friends.", "They", "He", "It", "很多人用 They", "👭"], ["___ is a prince.", "He", "She", "They", "王子用 He", "🤴"], ["___ is a princess.", "She", "He", "They", "公主用 She", "👸"]];
  const HISHER = [["The boy has a hat. It is ___ hat.", "his", "her", "my", "男生的：his", "👦"], ["The girl has a doll. It is ___ doll.", "her", "his", "my", "女生的：her", "👧"], ["Mom has a bag. It is ___ bag.", "her", "his", "my", "媽媽的：her", "👩"], ["Dad has a car. It is ___ car.", "his", "her", "my", "爸爸的：his", "👨"], ["I have a cat. It is ___ cat.", "my", "his", "her", "我的：my", "🐱"], ["You have a pen. It is ___ pen.", "your", "his", "her", "你的：your", "🖊️"], ["Grandpa has a dog. It is ___ dog.", "his", "her", "my", "爺爺的：his", "👴"], ["Grandma has a cake. It is ___ cake.", "her", "his", "my", "奶奶的：her", "👵"], ["We have a house. It is ___ house.", "our", "his", "her", "我們的：our", "🏠"], ["I have a kite. It is ___ kite.", "my", "his", "her", "我的：my", "🪁"], ["The princess has a crown. It is ___ crown.", "her", "his", "my", "公主的：her", "👸"], ["The prince has a horse. It is ___ horse.", "his", "her", "my", "王子的：his", "🤴"]];
  const CANDO = [["A bird ___ fly.", "can", "can't", "am", "鳥會飛", "🐦"], ["A pig ___ fly.", "can't", "can", "am", "豬不會飛", "🐷"], ["A fish ___ swim.", "can", "can't", "am", "魚會游泳", "🐟"], ["A fish ___ walk.", "can't", "can", "am", "魚不會走路", "🐠"], ["A rabbit ___ jump.", "can", "can't", "am", "兔子會跳", "🐰"], ["A baby ___ drive a car.", "can't", "can", "am", "寶寶不會開車", "👶"], ["A duck ___ swim.", "can", "can't", "am", "鴨子會游泳", "🦆"], ["An elephant ___ fly.", "can't", "can", "am", "大象不會飛", "🐘"], ["A monkey ___ climb a tree.", "can", "can't", "am", "猴子會爬樹", "🐵"], ["A chair ___ eat.", "can't", "can", "am", "椅子不會吃東西", "🪑"], ["A dog ___ run.", "can", "can't", "am", "狗會跑", "🐶"], ["A cat ___ read a book.", "can't", "can", "am", "貓不會看書", "🐱"]];
  const FOLK = [["girl", "👧", "女孩"], ["boy", "👦", "男孩"], ["grandma", "👵", "奶奶"], ["grandpa", "👴", "爺爺"], ["princess", "👸", "公主"], ["prince", "🤴", "王子"]];
  const TILE = ["#fff", "#ff8787", "#4dabf7", "#ffd43b"];
  const tileSvg = (g) => `<svg class="tile-svg" viewBox="0 0 94 94" role="img" aria-label="拼貼">${g.map((c, i) => `<rect x="${2 + (i % 3) * 30}" y="${2 + Math.floor(i / 3) * 30}" width="30" height="30" fill="${TILE[c]}" stroke="#2b3a55" stroke-width="2.5"/>`).join("")}</svg>`;
  const flip = (g) => g.map((_, i) => g[Math.floor(i / 3) * 3 + 2 - (i % 3)]);
  const mkTile = (k) => { const g = Array(9).fill(0); shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, k).forEach((i) => { g[i] = rand(1, 3); }); return g; };
  const nudge = (g) => { const r = [...g], on = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => r[i])), off = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !r[i])); if (Math.random() < 0.5 || !off.length) r[on[0]] = (r[on[0]] % 3) + 1; else { r[off[0]] = r[on[0]]; r[on[0]] = 0; } return r; };
  const diceSvg = (l) => { const P = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }; return `<svg class="dice-svg" style="width:min(${l.length * 26}vw,${l.length * 120}px)" viewBox="0 0 ${l.length * 90} 84" role="img" aria-label="骰子">${l.map((n, k) => `<rect x="${k * 90 + 5}" y="2" width="80" height="80" rx="16" fill="#fff" stroke="#2b3a55" stroke-width="3"/>${P[n].map((i) => `<circle cx="${k * 90 + 24 + (i % 3) * 21}" cy="${21 + Math.floor(i / 3) * 21}" r="${n === 1 ? 11 : 8}" fill="${n === 1 ? "#e03131" : "#2b3a55"}"/>`).join("")}`).join("")}</svg>`; };
  const eqOpts = (ans, cands) => shuffle([ans, ...shuffle([...new Set(cands)].filter((x) => x !== ans)).slice(0, 2)]).map((x) => ({ label: x, value: x, cls: "sent" }));

  // Easy games, fourth set
  const SHADE = [["🐘", "大象"], ["🦒", "長頸鹿"], ["🦋", "蝴蝶"], ["🐢", "烏龜"], ["🐍", "蛇"], ["🐙", "章魚"], ["🍌", "香蕉"], ["🍍", "鳳梨"], ["🚲", "腳踏車"], ["✈️", "飛機"], ["🔑", "鑰匙"], ["✂️", "剪刀"], ["🎸", "吉他"], ["👑", "皇冠"], ["🪑", "椅子"], ["🌵", "仙人掌"]];
  const AAN = [["I see ___ apple.", "an", "a", "two", "apple 開頭是 a，用 an", "🍎"], ["I have ___ cat.", "a", "an", "two", "cat 前面用 a", "🐱"], ["It is ___ egg.", "an", "a", "two", "egg 開頭是 e，用 an", "🥚"], ["He has ___ ball.", "a", "an", "two", "ball 前面用 a", "⚽"], ["She has ___ orange.", "an", "a", "two", "orange 開頭是 o，用 an", "🍊"], ["I see ___ elephant.", "an", "a", "two", "elephant 開頭是 e，用 an", "🐘"], ["This is ___ book.", "a", "an", "two", "book 前面用 a", "📖"], ["I want ___ banana.", "a", "an", "two", "banana 前面用 a", "🍌"], ["Take ___ umbrella.", "an", "a", "two", "umbrella 開頭是 u，用 an", "☂️"], ["I see ___ ant.", "an", "a", "two", "ant 開頭是 a，用 an", "🐜"], ["It is ___ dog.", "a", "an", "two", "dog 前面用 a", "🐶"], ["I like ___ cats.", "two", "a", "an", "cats 有 s，是很多隻", "🐱🐱"]];
  const THIS = [["___ is a cat.", "This", "These", "Those", "一隻用 This is", "🐱"], ["___ are cats.", "These", "This", "It", "很多隻用 These are", "🐱🐱"], ["___ is my book.", "This", "These", "Those", "一本用 This is", "📖"], ["___ are my shoes.", "These", "This", "It", "兩隻鞋用 These are", "👟👟"], ["___ is an apple.", "This", "These", "Those", "一個用 This is", "🍎"], ["___ are flowers.", "These", "This", "It", "很多朵用 These are", "🌷🌷🌷"], ["___ is a star.", "This", "These", "Those", "一顆用 This is", "⭐"], ["___ are stars.", "These", "This", "It", "很多顆用 These are", "⭐⭐⭐"], ["___ is my dog.", "This", "These", "Those", "一隻用 This is", "🐶"], ["___ are cookies.", "These", "This", "It", "很多片用 These are", "🍪🍪"], ["___ is a car.", "This", "These", "Those", "一輛用 This is", "🚗"], ["___ are balloons.", "These", "This", "It", "很多個用 These are", "🎈🎈🎈"]];
  const PLUR = [["I have two ___.", "cats", "cat", "cates", "兩隻，要加 s", "🐱🐱"], ["I have one ___.", "dog", "dogs", "doges", "一隻，不加 s", "🐶"], ["I see three ___.", "stars", "star", "stares", "三顆，要加 s", "⭐⭐⭐"], ["I see one ___.", "bird", "birds", "birdes", "一隻，不加 s", "🐦"], ["She has two ___.", "apples", "apple", "applees", "兩個，要加 s", "🍎🍎"], ["He has one ___.", "ball", "balls", "balles", "一顆，不加 s", "⚽"], ["I see two ___.", "boxes", "box", "boxs", "box 後面要加 es", "📦📦"], ["I have two ___.", "feet", "foot", "foots", "一隻 foot，兩隻 feet", "🦶🦶"], ["I see three ___.", "fish", "fishs", "fishing", "fish 很多隻也是 fish", "🐟🐟🐟"], ["I see two ___.", "buses", "bus", "buss", "bus 後面要加 es", "🚌🚌"], ["I want one ___.", "cookie", "cookies", "cookys", "一片，不加 s", "🍪"], ["I see two ___.", "pigs", "pig", "piges", "兩隻，要加 s", "🐷🐷"]];
  const THERE = [["There ___ a cat on the bed.", "is", "are", "am", "一隻用 There is", "🐱"], ["There ___ two dogs here.", "are", "is", "am", "兩隻用 There are", "🐶🐶"], ["There ___ a moon in the sky.", "is", "are", "am", "一個用 There is", "🌙"], ["There ___ many stars.", "are", "is", "am", "很多用 There are", "⭐⭐⭐"], ["There ___ an egg in the box.", "is", "are", "am", "一個用 There is", "🥚"], ["There ___ three birds.", "are", "is", "am", "三隻用 There are", "🐦🐦🐦"], ["There ___ a bus here.", "is", "are", "am", "一輛用 There is", "🚌"], ["There ___ five apples.", "are", "is", "am", "五個用 There are", "🍎🍎🍎🍎🍎"], ["There ___ one cake.", "is", "are", "am", "one 是一個", "🎂"], ["There ___ two books.", "are", "is", "am", "兩本用 There are", "📖📖"], ["There ___ a fish in the water.", "is", "are", "am", "一隻用 There is", "🐟"], ["There ___ three balloons.", "are", "is", "am", "三個用 There are", "🎈🎈🎈"]];
  const SWAP = [["cat", "c", "h", "hat", "hit", "hot", "🎩", "帽子"], ["hat", "h", "b", "bat", "bit", "but", "🦇", "蝙蝠"], ["dog", "d", "l", "log", "leg", "lag", "🪵", "木頭"], ["hen", "h", "p", "pen", "pin", "pan", "🖊️", "筆"], ["pen", "p", "t", "ten", "tan", "tin", "🔟", "十"], ["fox", "f", "b", "box", "bag", "bus", "📦", "箱子"], ["map", "m", "c", "cap", "cup", "cop", "🧢", "帽子"], ["bed", "b", "r", "red", "rid", "rod", "🟥", "紅色"], ["big", "b", "p", "pig", "peg", "pug", "🐷", "豬"], ["net", "n", "j", "jet", "jot", "jam", "✈️", "噴射機"], ["run", "r", "s", "sun", "sit", "sad", "☀️", "太陽"], ["mug", "m", "b", "bug", "bag", "big", "🐛", "蟲"]];
  const MAGICE = [["kite", "kit", "kiet", "🪁", "風箏"], ["cake", "cak", "caek", "🎂", "蛋糕"], ["plane", "plan", "plaen", "✈️", "飛機"], ["cube", "cub", "cueb", "🧊", "方塊"], ["bike", "bik", "biek", "🚲", "腳踏車"], ["rose", "ros", "roes", "🌹", "玫瑰"], ["nose", "nos", "noes", "👃", "鼻子"], ["five", "fiv", "fiev", "5️⃣", "五"], ["nine", "nin", "nien", "9️⃣", "九"], ["bone", "bon", "boen", "🦴", "骨頭"], ["cap", "cape", "capp", "🧢", "帽子"], ["game", "gam", "gaem", "🎮", "遊戲"]];
  const TEAM = [["bee", "ee", "🐝", "蜜蜂"], ["tree", "ee", "🌳", "樹"], ["sheep", "ee", "🐑", "綿羊"], ["green", "ee", "🟢", "綠色"], ["moon", "oo", "🌙", "月亮"], ["spoon", "oo", "🥄", "湯匙"], ["book", "oo", "📖", "書"], ["rain", "ai", "🌧️", "下雨"], ["train", "ai", "🚂", "火車"], ["snail", "ai", "🐌", "蝸牛"], ["boat", "oa", "⛵", "船"], ["goat", "oa", "🐐", "山羊"], ["coat", "oa", "🧥", "外套"]];
  const NOISE = [["Moo!", "🐮", "牛"], ["Quack!", "🦆", "鴨子"], ["Meow!", "🐱", "貓"], ["Woof!", "🐶", "狗"], ["Oink!", "🐷", "豬"], ["Roar!", "🦁", "獅子"], ["Baa!", "🐑", "綿羊"], ["Neigh!", "🐴", "馬"], ["Ribbit!", "🐸", "青蛙"], ["Cluck!", "🐔", "母雞"], ["Hiss!", "🐍", "蛇"], ["Buzz!", "🐝", "蜜蜂"]];
  const PARTS = [["An elephant has a long ___.", "nose", "wing", "shoe", "大象鼻子長", "🐘"], ["A rabbit has long ___.", "ears", "wings", "hats", "兔子耳朵長", "🐰"], ["A bird has two ___.", "wings", "hands", "noses", "鳥有兩隻翅膀", "🐦"], ["A cat has four ___.", "legs", "wings", "noses", "貓有四隻腳", "🐱"], ["A giraffe has a long ___.", "neck", "wing", "ear", "長頸鹿脖子長", "🦒"], ["A lion has big ___.", "teeth", "wings", "shoes", "獅子牙齒大", "🦁"], ["A turtle has a hard ___.", "shell", "wing", "egg", "烏龜有硬硬的殼", "🐢"], ["A snake has no ___.", "legs", "eyes", "mouth", "蛇沒有腳", "🐍"], ["A spider has eight ___.", "legs", "ears", "wings", "蜘蛛有八隻腳", "🕷️"], ["A monkey has a long ___.", "tail", "wing", "shell", "猴子尾巴長", "🐒"], ["A goat has two ___.", "horns", "wings", "hands", "山羊有兩隻角", "🐐"], ["A duck has ___.", "feathers", "hands", "horns", "鴨子有羽毛", "🦆"]];
  const HOMES = [["A fish lives in the ___.", "water", "tree", "sky", "魚住在水裡", "🐟"], ["A bird sleeps in a ___.", "nest", "cup", "car", "鳥睡在鳥巢裡", "🐦"], ["A cow lives on a ___.", "farm", "boat", "cloud", "牛住在農場", "🐮"], ["A bear lives in the ___.", "forest", "sea", "sky", "熊住在森林", "🐻"], ["A monkey plays in the ___.", "trees", "sea", "clouds", "猴子在樹上玩", "🐵"], ["A penguin lives on the ___.", "ice", "moon", "farm", "企鵝住在冰上", "🐧"], ["A whale lives in the ___.", "sea", "forest", "tree", "鯨魚住在海裡", "🐳"], ["A camel lives in the ___.", "desert", "sea", "sky", "駱駝住在沙漠", "🐫"], ["A frog lives near a ___.", "pond", "star", "bed", "青蛙住在池塘邊", "🐸"], ["A horse eats ___.", "grass", "books", "stones", "馬吃草", "🐴"], ["A rabbit eats ___.", "carrots", "shoes", "stones", "兔子吃紅蘿蔔", "🐰"], ["A bee lives in a ___.", "hive", "shoe", "lake", "蜜蜂住在蜂窩", "🐝"]];
  const SIZE = [["An elephant is bigger than a ___.", "dog", "whale", "mountain", "大象比狗大", "🐘"], ["A mouse is smaller than a ___.", "cat", "bee", "ant", "老鼠比貓小", "🐭"], ["A giraffe is taller than a ___.", "sheep", "mountain", "tower", "長頸鹿比綿羊高", "🦒"], ["A car is faster than a ___.", "turtle", "plane", "rocket", "車比烏龜快", "🚗"], ["A turtle is slower than a ___.", "horse", "snail", "stone", "烏龜比馬慢", "🐢"], ["A dog is smaller than a ___.", "horse", "bee", "ant", "狗比馬小", "🐶"], ["A bus is longer than a ___.", "bike", "train", "river", "公車比腳踏車長", "🚌"], ["Soup is hotter than ___.", "ice", "fire", "the sun", "湯比冰熱", "🍲"], ["A rabbit is faster than a ___.", "snail", "plane", "train", "兔子比蝸牛快", "🐰"], ["A cow is bigger than a ___.", "duck", "whale", "house", "牛比鴨子大", "🐮"], ["A tree is taller than a ___.", "flower", "mountain", "cloud", "樹比花高", "🌳"], ["A stone is heavier than a ___.", "feather", "car", "elephant", "石頭比羽毛重", "🪨"]];
  const GO = [["➡️", 1, 0], ["⬅️", -1, 0], ["⬆️", 0, -1], ["⬇️", 0, 1]];
  const mapHtml = (cells) => `<div class="room tight">${Array.from({ length: 16 }, (_, i) => `<span>${cells[i] || ""}</span>`).join("")}</div>`;
  const walkFrom = (x, y, l) => { for (const d of l) { x += d[1]; y += d[2]; if (x < 0 || y < 0 || x > 3 || y > 3) return null; } return y * 4 + x; };
  const shadowOf = (e, turn = false, small = false) => `<span class="${small ? "big-emoji" : "scene-emoji"} shade${turn ? " turn" : ""}" aria-hidden="true">${e}</span>`;

  // Easy games, fifth set
  const LIFE1 = [["哪一個最重？", "🐘", "🐱", "🐭", "🐤", "大象最重"], ["哪一個最輕？", "🪶", "📖", "🪑", "🍉", "羽毛最輕"], ["哪一個跑最快？", "🚄", "🐢", "🚲", "🚶", "高鐵最快"], ["哪一個走最慢？", "🐌", "🐶", "🐴", "🚗", "蝸牛最慢"], ["真的東西，哪一個最大？", "🏠", "🍎", "🐶", "🪑", "房子最大"], ["真的東西，哪一個最小？", "🐜", "🐱", "🐻", "🚌", "螞蟻最小"], ["哪一個最燙？", "🔥", "🍦", "🥛", "🍌", "火最燙"], ["哪一個最冰？", "🧊", "☕", "🍞", "🍲", "冰塊最冰"], ["哪一個最高？", "🗼", "🌷", "🐑", "🚗", "高塔最高"], ["哪一個最長？", "🚂", "✏️", "🍌", "🔑", "火車最長"], ["哪一個最硬？", "🪨", "🧦", "🍞", "🧸", "石頭最硬"], ["哪一個最圓？", "🏀", "📦", "✏️", "👕", "籃球最圓"]];
  const LIFE2 = [["要花最久的是哪一件？", "晚上睡覺", "刷牙", "穿襪子", "睡覺要好幾個小時"], ["最快就做完的是哪一件？", "關燈", "看一部電影", "上一天學", "關燈一下子就好"], ["早上起床先做哪一件？", "刷牙洗臉", "吃晚餐", "說晚安", "早上要刷牙洗臉"], ["哪一件是晚上做的？", "看星星", "吃早餐", "看日出", "晚上才看得到星星"], ["要花最久的是哪一件？", "種子長成大樹", "喝一杯水", "吃午餐", "大樹要長很多年"], ["最快就做完的是哪一件？", "拍一下手", "畫一張圖", "洗澡", "拍手一下就好"], ["過馬路要看什麼？", "紅綠燈", "電視", "月曆", "綠燈才可以走"], ["哪一件是一年一次的？", "過生日", "吃飯", "睡覺", "生日一年一次"], ["哪一件每天都要做？", "刷牙", "過生日", "過新年", "每天都要刷牙"], ["想知道今天幾月幾日，要看什麼？", "月曆", "尺", "鏡子", "月曆有日期"], ["吃飯前要先做什麼？", "洗手", "睡覺", "穿雨衣", "先洗手再吃飯"], ["天黑了要做什麼？", "開燈", "戴太陽眼鏡", "撐陽傘", "開燈才看得到"]];
  const LIFE3 = [["想知道有多重，要用哪一個？", "⚖️", "📏", "⏰", "🌡️", "秤可以量重量"], ["想知道鉛筆多長，要用哪一個？", "📏", "⚖️", "⏰", "🌡️", "尺可以量長度"], ["想知道現在幾點，要看哪一個？", "⏰", "📏", "⚖️", "✂️", "時鐘告訴我們時間"], ["想知道有沒有發燒，要用哪一個？", "🌡️", "📏", "⏰", "🔍", "體溫計可以量體溫"], ["想看清楚小螞蟻，要用哪一個？", "🔍", "⏰", "📏", "🥄", "放大鏡可以把東西放大"], ["想知道今天星期幾，要看哪一個？", "📅", "📏", "⚖️", "🌡️", "月曆有星期幾"], ["想看很遠的星星，要用哪一個？", "🔭", "🔍", "📏", "⚖️", "望遠鏡看得很遠"], ["想找到北邊，要用哪一個？", "🧭", "⏰", "🌡️", "📏", "指南針會指北邊"], ["想寄信給朋友，要放進哪一個？", "📮", "🗑️", "📦", "👜", "信要放進郵筒"], ["要喝熱湯，要用哪一個？", "🥄", "✂️", "📏", "🔑", "用湯匙喝湯"], ["要把門打開，要用哪一個？", "🔑", "🥄", "🔍", "📏", "鑰匙可以開門"], ["要把紙黏起來，要用哪一個？", "🧴", "✂️", "📏", "🖍️", "膠水可以黏紙"]];
  const LIFE4 = [["一枝鉛筆大約多長？", "15 公分", "15 公尺", "15 公斤", "公分用來量短的東西"], ["教室的門大約多高？", "2 公尺", "2 公分", "2 公斤", "門比大人高一點"], ["一隻貓大約多重？", "4 公斤", "4 公尺", "4 公分", "公斤用來量重量"], ["刷牙大約要多久？", "3 分鐘", "3 小時", "3 天", "刷牙要 3 分鐘"], ["晚上睡覺大約多久？", "10 小時", "10 分鐘", "10 秒", "小朋友要睡 10 小時"], ["一張床大約多長？", "2 公尺", "2 公分", "20 公尺", "人可以躺在上面"], ["一塊橡皮擦大約多長？", "4 公分", "4 公尺", "4 公斤", "橡皮擦很小"], ["一節課大約多久？", "40 分鐘", "40 小時", "40 秒", "一節課 40 分鐘"], ["一個星期有幾天？", "7 天", "5 天", "10 天", "星期一到星期日"], ["一年有幾個月？", "12 個月", "10 個月", "7 個月", "1 月到 12 月"], ["一天有幾個小時？", "24 小時", "12 小時", "60 小時", "白天加晚上 24 小時"], ["一顆西瓜大約多重？", "5 公斤", "5 公分", "5 分鐘", "公斤用來量重量"]];
  const WH1 = [["___ is it? It is a dog.", "What", "Who", "Where", "問東西用 What", "🐶"], ["___ is she? She is my mom.", "Who", "What", "Where", "問人用 Who", "👩"], ["___ is the cat? It is in the box.", "Where", "Who", "What", "問地方用 Where", "📦"], ["___ is he? He is my dad.", "Who", "What", "Where", "問人用 Who", "👨"], ["___ is it? It is an apple.", "What", "Who", "Where", "問東西用 What", "🍎"], ["___ is my bag? It is on the bed.", "Where", "Who", "What", "問地方用 Where", "👜"], ["___ is that boy? He is Tom.", "Who", "What", "Where", "問人用 Who", "👦"], ["___ is the ball? It is under the chair.", "Where", "Who", "What", "問地方用 Where", "⚽"], ["___ is this? It is a kite.", "What", "Who", "Where", "問東西用 What", "🪁"], ["___ is the bird? It is in the tree.", "Where", "Who", "What", "問地方用 Where", "🌳"], ["___ is that? It is a plane.", "What", "Who", "Where", "問東西用 What", "✈️"], ["___ is your teacher? She is Miss Lin.", "Who", "What", "Where", "問人用 Who", "👩‍🏫"]];
  const ASK2 = [["What is your name?", "My name is Amy.", "I am seven.", "It is red.", "問名字", "👧"], ["How old are you?", "I am seven.", "I am fine.", "My name is Amy.", "問幾歲", "🎂"], ["How are you?", "I am fine.", "I am a girl.", "It is a cat.", "問好不好", "😀"], ["Where is the dog?", "It is in the box.", "It is brown.", "It is a dog.", "問在哪裡", "🐶"], ["What color is it?", "It is red.", "It is big.", "It is a ball.", "問顏色", "🔴"], ["Who is he?", "He is my dad.", "He is tall.", "He is in the car.", "問他是誰", "👨"], ["Do you like milk?", "Yes, I do.", "Yes, I am.", "It is milk.", "問喜不喜歡", "🥛"], ["Can you swim?", "Yes, I can.", "Yes, it is.", "I am a fish.", "問會不會", "🏊"], ["What time is it?", "It is six o'clock.", "It is Monday.", "It is sunny.", "問幾點", "⏰"], ["What day is it?", "It is Monday.", "It is hot.", "It is six o'clock.", "問星期幾", "📅"], ["Is it a cat?", "No, it is a dog.", "No, I can't.", "Yes, I do.", "問是不是貓", "🐶"], ["How is the weather?", "It is rainy.", "It is a cat.", "I am eight.", "問天氣", "🌧️"]];
  const HOW = [["How ___ cats do you see? Three.", "many", "old", "big", "問幾個：How many", "🐱🐱🐱"], ["How ___ are you? I am seven.", "old", "many", "tall", "問幾歲：How old", "🎂"], ["What ___ is it? It is blue.", "color", "time", "name", "問顏色：What color", "🟦"], ["What ___ is it? It is two o'clock.", "time", "color", "name", "問幾點：What time", "🕑"], ["What is your ___? I am Amy.", "name", "time", "color", "問名字：What is your name", "👧"], ["How ___ stars do you see? Two.", "many", "old", "much", "問幾個：How many", "⭐⭐"], ["How ___ is it? Ten dollars.", "much", "many", "old", "問多少錢：How much", "💰"], ["What ___ is it? It is Friday.", "day", "time", "color", "問星期幾：What day", "📅"], ["How ___ is your grandma? She is sixty.", "old", "many", "much", "問幾歲：How old", "👵"], ["What ___ is your hat? It is red.", "color", "day", "time", "問顏色：What color", "👒"], ["How ___ is the cake? Five dollars.", "much", "many", "old", "問多少錢：How much", "🎂"], ["How ___ apples do you have? Four.", "many", "much", "old", "問幾個：How many", "🍎"]];
  const SEASON = [["It is cold. I make a snowman.", "winter", "冬天堆雪人", "⛄"], ["It is hot. I swim in the sea.", "summer", "夏天游泳", "🏖️"], ["The flowers open. It is warm.", "spring", "春天花開了", "🌷"], ["The leaves are red. It is cool.", "fall", "秋天葉子變紅", "🍁"], ["I eat ice cream in the hot sun.", "summer", "夏天吃冰", "🍦"], ["I wear a coat and gloves.", "winter", "冬天穿外套戴手套", "🧤"], ["Baby birds hatch. New leaves come out. It is warm.", "spring", "春天小鳥出生、長新葉", "🐣"], ["The leaves fall down from the trees.", "fall", "秋天葉子掉下來", "🍂"], ["Christmas is here. It is cold.", "winter", "聖誕節在冬天", "🎄"], ["We eat watermelon on the hot beach.", "summer", "夏天吃西瓜", "🍉"]];
  const HOLIDAY = [["Christmas is in ___.", "December", "June", "March", "聖誕節在 12 月", "🎄"], ["Halloween is in ___.", "October", "May", "January", "萬聖節在 10 月", "🎃"], ["New Year's Day is in ___.", "January", "July", "October", "元旦在 1 月", "🎆"], ["Mother's Day is in ___.", "May", "December", "September", "母親節在 5 月", "💐"], ["In Taiwan, Father's Day is in ___.", "August", "January", "April", "台灣的爸爸節在 8 月", "👨"], ["In Taiwan, Children's Day is in ___.", "April", "August", "November", "台灣的兒童節在 4 月", "🎈"], ["In Taiwan, the new school year starts in ___.", "September", "May", "July", "台灣的學校 9 月開學", "🏫"], ["The first month is ___.", "January", "December", "May", "第一個月是 1 月", "1️⃣"], ["The last month is ___.", "December", "January", "June", "最後一個月是 12 月", "📅"], ["Valentine's Day is in ___.", "February", "June", "November", "西洋情人節在 2 月", "💝"]];
  const WRITE1 = [["My cat is big.", "🐱"], ["I like milk.", "🥛"], ["She is my mom.", "👩"], ["We go to school.", "🏫"], ["The dog can run.", "🐶"], ["It is a red car.", "🚗"], ["He has a ball.", "⚽"], ["You are my friend.", "👭"], ["This is a book.", "📖"], ["They are happy.", "😀"], ["The sun is hot.", "☀️"], ["My hat is blue.", "🧢"]];
  const WRITE2 = [["Is it a cat", "?", "問句用問號", "🐱"], ["I like apples", ".", "普通的句子用句號", "🍎"], ["Where is my hat", "?", "問句用問號", "🎩"], ["She is my sister", ".", "普通的句子用句號", "👧"], ["Can you swim", "?", "問句用問號", "🏊"], ["We play in the park", ".", "普通的句子用句號", "🌳"], ["What is your name", "?", "問句用問號", "👋"], ["The bus is yellow", ".", "普通的句子用句號", "🚌"], ["Do you like milk", "?", "問句用問號", "🥛"], ["I go to bed at nine", ".", "普通的句子用句號", "🛏️"], ["How old are you", "?", "問句用問號", "🎂"], ["He has two dogs", ".", "普通的句子用句號", "🐶"]];
  const WRITE4 = [["I am Amy.", "i am Amy.", "I am amy.", "I 和名字都要大寫", "👧"], ["Tom and I play.", "Tom and i play.", "tom and I play.", "I 和名字都要大寫", "👦"], ["Today is Monday.", "Today is monday.", "today is Monday.", "星期幾要大寫", "📅"], ["I live in Taiwan.", "I live in taiwan.", "i live in Taiwan.", "地名要大寫", "🏝️"], ["My birthday is in May.", "My birthday is in may.", "my birthday is in May.", "月份要大寫", "🎂"], ["This is Miss Lin.", "This is miss lin.", "this is Miss Lin.", "名字要大寫", "👩‍🏫"], ["We play on Sunday.", "We play on sunday.", "we play on Sunday.", "星期幾要大寫", "🌳"], ["Ben is my dog.", "ben is my dog.", "Ben is My dog.", "名字大寫，my 不用", "🐶"], ["I like English.", "I like english.", "i like English.", "English 要大寫", "🔤"], ["It is cold in January.", "It is cold in january.", "it is cold in January.", "月份要大寫", "❄️"], ["Can I see Lily?", "Can i see Lily?", "Can I see lily?", "I 和名字都要大寫", "👭"], ["Mia is seven.", "mia is seven.", "Mia is Seven.", "名字大寫，seven 不用", "7️⃣"]];
  const SHP = [["circle", "圓形"], ["square", "正方形"], ["triangle", "三角形"]], PEN = [["#ff6b6b", "紅色"], ["#4dabf7", "藍色"], ["#ffd43b", "黃色"], ["#51cf66", "綠色"]];
  const huntSvg = (l) => `<svg class="cal-svg" viewBox="0 0 320 204" role="img" aria-label="好多圖形">${l.map(([s, c], i) => { const x = 42 + (i % 4) * 79, y = 36 + Math.floor(i / 4) * 66, a = `fill="${PEN[c][0]}" stroke="#2b3a55" stroke-width="2.5"`; return s === 0 ? `<circle cx="${x}" cy="${y}" r="24" ${a}/>` : s === 1 ? `<rect x="${x - 22}" y="${y - 22}" width="44" height="44" ${a}/>` : `<path d="M${x} ${y - 26} l27 48 h-54 Z" ${a}/>`; }).join("")}</svg>`;

  // Easy games, sixth set
  const ZHENG = ["M10 12 H70", "M40 12 V68", "M40 38 H66", "M20 38 V68", "M6 68 H74"]; // the five strokes of 正, in writing order
  const zheng = (n) => `<svg class="zheng" viewBox="0 0 80 80" aria-hidden="true"><path d="M10 12 H70 M40 12 V68 M40 38 H66 M20 38 V68 M6 68 H74" stroke="#e9ecef" stroke-width="7" fill="none"/><path d="${ZHENG.slice(0, n).join(" ")}" stroke="#e8590c" stroke-width="8" fill="none" stroke-linecap="round"/></svg>`;
  const tallyHtml = (n) => `<span class="tally" role="img" aria-label="正字記號">${Array.from({ length: Math.ceil(n / 5) }, (_, i) => zheng(Math.min(5, n - i * 5))).join("")}</span>`;
  const SHAPE3D = { 球: `<circle cx="60" cy="60" r="42" fill="#74c0fc"/><ellipse cx="60" cy="60" rx="42" ry="13" fill="none" stroke-dasharray="5 5"/>`, 圓柱: `<path d="M26 28 V92 A34 12 0 0 0 94 92 V28" fill="#8ce99a"/><ellipse cx="60" cy="28" rx="34" ry="12" fill="#d3f9d8"/>`, 正方體: `<path d="M20 42 H78 V100 H20 Z" fill="#ffd43b"/><path d="M20 42 L42 20 H100 L78 42 Z" fill="#fff3bf"/><path d="M78 42 L100 20 V78 L78 100 Z" fill="#fab005"/>`, 圓錐: `<path d="M60 14 L24 90 A36 12 0 0 0 96 90 Z" fill="#ffa8a8"/>`, 長方體: `<path d="M8 52 H88 V92 H8 Z" fill="#b197fc"/><path d="M8 52 L30 32 H112 L88 52 Z" fill="#e5dbff"/><path d="M88 52 L112 32 V72 L88 92 Z" fill="#9775fa"/>` };
  const shape3dSvg = (k) => `<svg class="solid" viewBox="0 0 120 112" aria-hidden="true"><g stroke="#2b3a55" stroke-width="3" stroke-linejoin="round">${SHAPE3D[k]}</g></svg>`;
  const SOLID1 = [["⚽", "球"], ["🏀", "球"], ["🎾", "球"], ["🍊", "球"], ["🥫", "圓柱"], ["🔋", "圓柱"], ["🥁", "圓柱"], ["🎲", "正方體"], ["🧊", "正方體"], ["🧱", "長方體"], ["🚌", "長方體"], ["🧃", "長方體"]];
  const SOLID3 = [["哪一個不管怎麼放都會滾？", "球", "正方體", "長方體", "球整個都是圓的"], ["哪一個躺下來會滾、站著不會滾？", "圓柱", "球", "正方體", "圓柱站著時底下是平的"], ["哪一個完全不會滾？", "正方體", "球", "圓柱", "正方體每一面都是平的"], ["哪一個頭是尖尖的？", "圓錐", "圓柱", "球", "圓錐像冰淇淋甜筒"], ["哪一個上下都是一樣大的圓形？", "圓柱", "圓錐", "正方體", "圓柱像罐頭"], ["哪一個每一面都是一樣大的正方形？", "正方體", "長方體", "圓柱", "正方體像骰子"], ["哪一個沒有平平的面？", "球", "圓柱", "圓錐", "球沒有平面"], ["哪一個最不容易疊高？", "球", "正方體", "長方體", "球會滾走"], ["哪一個像長長的磚塊？", "長方體", "球", "圓錐", "磚塊是長方體"], ["哪一個像生日帽？", "圓錐", "正方體", "球", "生日帽是尖尖的圓錐"]];
  const SOLID4 = [["正方體有幾個面？", "正方體", "6 個", "4 個", "8 個", "上下、前後、左右，一共 6 個"], ["長方體有幾個面？", "長方體", "6 個", "4 個", "5 個", "上下、前後、左右，一共 6 個"], ["從正上面看圓柱，會看到什麼形狀？", "圓柱", "圓形", "正方形", "三角形", "圓柱的上面是圓形"], ["從正上面看正方體，會看到什麼形狀？", "正方體", "正方形", "圓形", "三角形", "每一面都是正方形"], ["球不管從哪裡看，都是什麼形狀？", "球", "圓形", "正方形", "三角形", "球怎麼看都是圓的"], ["圓柱有幾個圓形的面？", "圓柱", "2 個", "1 個", "4 個", "上面一個，下面一個"], ["圓錐有幾個圓形的面？", "圓錐", "1 個", "2 個", "3 個", "只有底下那一個"], ["用正方體的一面沾顏料蓋章，會印出什麼？", "正方體", "正方形", "圓形", "三角形", "每一面都是正方形"], ["用圓柱站著沾顏料蓋章，會印出什麼？", "圓柱", "圓形", "正方形", "三角形", "底下是圓形"], ["正方體有幾個尖尖的角？", "正方體", "8 個", "6 個", "4 個", "上面 4 個，下面 4 個"]];
  const FAM = [["mother", "媽媽", "👩"], ["father", "爸爸", "👨"], ["sister", "姐姐或妹妹", "👧"], ["brother", "哥哥或弟弟", "👦"], ["grandma", "奶奶或外婆", "👵"], ["grandpa", "爺爺或外公", "👴"], ["baby", "寶寶", "👶"]];
  const FAM2 = [["This is my grandma. She has a cat.", "👵🐱", "👴🐱", "👵🐶", "奶奶有一隻貓"], ["My father has a car.", "👨🚗", "👩🚗", "👨🚲", "爸爸有一台車"], ["My sister likes apples.", "👧🍎", "👦🍎", "👧🍌", "姐姐喜歡蘋果"], ["My brother has a ball.", "👦⚽", "👧⚽", "👦🎈", "弟弟有一顆球"], ["My mother reads a book.", "👩📖", "👨📖", "👩🎸", "媽媽在看書"], ["The baby drinks milk.", "👶🥛", "👦🥛", "👶🍎", "寶寶喝牛奶"], ["My grandpa has a dog.", "👴🐶", "👵🐶", "👴🐱", "爺爺有一隻狗"], ["My mother likes flowers.", "👩🌷", "👵🌷", "👩🍕", "媽媽喜歡花"], ["My father plays the guitar.", "👨🎸", "👩🎸", "👨⚽", "爸爸彈吉他"], ["My grandma makes a cake.", "👵🎂", "👩🎂", "👵🍕", "奶奶做蛋糕"]];
  const FAM3 = [["My mother's mother is my ___.", "grandma", "sister", "father", "媽媽的媽媽是外婆", "👵"], ["My father's father is my ___.", "grandpa", "brother", "mother", "爸爸的爸爸是爺爺", "👴"], ["She is a girl. We have the same mom. She is my ___.", "sister", "brother", "grandma", "同一個媽媽的女生", "👧"], ["He is a boy. We have the same mom. He is my ___.", "brother", "sister", "grandpa", "同一個媽媽的男生", "👦"], ["He is very little. He drinks milk. He is a ___.", "baby", "father", "grandpa", "很小，只喝奶", "👶"], ["Mom and ___ love me.", "Dad", "chair", "desk", "爸爸媽媽愛我", "👨"], ["My grandpa and ___ are old.", "grandma", "baby", "sister", "爺爺和奶奶年紀大", "👵"], ["My mother is a woman. My father is a ___.", "man", "girl", "baby", "爸爸是男人", "👨"], ["My sister is a girl. My brother is a ___.", "boy", "girl", "woman", "哥哥弟弟是男生", "👦"], ["This is my ___. She is my dad's mom.", "grandma", "sister", "baby", "爸爸的媽媽是奶奶", "👵"]];
  const CLAP = [["cat", "🐱"], ["dog", "🐶"], ["sun", "☀️"], ["fish", "🐟"], ["bus", "🚌"], ["star", "⭐"], ["ap·ple", "🍎"], ["rab·bit", "🐰"], ["ti·ger", "🐯"], ["mon·key", "🐵"], ["pen·cil", "✏️"], ["pan·da", "🐼"], ["ba·na·na", "🍌"], ["el·e·phant", "🐘"], ["but·ter·fly", "🦋"], ["um·brel·la", "☂️"], ["di·no·saur", "🦕"], ["po·ta·to", "🥔"]].map(([w, e]) => ({ w: w.replace(/·/g, ""), parts: w.split("·"), e }));
  const CLAPS = ["👏", "👏👏", "👏👏👏"];
  const COMBO = [["sun", "flower", "☀️", "🌸", "🌻", "向日葵"], ["rain", "bow", "🌧️", "🎀", "🌈", "彩虹"], ["cup", "cake", "🥤", "🍰", "🧁", "杯子蛋糕"], ["snow", "man", "❄️", "👨", "⛄", "雪人"], ["basket", "ball", "🧺", "⚽", "🏀", "籃球"], ["tooth", "brush", "🦷", "🖌️", "🪥", "牙刷"], ["butter", "fly", "🧈", "🪰", "🦋", "蝴蝶"], ["lady", "bug", "👩", "🐛", "🐞", "瓢蟲"], ["pan", "cake", "🍳", "🍰", "🥞", "鬆餅"], ["water", "melon", "💧", "🍈", "🍉", "西瓜"], ["key", "board", "🔑", "📋", "⌨️", "鍵盤"], ["mail", "box", "✉️", "📦", "📫", "信箱"], ["fire", "man", "🔥", "👨", "👨‍🚒", "消防員"], ["hand", "bag", "✋", "🛍️", "👜", "手提包"], ["sun", "glasses", "☀️", "👓", "🕶️", "太陽眼鏡"], ["tea", "pot", "🍵", "🍲", "🫖", "茶壺"]];
  const COMBO4 = [["I see a ___ after the rain.", "rainbow", "snowman", "keyboard", "下雨後有彩虹", "🌧️"], ["We make a ___ in the snow.", "snowman", "sunflower", "teapot", "在雪地堆雪人", "❄️"], ["I brush my teeth with a ___.", "toothbrush", "handbag", "pancake", "用牙刷刷牙", "🦷"], ["The ___ has pretty wings.", "butterfly", "mailbox", "basketball", "蝴蝶有漂亮的翅膀", "🌸"], ["It is sunny. I wear ___.", "sunglasses", "snowman", "pancakes", "太陽大，戴太陽眼鏡", "☀️"], ["Put the letter in the ___.", "mailbox", "teapot", "watermelon", "信放進信箱", "✉️"], ["A ___ is big, green and sweet.", "watermelon", "keyboard", "fireman", "西瓜又大又綠又甜", "😋"], ["I eat a ___ for breakfast.", "pancake", "basketball", "ladybug", "早餐吃鬆餅", "🍽️"], ["The ___ puts out the fire.", "fireman", "cupcake", "rainbow", "消防員滅火", "🔥"], ["The ___ is a tall yellow flower.", "sunflower", "handbag", "snowman", "向日葵是高高的黃花", "🌼"], ["Mom has tea in the ___.", "teapot", "ladybug", "toothbrush", "茶在茶壺裡", "🍵"], ["The little red ___ has black spots.", "ladybug", "keyboard", "pancake", "瓢蟲有黑點點", "🍃"]];

  // Easy games, seventh set
  // One word and four choices: picture to word, or listen and find the picture
  const placeQ = (bank, title) => {
    const alike = ["living room", "chair", "TV", "library", "school"], [w, zh, e] = pick(bank), l = shuffle([[w, zh, e], ...shuffle(bank.filter((x) => x[0] !== w && !(alike.includes(w) && alike.includes(x[0])))).slice(0, 3)]);
    return Math.random() < 0.5 ? { prompt: `${qText(title)}${emo(e)}`, options: l.map((x) => ({ label: `<span style="${fontKid}">${x[0]}</span>`, value: x[0], speak: x[0], cls: "word long" })), answer: w, answerText: `${w}（${zh}）`, speak: w }
      : { prompt: `${qText("聽一聽，選出圖片")}${enText(w, "sentence clap-word")}${sayBtn(w)}${revealZh(zh)}`, options: l.map((x) => ({ label: `<span class="big-emoji">${x[2]}</span>`, value: x[0], aria: x[1] })), answer: w, answerText: `${w}（${zh}）`, speak: w, autoSpeak: true };
  };
  const pyrHtml = (rows) => `<div class="pyr" role="img" aria-label="數字金字塔">${rows.map((r) => `<div>${r.map((x) => `<b class="${x === "?" ? "ask" : ""}">${x}</b>`).join("")}</div>`).join("")}</div>`;
  const stickSvg = (l) => `<svg class="stick-svg" viewBox="0 0 320 ${l.length * 62 + 6}" role="img" aria-label="用方格量長短">${l.map(([n, c], i) => { const y = i * 62 + 6; return `<rect x="6" y="${y}" width="${n * 30}" height="24" rx="8" fill="${c}" stroke="#2b3a55" stroke-width="2.5"/>${Array.from({ length: n }, (_, k) => `<rect x="${6 + k * 30}" y="${y + 28}" width="30" height="22" fill="#fff" stroke="#2b3a55" stroke-width="2"/>`).join("")}`; }).join("")}</svg>`;
  const STICKS = [["紅緞帶", "#ff6b6b"], ["藍緞帶", "#4dabf7"], ["黃緞帶", "#ffd43b"], ["綠緞帶", "#51cf66"]];
  const HOUSE1 = [["kitchen", "廚房", "🍳"], ["bedroom", "臥室", "🛏️"], ["bathroom", "浴室", "🛁"], ["living room", "客廳", "🛋️"], ["garden", "花園", "🌷"], ["door", "門", "🚪"], ["window", "窗戶", "🪟"], ["chair", "椅子", "🪑"], ["house", "房子", "🏠"], ["TV", "電視", "📺"]];
  const HOUSE2 = [["I sleep in the ___.", "bedroom", "kitchen", "garden", "在臥室睡覺", "🛏️"], ["I take a bath in the ___.", "bathroom", "living room", "kitchen", "在浴室洗澡", "🛁"], ["Dad cooks in the ___.", "kitchen", "bedroom", "bathroom", "在廚房煮飯", "🍳"], ["We watch TV in the ___.", "living room", "bathroom", "garden", "在客廳看電視", "📺"], ["The flowers grow in the ___.", "garden", "bedroom", "bathroom", "花長在花園裡", "🌷"], ["The sofa is in the ___.", "living room", "kitchen", "garden", "沙發在客廳", "🛋️"], ["My bed is in the ___.", "bedroom", "garden", "kitchen", "床在臥室", "🛏️"], ["The pan is in the ___.", "kitchen", "bathroom", "bedroom", "鍋子在廚房", "🍳"], ["Open the ___ and come in.", "door", "chair", "bed", "打開門進來", "🚪"], ["Sit on the ___, please.", "chair", "window", "door", "請坐在椅子上", "🪑"], ["I brush my teeth in the ___.", "bathroom", "garden", "bedroom", "在浴室刷牙", "🪥"], ["I see the moon from my ___.", "window", "spoon", "shoe", "從窗戶看月亮", "🌙"]];
  const HOUSE3 = [["Mom is cooking. Where is she?", "kitchen", "bedroom", "garden", "煮飯在廚房"], ["The baby is sleeping. Where is he?", "bedroom", "kitchen", "bathroom", "睡覺在臥室"], ["Dad is washing his hair. Where is he?", "bathroom", "living room", "garden", "洗頭在浴室"], ["Grandma waters the flowers. Where is she?", "garden", "bathroom", "bedroom", "澆花在花園"], ["We sit on the sofa and watch TV. Where are we?", "living room", "bathroom", "garden", "看電視在客廳"], ["I am in bed with my teddy bear. Where am I?", "bedroom", "garden", "kitchen", "在床上是臥室"], ["The dog digs under the tree. Where is it?", "garden", "bedroom", "bathroom", "樹在花園"], ["My sister brushes her teeth. Where is she?", "bathroom", "garden", "living room", "刷牙在浴室"], ["Dad makes soup in a big pot. Where is he?", "kitchen", "bathroom", "bedroom", "煮湯在廚房"], ["Grandpa reads on the sofa. Where is he?", "living room", "kitchen", "bathroom", "沙發在客廳"]];
  const HOUSE4 = [["There is a cat under the bed. Where is the cat?", "under the bed", "on the bed", "in the bath", "貓在床底下", "🐱"], ["There are two apples on the table. How many apples?", "two", "one", "three", "桌上有兩顆蘋果", "🍎"], ["My room has a red door. What color is the door?", "red", "blue", "green", "門是紅色的", "🚪"], ["The kitchen is big. The bathroom is small. Which is small?", "the bathroom", "the kitchen", "the garden", "浴室比較小", "🛁"], ["There are three chairs and one table. How many chairs?", "three", "one", "two", "有三張椅子", "🪑"], ["The ball is in the box. The box is in the garden. Where is the box?", "in the garden", "in the bedroom", "on the bed", "箱子在花園", "📦"], ["Mom is in the kitchen. Dad is in the garden. Who is in the garden?", "Dad", "Mom", "Grandma", "爸爸在花園", "🌷"], ["I have a blue bed and a yellow lamp. What is yellow?", "the lamp", "the bed", "the door", "檯燈是黃色的", "💡"], ["My sister is sleeping. Please be quiet. Who is sleeping?", "my sister", "my dad", "my dog", "姐姐在睡覺", "😴"], ["The window is open. I am cold. What is open?", "the window", "the door", "the box", "窗戶開著", "🪟"]];
  const SENSE1 = [["I see with my ___.", "eyes", "ears", "nose", "用眼睛看", "👀"], ["I hear with my ___.", "ears", "eyes", "hands", "用耳朵聽", "👂"], ["I smell with my ___.", "nose", "ears", "feet", "用鼻子聞", "👃"], ["I eat with my ___.", "mouth", "nose", "eyes", "用嘴巴吃", "👄"], ["I clap with my ___.", "hands", "feet", "ears", "用手拍手", "👏"], ["I run with my ___.", "legs", "hands", "eyes", "用腿跑步", "🏃"], ["I bite with my ___.", "teeth", "ears", "hands", "用牙齒咬", "🦷"], ["I kick the ball with my ___.", "foot", "nose", "mouth", "用腳踢球", "⚽"], ["I wear a hat on my ___.", "head", "foot", "hand", "帽子戴在頭上", "👒"], ["I wear gloves on my ___.", "hands", "feet", "ears", "手套戴在手上", "🧤"]];
  const SENSE2 = [["Listen! I ___ a bird.", "hear", "smell", "eat", "聽到小鳥", "🐦"], ["Look! I ___ a rainbow.", "see", "hear", "smell", "看到彩虹", "🌈"], ["Yum! I ___ the cookies.", "smell", "hear", "read", "聞到餅乾", "🍪"], ["I ___ the soft cat with my hand.", "touch", "hear", "see", "用手摸貓", "🐱"], ["I ___ the soup with my tongue.", "taste", "hear", "see", "用舌頭嚐湯", "🍲"], ["I ___ the stars at night.", "see", "smell", "taste", "晚上看星星", "⭐"], ["I ___ the music.", "hear", "taste", "smell", "聽到音樂", "🎵"], ["I ___ the flowers with my nose.", "smell", "hear", "read", "用鼻子聞花", "🌷"], ["Do not ___ the fire! It is hot.", "touch", "see", "hear", "不要摸火", "🔥"], ["I ___ the bell. Ding dong!", "hear", "taste", "smell", "聽到鈴聲", "🔔"]];
  const SENSE3 = [["Ice is ___.", "cold", "hot", "loud", "冰是冷的", "🧊"], ["Fire is ___.", "hot", "cold", "wet", "火是熱的", "🔥"], ["A lemon is ___.", "sour", "loud", "soft", "檸檬是酸的", "🍋"], ["Candy is ___.", "sweet", "wet", "loud", "糖果是甜的", "🍬"], ["A rock is ___.", "hard", "soft", "sweet", "石頭是硬的", "🪨"], ["A teddy bear is ___.", "soft", "hard", "sour", "小熊軟軟的", "🧸"], ["A drum is ___.", "loud", "sweet", "cold", "鼓聲很大", "🥁"], ["Rain is ___.", "wet", "dry", "hot", "雨是濕的", "🌧️"], ["The sun is ___.", "bright", "dark", "cold", "太陽很亮", "☀️"], ["The night is ___.", "dark", "bright", "sweet", "晚上很暗", "🌙"]];
  const SENSE4 = [["It is red, round and sweet. I eat it.", "🍎", "🍋", "🧊", "紅紅圓圓甜甜的是蘋果"], ["It is yellow and sour.", "🍋", "🍓", "🥦", "黃黃酸酸的是檸檬"], ["It is cold and white. It falls in winter.", "❄️", "🔥", "🌻", "冬天下的雪"], ["It is soft and says meow.", "🐱", "🐶", "🪨", "喵喵叫的貓"], ["It is loud. Boom, boom! I hit it.", "🥁", "📖", "🧸", "咚咚咚的鼓"], ["It is hot and yellow. It is in the sky.", "☀️", "🌙", "🍌", "天上熱熱的太陽"], ["It is cold and sweet. I lick it.", "🍦", "☕", "🍞", "冰冰甜甜的冰淇淋"], ["It smells good. It is pink. It is in the garden.", "🌸", "🧦", "🍕", "花園裡香香的花"], ["It is hard and gray. It is on the ground.", "🪨", "☁️", "🍓", "地上硬硬的石頭"], ["I hear tick-tock. It tells the time.", "⏰", "🔔", "🎸", "滴答滴答的時鐘"]];
  const TOWN = [["school", "學校", "🏫"], ["hospital", "醫院", "🏥"], ["park", "公園", "🌳"], ["library", "圖書館", "📚"], ["zoo", "動物園", "🦁"], ["bank", "銀行", "🏦"], ["farm", "農場", "🚜"], ["beach", "海邊", "🏖️"], ["bakery", "麵包店", "🥐"], ["station", "車站", "🚉"]];
  const TOWN2 = [["I am sick. I go to the ___.", "hospital", "zoo", "beach", "生病去醫院", "🤒"], ["I want to read books. I go to the ___.", "library", "farm", "bank", "看書去圖書館", "📖"], ["I want to see lions. I go to the ___.", "zoo", "bakery", "school", "看獅子去動物園", "🦁"], ["I want some bread. I go to the ___.", "bakery", "library", "zoo", "買麵包去麵包店", "🥐"], ["I want to swim in the sea. I go to the ___.", "beach", "bank", "library", "去海邊游泳", "🌊"], ["I take a train at the ___.", "station", "bakery", "beach", "在車站搭火車", "🚂"], ["I play on the swings in the ___.", "park", "hospital", "bank", "在公園盪鞦韆", "🌳"], ["I study at ___.", "school", "farm", "beach", "在學校上課", "✏️"], ["I see cows and pigs on the ___.", "farm", "bank", "school", "農場有牛和豬", "🐮"], ["Mom gets money at the ___.", "bank", "zoo", "park", "在銀行領錢", "💵"]];
  const TOWN3 = [["A doctor works in a ___.", "hospital", "farm", "zoo", "醫生在醫院工作", "👩‍⚕️"], ["A teacher works in a ___.", "school", "bakery", "bank", "老師在學校工作", "👩‍🏫"], ["A farmer works on a ___.", "farm", "beach", "station", "農夫在農場工作", "👨‍🌾"], ["A baker makes bread in a ___.", "bakery", "library", "park", "麵包師在麵包店", "🥖"], ["A zookeeper feeds animals in a ___.", "zoo", "bank", "library", "動物園管理員", "🐘"], ["The nurse is in the ___.", "hospital", "bakery", "farm", "護理師在醫院", "🩺"], ["Be quiet in the ___, please.", "library", "park", "beach", "圖書館要安靜", "🤫"], ["We make a sandcastle at the ___.", "beach", "bank", "school", "在海邊堆沙堡", "🏖️"], ["We have a picnic in the ___.", "park", "hospital", "bank", "在公園野餐", "🧺"], ["The train stops at the ___.", "station", "bakery", "farm", "火車停在車站", "🚆"]];

  // Easy games, eighth set
  const FACES = ["👧", "👦", "👵", "👴", "🐶", "🐱", "🐰", "🐻"];
  const faces = (n) => `<div class="hide-row" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<span>${FACES[i % FACES.length]}</span>`).join("")}</div>`;
  const busHtml = (l) => `<div class="bus-row" role="img" aria-label="${l.map((x) => x.join(" ")).join("，")}">${l.map(([t, n]) => `<span class="${n === "?" ? "ask" : ""}"><i>${t}</i><b>${n}</b></span>`).join("")}</div>`;
  const CUPS = [["紅色", "#ff6b6b"], ["黃色", "#ffd43b"], ["綠色", "#51cf66"]];
  const cupSvg = (l) => `<svg class="cup-svg" viewBox="0 0 330 150" role="img" aria-label="三個杯子的水">${l.map(([h, c], i) => { const x = 15 + i * 110; return `<rect x="${x + 6}" y="${132 - h * 20}" width="68" height="${h * 20}" fill="#74c0fc"/><path d="M${x} 8 L${x + 4} 136 Q${x + 4} 142 ${x + 12} 142 H${x + 68} Q${x + 76} 142 ${x + 76} 136 L${x + 80} 8" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`; }).join("")}</svg>`;
  const pourHtml = (l) => `<div class="pour">${l.map(([t, n]) => `<div><b>${t}</b><span aria-hidden="true">${"🥛".repeat(n)}</span></div>`).join("")}</div>`;
  const seatHtml = (g) => `<div class="seat" role="img" aria-label="座位表">${g.map((r, i) => `<div><b>第 ${i + 1} 排</b>${r.map((x) => `<span>${x}</span>`).join("")}</div>`).join("")}</div>`;
  const CAN1 = [["A bird can ___.", "fly", "read", "drive", "小鳥會飛", "🐦"], ["A fish can ___.", "swim", "fly", "walk", "魚會游泳", "🐟"], ["A rabbit can ___.", "hop", "fly", "read", "兔子會跳", "🐰"], ["A monkey can ___.", "climb", "fly", "drive", "猴子會爬樹", "🐵"], ["A horse can ___.", "run", "fly", "read", "馬會跑", "🐴"], ["A duck can ___.", "swim", "drive", "write", "鴨子會游泳", "🦆"], ["A bee can ___.", "fly", "sing", "read", "蜜蜂會飛", "🐝"], ["A frog can ___.", "jump", "fly", "drive", "青蛙會跳", "🐸"], ["A girl can ___.", "read", "fly", "hop to the moon", "女孩會看書", "👧"], ["A dog can ___.", "run", "read", "fly", "狗會跑", "🐶"]];
  const CAN2 = [["Which animal can fly?", "🦋", "🐟", "🐢", "蝴蝶會飛"], ["Which animal can swim?", "🐬", "🐔", "🦋", "海豚會游泳"], ["Which animal can hop?", "🐰", "🐍", "🐟", "兔子會跳"], ["Which animal can climb a tree?", "🐿️", "🐟", "🐄", "松鼠會爬樹"], ["Which animal cannot walk?", "🐟", "🐶", "🐘", "魚不會走路"], ["Which animal can give us milk?", "🐄", "🐸", "🐝", "乳牛給我們牛奶"], ["Which animal can lay eggs?", "🐔", "🐶", "🐱", "母雞會下蛋"], ["Which animal can make honey?", "🐝", "🐞", "🐜", "蜜蜂會做蜂蜜"], ["Which animal can run very fast?", "🐆", "🐌", "🐢", "獵豹跑得很快"], ["Which animal can fly at night?", "🦉", "🐷", "🐢", "貓頭鷹晚上會飛"]];
  const CAN3 = [["Can a fish swim?", 1, "魚會游泳", "🐟"], ["Can a dog fly?", 0, "狗不會飛", "🐶"], ["Can a bird fly?", 1, "小鳥會飛", "🐦"], ["Can a cat read?", 0, "貓不會看書", "🐱"], ["Can a frog jump?", 1, "青蛙會跳", "🐸"], ["Can a pig fly?", 0, "豬不會飛", "🐷"], ["Can a snake run?", 0, "蛇沒有腳，不會跑", "🐍"], ["Can a monkey climb?", 1, "猴子會爬", "🐵"], ["Can a duck swim?", 1, "鴨子會游泳", "🦆"], ["Can an elephant hop?", 0, "大象不會跳", "🐘"], ["Can a horse run?", 1, "馬會跑", "🐴"], ["Can a cow drive a car?", 0, "牛不會開車", "🐮"]];
  const CAN4 = [["I can swim. I can walk, too. I say quack.", "🦆", "🐟", "🐱", "會游泳又會走路的鴨子"], ["I can hop. I have long ears.", "🐰", "🐸", "🐶", "長耳朵的兔子"], ["I can jump and swim. I am green.", "🐸", "🐰", "🦆", "綠綠的青蛙"], ["I can fly. I make honey.", "🐝", "🐦", "🦋", "會做蜂蜜的蜜蜂"], ["I cannot run fast. My house is on my back.", "🐢", "🐴", "🐷", "背著家的烏龜"], ["I can climb trees. I love bananas.", "🐵", "🐱", "🐍", "愛吃香蕉的猴子"], ["I can swim, but I cannot walk.", "🐟", "🦆", "🐸", "魚只會游泳"], ["I can fly, but I cannot sing. My wings are pretty.", "🦋", "🐦", "🐥", "翅膀漂亮的蝴蝶"], ["I can run fast. You can ride me.", "🐴", "🐢", "🐔", "可以騎的馬"], ["I can see at night. I can fly.", "🦉", "🐶", "🐝", "晚上看得見的貓頭鷹"]];
  const FUN1 = [["soccer", "足球", "⚽"], ["basketball", "籃球", "🏀"], ["kite", "風箏", "🪁"], ["bike", "腳踏車", "🚲"], ["puzzle", "拼圖", "🧩"], ["teddy bear", "玩具熊", "🧸"], ["robot", "機器人", "🤖"], ["drum", "鼓", "🥁"], ["balloon", "氣球", "🎈"], ["guitar", "吉他", "🎸"], ["tennis", "網球", "🎾"]];
  const FUN2 = [["I can ___ a bike.", "ride", "eat", "fly", "騎腳踏車用 ride", "🚲"], ["Let's ___ a kite.", "fly", "ride", "read", "放風箏用 fly", "🪁"], ["Let's ___ soccer.", "play", "fly", "read", "踢足球用 play", "⚽"], ["I ___ a book.", "read", "ride", "play", "看書用 read", "📖"], ["I ___ a picture.", "draw", "ride", "eat", "畫圖用 draw", "🎨"], ["Let's ___ a song.", "sing", "draw", "ride", "唱歌用 sing", "🎤"], ["I ___ the drum.", "play", "read", "wear", "打鼓用 play", "🥁"], ["Let's ___ a sandcastle.", "make", "eat", "ride", "堆沙堡用 make", "🏖️"], ["I ___ a horse.", "ride", "read", "draw on", "騎馬用 ride", "🐴"], ["Let's ___ TV.", "watch", "eat", "ride", "看電視用 watch", "📺"], ["We ___ in the pool.", "swim", "read", "ride", "在泳池游泳", "🏊"]];
  const FUN3 = [["Let's play soccer!", "Great! I have a ball.", "It is a cat.", "I am seven.", "有球可以一起踢", "⚽"], ["Can I play with you?", "Sure! Come here.", "It is red.", "Good night.", "歡迎一起玩", "👧"], ["It's my turn!", "OK. Go ahead!", "I am hungry.", "It is a bus.", "輪到你了，請開始", "🎲"], ["Do you like puzzles?", "Yes, I do.", "It is Monday.", "I am a girl.", "喜歡拼圖", "🧩"], ["What do you want to play?", "Hide-and-seek!", "Two apples.", "At seven.", "想玩捉迷藏", "🙈"], ["Look at my new bike!", "Wow! It's nice.", "Good night.", "I am ten.", "稱讚新腳踏車", "🚲"], ["I can't find my doll.", "Let me help you.", "Happy birthday!", "It is hot.", "幫忙找娃娃", "🧸"], ["You win!", "Yay! Thank you.", "I am sorry, it's a dog.", "It is blue.", "贏了說謝謝", "🏆"], ["Can we share the blocks?", "Yes! Let's build a house.", "No, it is a fish.", "I am eight.", "一起分享積木", "🏠"], ["It's time to go home.", "OK. Bye-bye!", "It is a kite.", "I like red.", "要回家了說再見", "👋"]];
  const FUN4 = [["Amy has a kite. It is windy. What can Amy do?", "Fly the kite", "Go to bed", "Eat the kite", "有風可以放風箏", "🪁"], ["It is raining. Ben cannot go out. What can Ben do?", "Do a puzzle at home", "Swim in the park", "Ride his bike", "下雨在家拼圖", "🌧️"], ["Mia can play music. Her instrument has six strings. What does she play?", "The guitar", "The drum", "Soccer", "六條弦的是吉他", "🎵"], ["Tom and Ann play a game. Ann wins. Who is happy?", "Ann", "The ball", "The dog", "安贏了很開心", "🏆"], ["Leo plays soccer on Sunday. Today is Sunday. What does Leo do?", "He plays soccer", "He goes to school", "He sleeps all day", "星期天踢足球", "📅"], ["I have two balls. My sister has none. What can I do?", "Share with her", "Run away", "Hide the balls", "分享一顆給妹妹", "👭"], ["Lily can ride a bike. Her brother cannot. Who can ride?", "Lily", "Her brother", "The baby", "莉莉會騎車", "🚲"], ["It is hot. We want to swim. Where can we go?", "To the pool", "To the library", "To bed", "游泳去泳池", "🏊"], ["Sam paints a red car and a blue car. How many cars?", "Two", "One", "Three", "一共兩台車", "🎨"], ["We play hide-and-seek. Mom is behind the door. Who is hiding?", "Mom", "Dad", "The cat", "媽媽躲在門後", "🚪"]];
  const SIZE1 = [["An elephant is ___.", "big", "small", "short", "大象很大", "🐘"], ["An ant is ___.", "small", "big", "tall", "螞蟻很小", "🐜"], ["A giraffe is ___.", "tall", "short", "small", "長頸鹿很高", "🦒"], ["A snake is ___.", "long", "tall", "round", "蛇很長", "🐍"], ["A ball is ___.", "round", "long", "tall", "球是圓的", "⚽"], ["A turtle is ___.", "slow", "fast", "tall", "烏龜很慢", "🐢"], ["A rocket is ___.", "fast", "slow", "small", "火箭很快", "🚀"], ["A whale is ___.", "big", "small", "short", "鯨魚很大", "🐳"], ["A feather is ___.", "light", "heavy", "big", "羽毛很輕", "🪶"], ["A train is ___.", "long", "small", "round", "火車很長", "🚆"]];
  const SIZE2 = [["The elephant is ___ than the mouse.", "bigger", "smaller", "shorter", "大象比老鼠大", "🐘🐭"], ["The mouse is ___ than the elephant.", "smaller", "bigger", "taller", "老鼠比大象小", "🐭🐘"], ["The giraffe is ___ than the dog.", "taller", "shorter", "smaller", "長頸鹿比狗高", "🦒🐶"], ["The turtle is ___ than the rabbit.", "slower", "faster", "taller", "烏龜比兔子慢", "🐢🐰"], ["The plane is ___ than the car.", "faster", "slower", "smaller", "飛機比汽車快", "✈️🚗"], ["The train is ___ than the bus.", "longer", "shorter", "smaller", "火車比公車長", "🚆🚌"], ["The sun is ___ than the ice.", "hotter", "colder", "smaller", "太陽比冰熱", "☀️🧊"], ["The apple is ___ than the watermelon.", "smaller", "bigger", "longer", "蘋果比西瓜小", "🍎🍉"], ["The snail is ___ than the horse.", "slower", "faster", "bigger", "蝸牛比馬慢", "🐌🐴"], ["Grandpa is ___ than the boy.", "older", "younger", "smaller", "爺爺比男孩年紀大", "👴👦"]];
  const SIZE3 = [["Which one is the biggest?", "🐘", "🐶", "🐜", "大象最大"], ["Which one is the smallest?", "🐜", "🐱", "🐴", "螞蟻最小"], ["Which one is the fastest?", "🚀", "🚗", "🚲", "火箭最快"], ["Which one is the slowest?", "🐌", "🐴", "🐶", "蝸牛最慢"], ["Which one is the tallest?", "🦒", "🐷", "🐰", "長頸鹿最高"], ["Which one is the coldest?", "🧊", "🍞", "🔥", "冰塊最冷"], ["Which one is the hottest?", "🔥", "🍦", "🍎", "火最熱"], ["Which fruit is the biggest?", "🍉", "🍓", "🍎", "西瓜最大"], ["Which fruit is the smallest?", "🍒", "🍍", "🍉", "櫻桃最小"], ["Which one is the oldest?", "👵", "👧", "👶", "奶奶年紀最大"]];
  const SIZE4 = [["Amy is taller than Ben. Who is taller?", "Amy", "Ben", "The cat", "Amy 比較高"], ["Ben is taller than Amy. Who is shorter?", "Amy", "Ben", "The dog", "Amy 比較矮"], ["The red box is big. The blue box is bigger. Which is bigger?", "The blue box", "The red box", "The green box", "藍箱子比較大"], ["Tom runs fast. Leo runs faster. Who wins?", "Leo", "Tom", "Mom", "Leo 跑得比較快"], ["Mia is six. Lily is eight. Who is older?", "Lily", "Mia", "The baby", "8 歲比 6 歲大"], ["Mia is six. Lily is eight. Who is younger?", "Mia", "Lily", "Grandma", "6 歲比 8 歲小"], ["My bag is heavy. Your bag is light. Whose bag is heavier?", "My bag", "Your bag", "The cat's bag", "我的包比較重"], ["The dog is big. The cow is bigger. The elephant is the biggest. Which is the smallest?", "The dog", "The cow", "The elephant", "三個裡面狗最小"], ["Monday was hot. Today is hotter. Which day is hotter?", "Today", "Monday", "Sunday", "今天比較熱"], ["The pink ribbon is long. The white ribbon is short. Which is longer?", "The pink ribbon", "The white ribbon", "The shoe", "粉紅緞帶比較長"]];
  const readQ = (title, [t, a, w1, w2, zh, e]) => ({ prompt: `${qText(title)}${e ? emo(e) : ""}${enText(t, "sentence")}${sayBtn(t)}${revealZh(zh)}`, options: shuffle([a, w1, w2]).map((x) => ({ label: `<span style="${fontKid}">${esc(x)}</span>`, value: x, speak: x, cls: "sent" })), answer: a, answerText: `${a}（${zh}）`, speak: `${t} ${a}`, cols: 1 });
  const readPic = (title, [t, a, w1, w2, zh]) => ({ prompt: `${qText(title)}${enText(t, "sentence")}${sayBtn(t)}${revealZh(zh)}`, options: emoOpts([a, w1, w2]), answer: a, answerText: zh, speak: t, cols: 3 });

  Object.assign(GEN, {
    bus(lv) {
      const q = (t, pic, n, hi, why) => ({ prompt: `${qText(t)}${pic}`, options: numOpts(n, 0, hi), answer: n, answerText: why });
      if (lv === 1) { const a = rand(1, 6), b = rand(1, 4); return q(`公車上有 ${a} 位，又上來 ${b} 位。現在有幾位？`, `${busHtml([["🚌 車上", a], ["上車", `+${b}`]])}${faces(a)}`, a + b, 12, `${a} + ${b} = ${a + b}`); }
      if (lv === 2) { const a = rand(4, 10), b = rand(1, a - 1); return q(`公車上有 ${a} 位，下車 ${b} 位。車上剩幾位？`, `${busHtml([["🚌 車上", a], ["下車", `−${b}`]])}${faces(a)}`, a - b, 12, `${a} − ${b} = ${a - b}`); }
      if (lv === 3) { const a = rand(4, 12), b = rand(1, a - 1), c = rand(1, 7); return q("先下車，再上車。現在車上有幾位？", busHtml([["🚌 車上", a], ["下車", `−${b}`], ["上車", `+${c}`]]), a - b + c, 20, `${a} − ${b} + ${c} = ${a - b + c}`); }
      const a = rand(2, 12), b = rand(2, 7), up = Math.random() < 0.5 || a <= b, end = up ? a + b : a - b;
      return q("車上原本有幾位？", busHtml([["🚌 原本", "?"], [up ? "上車" : "下車", `${up ? "+" : "−"}${b}`], ["現在", end]]), a, 20, `${end} ${up ? "−" : "+"} ${b} = ${a}`);
    },
    cups(lv) {
      const q = (t, l, n, hi, why) => ({ prompt: `${qText(t)}${pourHtml(l)}`, options: numOpts(n, 0, hi), answer: n, answerText: why });
      if (lv === 1) { const hs = shuffle([1, 2, 3, 4, 5]).slice(0, 3), cs = shuffle(CUPS), most = Math.random() < 0.5, k = hs.indexOf(most ? Math.max(...hs) : Math.min(...hs)); return { prompt: `${qText(`哪一杯水最${most ? "多" : "少"}？`)}<div class="pic wide">${cupSvg(hs.map((h, i) => [h, cs[i][1]]))}</div>`, options: cs.map((c) => ({ label: c[0], value: c[0] })), answer: cs[k][0], answerText: `${cs[k][0]}杯子的水最${most ? "高，所以最多" : "低，所以最少"}`, cols: 3 }; }
      const a = rand(1, 6), b = pick([1, 2, 3, 4, 5, 6].filter((x) => x !== a));
      if (lv === 2) return q("兩瓶水都倒光，一共倒滿幾杯？", [["紅瓶", a], ["藍瓶", b]], a + b, 16, `${a} + ${b} = ${a + b}`);
      if (lv === 3) { const [hi, lo] = a > b ? [["紅瓶", a], ["藍瓶", b]] : [["藍瓶", b], ["紅瓶", a]]; return q(`${hi[0]}比${lo[0]}多裝幾杯？`, [["紅瓶", a], ["藍瓶", b]], hi[1] - lo[1], 10, `${hi[1]} − ${lo[1]} = ${hi[1] - lo[1]}`); }
      const n = rand(2, 5), m = rand(2, 4); return q(`1 瓶水可以倒滿 ${n} 杯。${m} 瓶可以倒滿幾杯？`, [["1 瓶", n]], n * m, 24, `${Array(m).fill(n).join(" + ")} = ${n * m}`);
    },
    seat(lv) {
      const l = shuffle(["🐶", "🐱", "🐰", "🐻", "🐼", "🐸", "🐵", "🦁", "🐷", "🐮", "🐯", "🐨"]), g = [0, 1, 2].map((r) => l.slice(r * 4, r * 4 + 4)), r = rand(0, 2), c = rand(0, 3), e = g[r][c], say = (i, j) => `第 ${i + 1} 排第 ${j + 1} 個`;
      if (lv === 1) return { prompt: `${qText(`${e} 坐在第幾排？`)}${seatHtml(g)}`, options: [1, 2, 3].map((x) => ({ label: `第 ${x} 排`, value: x })), answer: r + 1, answerText: `${e} 坐在第 ${r + 1} 排`, cols: 3 };
      const near = [...new Set([g[r][(c + 1) % 4], g[(r + 1) % 3][c], g[(r + 2) % 3][3 - c], g[r][3 - c]])].filter((x) => x !== e);
      if (lv === 2) return { prompt: `${qText(`從左邊數，${say(r, c)}是誰？`)}${seatHtml(g)}`, options: emoOpts([e, ...near.slice(0, 3)]), answer: e, answerText: `${say(r, c)}是 ${e}` };
      if (lv === 3) { const w = shuffle([[r, (c + 1) % 4], [(r + 1) % 3, c], [(r + 2) % 3, (c + 2) % 4]]); return { prompt: `${qText(`${e} 坐在哪裡？（從左邊數）`)}${seatHtml(g)}`, options: shuffle([[r, c], ...w]).map(([i, j]) => ({ label: say(i, j), value: say(i, j), cls: "sent" })), answer: say(r, c), answerText: `${e} 坐在${say(r, c)}`, cols: 1 }; }
      return { prompt: `${qText(`從右邊數，${say(r, c)}是誰？`)}${seatHtml(g)}`, options: emoOpts([g[r][3 - c], ...[g[r][c], g[(r + 1) % 3][3 - c], g[(r + 2) % 3][3 - c]].filter((x) => x !== g[r][3 - c])]), answer: g[r][3 - c], answerText: `從右邊數，${say(r, c)}是 ${g[r][3 - c]}` };
    },
    snack(lv) {
      const s = pick(["🍪", "🍩", "🧁", "🍓", "🍎"]), kids = (n) => `<div class="hide-row" aria-hidden="true">${"👧👦🐰🐻🐱🐶🐼🐸".match(/./gu).slice(0, n).map((x) => `<span>${x}</span>`).join("")}</div>`, food = (n) => `<div class="hide-row" aria-hidden="true">${Array(n).fill(`<span>${s}</span>`).join("")}</div>`, q = (t, body, n, hi, why) => ({ prompt: `${qText(t)}${body}`, options: numOpts(n, 0, hi), answer: n, answerText: why });
      if (lv === 1) { const k = rand(3, 8), f = rand(1, k - 1); return q("一人吃一個，還少幾個點心？", kids(k) + food(f), k - f, 9, `${k} 位，只有 ${f} 個，還少 ${k - f} 個`); }
      if (lv === 2) { const k = rand(2, 6), f = k + rand(1, 5); return q("一人吃一個，會剩下幾個點心？", kids(k) + food(f), f - k, 9, `${f} − ${k} = ${f - k}`); }
      if (lv === 3) { const k = rand(2, 6), e = pick([2, 2, 3]); return q(`一人要吃 ${e} 個，一共要準備幾個？`, kids(k), k * e, 20, `${Array(k).fill(e).join(" + ")} = ${k * e}`); }
      const k = rand(2, 4), e = rand(2, 3), left = rand(0, k - 1), f = k * e + left; return q(`${f} 個點心，${k} 位分一樣多。一人最多分到幾個？`, kids(k) + food(f), e, 9, left ? `一人 ${e} 個，還剩 ${left} 個` : `一人 ${e} 個，剛好分完`);
    },
    cando(lv) {
      if (lv === 1) { const b = deal("can1", CAN1); return blankQ("它會做什麼？", b, emo(b[5])); }
      if (lv === 3) { const [t, y, zh, e] = deal("can3", CAN3); return readQ("會不會呢？選出回答", [t, y ? "Yes, it can." : "No, it can't.", y ? "No, it can't." : "Yes, it can.", "It is a hat.", zh, e]); }
      return readPic(lv === 2 ? "讀一讀，是哪一個？" : "猜猜我是誰？", deal(`can${lv}`, lv === 2 ? CAN2 : CAN4));
    },
    fun(lv) {
      if (lv === 1) return placeQ(FUN1, "這是什麼？");
      if (lv === 2) { const b = deal("fun2", FUN2); return blankQ("選出對的動作", b, emo(b[5])); }
      return readQ(lv === 3 ? "朋友這樣說，要怎麼回答？" : "讀一讀，回答問題", deal(`fun${lv}`, lv === 3 ? FUN3 : FUN4));
    },
    bigger(lv) {
      if (lv <= 2) { const b = deal(`size${lv}`, lv === 1 ? SIZE1 : SIZE2); return blankQ(lv === 1 ? "它是什麼樣子？" : "比一比，選哪一個？", b, lv === 1 ? emo(b[5]) : `<div class="hide-box" aria-hidden="true">${b[5]}</div>`); }
      return lv === 3 ? readPic("誰是第一名？", deal("size3", SIZE3)) : readQ("讀一讀，比一比", deal("size4", SIZE4));
    },
    hide(lv) {
      const e = pick(["🍪", "🍓", "🎈", "⭐", "🧁", "🍬"]), row = (n, x = e) => `<div class="hide-row" aria-hidden="true">${Array.from({ length: n }, () => `<span>${x}</span>`).join("")}</div>`, q = (t, body, n, hi, why) => ({ prompt: `${qText(t)}${body}`, options: numOpts(n, 0, hi), answer: n, answerText: why });
      if (lv <= 2) { const all = lv === 1 ? rand(4, 10) : rand(11, 18), h = rand(1, Math.min(9, all - 1)); return q(`一共有 ${all} 個，禮物盒裡藏了幾個？`, `${row(all - h)}<div class="hide-box" aria-hidden="true">🎁</div>`, h, 12, `${all} − ${all - h} = ${h}`); }
      if (lv === 3) { const all = rand(6, 14), h = rand(1, Math.min(8, all - 1)); return q(`本來有 ${all} 個，現在剩下這些。被拿走了幾個？`, row(all - h), h, 12, `${all} − ${all - h} = ${h}`); }
      const all = rand(4, 9), h = rand(1, all - 1), n = h * 10; return { prompt: `${qText(`一包 10 個，一共有 ${all * 10} 個。盒子裡藏了幾個？`)}<div class="skip-row" aria-hidden="true">${Array(all - h).fill(`<span>${e}<b>10</b></span>`).join("")}</div><div class="hide-box" aria-hidden="true">🎁</div>`, options: nOpts(n, [n + 10, n - 10, h, n + 20]), answer: n, answerText: `${all * 10} − ${(all - h) * 10} = ${n}` };
    },
    pyramid(lv) {
      const t = lv === 1 ? "下面兩個數字加起來，就是上面的數字。? 是多少？" : "? 是多少？下面兩個加起來，就是上面那個！", q = (rows, n, hi, why) => ({ prompt: `${qText(t)}${pyrHtml(rows)}`, options: numOpts(n, 0, hi), answer: n, answerText: why });
      if (lv <= 2) { const a = lv === 1 ? rand(1, 5) : rand(4, 9), b = lv === 1 ? rand(1, 5) : rand(4, 9); return q([["?"], [a, b]], a + b, 20, `${a} + ${b} = ${a + b}`); }
      if (lv === 3) { const a = rand(1, 5), b = rand(1, 4), c = rand(1, 5); return q([["?"], [a + b, b + c], [a, b, c]], a + 2 * b + c, 20, `${a + b} + ${b + c} = ${a + 2 * b + c}`); }
      const a = rand(2, 9), b = rand(2, 9); return q([[a + b], shuffle([a, "?"])], b, 18, `${a + b} − ${a} = ${b}`);
    },
    clips(lv) {
      const [A, B, C] = shuffle(STICKS), pic = (l) => `<div class="pic wide">${stickSvg(l)}</div>`, q = (t, l, n, hi, why) => ({ prompt: `${qText(t)}${pic(l)}`, options: numOpts(n, 0, hi), answer: n, answerText: why }), name = (l, a, why) => ({ options: l.map((x) => ({ label: `${x[0]}色`, value: x })), answer: a, answerText: why, cols: 3 });
      if (lv === 1) { const n = rand(2, 10); return q(`${A[0]}跟幾個方格一樣長？`, [[n, A[1]]], n, 12, `${A[0]}是 ${n} 格長`); }
      const [a, b, c] = shuffle([3, 4, 5, 6, 7, 8, 9]);
      if (lv === 2) { const long = Math.random() < 0.5, l = [[a, A], [b, B], [c, C]], m = l.reduce((x, y) => ((long ? y[0] > x[0] : y[0] < x[0]) ? y : x)); return { prompt: `${qText(`哪一條最${long ? "長" : "短"}？`)}${pic(l.map(([n, x]) => [n, x[1]]))}`, ...name(l.map((x) => x[1][0]), m[1][0], l.map(([n, x]) => `${x[0]} ${n} 格`).join("、")) }; }
      if (lv === 3) { const [hi, lo] = a > b ? [[a, A], [b, B]] : [[b, B], [a, A]]; return q(`${hi[1][0]}比${lo[1][0]}長幾格？`, shuffle([hi, lo]).map(([n, x]) => [n, x[1]]), hi[0] - lo[0], 10, `${hi[0]} − ${lo[0]} = ${hi[0] - lo[0]}`); }
      return q("兩條接起來，一共幾格長？", [[a, A[1]], [b, B[1]]], a + b, 20, `${a} + ${b} = ${a + b}`);
    },
    later(lv) {
      const h = rand(1, 12), up = (x) => ((x - 1 + 24) % 12) + 1, half = lv === 4 && Math.random() < 0.5, nm = (x, hf) => `${up(x)} 點${hf ? "半" : ""}`, q = (t, m, a, w, why) => ({ prompt: `${qText(t)}<div class="pic">${clockSvg(h, m)}</div>`, options: shuffle([a, ...[...new Set(w)].filter((x) => x !== a).slice(0, 3)]).map((x) => ({ label: x, value: x })), answer: a, answerText: why });
      if (lv === 1) return q("再過 1 個小時，會是幾點？", 0, nm(h + 1), [nm(h), nm(h - 1), nm(h + 2)], `${h} 點再過 1 小時，是 ${nm(h + 1)}`);
      if (lv === 2) { const k = rand(2, 4); return q(`再過 ${k} 個小時，會是幾點？`, 0, nm(h + k), [nm(h + k - 1), nm(h + k + 1), nm(h)], `從 ${h} 點往後數 ${k} 個，是 ${nm(h + k)}`); }
      if (lv === 3) return q("再過半個小時，會是幾點？", 0, nm(h, 1), [nm(h + 1), nm(h + 1, 1), nm(h - 1, 1)], `半個小時長針走半圈，是 ${nm(h, 1)}`);
      return half ? q("再過半個小時，會是幾點？", 30, nm(h + 1), [nm(h), nm(h + 1, 1), nm(h + 2)], `${nm(h, 1)}再過半小時，是 ${nm(h + 1)}`) : q("1 個小時以前，是幾點？", 0, nm(h - 1), [nm(h + 1), nm(h), nm(h - 2)], `${h} 點的前 1 小時，是 ${nm(h - 1)}`);
    },
    house(lv) {
      if (lv === 1) return placeQ(HOUSE1, "這是哪裡？是什麼？");
      if (lv === 2) { const b = deal("house2", HOUSE2); return blankQ("選出對的地方或東西", b, emo(b[5])); }
      const [t, a, w1, w2, zh, e] = deal(`house${lv}`, lv === 3 ? HOUSE3 : HOUSE4);
      return { prompt: `${qText(lv === 3 ? "讀一讀，在哪裡？" : "讀一讀，回答問題")}${e ? emo(e) : ""}${enText(t, "sentence")}${sayBtn(t)}${revealZh(zh)}`, options: shuffle([a, w1, w2]).map((x) => ({ label: `<span style="${fontKid}">${x}</span>`, value: x, speak: x, cls: "sent" })), answer: a, answerText: `${a}（${zh}）`, speak: `${t} ${a}`, cols: 1 };
    },
    senses(lv) {
      if (lv === 4) { const [t, a, w1, w2, zh] = deal("sense4", SENSE4); return { prompt: `${qText("讀一讀，猜猜是什麼？")}${enText(t, "sentence")}${sayBtn(t)}${revealZh(zh)}`, options: emoOpts([a, w1, w2]), answer: a, answerText: zh, speak: t, cols: 3 }; }
      const b = deal(`sense${lv}`, [SENSE1, SENSE2, SENSE3][lv - 1]); return blankQ(["用身體的哪裡？", "看、聽、聞、嚐、摸，選哪一個？", "看、摸、吃、聽起來怎麼樣？"][lv - 1], b, emo(b[5]));
    },
    town(lv) {
      if (lv === 1) return placeQ(TOWN, "這是什麼地方？");
      if (lv < 4) { const b = deal(`town${lv}`, lv === 2 ? TOWN2 : TOWN3); return blankQ(lv === 2 ? "要去哪裡？" : "在哪裡呢？", b, emo(b[5])); }
      const l = shuffle(TOWN).slice(0, 3), mid = Math.random() < 0.5, t = mid ? `What is between the ${l[0][0]} and the ${l[2][0]}?` : `The ${l[0][0]} is on the left. What is on the right?`, a = mid ? l[1] : l[2];
      return { prompt: `${qText(mid ? "看地圖，中間（between）是什麼？" : "看地圖，右邊（right）是什麼？")}<div class="town-row" aria-hidden="true">${l.map((x) => `<span>${x[2]}</span>`).join("")}</div>${enText(t, "sentence")}${sayBtn(t)}`, options: wordOpts(a[0], l.map((x) => x[0]), 3, "sent"), answer: a[0], answerText: `${a[0]}（${a[1]}）`, speak: `${t} The ${a[0]}.`, cols: 1 };
    },
    tally(lv) {
      const q = (t, body, n, hi, why) => ({ prompt: `${qText(t)}${body}`, options: numOpts(n, 0, hi), answer: n, answerText: why });
      if (lv <= 2) { const n = lv === 1 ? rand(1, 9) : rand(10, 25), r = n % 5; return q("一個正字是 5，一共記了幾個？", `<div class="tally-box">${tallyHtml(n)}</div>`, n, 30, n < 5 ? `還沒寫滿一個正字，有 ${n} 筆，是 ${n}` : `${Math.floor(n / 5)} 個正字${r ? `，再加 ${r} 筆` : ""}，是 ${n}`); }
      const f = shuffle([["🍎", "蘋果"], ["🍌", "香蕉"], ["🍓", "草莓"], ["🍇", "葡萄"]]).slice(0, 3), v = shuffle(Array.from({ length: 13 }, (_, i) => i + 3)).slice(0, 3), box = `<div class="tally-box">${f.map((x, i) => `<div class="tally-row"><span>${x[0]}</span>${tallyHtml(v[i])}</div>`).join("")}</div>`;
      if (lv === 3) { const most = Math.random() < 0.5, a = f[v.indexOf(most ? Math.max(...v) : Math.min(...v))]; return { prompt: `${qText(`看看紀錄，哪一個最${most ? "多" : "少"}？`)}${box}`, options: emoOpts(f.map((x) => x[0])), answer: a[0], answerText: f.map((x, i) => `${x[1]} ${v[i]}`).join("、"), cols: 3 }; }
      const [i, j] = v[0] > v[1] ? [0, 1] : [1, 0];
      return Math.random() < 0.5 ? q(`${f[i][1]}比${f[j][1]}多幾個？`, box, v[i] - v[j], 20, `${v[i]} − ${v[j]} = ${v[i] - v[j]}`) : q(`${f[i][1]}和${f[j][1]}一共幾個？`, box, v[i] + v[j], 35, `${v[i]} + ${v[j]} = ${v[i] + v[j]}`);
    },
    guess(lv) {
      const q = (l, n, hi, why) => ({ prompt: `${qText("猜猜我是幾？")}<div class="clues">${l.map((x) => `<div>💡 ${x}</div>`).join("")}</div>`, options: numOpts(n, 0, hi), answer: n, answerText: why });
      if (lv === 1) { const n = rand(2, 9); return Math.random() < 0.5 ? q([`我比 ${n - 1} 大`, `我比 ${n + 1} 小`], n, 12, `${n - 1}、${n}、${n + 1}`) : q([n > 5 ? `我比 ${n - 1} 多 1` : `我比 ${n + 1} 少 1`], n, 12, n > 5 ? `${n - 1} 的下一個是 ${n}` : `${n + 1} 的前一個是 ${n}`); }
      if (lv === 2) { const a = rand(2, 9), up = Math.random() < 0.5; return up ? q([`我比 10 多 ${a}`], 10 + a, 20, `10 + ${a} = ${10 + a}`) : q([`我比 20 少 ${a}`], 20 - a, 20, `20 − ${a} = ${20 - a}`); }
      const t = rand(2, 9), o = rand(1, 9), n = t * 10 + o, swap = [n, ...new Set([o * 10 + t, n + 10, n - 10, n + 1, n - 1])].filter((x, i) => (i === 0 || x !== n) && x > 0 && x < 100), opt = (r) => ({ ...r, options: nOpts(n, swap.slice(1)) });
      if (lv === 3) return opt(q([`我的十位是 ${t}`, `我的個位是 ${o}`], n, 99, `${t} 個十和 ${o} 個一，是 ${n}`));
      return Math.random() < 0.5 ? opt(q([`我在 ${t * 10} 和 ${t * 10 + 10} 中間`, `我的個位是 ${o}`], n, 99, `十位是 ${t}，個位是 ${o}，是 ${n}`)) : opt(q([`我有 ${t} 個十`, `再加 ${o} 個一`], n, 99, `${t * 10} + ${o} = ${n}`));
    },
    parity(lv) {
      const odd = Math.random() < 0.5, nm = odd ? "單數" : "雙數", ok = (n) => (n % 2 === 1) === odd, why = "兩個兩個一組，剛好分完是雙數，剩一個是單數";
      if (lv === 1) { const e = pick(["🐶", "🐱", "🐰", "🐻", "🐼", "🐥"]), a = pick([2, 3, 4]) * 2 - (odd ? 1 : 0), w = shuffle(odd ? [2, 4, 6, 8] : [3, 5, 7]).slice(0, 2), row = (n) => `<span class="pairs">${Array.from({ length: Math.ceil(n / 2) }, (_, i) => `<i>${e.repeat(Math.min(2, n - i * 2))}</i>`).join("")}</span>`; return { prompt: qText(odd ? "兩個兩個牽手，哪一排有一隻沒有伴？" : "兩個兩個牽手，哪一排每一隻都有伴？"), options: shuffle([a, ...w]).map((n) => ({ label: row(n), value: n, aria: `${n} 個`, cls: "sent" })), answer: a, answerText: `${a} 隻，${odd ? "有一隻沒有伴，是單數" : "每隻都有伴，是雙數"}`, cols: 1 }; }
      if (lv <= 3) { const hi = lv === 2 ? 10 : 99, lo = lv === 2 ? 1 : 11, all = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)), a = all.find(ok); return { prompt: `${qText(`哪一個是${nm}？`)}`, options: shuffle([a, ...all.filter((n) => !ok(n)).slice(0, 3)]).map((n) => ({ label: n, value: n })), answer: a, answerText: lv === 2 ? why : `看個位：${a} 的個位是 ${a % 10}，是${nm}` }; }
      const s = rand(1, 40) * 2 + (odd ? 1 : 0), l = [s, s + 2, s + 4], n = s + 6; return { prompt: `${qText(`${nm}排隊，下一個是幾？`)}<div class="q-equation long-eq">${l.join("、")}、?</div>`, options: nOpts(n, [n + 1, n - 1, n + 2, n + 3]), answer: n, answerText: `${nm}每次多 2，${s + 4} + 2 = ${n}` };
    },
    solid(lv) {
      const K = Object.keys(SHAPE3D), pics = (l) => l.map((k) => ({ label: shape3dSvg(k), value: k, aria: k, cls: "pic-opt" }));
      if (lv === 1) { const [e, a] = deal("solid1", SOLID1), no = { 正方體: "長方體", 長方體: "正方體" }[a], w = shuffle(K.filter((k) => k !== a && k !== no)).slice(0, 3); return { prompt: `${qText("它的形狀像哪一個？")}${emo(e)}`, options: pics(shuffle([a, ...w])), answer: a, answerText: `像${a}` }; }
      if (lv === 2) { const a = pick(K); return { prompt: `${qText("這個立體形狀叫什麼名字？")}<div class="pic">${shape3dSvg(a)}</div>`, options: shuffle([a, ...shuffle(K.filter((k) => k !== a)).slice(0, 3)]).map((k) => ({ label: k, value: k })), answer: a, answerText: `這是${a}` }; }
      if (lv === 3) { const [t, a, w1, w2, why] = deal("solid3", SOLID3); return { prompt: qText(t), options: pics(shuffle([a, w1, w2])), answer: a, answerText: `${a}：${why}`, cols: 3 }; }
      const [t, k, a, w1, w2, why] = deal("solid4", SOLID4); return { prompt: `${qText(t)}<div class="pic">${shape3dSvg(k)}</div>`, options: shuffle([a, w1, w2]).map((x) => ({ label: x, value: x })), answer: a, answerText: `${a}，${why}`, cols: 3 };
    },
    family(lv) {
      if (lv === 1) { const [w, zh, e] = pick(FAM), rev = Math.random() < 0.5, alike = { mother: "sister", sister: "mother", father: "brother", brother: "father" }[w], l = shuffle(FAM.filter((x) => x[0] !== w && x[0] !== alike)).slice(0, 3); return rev ? { prompt: `${qText("這是誰？選出英文")}${emo(e)}`, options: wordOpts(w, [w, ...l.map((x) => x[0])]), answer: w, answerText: `${w}（${zh}）`, speak: w } : { prompt: `${qText("聽一聽，是哪一位家人？")}${enText(w)}${sayBtn(w)}${revealZh(zh)}`, options: emoOpts([e, ...l.map((x) => x[2])]), answer: e, answerText: `${w}（${zh}）`, speak: w, autoSpeak: true }; }
      if (lv === 2) { const [t, a, w1, w2, zh] = deal("fam2", FAM2); return { prompt: `${qText("讀一讀，是哪一張圖？")}${enText(t, "sentence")}${sayBtn(t)}${revealZh(zh)}`, options: shuffle([a, w1, w2]).map((x) => ({ label: `<span class="big-emoji">${x}</span>`, value: x, aria: x, cls: "pair-opt" })), answer: a, answerText: `${t}（${zh}）`, speak: t, cols: 3 }; }
      if (lv === 3) { const b = deal("fam3", FAM3); return blankQ("猜猜是哪一位家人？", b, emo("🤔")); }
      const nm = pick(["Amy", "Mia", "Lily", "Ben"]), W = ["zero", "one", "two", "three", "four"], a = rand(1, 3), b = pick([1, 2, 3, 4].filter((x) => x !== a)), p = (w, n) => `${W[n]} ${w}${n > 1 ? "s" : ""}`, bro = Math.random() < 0.5, t = `${nm} has ${p("brother", a)} and ${p("sister", b)}.`, n = bro ? a : b, ask = `How many ${bro ? "brothers" : "sisters"}?`;
      return { prompt: `${qText(`讀一讀，有幾個${bro ? "兄弟（brothers）" : "姐妹（sisters）"}？`)}${enText(`${t} ${ask}`, "sentence")}${sayBtn(`${t} ${ask}`)}`, options: numOpts(n, 0, 6), answer: n, answerText: `${p(bro ? "brother" : "sister", n)}，是 ${n} 個`, speak: t };
    },
    clap(lv) {
      const c = deal("clap", CLAP), n = c.parts.length, dots = c.parts.join("·"), why = `${dots}，拍 ${n} 下`;
      if (lv <= 2) return { prompt: `${qText("唸唸看，這個字要拍幾下手？")}${emo(c.e)}${enText(lv === 1 ? dots : c.w, "sentence clap-word")}${sayBtn(c.w)}`, options: CLAPS.map((x, i) => ({ label: `<span class="claps">${x}</span>`, value: i + 1, aria: `拍 ${i + 1} 下` })), answer: n, answerText: why, speak: c.w, autoSpeak: true, cols: 3 };
      if (lv === 3) { const w = shuffle(CLAP.filter((x) => x.parts.length !== n)).slice(0, 2); return { prompt: `${qText(`哪一個字要拍 ${n} 下手？`)}<div class="claps">${CLAPS[n - 1]}</div>`, options: shuffle([c, ...w]).map((x) => ({ label: `${x.e} <span style="${fontKid}">${x.w}</span>`, value: x.w, speak: x.w, cls: "sent" })), answer: c.w, answerText: why, speak: c.w, cols: 1 }; }
      const l = CLAP.filter((x) => x.parts.length > 1), d = deal("clap4", l), k = rand(0, d.parts.length - 1), a = d.parts[k], w = [...new Set(l.filter((x) => x !== d).flatMap((x) => x.parts))].filter((x) => x !== a && !d.parts.includes(x));
      return { prompt: `${qText("聽一聽，少了哪一段？")}${emo(d.e)}${enText(d.parts.map((x, i) => (i === k ? "＿" : x)).join(" · "), "sentence clap-word")}${sayBtn(d.w)}`, options: wordOpts(a, [a, ...shuffle(w).slice(0, 2)]), answer: a, answerText: `${d.parts.join("·")}，${d.w}`, speak: d.w, autoSpeak: true, cols: 3 };
    },
    combo(lv) {
      if (lv === 4) { const b = deal("combo4", COMBO4); return blankQ("哪一個合體字放進去才對？", b, emo(b[5])); }
      const c = deal(`combo${lv}`, COMBO), [a, b, ea, eb, e, zh] = c, w = a + b, two = `<div class="twin-row" aria-hidden="true">${ea} + ${eb}</div>${enText(`${a} + ${b}`, "sentence")}`, no = []; for (const x of shuffle(COMBO)) if (no.length < 2 && x !== c && x[0] !== a && x[1] !== b && !no.some((y) => y[1] === x[1])) no.push(x);
      if (lv === 1) return { prompt: `${qText("兩個字合起來，會變成什麼？")}${two}${sayBtn(w)}`, options: emoOpts([e, ...no.map((x) => x[4])]), answer: e, answerText: `${a} + ${b} = ${w}（${zh}）`, speak: w, cols: 3 };
      if (lv === 2) return { prompt: `${qText("看圖，選出對的合體字")}${emo(e)}${revealZh(zh)}`, options: shuffle([w, ...no.map((x) => x[0] + x[1])]).map((x) => ({ label: `<span style="${fontKid}">${x}</span>`, value: x, speak: x, cls: "sent" })), answer: w, answerText: `${a} + ${b} = ${w}（${zh}）`, speak: w, cols: 1 };
      return { prompt: `${qText("少了哪一半？")}${emo(e)}${enText(`${w} = ${a} + ?`, "sentence")}${sayBtn(w)}`, options: wordOpts(b, [b, ...no.map((x) => x[1])]), answer: b, answerText: `${a} + ${b} = ${w}（${zh}）`, speak: w, cols: 3 };
    },
    hunt(lv) {
      const l = Array.from({ length: rand(9, 12) }, () => [rand(0, 2), rand(0, 3)]), it = pick(l), pic = `<div class="pic wide">${huntSvg(l)}</div>`;
      const q = (t, n, why) => ({ prompt: `${qText(t)}${pic}`, options: numOpts(n, 0, 12), answer: n, answerText: why }), cnt = (f) => l.filter(f).length;
      if (lv === 1) { const n = cnt((x) => x[0] === it[0]); return q(`有幾個${SHP[it[0]][1]}？`, n, `${SHP[it[0]][1]}有 ${n} 個`); }
      if (lv === 2) { const n = cnt((x) => x[1] === it[1]); return q(`有幾個${PEN[it[1]][1]}的圖形？`, n, `${PEN[it[1]][1]}的有 ${n} 個`); }
      if (lv === 3) { const n = cnt((x) => x[0] === it[0] && x[1] === it[1]); return q(`有幾個${PEN[it[1]][1]}的${SHP[it[0]][1]}？`, n, `顏色和形狀都對的有 ${n} 個`); }
      const c = [0, 1, 2].map((s) => cnt((x) => x[0] === s)), [a, b] = shuffle([0, 1, 2]).slice(0, 2).sort((p, r) => c[r] - c[p]); if (c[a] === c[b]) return GEN.hunt(4);
      return q(`${SHP[a][1]}比${SHP[b][1]}多幾個？`, c[a] - c[b], `${c[a]} − ${c[b]} = ${c[a] - c[b]}`);
    },
    skip(lv) {
      const [e, k, nm, u, who] = lv === 1 ? pick([["🧦🧦", 2, "襪子", "隻"], ["👟👟", 2, "鞋子", "隻"], ["🥢", 2, "筷子", "枝"]]) : lv === 2 ? ["🖐️", 5, "手指", "根"] : lv === 3 ? pick([["🖍️", 10, "蠟筆", "枝"], ["🍬", 10, "糖果", "顆"], ["🍪", 10, "餅乾", "片"]]) : pick([["🍀", 4, "葉子", "片", "一株幸運草"], ["🐶", 4, "腳", "隻", "一隻小狗"], ["🚗", 4, "輪子", "個", "一台車"], ["🐜", 6, "腳", "隻", "一隻螞蟻"]]), g = rand(2, lv === 4 ? 4 : lv === 3 ? 9 : 6), n = g * k;
      const box = `<div class="skip-row" aria-hidden="true">${Array(g).fill(`<span>${e}${lv === 3 ? "<b>10</b>" : ""}</span>`).join("")}</div>`, run = Array.from({ length: g }, (_, i) => (i + 1) * k).join("、");
      return { prompt: `${qText(lv === 3 ? `一包有 10 ${u}${nm}，一共有幾${u}？` : lv === 4 ? `${who}有 ${k} ${u}${nm}，一共有幾${u}${nm}？` : `${k} 個 ${k} 個數，一共有幾${u}${nm}？`)}${box}`, options: nOpts(n, [n + k, n - k, g, n + 1, n - 1]), answer: n, answerText: run };
    },
    fruit(lv) {
      const [A, B] = shuffle(["🍎", "🍌", "🍓", "🍇", "🍊", "🍐"]), a = rand(1, 9), b = rand(1, 9), row = (t) => `<div class="twin-row slim">${t}</div>`, q = (l, n, hi, why) => ({ prompt: `${qText("水果藏著數字，猜猜 ❓ 是多少？")}${l.map(row).join("")}`, options: numOpts(n, 0, hi), answer: n, answerText: why });
      if (lv === 1) return q([`${A} = ${a}`, `${A} + ${b} = ❓`], a + b, 20, `${a} + ${b} = ${a + b}`);
      if (lv === 2) return q([`${A} + ${A} = ${2 * a}`, `${A} = ❓`], a, 12, `${a} + ${a} = ${2 * a}`);
      if (lv === 3) return q([`${A} = ${a}`, `${B} = ${b}`, `${A} + ${B} + 1 = ❓`], a + b + 1, 21, `${a} + ${b} + 1 = ${a + b + 1}`);
      return q([`${A} + ${A} = ${2 * a}`, `${A} + ${B} = ${a + b}`, `${B} = ❓`], b, 12, `${A} 是 ${a}，${a + b} − ${a} = ${b}`);
    },
    life(lv) {
      const b = deal(`life${lv}`, [LIFE1, LIFE2, LIFE3, LIFE4][lv - 1]);
      if (lv === 1 || lv === 3) return { prompt: qText(b[0]), options: emoOpts(b.slice(1, 5)), answer: b[1], answerText: b[5] };
      return { prompt: `${qText(b[0])}${emo("🤔")}`, options: shuffle(b.slice(1, 4)).map((x) => ({ label: x, value: x, cls: "sent" })), answer: b[1], answerText: `${b[1]}：${b[4]}`, cols: 1 };
    },
    whq(lv) {
      if (lv === 1 || lv === 3) { const b = deal(`whq${lv}`, lv === 1 ? WH1 : HOW); return blankQ(lv === 1 ? "What、Who、Where，選哪一個？" : "看回答，問句少了什麼？", b, `<div class="twin-row" aria-hidden="true">${b[5]}</div>`); }
      const [ask, a, w1, w2, zh, e] = deal(`whq${lv}`, ASK2), back = lv === 4, pool = back ? shuffle(ASK2.filter((x) => x[0] !== ask && x[2] !== a && x[3] !== a && x[1] !== a)).slice(0, 2).map((x) => x[0]) : [w1, w2], ans = back ? ask : a;
      return { prompt: `${qText(back ? "看回答，剛剛問了什麼？" : "要怎麼回答？")}${emo(e)}${enText(back ? a : ask, "sentence")}${sayBtn(back ? a : ask)}${revealZh(zh)}`, options: shuffle([ans, ...pool]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${zh}）`, speak: `${ask} ${a}`, cols: 1 };
    },
    season(lv) {
      const SS = [["spring", "🌷", "春天"], ["summer", "🏖️", "夏天"], ["fall", "🍁", "秋天"], ["winter", "⛄", "冬天"]], M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      if (lv === 1) { const s = pick(SS), rev = Math.random() < 0.5, w = shuffle(SS); return rev ? { prompt: `${qText("這是哪一個季節？")}${emo(s[1])}`, options: wordOpts(s[0], SS.map((x) => x[0])), answer: s[0], answerText: `${s[0]}（${s[2]}）`, speak: s[0] } : { prompt: `${qText("聽一聽，選出季節")}${enText(s[0])}${sayBtn(s[0])}${revealZh(s[2])}`, options: w.map((x) => ({ label: `<span class="big-emoji">${x[1]}</span>`, value: x[0], aria: x[2] })), answer: s[0], answerText: `${s[0]}（${s[2]}）`, speak: s[0], autoSpeak: true }; }
      if (lv === 2) { const [t, a, zh, e] = deal("sea2", SEASON); return { prompt: `${qText("讀一讀，是哪個季節？")}${emo(e)}${enText(t, "sentence")}${sayBtn(t)}${revealZh(zh)}`, options: wordOpts(a, SS.map((x) => x[0])), answer: a, answerText: `${a}（${zh}）`, speak: `${t} ${a}` }; }
      if (lv === 3) { const i = rand(0, 10), next = Math.random() < 0.6, a = next ? i + 1 : i, s = next ? `${M[i]} → ?` : `? → ${M[i + 1]}`; return { prompt: `${qText(next ? "下一個月是哪一個？" : "前一個月是哪一個？")}${enText(s, "sentence")}`, options: shuffle([M[a], ...shuffle(M.filter((x) => x !== M[i] && x !== M[i + 1])).slice(0, 2)]).map((x) => ({ label: `${x}（${M.indexOf(x) + 1} 月）`, value: x, speak: x, cls: "sent" })), answer: M[a], answerText: `${M[a]}（${a + 1} 月）`, speak: `${M[i]}, ${M[i + 1]}`, cols: 1 }; }
      const b = deal("sea4", HOLIDAY); return blankQ("這是哪一個月？", b, emo(b[5]));
    },
    write(lv) {
      const q = (t, e, a, w, why) => ({ prompt: `${qText(t)}${emo(e)}`, options: shuffle([a, ...w]).map((x) => ({ label: `<span style="${fontKid}">${esc(x)}</span>`, value: x, cls: "sent" })), answer: a, answerText: `${a}（${why}）`, speak: a, cols: 1 });
      if (lv === 1) { const [s, e] = deal("wr1", WRITE1); return q("只有開頭要大寫，哪一句寫對了？", e, s, [s[0].toLowerCase() + s.slice(1), s.toUpperCase().slice(0, -1) + "."], "開頭大寫，其他字母小寫"); }
      if (lv === 2) { const [s, m, why, e] = deal("wr2", WRITE2); return { prompt: `${qText("句子最後要放什麼？")}${emo(e)}${enText(`${s} __`, "sentence")}`, options: [".", "?", ","].map((x) => ({ label: `<span style="${fontKid}">${x}</span>`, value: x, aria: x === "." ? "句號" : x === "?" ? "問號" : "逗號" })), answer: m, answerText: `${s}${m}（${why}）`, speak: s, cols: 3 }; }
      if (lv === 3) { const [s, e] = deal("wr3", WRITE1), k = s.split(" "), j = (i) => k.slice(0, i).join(" ") + (i ? " " : "") + k[i] + k[i + 1] + (i + 2 < k.length ? " " : "") + k.slice(i + 2).join(" "); return q("字和字中間要空一格，哪一句寫對了？", e, s, [j(0), j(1)], "每個字中間都要空一格"); }
      const [a, w1, w2, why, e] = deal("wr4", WRITE4); return q("哪一句的大寫都寫對了？", e, a, [w1, w2], why);
    },
    robot(lv) {
      const arrows = (l) => l.map((d) => d[0]).join("");
      let x, y, l, end; do {
        x = rand(0, 3); y = rand(0, 3); const [a, b] = shuffle(GO);
        l = lv === 1 ? [a, a] : lv === 2 ? [a, b, pick([a, b])] : lv === 3 ? shuffle([a, a, b]) : [...Array(rand(2, 3)).fill(a), ...Array(rand(1, 2)).fill(b)]; end = walkFrom(x, y, l);
      } while (end === null || end === y * 4 + x || (lv > 1 && l.some((d) => l.some((e) => d[1] + e[1] === 0 && d[2] + e[2] === 0))));
      const at = y * 4 + x;
      if (lv === 3) {
        const w = []; for (let k = 0; w.length < 2 && k < 200; k++) { const [a, b] = shuffle(GO), c = shuffle([a, a, b]), e = walkFrom(x, y, c); if (e !== null && e !== end && !w.some((v) => arrows(v) === arrows(c))) w.push(c); }
        if (w.length < 2) return GEN.robot(lv);
        return { prompt: `${qText("機器人要走到星星，要按哪一排箭頭？")}${mapHtml({ [at]: "🤖", [end]: "⭐" })}`, options: shuffle([l, ...w]).map((c) => ({ label: arrows(c), value: arrows(c), cls: "sent" })), answer: arrows(l), answerText: "一格一格跟著箭頭走走看", cols: 1 };
      }
      const cells = shuffle(Array.from({ length: 16 }, (_, i) => i).filter((i) => i !== at && i !== end)).slice(0, 3), E = shuffle(["🍎", "🎈", "🌷", "🧸", "🍩", "⚽"]).slice(0, 4), m = { [at]: "🤖", [end]: E[0] }; cells.forEach((c, i) => { m[c] = E[i + 1]; });
      const same = l.filter((d) => d === l[0]).length, cmd = lv === 4 ? `${l[0][0]} × ${same}　${l[same][0]} × ${l.length - same}` : arrows(l);
      return { prompt: `${qText("跟著箭頭走，機器人會走到哪裡？")}<div class="twin-row slim" aria-hidden="true">${cmd}</div>${mapHtml(m)}`, options: emoOpts(E), answer: E[0], answerText: lv === 4 ? "× 2 就是走兩格，× 3 就是走三格" : "一個箭頭走一格" };
    },
    cards(lv) {
      if (lv <= 2) { const hi = Math.random() < 0.5, l = shuffle(Array.from({ length: lv === 1 ? 20 : 90 }, (_, i) => i + (lv === 1 ? 1 : 10))).slice(0, 4), a = hi ? Math.max(...l) : Math.min(...l); return { prompt: `${qText(`哪一張數字卡最${hi ? "大" : "小"}？`)}`, options: l.map((v) => ({ label: v, value: v })), answer: a, answerText: `從小到大：${[...l].sort((p, q) => p - q).join("、")}` }; }
      if (lv === 3) { const s = shuffle(Array.from({ length: 90 }, (_, i) => i + 10)).slice(0, 3).sort((p, q) => p - q), up = Math.random() < 0.5, o = up ? s : [...s].reverse(), str = (l) => l.join("、"); return { prompt: `${qText(up ? "哪一排是從小排到大？" : "哪一排是從大排到小？")}`, options: shuffle([o, [o[1], o[0], o[2]], [o[2], o[1], o[0]]]).map((l) => ({ label: str(l), value: str(l), cls: "sent" })), answer: str(o), answerText: `先比十位，再比個位`, cols: 1 }; }
      const [p, q, r] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3).sort((a, b) => b - a), hi = Math.random() < 0.5, a = hi ? p * 10 + q : r * 10 + q, all = [p * 10 + r, q * 10 + p, q * 10 + r, r * 10 + p, hi ? r * 10 + q : p * 10 + q];
      return { prompt: `${qText(`選兩張卡排成兩位數，最${hi ? "大" : "小"}是多少？`)}${boardHtml([shuffle([p, q, r])])}`, options: nOpts(a, all), answer: a, answerText: hi ? `最大的 ${p} 放十位，${q} 放個位` : `最小的 ${r} 放十位，${q} 放個位` };
    },
    equal(lv) {
      const s = (a, b) => `${a} + ${b}`, o = (l) => shuffle(l).map((x) => ({ label: x, value: x, cls: "word" }));
      if (lv === 1) { const n = rand(4, 10), a = rand(1, n - 1), l = [s(a, n - a)]; while (l.length < 4) { const p = rand(1, 7), q = rand(1, 7); if (p + q !== n && !l.includes(s(p, q))) l.push(s(p, q)); } return { prompt: `${qText(`哪一個跟 ${n} 一樣多？`)}`, options: o(l), answer: l[0], answerText: `${l[0]} = ${n}` }; }
      if (lv === 2) { const n = rand(6, 12), ks = shuffle(Array.from({ length: n - 1 }, (_, i) => i + 1)).slice(0, 3), l = ks.map((k) => s(k, n - k)), k = rand(1, n - 2), x = s(k, n - k + pick([1, -1])); return { prompt: `${qText(`有一個不等於 ${n}，是哪一個？`)}`, options: o([x, ...l]), answer: x, answerText: `其他三個都是 ${n}` }; }
      if (lv === 3) { const n = rand(5, 12), a = rand(1, n - 1); let c; do c = rand(1, n - 1); while (c === a); return { prompt: `${qText("兩邊要一樣多，? 是多少？")}<div class="q-equation long-eq">${a} + ${n - a} = ${c} + ?</div>`, options: numOpts(n - c, 0, 14), answer: n - c, answerText: `左邊是 ${n}，${c} + ${n - c} 也是 ${n}` }; }
      const b = rand(1, 6), n = rand(4, 10), c = rand(1, n - 1); return { prompt: `${qText("兩邊要一樣多，? 是多少？")}<div class="q-equation long-eq">${n + b} − ${b} = ${c} + ?</div>`, options: numOpts(n - c, 0, 14), answer: n - c, answerText: `左邊是 ${n}，${c} + ${n - c} 也是 ${n}` };
    },
    shadow(lv) {
      const l = shuffle(SHADE).slice(0, 4), a = l[0], pics = (m) => shuffle(l).map((x) => ({ label: m ? shadowOf(x[0], false, true) : `<span class="big-emoji">${x[0]}</span>`, value: x[1], aria: m ? "影子" : x[1] }));
      if (lv === 2) return { prompt: `${qText(`哪一個是${a[1]}的影子？`)}${emo(a[0])}`, options: pics(true), answer: a[1], answerText: `這是${a[1]}的影子` };
      if (lv === 4) { const two = (x, y) => ({ label: `<span class="big-emoji">${x[0]}${y[0]}</span>`, value: x[1] + y[1], aria: `${x[1]}和${y[1]}`, cls: "pair-opt" }), [p, q, r, t] = l; return { prompt: `${qText("影子是哪兩個？小心，有的倒過來了！")}<div class="shade-two">${shadowOf(p[0], true)}${shadowOf(q[0])}</div>`, options: shuffle([two(p, q), two(p, r), two(t, q), two(r, t)]), answer: p[1] + q[1], answerText: `是${p[1]}和${q[1]}` }; }
      return { prompt: `${qText(lv === 1 ? "這是誰的影子？" : "影子倒過來了！這是誰的影子？")}<div class="shade-two">${shadowOf(a[0], lv === 3)}</div>`, options: pics(false), answer: a[1], answerText: `這是${a[1]}的影子` };
    },
    aan(lv) { const b = deal(`aan${lv}`, [AAN, THIS, PLUR, THERE][lv - 1]); return blankQ(["a、an 還是 two？", "This 還是 These？", "一個還是很多個？", "There is 還是 There are？"][lv - 1], b, `<div class="twin-row" aria-hidden="true">${b[5]}</div>`); },
    spellit(lv) {
      const w3 = (l) => shuffle(l).map((x) => ({ label: `<span style="${fontKid}">${x}</span>`, value: x, cls: "word" }));
      if (lv === 1) { const [w, e, zh] = deal("sp1", CVC); return { prompt: `${qText("看圖，哪一個拼對了？")}${emo(e)}${sayBtn(w)}`, options: w3([w, w[0] + w[2] + w[1], w[1] + w[0] + w[2]]), answer: w, answerText: `${w}（${zh}）`, speak: w, autoSpeak: true, cols: 3 }; }
      if (lv === 2) { const [w, x, y, a, b, c, e, zh] = deal("sp2", SWAP); return { prompt: `${qText(`把 ${w} 的 ${x} 換成 ${y}，會變成哪個字？`)}${emo(e)}`, options: w3([a, b, c]), answer: a, answerText: `${a}（${zh}）`, speak: a, cols: 3 }; }
      if (lv === 3) { const [w, a, b, e, zh] = deal("sp3", MAGICE); return { prompt: `${qText("看圖，哪一個拼對了？")}${emo(e)}${sayBtn(w)}`, options: w3([w, a, b]), answer: w, answerText: `${w}（${zh}）`, speak: w, autoSpeak: true, cols: 3 }; }
      const [w, d, e, zh] = deal("sp4", TEAM), i = w.indexOf(d); return { prompt: `${qText("聽一聽，少了哪兩個字母？")}${emo(e)}<div class="spell" style="${fontKid}">${w.slice(0, i)}<span class="miss">__</span>${w.slice(i + 2)}</div>${sayBtn(w)}`, options: w3(["ee", "oo", "ai", "oa"]), answer: d, answerText: `${w}（${zh}）`, speak: w, autoSpeak: true };
    },
    zoo(lv) {
      if (lv > 1) { const b = deal(`zoo${lv}`, [PARTS, HOMES, SIZE][lv - 2]); return blankQ(["牠長什麼樣子？", "牠住在哪裡？吃什麼？", "比一比，選出對的字"][lv - 2], b, emo(b[5])); }
      const it = deal("zoo1", NOISE), s = `${it[0]} Who am I?`; return { prompt: `${qText("聽聲音，我是哪種動物？")}${enText(s, "sentence")}${sayBtn(s)}`, options: shuffle([it, ...shuffle(NOISE.filter((x) => !(it[1] === "🐍" && x[1] === "🐱") && x !== it)).slice(0, 3)]).map((x) => ({ label: `<span class="big-emoji">${x[1]}</span>`, value: x[0], aria: x[2] })), answer: it[0], answerText: `${it[0]} 是${it[2]}的叫聲`, speak: s, autoSpeak: true };
    },
    mosaic(lv) {
      const opt = (l, vals) => l.map((g, i) => ({ label: tileSvg(g), value: vals ? vals[i] : g.join(""), cls: "pic-opt", aria: `第 ${i + 1} 張` })), show = (g) => `<div class="pic">${tileSvg(g)}</div>`;
      const fill = (ans, extra = []) => { const l = [ans], has = (x) => l.some((y) => y.join() === x.join()); for (const x of extra) if (!has(x)) l.push(x); while (l.length < 4) { const x = nudge(ans); if (!has(x)) l.push(x); } return shuffle(l); };
      if (lv === 1) { const g = mkTile(rand(2, 4)); return { prompt: `${qText("找出一模一樣的拼貼！")}${show(g)}`, options: opt(fill(g)), answer: g.join(""), answerText: "每一格的顏色和位置都一樣" }; }
      if (lv === 2) { const g = mkTile(rand(3, 4)), l = shuffle([["odd", nudge(g)], ["a", g], ["b", g], ["c", g]]); return { prompt: qText("有一張跟其他三張不一樣，是哪一張？"), options: opt(l.map((x) => x[1]), l.map((x) => x[0])), answer: "odd", answerText: "這一張跟其他三張不一樣" }; }
      if (lv === 3) { let g; do g = mkTile(rand(2, 4)); while (flip(g).join() === g.join()); const a = flip(g); return { prompt: `${qText("照鏡子的時候，左邊和右邊會交換。<br>鏡子裡是哪一張？")}${show(g)}`, options: opt(fill(a, [g])), answer: a.join(""), answerText: "左邊和右邊交換了" }; }
      const all = mkTile(5), on = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => all[i])), A = all.map((c, i) => (on.indexOf(i) >= 3 ? 0 : c)), B = all.map((c, i) => (on.indexOf(i) >= 3 ? c : 0));
      return { prompt: `${qText("兩張疊在一起，會變成哪一張？")}<div class="pic wide tiles">${tileSvg(A)}<b>+</b>${tileSvg(B)}</div>`, options: opt(fill(all)), answer: all.join(""), answerText: "兩張的顏色全部都要有" };
    },
    dice(lv) {
      const d = () => rand(1, 6), q = (t, l, n, hi, why) => ({ prompt: `${qText(t)}<div class="pic wide">${diceSvg(l)}</div>`, options: numOpts(n, 1, hi), answer: n, answerText: why });
      if (lv === 1) { const n = d(); return q("骰子是幾點？", [n], n, 6, `是 ${n} 點`); }
      if (lv === 2) { const a = d(), b = d(); return q("兩顆骰子一共幾點？", [a, b], a + b, 12, `${a} + ${b} = ${a + b}`); }
      if (lv === 3) { const [a, b, c, e] = [d(), d(), d(), d()], x = a + b, y = c + e, ans = x > y ? "🐰" : x < y ? "🐻" : "same"; return { prompt: `${qText("誰的點數比較多？")}<div class="dice-row"><span>🐰</span>${diceSvg([a, b])}</div><div class="dice-row"><span>🐻</span>${diceSvg([c, e])}</div>`, options: [{ label: `<span class="big-emoji">🐰</span>`, value: "🐰", aria: "兔子" }, { label: `<span class="big-emoji">🐻</span>`, value: "🐻", aria: "小熊" }, { label: "一樣多", value: "same", cls: "word" }], answer: ans, answerText: `兔子 ${x} 點，小熊 ${y} 點`, cols: 3 }; }
      const l = [d(), d(), d()], n = l[0] + l[1] + l[2]; return q("三顆骰子一共幾點？", l, n, 18, `${l.join(" + ")} = ${n}`);
    },
    eqpic(lv) {
      const e = pick(NICE), row = (h) => `<div class="twin-row slim tiny" aria-hidden="true">${h}</div>`, q = (t, h, a, w, why) => ({ prompt: `${qText(t)}${h}`, options: eqOpts(a, w), answer: a, answerText: why, cols: 1 });
      if (lv === 1) { const a = rand(1, 4), b = rand(1, 4), s = `${a} + ${b} = ${a + b}`; return q("左邊和右邊合起來，是哪一個算式？", row(`${e.repeat(a)} ＋ ${e.repeat(b)}`), s, [`${a} + ${b + 1} = ${a + b + 1}`, `${a + 1} + ${b} = ${a + b + 1}`, `${a + b} + ${b} = ${a + 2 * b}`], `${a} 個和 ${b} 個，一共 ${a + b} 個`); }
      if (lv === 2) { const n = rand(4, 9), b = rand(1, n - 1), s = `${n} − ${b} = ${n - b}`; return q("變淡的不見了，是哪一個算式？", `<div class="twin-row wrap slim" style="white-space:normal" aria-hidden="true">${e.repeat(n - b)}<span class="gone">${e.repeat(b)}</span></div>`, s, [`${n} + ${b} = ${n + b}`, `${n + 1} − ${b} = ${n + 1 - b}`, `${n} − ${b === 1 ? 2 : b - 1} = ${n - (b === 1 ? 2 : b - 1)}`], `本來 ${n} 個，少了 ${b} 個，剩 ${n - b} 個`); }
      if (lv === 3) { const a = rand(2, 9), b = rand(2, 9), n = a + b; return { prompt: `${qText(`${a} + ${b} = ${n}<br>那麼 ${n} − ${b} 是多少？`)}${emo("🏠")}`, options: numOpts(a, 0, 18), answer: a, answerText: `${a} 和 ${b} 合起來是 ${n}，拿走 ${b} 剩 ${a}` }; }
      const a = rand(6, 14), b = rand(2, 5), add = Math.random() < 0.5, [t, p] = add ? pick([[`花園裡有 ${a} 朵花，又開了 ${b} 朵。`, "🌷"], [`小熊有 ${a} 顆糖，媽媽又給牠 ${b} 顆。`, "🍬"], [`池塘裡有 ${a} 隻鴨子，又游來 ${b} 隻。`, "🦆"]]) : pick([[`樹上有 ${a} 隻小鳥，飛走了 ${b} 隻。`, "🐦"], [`盤子裡有 ${a} 塊餅乾，吃掉了 ${b} 塊。`, "🍪"], [`公主有 ${a} 個氣球，飛走了 ${b} 個。`, "🎈"]]);
      const s = add ? `${a} + ${b} = ${a + b}` : `${a} − ${b} = ${a - b}`; return q(`${t}<br>要用哪一個算式？`, emo(p), s, [add ? `${a} − ${b} = ${a - b}` : `${a} + ${b} = ${a + b}`, add ? `${a} + ${b + 1} = ${a + b + 1}` : `${a} − ${b + 1} = ${a - b - 1}`], add ? "變多了，用加法" : "變少了，用減法");
    },
    steps(lv) {
      const s = deal(`steps${lv}`, STEPS), lab = (x) => `${x[0]} ${x[1]}`, opt = (l) => shuffle(l).map((x) => ({ label: lab(x), value: x[1], cls: "sent" })), show = (l) => `<div class="notice">${l.map((x) => `<div>${x}</div>`).join("")}</div>`;
      const others2 = (k) => shuffle(STEPS.filter((x) => x !== s)).slice(0, 2).map((x) => x[k]);
      if (lv === 1) return { prompt: `${qText("接下來會怎麼樣？")}${show([lab(s[0]), lab(s[1]), "❓"])}`, options: opt([s[2], ...others2(2)]), answer: s[2][1], answerText: `最後${s[2][1]}`, cols: 1 };
      if (lv === 2) return { prompt: qText("哪一件事最先發生？"), options: opt(s), answer: s[0][1], answerText: `先${s[0][1]}，再${s[1][1]}`, cols: 1 };
      if (lv === 3) return { prompt: `${qText("中間少了什麼？")}${show([lab(s[0]), "❓", lab(s[2])])}`, options: opt([s[1], ...others2(1)]), answer: s[1][1], answerText: `中間是${s[1][1]}`, cols: 1 };
      const pos = shuffle([0, 1, 2]), L = "ABC", name = (o) => o.map((k) => L[pos.indexOf(k)]).join(" → "), ans = name([0, 1, 2]), w = shuffle([[1, 0, 2], [0, 2, 1], [2, 1, 0]]).slice(0, 2).map(name);
      return { prompt: `${qText("哪一個順序才對？")}${show(pos.map((k, i) => `${L[i]}. ${lab(s[k])}`))}`, options: shuffle([ans, ...w]).map((x) => ({ label: x, value: x, cls: "sent" })), answer: ans, answerText: `${ans}`, cols: 1 };
    },
    abc(lv) {
      const low = Math.random() < 0.5, A = low ? LETTERS.map((x) => x.toLowerCase()) : LETTERS, i = rand(0, 22), run = (l) => `<div class="spell" style="${fontKid}">${l.join(" ")}</div>`, blank = `<span class="miss">?</span>`;
      const lo = (k) => { const s = [k]; for (const v of shuffle([k - 1, k + 1, k + 2, k - 2])) if (v >= 0 && v < 26 && s.length < 4) s.push(v); while (s.length < 4) { const v = rand(0, 25); if (!s.includes(v)) s.push(v); } return shuffle(s).map((v) => ({ label: `<span style="${fontKid}">${A[v]}</span>`, value: A[v] })); };
      const q = (t, k) => ({ prompt: `${qText(t)}${run([0, 1, 2, 3].map((d) => (i + d === k ? blank : A[i + d])))}`, options: lo(k), answer: A[k], answerText: `${[0, 1, 2, 3].map((d) => A[i + d]).join(" ")}`, speak: [0, 1, 2, 3].map((d) => LETTERS[i + d]).join(", ") });
      if (lv === 1) return q("下一個字母是什麼？", i + 3);
      if (lv === 2) return q("中間少了哪個字母？", i + rand(1, 2));
      if (lv === 3) return q("最前面是哪個字母？", i);
      const s = [0, 1, 2, 3].map((d) => A[i + d]), a = s.join(" "), w = [[1, 0, 2, 3], [0, 2, 1, 3], [0, 1, 3, 2]].map((o) => o.map((k) => s[k]).join(" "));
      return { prompt: `${qText("哪一排字母的順序才對？")}${emo("🚂")}`, options: shuffle([a, ...shuffle(w).slice(0, 2)]).map((x) => ({ label: `<span style="${fontKid}">${x}</span>`, value: x, cls: "sent" })), answer: a, answerText: a, speak: [0, 1, 2, 3].map((d) => LETTERS[i + d]).join(", "), cols: 1 };
    },
    myday(lv) {
      if (lv === 4) { const b = deal("day4", DAY4); return blankQ("我的一天，選出對的字", b, emo(b[5])); }
      if (lv === 3) { const [s, hs, zh] = deal("day3", DAYTIME), h = pick(hs), N = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], t = `${s} at ${N[h - 1]} o'clock.`; return { prompt: `${qText("讀一讀，是哪一個時鐘？")}${enText(t, "sentence")}${sayBtn(t)}${revealZh(`${h} 點${zh}`)}`, options: shuffle([h, ...shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((x) => x !== h)).slice(0, 3)]).map((x) => ({ label: clockSvg(x, 0), value: x, cls: "pic-opt", aria: `${x} 點` })), answer: h, answerText: `${N[h - 1]} o'clock（${h} 點）`, speak: t, autoSpeak: true }; }
      const it = deal(`day${lv}`, DAY), l = [it, ...shuffle(DAY.filter((x) => x !== it)).slice(0, lv === 1 ? 3 : 2)];
      if (lv === 1) return { prompt: `${qText("聽一聽，我在做什麼？")}${enText(it[0], "sentence")}${sayBtn(it[0])}${revealZh(it[2])}`, options: shuffle(l).map((x) => ({ label: `<span class="big-emoji">${x[1]}</span>`, value: x[0], aria: x[2] })), answer: it[0], answerText: `${it[0]}（${it[2]}）`, speak: it[0], autoSpeak: true };
      return { prompt: `${qText("看圖，選出對的句子")}${emo(it[1])}`, options: shuffle(l).map((x) => ({ label: x[0], value: x[0], speak: x[0], cls: "sent" })), answer: it[0], answerText: `${it[0]}（${it[2]}）`, speak: it[0], cols: 1 };
    },
    heshe(lv) {
      if (lv !== 3) { const b = deal(`heshe${lv}`, lv === 1 ? HESHE : lv === 2 ? HISHER : CANDO); return blankQ(["He、She、It、They，選哪一個？", "是誰的東西？", "", "會還是不會？"][lv - 1], b, emo(b[5])); }
      const [p, o] = shuffle(FOLK), x = pick(SEE), y = pick(SEE.filter((k) => k !== x && !seeKin(k, x))), s = `The ${p[0]} has ${/^[aeiou]/.test(x[0]) ? "an" : "a"} ${x[0]}.`, two = (a, b) => ({ label: `<span class="big-emoji">${a[1]}${b[1]}</span>`, value: a[1] + b[1], aria: `${a[2]}和${SEE_ZH[b[0]]}`, cls: "pair-opt" });
      return { prompt: `${qText("讀一讀，選出對的圖")}${enText(s, "sentence")}${sayBtn(s)}${revealZh(`${p[2]}有${SEE_ZH[x[0]]}`)}`, options: shuffle([two(p, x), two(p, y), two(o, x), two(o, y)]), answer: p[1] + x[1], answerText: s, speak: s, autoSpeak: true };
    },
    seesaw(lv) {
      const l = shuffle(ROOM), nm = (x) => ({ label: `<span class="big-emoji">${x[0]}</span>`, value: x[1], aria: x[1] });
      if (lv === 1) { const t = pick([-1, -1, 1, 1, 0]), [a, b] = l, ans = t < 0 ? a[1] : t > 0 ? b[1] : "same"; return { prompt: `${qText("重的會往下掉。誰比較重？")}<div class="pic wide">${seesawSvg(a[0], b[0], t)}</div>`, options: [nm(a), nm(b), { label: "一樣重", value: "same", cls: "word" }], answer: ans, answerText: t ? `${ans}比較重，往下掉了` : "兩邊一樣高，所以一樣重", cols: 3 }; }
      if (lv === 2) { const hs = shuffle([1, 2, 3, 4, 5]).slice(0, 4), c = l.slice(0, 4), hi = Math.random() < 0.5, i = hs.indexOf(hi ? Math.max(...hs) : Math.min(...hs)); return { prompt: `${qText(`誰站得最${hi ? "高" : "低"}？`)}<div class="pic wide">${towerSvg(c.map((x, k) => [x[0], hs[k]]))}</div>`, options: shuffle(c).map(nm), answer: c[i][1], answerText: `${c[i][1]}站在 ${hs[i]} 塊積木上，最${hi ? "高" : "低"}` }; }
      if (lv === 3) { const k = rand(2, 5), [a] = l, [f, fz, m] = pick([["🍎", "蘋果", "顆"], ["🍓", "草莓", "顆"], ["🍪", "餅乾", "塊"]]); return { prompt: `${qText(`1 隻${a[1]}和 ${k} ${m}${fz}一樣重。<br>2 隻${a[1]}和幾${m}${fz}一樣重？`)}<div class="twin-row slim" aria-hidden="true">${a[0]} = ${f.repeat(k)}</div><div class="twin-row slim" aria-hidden="true">${a[0]}${a[0]} = ❓</div>`, options: numOpts(2 * k, 1, 14), answer: 2 * k, answerText: `${k} + ${k} = ${2 * k}，是 ${2 * k} ${m}` }; }
      const [a, b, c] = shuffle([["🟥", "紅盒子"], ["🟦", "藍盒子"], ["🟩", "綠盒子"], ["🟨", "黃盒子"]]), hv = Math.random() < 0.5, ans = hv ? a : c; return { prompt: `${qText(`${a[1]}比${b[1]}重，${b[1]}比${c[1]}重。<br>誰最${hv ? "重" : "輕"}？`)}<div class="twin-row" aria-hidden="true">${shuffle([a, b, c]).map((x) => x[0]).join(" ")}</div>`, options: shuffle([a, b, c]).map(nm), answer: ans[1], answerText: `從重到輕：${a[1]}、${b[1]}、${c[1]}`, cols: 3 };
    },
    sorting(lv) {
      if (lv === 1) { const [A, B] = shuffle(KINDS), odd = pick(B[1]), same = shuffle(A[1]).slice(0, 3); return { prompt: `${qText("哪一個跟其他的不一樣？")}`, options: emoOpts([odd, ...same]), answer: odd, answerText: `其他三個都是${A[0]}` }; }
      if (lv === 2) { const A = pick(KINDS), w = shuffle(KINDS.filter((x) => x !== A)).slice(0, 2); return { prompt: `${qText("這些東西都是什麼？")}<div class="twin-row wrap" aria-hidden="true">${shuffle(A[1]).slice(0, 4).join(" ")}</div>`, options: shuffle([A, ...w]).map((x) => ({ label: x[0], value: x[0], cls: "sent" })), answer: A[0], answerText: `都是${A[0]}`, cols: 1 }; }
      const [t, a, w1, w2, w3, zh] = deal(`sort${lv}`, lv === 3 ? FIND1 : FIND2); return { prompt: qText(lv === 3 ? t : `兩個線索都要對喔！<br>${t}`), options: emoOpts([a, w1, w2, w3]), answer: a, answerText: zh };
    },
    hop(lv) {
      const q = (t, svg, n, l, why) => ({ prompt: `${qText(t)}<div class="pic wide">${svg}</div>`, options: nOpts(n, l.filter((v) => v >= 0)), answer: n, answerText: why });
      if (lv === 1) { let n; do n = rand(1, 9); while (n === 5); return q("小兔站在哪個數上面？", hopSvg(0, 1, n, 5), n, [n + 1, n - 1, n + 2, n - 2], n > 5 ? `從 5 往右數 ${n - 5} 格，是 ${n}` : `從 0 往右數 ${n} 格，是 ${n}`); }
      if (lv === 2) { const lo = pick([0, 0, 10]), a = lo + rand(0, 6), k = rand(1, lo + 10 - a > 4 ? 4 : lo + 10 - a); return q(`小兔往前跳 ${k} 格，會跳到哪裡？`, hopSvg(lo, 1, a), a + k, [a + k + 1, a + k - 1, a, a - k], `${a} + ${k} = ${a + k}`); }
      if (lv === 3) { const lo = pick([0, 10]), a = lo + rand(4, 10), k = rand(1, 4); return q(`小兔往後退 ${k} 格，會退到哪裡？`, hopSvg(lo, 1, a), a - k, [a - k + 1, a - k - 1, a, a + k], `${a} − ${k} = ${a - k}`); }
      const s = pick([10, 10, 5, 2]), a = rand(0, 5), k = rand(2, 4); return q(`小兔每次跳 ${s}，跳 ${k} 次會到哪裡？`, hopSvg(0, s, a * s), (a + k) * s, [(a + k + 1) * s, (a + k - 1) * s, a * s + k, a * s], `從 ${a * s} 開始：${Array.from({ length: k }, (_, i) => (a + i + 1) * s).join("、")}`);
    },
    board(lv) {
      const near = (n) => nOpts(n, [n + 1, n - 1, n + 10, n - 10].filter((v) => v >= 1 && v <= 100));
      if (lv === 4) { const [w, d, r, c] = pick([["下面", 10, 2, 1], ["上面", -10, 0, 1], ["右邊", 1, 1, 2], ["左邊", -1, 1, 0]]), n = rand(1, 8) * 10 + rand(2, 9), g = [["", "", ""], ["", n, ""], ["", "", ""]]; g[r][c] = "?"; return { prompt: `${qText(`百數表裡，${n} 的${w}是多少？`)}${boardHtml(g)}`, options: near(n + d), answer: n + d, answerText: Math.abs(d) === 10 ? `往${d > 0 ? "下" : "上"}一格${d > 0 ? "多" : "少"} 10，是 ${n + d}` : `往${d > 0 ? "右" : "左"}一格${d > 0 ? "多" : "少"} 1，是 ${n + d}` }; }
      const R = lv === 1 ? 2 : 3, r0 = lv === 1 ? 0 : lv === 2 ? rand(0, 2) : rand(3, 7), c0 = rand(1, 6), g = Array.from({ length: R }, (_, r) => Array.from({ length: 5 }, (_, c) => (r0 + r) * 10 + c0 + c)), r = rand(0, R - 1), c = rand(0, 4), n = g[r][c]; g[r][c] = "?";
      if (lv === 3) { let a, b; do { a = rand(0, 2); b = rand(0, 4); } while (a === r && b === (c > 0 ? c - 1 : c + 1) || a === r && b === c); g[a][b] = "🌸"; }
      return { prompt: `${qText("? 藏的是哪個數？")}${boardHtml(g)}`, options: near(n), answer: n, answerText: c > 0 ? `往右一格多 1，是 ${n}` : `往左一格少 1，是 ${n}` };
    },
    sight(lv) {
      if (lv === 1) { const [w, zh] = deal("sight1", SIGHT); return { prompt: `${qText("聽一聽，是哪一個字？")}<button class="btn speak-btn big-speak" data-say="${w}" aria-label="再聽一次">🔊</button>${revealZh(`${w}（${zh}）`)}`, options: wordOpts(w, SIGHT.map((x) => x[0])), answer: w, answerText: `${w}（${zh}）`, speak: w, autoSpeak: true }; }
      if (lv === 3) { const [a, w1, w2, zh, e] = deal("sight3", SIGHT3); return { prompt: `${qText("哪一句的順序才對？")}${emo(e)}${revealZh(zh)}`, options: shuffle([a, w1, w2]).map((x) => ({ label: esc(x), value: x, cls: "sent" })), answer: a, answerText: `${a}（${zh}）`, speak: a, cols: 1 }; }
      const b = deal(`sight${lv}`, lv === 2 ? SIGHT2 : BEVERB); return blankQ(lv === 2 ? "看圖，選出對的字" : "am、is、are，要用哪一個？", b, emo(b[5]));
    },
    mood(lv) {
      if (lv >= 3) { const b = deal(`mood${lv}`, lv === 3 ? NEED : FEEL); return blankQ(lv === 3 ? "想一想，需要什麼？" : "想一想，是什麼感覺？", b, emo(b[5])); }
      const it = deal(`mood${lv}`, MOOD), l = [it]; for (const x of shuffle(MOOD)) if (l.length < (lv === 1 ? 4 : 3) && l.every((y) => y[3] !== x[3])) l.push(x);
      if (lv === 1) return { prompt: `${qText("聽一聽，是哪一張圖？")}${enText(it[0], "sentence")}${sayBtn(it[0])}${revealZh(it[2])}`, options: shuffle(l).map((x) => ({ label: `<span class="big-emoji">${x[1]}</span>`, value: x[0], aria: x[2] })), answer: it[0], answerText: `${it[0]}（${it[2]}）`, speak: it[0], autoSpeak: true };
      return { prompt: `${qText("看圖，選出對的英文")}${emo(it[1])}`, options: shuffle(l).map((x) => ({ label: x[0], value: x[0], speak: x[0], cls: "sent" })), answer: it[0], answerText: `${it[0]}（${it[2]}）`, speak: it[0], cols: 1 };
    },
    cafe(lv) {
      const it = deal(`cafe${lv}`, CAFE), [b, c, d] = shuffle(CAFE.filter((x) => x !== it)), pic = (v, l) => ({ label: `<span class="big-emoji">${v}</span>`, value: v, aria: l });
      const q = (t, s, zh, o) => ({ prompt: `${qText(t)}${enText(s, "sentence")}${sayBtn(s)}${revealZh(zh)}`, speak: s, autoSpeak: true, answerText: zh, ...o });
      if (lv === 1) return q("客人想要什麼？", `I want ${it[0]}, please.`, `我想要${it[3]}`, { options: shuffle([it, b, c, d]).map((x) => pic(x[2], x[3])), answer: it[2] });
      if (lv === 2) { const two = (x, y) => ({ ...pic(x[2] + y[2], `${x[3]}和${y[3]}`), cls: "pair-opt" }); return q("客人想要哪兩樣？", `I want ${it[0]} and ${b[0]}.`, `我想要${it[3]}和${b[3]}`, { options: shuffle([two(it, b), two(it, c), two(d, b), two(c, d)]), answer: it[2] + b[2] }); }
      if (lv === 3) return q("客人喜歡吃哪一個？", `I like ${it[1]}. I don't like ${b[1]}.`, `喜歡${it[3]}，不喜歡${b[3]}`, { options: shuffle([it, b, c]).map((x) => pic(x[2], x[3])), answer: it[2], cols: 3 });
      const N = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], [p, r, z] = shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10]), nm = (x) => x[0].replace(/^(an?|some) /, ""), S = CAFE.filter((x) => /^an? /.test(x[0])), x = pick(S), y = pick(S.filter((v) => v !== x));
      return q(`${x[3]}多少錢？`, `The ${nm(x)} is ${N[p - 1]} dollars. The ${nm(y)} is ${N[r - 1]} dollars.`, `${x[3]} ${p} 元，${y[3]} ${r} 元`, { options: shuffle([p, r, z]).map((v) => ({ label: `${v} 元`, value: v, cls: "word" })), answer: p, cols: 3 });
    },
    tens(lv) {
      const q = (t, svg, n, lo, hi, why) => ({ prompt: `${qText(t)}<div class="pic wide">${svg}</div>`, options: numOpts(n, lo, hi), answer: n, answerText: why });
      if (lv === 1) { const n = rand(1, 9); return Math.random() < 0.6 ? q("有幾個圓圈？", tenSvg(n), n, 0, 10, `一共有 ${n} 個`) : q("還有幾格是空的？", tenSvg(n), 10 - n, 0, 10, `${n} 和 ${10 - n} 合起來是 10`); }
      if (lv === 2) { const n = rand(1, 10); return q(`10 個和 ${n} 個，一共有幾個？`, tenSvg(10, n, true), 10 + n, 10, 20, `10 + ${n} = ${10 + n}`); }
      if (lv === 3) { const a = rand(7, 9), b = rand(11 - a, 9), m = 10 - a; return q(`${a} + ${b} = ?<br>先把左邊填滿 10！`, tenSvg(a, b, true), a + b, 10, 20, `搬 ${m} 個過去：10 + ${b - m} = ${a + b}`); }
      const n = rand(11, 17), b = rand(Math.max(n - 9, 6), 9); return q(`${n} − ${b} = ?<br>先從滿滿的 10 個裡面拿走 ${b} 個！`, tenSvg(10, n - 10, true), n - b, 0, 12, `10 − ${b} = ${10 - b}，再加 ${n - 10} 是 ${n - b}`);
    },
    twins(lv) {
      const e = pick(NICE), row = (n) => `<div class="twin-row" aria-hidden="true">${e.repeat(n)}</div>`;
      if (lv === 1) { const n = rand(1, 5); return { prompt: `${qText(`${n} + ${n} 是多少？`)}${row(n)}${row(n)}`, options: numOpts(2 * n, 1, 14), answer: 2 * n, answerText: `${n} + ${n} = ${2 * n}` }; }
      if (lv === 2) { const even = Math.random() < 0.5, all = Array.from({ length: 20 }, (_, i) => i + 1), l = shuffle(all.filter((v) => (v % 2 === 0) === even)), w = shuffle(all.filter((v) => (v % 2 === 0) !== even)).slice(0, 3), n = l[0]; return { prompt: `${qText(even ? "兩個兩個分好，不會剩下的是雙數。<br>哪一個是雙數？" : "兩個兩個分好，會剩下 1 個的是單數。<br>哪一個是單數？")}`, options: shuffle([n, ...w]).map((v) => ({ label: v, value: v })), answer: n, answerText: even ? `${n} 是雙數：${n / 2} + ${n / 2}` : `${n} 是單數，會剩下 1 個` }; }
      if (lv === 3) { const n = rand(1, 6); return { prompt: `${qText(`${2 * n} 個分成一樣多的兩份，一份有幾個？`)}<div class="twin-row wrap" aria-hidden="true">${e.repeat(2 * n)}</div>`, options: numOpts(n, 0, 12), answer: n, answerText: `${n} + ${n} = ${2 * n}，一份是 ${n} 個` }; }
      const n = rand(3, 9), up = Math.random() < 0.6, m = up ? n + 1 : n - 1; return { prompt: `${qText(`${n} + ${n} = ${2 * n}<br>那麼 ${n} + ${m} 是多少？`)}`, options: numOpts(n + m, 3, 20), answer: n + m, answerText: `比 ${2 * n} ${up ? "多" : "少"} 1，是 ${n + m}` };
    },
    cal(lv) {
      if (lv === 1) { const d = rand(0, 6), [w, k] = pick([["明天", 1], ["昨天", -1], ["後天", 2]]), a = (d + k + 7) % 7; return { prompt: `${qText(`今天是星期${WEEK[d]}，${w}是星期幾？`)}${emo("📅")}`, options: wkOpts(a), answer: a, answerText: `${w}是星期${WEEK[a]}` }; }
      const f = rand(0, 6), days = pick([30, 31]), day = (n) => (f + n - 1) % 7, q = (t, mark, n, lo, hi, why) => ({ prompt: `${qText(t)}<div class="pic wide">${calSvg(f, days, mark)}</div>`, options: shuffle([n, ...shuffle([n + 1, n - 1, n + 7, n - 7, n + 2, n - 2].filter((v) => v >= lo && v <= hi)).slice(0, 3)]).map((v) => ({ label: `${v} 日`, value: v, cls: "word" })), answer: n, answerText: why });
      if (lv === 2) { const n = rand(1, days), a = day(n); return { prompt: `${qText(`圈起來的 ${n} 日是星期幾？`)}<div class="pic wide">${calSvg(f, days, n)}</div>`, options: wkOpts(a), answer: a, answerText: `往上看，${n} 日是星期${WEEK[a]}` }; }
      if (lv === 3) { const n = rand(4, 26), k = rand(1, 4), go = Math.random() < 0.6, a = go ? n + k : n - k; return a < 1 ? q(`今天是 ${n} 日，明天是幾日？`, n, n + 1, 1, days, `${n} 的下一個是 ${n + 1}`) : q(`今天是 ${n} 日，${go ? "再過 " : ""}${k} 天${go ? "" : "前"}是幾日？`, n, a, 1, days, `${n} ${go ? "+" : "−"} ${k} = ${a}`); }
      if (Math.random() < 0.5) { const n = rand(1, 23); return q(`今天是 ${n} 日，下個星期的同一天是幾日？`, n, n + 7, 1, days, `一個星期有 7 天：${n} + 7 = ${n + 7}`); }
      const w = rand(0, 6), k = rand(1, 3), n = ((w - f + 7) % 7) + 1 + (k - 1) * 7; return q(`第 ${k} 個星期${WEEK[w]}是幾日？`, 0, n, 1, days, `往下數第 ${k} 個，是 ${n} 日`);
    },
    room(lv) {
      const l = shuffle(ROOM), opts = (ans, pool) => shuffle([ans, ...shuffle(pool.filter((x) => x !== ans)).slice(0, 3)]).map((x) => ({ label: `<span class="big-emoji">${x[0]}</span>`, value: x[1], aria: x[1] }));
      const q = (t, html, ans, pool, why) => ({ prompt: `${qText(t)}${html}`, options: opts(ans, pool), answer: ans[1], answerText: why });
      if (lv === 1) { const up = Math.random() < 0.5, c = l.slice(0, 3), first = Math.random() < 0.5, w = up ? (first ? "上面" : "下面") : (first ? "左邊" : "右邊"), a = c[first ? 0 : 2]; return q(`誰在${c[1][1]}的${w}？`, roomHtml(c, up ? 1 : 3), a, l.slice(0, 4), `${a[1]}在${c[1][1]}的${w}`); }
      const c = l.slice(0, 9), D = [["上面", 0, -1], ["下面", 0, 1], ["左邊", -1, 0], ["右邊", 1, 0]];
      if (lv === 2) { const [w, dx, dy] = pick(D), x = dx ? (dx < 0 ? rand(1, 2) : rand(0, 1)) : rand(0, 2), y = dy ? (dy < 0 ? rand(1, 2) : rand(0, 1)) : rand(0, 2), s = c[y * 3 + x], a = c[(y + dy) * 3 + x + dx]; return q(`${s[1]}的${w}，靠在一起的是誰？`, roomHtml(c, 3), a, c.filter((v) => v !== s), `${a[1]}在${s[1]}的${w}`); }
      if (lv === 3) { const [w, i] = pick([["左上角", 0], ["右上角", 2], ["正中間", 4], ["左下角", 6], ["右下角", 8]]); return q(`誰在${w}？`, roomHtml(c, 3), c[i], [0, 2, 4, 6, 8].map((k) => c[k]), `${c[i][1]}在${w}`); }
      const h = Math.random() < 0.5 ? 1 : -1, v = Math.random() < 0.5 ? 1 : -1, x = h > 0 ? rand(0, 1) : rand(1, 2), y = v > 0 ? rand(0, 1) : rand(1, 2), s = c[y * 3 + x], a = c[(y + v) * 3 + x + h];
      return q(`從${s[1]}往${h > 0 ? "右" : "左"}走 1 格，再往${v > 0 ? "下" : "上"}走 1 格，會遇到誰？`, roomHtml(c, 3), a, c.filter((z) => z !== s), `會遇到${a[1]}`);
    },
    phonics(lv) {
      const lo = (l) => l.map((x) => ({ label: `<span style="${fontKid}">${x}</span>`, value: x, cls: "word" }));
      const q = (t, w, e, zh, i, n, ans, opts) => ({ prompt: `${qText(t)}${emo(e)}<div class="spell" style="${fontKid}">${w.slice(0, i)}<span class="miss">${"_".repeat(n)}</span>${w.slice(i + n)}</div>${sayBtn(w)}`, options: lo(shuffle(opts)), answer: ans, answerText: `${w}（${zh}）`, speak: w, autoSpeak: true });
      if (lv === 4) { const [w, d, e, zh] = deal("phon4", DIGRAPH); return q("聽一聽，少了哪兩個字母？", w, e, zh, w.indexOf(d), 2, d, ["sh", "ch", "th", "wh"]); }
      const [w, e, zh] = deal(`phon${lv}`, CVC), i = lv === 1 ? 0 : lv === 2 ? 2 : 1, L = w[i], pool = lv === 3 ? "aeiou" : lv === 1 ? "bcdfhlmnpsw" : "gnptxbs";
      return q(["聽一聽，第一個字母是什麼？", "聽一聽，最後一個字母是什麼？", "聽一聽，中間是哪個字母？"][lv - 1], w, e, zh, i, 1, L, [L, ...shuffle(pool.split("").filter((x) => x !== L)).slice(0, 3)]);
    },
    simon(lv) {
      const twin = { "Close your eyes.": "Go to sleep.", "Go to sleep.": "Close your eyes.", hand: "finger", finger: "hand" }, picOpts = (ans, l) => shuffle([ans, ...shuffle(l.filter((x) => x !== ans && x[0] !== twin[ans[0]])).slice(0, 3)]).map((x) => ({ label: `<span class="big-emoji">${x[1]}</span>`, value: x[0], aria: x[2] }));
      if (lv === 1) { const it = deal("simon1", WORDS.body.list), s = `Touch your ${it[0] === "tooth" ? "teeth" : it[0]}.`, l = WORDS.body.list.map((x) => [x[0], x[2], x[1]]), a = l.find((x) => x[0] === it[0]); return { prompt: `${qText("聽一聽，要摸哪裡？")}${enText(s, "sentence")}${sayBtn(s)}${revealZh(`摸摸你的${it[1]}`)}`, options: picOpts(a, l), answer: it[0], answerText: `${it[0]}（${it[1]}）`, speak: s, autoSpeak: true }; }
      if (lv === 4) { const [s, a, w1, w2, zh, e] = deal("simon4", MYBODY); return blankQ("看圖想一想，選出對的字", [s, a, w1, w2, zh], emo(e)); }
      const it = deal(`simon${lv}`, SIMON), [s, e, zh] = it;
      if (lv === 2) return { prompt: `${qText("聽一聽，要做什麼？")}${enText(s, "sentence")}${sayBtn(s)}${revealZh(zh)}`, options: picOpts(it, SIMON), answer: s, answerText: `${s}（${zh}）`, speak: s, autoSpeak: true };
      return { prompt: `${qText("看圖，選出對的英文")}${emo(e)}`, options: shuffle([it, ...shuffle(SIMON.filter((x) => x !== it && x[0] !== twin[it[0]])).slice(0, 2)]).map((x) => ({ label: esc(x[0]), value: x[0], speak: x[0], cls: "sent" })), answer: s, answerText: `${s}（${zh}）`, speak: s, cols: 1 };
    },
    seeit(lv) {
      const sent = (l) => shuffle(l).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), an = (w) => `${/^[aeiou]/.test(w) ? "an" : "a"} ${w}`;
      if (lv === 1) { const it = deal("see1", SEE), [b, c] = shuffle(SEE.filter((x) => x !== it && !seeKin(x, it))), yes = Math.random() < 0.5, ask = `Is it ${an(yes ? it[0] : b[0])}?`, no = (x) => `No. It is ${an(x[0])}.`, a = yes ? "Yes, it is." : no(it); return { prompt: `${qText("看圖，回答問題")}${emo(it[1])}${enText(ask, "sentence")}${sayBtn(ask)}`, options: sent(yes ? [a, no(b), no(c)] : [a, "Yes, it is.", no(c)]), answer: a, answerText: a, speak: `${ask} ${a}`, cols: 1 }; }
      if (lv === 2) { const it = deal("see2", SEE), o = pick(SEE.filter((x) => x !== it && !seeKin(x, it))), N = ["one", "two", "three", "four", "five", "six"], n = rand(2, 6), m = pick([2, 3, 4, 5, 6].filter((x) => x !== n)), s = (k, x) => `I see ${N[k - 1]} ${x[0]}s.`, a = s(n, it); return { prompt: `${qText("數一數，選出對的句子")}<div class="twin-row wrap" aria-hidden="true">${it[1].repeat(n)}</div>`, options: sent([a, s(m, it), s(n, o)]), answer: a, answerText: a, speak: a, cols: 1 }; }
      if (lv === 3) { const [s, a, w, zh] = deal("see3", RIDDLE); return { prompt: `${qText("猜猜看，我是誰？")}${enText(s, "sentence")}${sayBtn(s)}${revealZh(zh)}`, options: shuffle([a, ...w]).map((x) => ({ label: `<span class="big-emoji">${x}</span>`, value: x, aria: x })), answer: a, answerText: zh, speak: s, autoSpeak: true }; }
      const [s, a, w1, w2, e, zh] = deal("see4", RIDDLE2); return { prompt: `${qText("猜猜看，這是什麼東西？")}${emo(e)}${enText(s, "sentence")}${sayBtn(s)}${revealZh(zh)}`, options: shuffle([a, w1, w2]).map((x) => ({ label: x, value: x, speak: x, cls: x.length > 6 ? "word long" : "word" })), answer: a, answerText: `${a}（${zh}）`, speak: `${s} ${a}`, cols: 3 };
    },
    prep(lv) { return blankQ(["時間前面，要用哪一個小字？", "在哪裡？往哪裡去？", "從什麼時候？到什麼時候？", "最難的小字，選哪一個？"][lv - 1], deal(`prep${lv}`, PREP[lv])); },
    novel(lv) {
      const st = deal(`novel${lv}`, NOVEL), q = lv === 3 ? ["What is the best title for this story?", ...st[3]] : st[lv], [ask, ans, w1, w2, zh] = q;
      return { prompt: `${qText(["讀完故事，找出答案。", "讀完故事，想想為什麼。", "哪一個是最好的題目？", "故事沒有直接說，猜猜看！"][lv - 1])}<div class="notice cloze" style="${fontKid}">${esc(st[0])}</div>${enText(ask, "read-q")}${revealZh(zh)}`, options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${zh}）`, speak: `${st[0]} ${ask}`, cols: 1 };
    },
    solve(lv) {
      const eq = (e, n, w, why) => ({ prompt: `${qText("x 是多少？")}<div class="q-equation unit${e.length > 13 ? " long-eq" : ""}">${e}</div>`, options: nOpts(n, w.filter((v) => v >= 0 && Number.isInteger(v))), answer: n, answerText: why });
      const word = (t, e, n, w, why) => ({ prompt: `${qText(t)}${emo(e)}`, options: nOpts(n, w.filter((v) => v > 0 && Number.isInteger(v))), answer: n, answerText: why });
      const t = rand(0, 2);
      if (lv === 1) {
        const x = rand(4, 40), a = rand(5, 40);
        if (t === 0) return eq(`x + ${a} = ${x + a}`, x, [x + 2 * a, x + 1, x - 1, x + 10, a], `x = ${x + a} − ${a} = ${x}`);
        if (t === 1) return eq(`x − ${a} = ${x}`, x + a, [Math.abs(x - a), x + a + 1, x + a - 1, x + a - 10, x], `x = ${x} + ${a} = ${x + a}`);
        return eq(`${x + a} − x = ${a}`, x, [x + 2 * a, x + 1, x + 10, x - 1, a], `x = ${x + a} − ${a} = ${x}`);
      }
      if (lv === 2) {
        const x = rand(3, 12), a = rand(3, 9);
        if (t === 0) return eq(`${a} × x = ${a * x}`, x, [a * x - a, x + 1, x - 1, a * x + a, a], `x = ${a * x} ÷ ${a} = ${x}`);
        if (t === 1) return eq(`x ÷ ${a} = ${x}`, a * x, [x + a, a * x + a, a * x - a, x, a * x + 1], `x = ${x} × ${a} = ${a * x}`);
        return eq(`${a * x} ÷ x = ${a}`, x, [a * x - a, x + 1, x - 1, a * x * a, x + 2], `x = ${a * x} ÷ ${a} = ${x}`);
      }
      if (lv === 3) {
        const x = rand(3, 12), a = rand(2, 9), b = rand(2, 20);
        if (t === 0) return eq(`${a} × x + ${b} = ${a * x + b}`, x, [x + 1, x - 1, x + 2, a * x, x + b], `先減 ${b} 得 ${a * x}，再除以 ${a}，x = ${x}`);
        if (t === 1) { const c = rand(1, a * x - 1); return eq(`${a} × x − ${c} = ${a * x - c}`, x, [x + 1, x - 1, x + 2, a * x, x + c], `先加 ${c} 得 ${a * x}，再除以 ${a}，x = ${x}`); }
        return eq(`(x + ${b}) × ${a} = ${(x + b) * a}`, x, [x + b, x + 1, x - 1, x + 2 * b, x + 2], `先除以 ${a} 得 ${x + b}，再減 ${b}，x = ${x}`);
      }
      const k = rand(0, 3);
      if (k === 0) { const x = rand(2, 12), c = rand(2, 5), a = c + rand(1, 4), b = rand(1, 15), d = (a - c) * x + b; return eq(`${a}x + ${b} = ${c}x + ${d}`, x, [x + 1, x - 1, d - b, x + 2, d], `兩邊少 ${c}x：${a - c === 1 ? "" : a - c}x + ${b} = ${d}，x = ${x}`); }
      if (k === 1) { const y = rand(5, 12), d = rand(2, 9), s = 2 * y + d; return word(`姐姐比妹妹大 ${d} 歲，兩個人的年齡加起來是 ${s} 歲。妹妹幾歲？`, "👭", y, [y + d, s - d, y + 1, y - 1, s / 2], `(${s} − ${d}) ÷ 2 = ${y} 歲`); }
      if (k === 2) { const n = rand(3, 8), p = rand(6, 25), m = rand(3, 9) * 5; return word(`${n} 枝一樣的筆和一本 ${m} 元的筆記本，一共 ${n * p + m} 元。一枝筆幾元？`, "🖍️", p, [p + m, p + 1, p - 1, p + 5, n * p], `(${n * p + m} − ${m}) ÷ ${n} = ${p} 元`); }
      const m = rand(6, 40); return word(`三個連續的數（像 4、5、6），加起來是 ${3 * m}。最大的數是多少？`, "🔢", m + 1, [m, m - 1, m + 2, m + 3], `中間是 ${3 * m} ÷ 3 = ${m}，最大是 ${m + 1}`);
    },
    coord(lv) {
      const E = shuffle(["💎", "👑", "🗝️", "🍓", "🌟", "🐚"]), two = (l, h) => { let a, b; do { a = rand(l, h); b = rand(l, h); } while (a === b); return [a, b]; };
      const q = (t, pts, x, y, l, why, lo, hi) => ({ prompt: `${qText(t)}<div class="pic wide">${mapSvg(pts, lo, hi)}</div>`, options: xyOpts(x, y, l), answer: xy(x, y), answerText: why });
      const num = (t, pts, n, l, why, lo, hi) => ({ prompt: `${qText(t)}<div class="pic wide">${mapSvg(pts, lo, hi)}</div>`, options: nOpts(n, l), answer: n, answerText: why });
      if (lv === 1) { const [x, y] = two(1, 5); return q(`先看往右幾格，再看往上幾格。${E[0]} 在哪裡？`, [[x, y, E[0]]], x, y, [[y, x], [x + 1, y], [x, y - 1], [x - 1, y]], `往右 ${x}、往上 ${y}：${xy(x, y)}`); }
      if (lv === 2) {
        const right = Math.random() < 0.5, up = Math.random() < 0.5, dx = rand(1, 3), dy = rand(1, 3), x = right ? rand(0, 5 - dx) : rand(dx, 5), y = up ? rand(0, 5 - dy) : rand(dy, 5), nx = right ? x + dx : x - dx, ny = up ? y + dy : y - dy;
        return q(`小貓從 ${xy(x, y)} 往${right ? "右" : "左"}走 ${dx} 格，再往${up ? "上" : "下"}走 ${dy} 格，會到哪裡？`, [[x, y, "🐱"]], nx, ny, [[ny, nx], [nx, y], [x, ny], [right ? x + dy : Math.abs(x - dy), up ? y + dx : Math.abs(y - dx)]], `${x} ${right ? "+" : "−"} ${dx} = ${nx}，${y} ${up ? "+" : "−"} ${dy} = ${ny}`);
      }
      const x1 = rand(1, 2), x2 = x1 + rand(2, 3), y1 = rand(1, 2), y2 = y1 + rand(2, 3), w = x2 - x1, h = y2 - y1;
      if (lv === 3) {
        if (Math.random() < 0.5) return q("三顆星星是長方形的三個角，第四個角在哪裡？", [[x1, y1, "⭐"], [x2, y1, "⭐"], [x1, y2, "⭐"]], x2, y2, [[y2, x2], [x2, y2 - 1], [x2 - 1, y2], [x2, y2 + 1]], `跟右下角一樣往右 ${x2}，跟左上角一樣往上 ${y2}`);
        return num(`沿著格線走，從 ${E[0]} 走到 ${E[1]} 最少要走幾格？`, [[x1, y1, E[0]], [x2, y2, E[1]]], w + h, [w * h, w + h + 1, w + h - 1, Math.max(w, h), w + h + 2], `往右 ${w} 格，往上 ${h} 格，一共 ${w + h} 格`);
      }
      const k = rand(0, 2), sg = () => (Math.random() < 0.5 ? -1 : 1); let a, b; do { a = rand(1, 4) * sg(); b = rand(1, 4) * sg(); } while ((a > 0 && b > 0) || Math.abs(a) === Math.abs(b));
      if (k === 0) return q(`左邊和下面是負的。${E[0]} 在哪裡？`, [[a, b, E[0]]], a, b, [[b, a], [-a, b], [a, -b], [-a, -b]], `${a < 0 ? "往左" : "往右"} ${Math.abs(a)}，${b < 0 ? "往下" : "往上"} ${Math.abs(b)}：${xy(a, b)}`, -5, 5);
      if (k === 1) { const side = Math.random() < 0.5; return q(`把${side ? "直" : "橫"}的粗線當鏡子，${E[0]} 照出來會在哪裡？`, [[a, b, E[0]]], side ? -a : a, side ? b : -b, [[a, b], side ? [a, -b] : [-a, b], [-a, -b], [b, a]], side ? "左右相反，上下一樣" : "上下相反，左右一樣", -5, 5); }
      const X1 = rand(-5, 0), Y1 = rand(-5, 0), p = rand(1, 2), r = rand(1, 2), mx = X1 + p, my = Y1 + r;
      return q(`寶藏在 ${E[0]} 和 ${E[1]} 的正中間，在哪裡？`, [[X1, Y1, E[0]], [X1 + 2 * p, Y1 + 2 * r, E[1]]], mx, my, [[my, mx], [mx + 1, my], [mx, my + 1], [mx - 1, my]], `從 ${E[0]} 往右 ${p}、往上 ${r}：${xy(mx, my)}`, -5, 5);
    },
    chain(lv) {
      const sent = (t) => `<div class="notice cloze" style="${fontKid}">${t}</div>`, opt = (l) => shuffle(l).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" }));
      if (lv === 1) { const [a, ans, w1, w2, zh] = deal("chain1", CHAIN[1]); return { prompt: `${qText("接下來最可能發生什麼事？")}${sent(`${esc(a)} ${BLANK}`)}${revealZh(zh)}`, options: opt([ans, w1, w2]), answer: ans, answerText: `${ans}（${zh}）`, speak: `${a} ${ans}`, cols: 1 }; }
      if (lv === 2) { const [a, b, ans, w1, w2, zh] = deal("chain2", CHAIN[2]); return { prompt: `${qText("中間少了哪一句？")}${sent(`${esc(a)} ${BLANK} ${esc(b)}`)}${revealZh(zh)}`, options: opt([ans, w1, w2]), answer: ans, answerText: `${ans}（${zh}）`, speak: `${a} ${ans} ${b}`, cols: 1 }; }
      if (lv === 3) { const [topic, ans, a, b, c, zh] = deal("chain3", CHAIN[3]); return { prompt: `${qText("哪一句跑錯地方，跟主題沒有關係？")}${enText(topic, "read-q")}${revealZh(zh)}`, options: opt([ans, a, b, c]), answer: ans, answerText: `${ans}（${zh}）`, speak: ans, cols: 1 }; }
      const s = deal("chain4", CHAIN[4]), pos = shuffle([0, 1, 2, 3]), L = "ABCD", name = (o) => o.map((k) => L[pos.indexOf(k)]).join(" → "); // pos[i] is the sentence shown as letter i
      const ans = name([0, 1, 2, 3]), wrong = shuffle([[1, 0, 2, 3], [0, 2, 1, 3], [0, 1, 3, 2], [2, 0, 1, 3], [3, 0, 1, 2]]).slice(0, 2).map(name);
      return { prompt: `${qText("句子弄亂了，哪個順序才對？")}<div class="notice" style="${fontKid}">${pos.map((k, i) => `<div>${L[i]}. ${esc(s[k])}</div>`).join("")}</div>`, options: shuffle([ans, ...wrong]).map((x) => ({ label: x, value: x, cls: "sent" })), answer: ans, answerText: `${ans}`, speak: s.join(" "), cols: 1 };
    },
    verbs(lv) { return blankQ(["後面接 to 還是 ing？", "make、let、tell 後面怎麼接？", "哪一種樣子才對？", "意思不一樣，小心選！"][lv - 1], deal(`verbs${lv}`, VERBS[lv])); },
    ratio(lv) {
      const rs = (a, b) => `${a}：${b}`, co = () => { let a, b; do { a = rand(1, 7); b = rand(2, 9); } while (a === b || gcd(a, b) > 1); return [a, b]; };
      const [a, b] = co(), k = rand(2, 9);
      if (lv === 1) {
        const l = [[a, b]]; for (const [x, y] of shuffle([[b, a], [a + 1, b], [a, b + 1], [a + 1, b + 1], [a + 2, b], [a, b + 2]])) if (l.length < 4 && l.every(([p, q]) => p * y !== q * x)) l.push([x, y]);
        return { prompt: `${qText(`${rs(a * k, b * k)} 化成最簡單的比，是哪一個？`)}${emo("⚖️")}`, options: shuffle(l).map(([x, y]) => ({ label: rs(x, y), value: rs(x, y), cls: "word" })), answer: rs(a, b), answerText: `兩邊都除以 ${k}：${rs(a, b)}` };
      }
      if (lv === 2) {
        const [p, q, e, u] = pick([["牛奶", "草莓汁", "🥤", "杯"], a > b ? ["麵粉", "糖", "🧁", "匙"] : ["糖", "麵粉", "🧁", "匙"], ["藍色顏料", "黃色顏料", "🎨", "滴"]]), n = b * k;
        return { prompt: `${qText(`${p}和${q}的比是 ${rs(a, b)}。用了 ${a * k} ${u}${p}，要配幾${u}${q}？`)}${emo(e)}`, options: nOpts(n, [a * k + b - a, n + b, n - b, n + 1, a * k].filter((v) => v > 0)), answer: n, answerText: `${a * k} 是 ${a} 的 ${k} 倍，${b} × ${k} = ${n}` };
      }
      if (lv === 3) {
        const T = (a + b) * k, n = b * k;
        return { prompt: `${qText(`把 ${T} 顆寶石照 ${rs(a, b)} 分給姐姐和妹妹，妹妹分到幾顆？`)}${emo("💎")}`, options: nOpts(n, [a * k, n + k, n - k, b, T - b]), answer: n, answerText: `一共 ${a + b} 份，一份 ${T} ÷ ${a + b} = ${k} 顆，妹妹 ${b} 份是 ${n} 顆` };
      }
      const t = rand(0, 2);
      if (t === 0) { const s = rand(2, 9), c = rand(2, 12), n = s * c; return { prompt: `${qText(`地圖上 1 公分代表真正的 ${s} 公里。地圖上城堡離海邊 ${c} 公分，真正是幾公里？`)}${emo("🗺️")}`, options: nOpts(n, [s + c, n + s, n - s, n * 10, n + 1]), answer: n, answerText: `${s} × ${c} = ${n} 公里` }; }
      if (t === 1) { const lo = Math.min(a, b), hi = Math.max(a, b), D = (hi - lo) * k, n = hi * k; return { prompt: `${qText(`妹妹和姐姐的貼紙數量比是 ${rs(lo, hi)}，姐姐比妹妹多 ${D} 張。姐姐有幾張？`)}${emo("🌟")}`, options: nOpts(n, [lo * k, D, n + k, n - 1, (hi + lo) * k]), answer: n, answerText: `差 ${hi - lo} 份是 ${D} 張，一份 ${k} 張，姐姐 ${hi} 份是 ${n} 張` }; }
      const [x, y, z] = pick([[1, 2, 3], [2, 3, 5], [1, 3, 4], [2, 3, 4], [1, 2, 5]]), T = (x + y + z) * k, n = z * k;
      return { prompt: `${qText(`紅、黃、藍三種花的數量比是 ${x}：${y}：${z}，一共 ${T} 朵。藍花有幾朵？`)}${emo("💐")}`, options: nOpts(n, [x * k, y * k, n + k, n + 1, n - 2]), answer: n, answerText: `一共 ${x + y + z} 份，一份 ${k} 朵，藍花 ${z} 份是 ${n} 朵` };
    },
    minus(lv) {
      if (lv === 1) {
        if (Math.random() < 0.6) { let v; do v = rand(-9, 9); while (v % 5 === 0); return { prompt: `${qText("箭頭指的是哪個數？")}<div class="pic wide">${lineSvg(v)}</div>`, options: zOpts(v, [-v, v + 1, v - 1, v - 2]), answer: v, answerText: v < 0 ? `在 0 的左邊 ${-v} 格，是 ${neg(v)}` : `在 0 的右邊 ${v} 格，是 ${v}` }; }
        const cold = Math.random() < 0.5, l = shuffle(Array.from({ length: 21 }, (_, i) => i - 12)).slice(0, 4); if (!l.some((v) => v < 0)) l[0] = -rand(1, 9);
        const ans = cold ? Math.min(...l) : Math.max(...l);
        return { prompt: `${qText(`哪一個溫度最${cold ? "冷" : "溫暖"}？`)}${emo(cold ? "🥶" : "🌡️")}`, options: l.map((v) => ({ label: `${neg(v)}°C`, value: v, cls: "word" })), answer: ans, answerText: `從冷到熱：${[...l].sort((p, q) => p - q).map(neg).join("、")}` };
      }
      if (lv === 2) {
        const up = Math.random() < 0.5, a = up ? -rand(1, 9) : rand(0, 9), d = up ? rand(2, 15) : a + rand(1, 9), n = up ? a + d : a - d;
        return { prompt: `${qText(`早上是 ${neg(a)} 度，後來${up ? "上升" : "下降"} ${d} 度，現在幾度？`)}${emo(up ? "🌤️" : "❄️")}`, options: zOpts(n, [-n, a - d, a + d, n + 1, n - 1, d]), answer: n, answerText: `${neg(a)} ${up ? "+" : "−"} ${d} = ${neg(n)} 度` };
      }
      const a = rand(2, 12), b = rand(2, 12), q = (e, n, w, why) => ({ prompt: `${qText("正數和負數一起算！")}<div class="q-equation unit">${e} = ?</div>`, options: zOpts(n, w), answer: n, answerText: why });
      if (lv === 3) {
        const [x, y] = pick([[-a, b], [a, -b], [-a, -b]]), n = x + y;
        return q(`${par(x)} + ${par(y)}`, n, [-n, a + b, a - b, b - a, -a - b, n + 1], `從 ${neg(x)} 往${y < 0 ? "左" : "右"}走 ${Math.abs(y)} 格，到 ${neg(n)}`);
      }
      const t = rand(0, 3);
      if (t === 0) return q(`${a} − ${par(-b)}`, a + b, [a - b, b - a, -a - b, a + b + 1], `減掉負數等於加：${a} + ${b} = ${a + b}`);
      if (t === 1) { const c = rand(2, 9), d = rand(2, 9), both = Math.random() < 0.5; return q(`${par(-c)} × ${both ? par(-d) : d}`, both ? c * d : -c * d, [both ? -c * d : c * d, -c - d, c + d, c * d + 1, d - c], both ? `負 × 負 = 正，${c} × ${d} = ${c * d}` : `負 × 正 = 負，是 ${neg(-c * d)}`); }
      if (t === 2) { const n = a + b; return { prompt: `${qText(`山上是 −${a} 度，山下是 ${b} 度，相差幾度？`)}${emo("🏔️")}`, options: zOpts(n, [Math.abs(a - b), n + 1, n - 1, a, b]), answer: n, answerText: `從 −${a} 到 0 是 ${a} 度，再到 ${b}，一共 ${n} 度` }; }
      const n = -a - b; return q(`${par(-a)} − ${b}`, n, [a + b, b - a, a - b, n - 1, n + 1], `從 −${a} 再往左走 ${b} 格，是 ${neg(n)}`);
    },
    cloze(lv) {
      const [title, text, ans, w1, w2, why, full] = deal(`cloze${lv}`, CLOZE_Q[lv]);
      return {
        prompt: `${qText("看完整段故事，選出最適合的字")}<div class="notice cloze" style="${fontKid}"><b>${esc(title)}</b>${esc(text).replace("___", BLANK)}</div>${revealZh(why)}`,
        options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${why}）`, speak: full, cols: 1,
      };
    },
    modify(lv) { return blankQ(["beautiful 還是 beautifully？", "bored 還是 boring？", "too、enough、so、such", "比較的句子，選哪一個？"][lv - 1], deal(`modify${lv}`, MODIFY[lv])); },
    circle(lv) {
      const r = rand(2, 12), pic = (t, w) => `<div class="pic wide">${circleSvg(t, w)}</div>`;
      if (lv === 1) {
        if (Math.random() < 0.5) return { prompt: `${qText(`半徑是 ${r} 公分，直徑是幾公分？`)}${pic(r, false)}`, options: nOpts(2 * r, [r, 2 * r + 2, 2 * r - 1, r + 2, 3 * r]), answer: 2 * r, answerText: `直徑是半徑的 2 倍：${r} × 2 = ${2 * r} 公分` };
        return { prompt: `${qText(`直徑是 ${2 * r} 公分，半徑是幾公分？`)}${pic(2 * r, true)}`, options: nOpts(r, [2 * r, r + 1, r - 1, r + 2, 4 * r]), answer: r, answerText: `半徑是直徑的一半：${2 * r} ÷ 2 = ${r} 公分` };
      }
      if (lv === 2) {
        const whole = Math.random() < 0.6, d = whole ? rand(2, 12) : 2 * rand(2, 8), n = d * 314;
        return { prompt: `${qText(`圓的${whole ? `直徑是 ${d}` : `半徑是 ${d / 2}`} 公分，繞一圈是幾公分？（圓周率用 3.14）`)}${pic(whole ? d : d / 2, whole)}`, options: piOpts(n, [n + 314, n - 314, n / 2, n * 2, n + 100]), answer: n, answerText: `圓周 = 直徑 × 3.14 = ${d} × 3.14 = ${n / 100} 公分` };
      }
      if (lv === 3) {
        const q = rand(2, 10), n = q * q * 314;
        return { prompt: `${qText(`圓的半徑是 ${q} 公分，面積是幾平方公分？（圓周率用 3.14）`)}${pic(q, false)}`, options: piOpts(n, [q * 2 * 314, q * 314, n * 4, n + 314, n - 314]), answer: n, answerText: `半徑 × 半徑 × 3.14 = ${q} × ${q} × 3.14 = ${n / 100}` };
      }
      const t = rand(0, 2);
      if (t === 0) { const q = pick([10, 12, 14, 20]), n = (q * q * 314) / 2; return { prompt: `${qText(`半圓形的扇子，半徑是 ${q} 公分，面積是幾平方公分？（圓周率用 3.14）`)}${emo("🪭")}`, options: piOpts(n, [2 * n, q * 314, n + 314, n / 2]), answer: n, answerText: `整個圓 ${(2 * n) / 100}，一半是 ${n / 100}` }; }
      if (t === 1) { const d = rand(2, 9) * 10, k = rand(2, 9) * 10, n = d * k * 314; return { prompt: `${qText(`輪子的直徑是 ${d} 公分，滾 ${k} 圈，前進幾公分？（圓周率用 3.14）`)}${emo("🛞")}`, options: piOpts(n, [d * k * 100, n / 2, n * 2, n + d * 314]), answer: n, answerText: `一圈 ${(d * 314) / 100} 公分，× ${k} = ${n / 100} 公分` }; }
      const d = rand(3, 20), n = d * 314;
      return { prompt: `${qText(`圓形花圃繞一圈是 ${n / 100} 公尺，直徑是幾公尺？（圓周率用 3.14）`)}${emo("🌼")}`, options: nOpts(d, [2 * d, d + 1, d - 1, d + 2, d + 3]), answer: d, answerText: `${n / 100} ÷ 3.14 = ${d} 公尺` };
    },
    chance(lv) {
      const [A, B, C] = shuffle(BALLS), row = (l) => `<div class="scene-emoji balls" role="img" aria-label="袋子裡的愛心">${shuffle(l.flatMap(([c, n]) => Array(n).fill(c[1]))).join("")}</div>`;
      if (lv === 1) {
        const k = rand(0, 2), n = rand(4, 7), a = rand(1, n - 1), words = ["一定會", "有可能", "不可能"];
        return { prompt: `${qText(`閉上眼睛拿一顆，會拿到${A[0]}色嗎？`)}${row(k === 0 ? [[A, n]] : k === 1 ? [[A, a], [B, n - a]] : [[B, a], [C, n - a]])}`, options: words.map((x) => ({ label: x, value: x, cls: "word" })), answer: words[k], answerText: [`全部都是${A[0]}色，一定會`, `有${A[0]}色，也有別的顏色，有可能`, `一顆${A[0]}色都沒有，不可能`][k], cols: 3 };
      }
      if (lv === 2) {
        const n = rand(4, 9); let a; do a = rand(1, n - 1); while (2 * a === n);
        const l = [[a, n]]; for (const f of [[n - a, n], [a, n + 1], [a + 1, n], [a, n - a], [1, n + 2]]) if (l.length < 4 && f[0] < f[1] && l.every(([x, y]) => x * f[1] !== y * f[0])) l.push(f);
        return { prompt: `${qText(`閉上眼睛拿一顆，拿到${A[0]}色的機會是多少？`)}${row([[A, a], [B, n - a]])}`, options: shuffle(l).map(([x, y]) => ({ label: frac(x, y), value: `${x}/${y}`, aria: `${y} 分之 ${x}` })), answer: `${a}/${n}`, answerText: `一共 ${n} 顆，${A[0]}色 ${a} 顆，是 ${n} 分之 ${a}` };
      }
      if (lv === 3) {
        let l; do l = [0, 0, 0].map(() => { const n = rand(3, 10); return [rand(1, n - 1), n]; }); while (new Set(l.map(([a, n]) => a / n)).size < 3 || Math.max(...l.map((x) => x[0])) === l.reduce((m, x) => (x[0] / x[1] > m[0] / m[1] ? x : m))[0] && Math.random() < 0.7);
        const best = l.reduce((m, x) => (x[0] / x[1] > m[0] / m[1] ? x : m)), s = ([a, n]) => `${n} 張裡有 ${a} 張中獎`;
        return { prompt: `${qText("抽一張獎券，哪一盒最容易中獎？")}${emo("🎟️")}`, options: l.map((x) => ({ label: s(x), value: s(x), cls: "sent" })), answer: s(best), answerText: `比比看：${l.map(([a, n]) => `${a}/${n} 大約 ${Math.round((a / n) * 100)}%`).join("，")}`, cols: 1 };
      }
      const t = rand(0, 3);
      if (t === 0) { const s = rand(3, 11), n = 6 - Math.abs(7 - s), l = []; for (let i = 1; i <= 6; i++) if (s - i >= 1 && s - i <= 6) l.push(`${i}+${s - i}`); return { prompt: `${qText(`丟一顆紅骰子和一顆藍骰子，加起來是 ${s}，一共有幾種情形？`)}${emo("🎲🎲")}`, options: nOpts(n, [n + 1, n - 1, n + 2, 6].filter((v) => v > 0)), answer: n, answerText: `${l.join("、")}，一共 ${n} 種` }; }
      if (t === 1) { const d = rand(2, 6), k = rand(3, 12), N = d * k; return { prompt: `${qText(`轉盤平均分成 ${d} 格，只有 1 格是皇冠。轉 ${N} 次，大約會有幾次轉到皇冠？`)}${emo("👑")}`, options: nOpts(k, [k + 2, k - 1, k + 4, d, N - k]), answer: k, answerText: `${N} 次的 ${d} 分之 1，${N} ÷ ${d} = ${k} 次` }; }
      if (t === 2) { const c = rand(2, 6); return { prompt: `${qText(`抽屜裡有 ${c} 種顏色的襪子，每種都有很多隻。閉著眼睛拿，至少拿幾隻，一定會有兩隻同色？`)}${emo("🧦")}`, options: nOpts(c + 1, [c, 2, 2 * c, c + 2, 2 * c + 1]), answer: c + 1, answerText: `最壞的情形是先拿到 ${c} 隻都不同色，再拿 1 隻就一定同色：${c + 1} 隻` }; }
      const n = rand(3, 5), P = [0, 0, 0, 6, 24, 120][n];
      return { prompt: `${qText(`${n} 位公主排成一排拍照，一共有幾種排法？`)}${emo("📸")}`, options: nOpts(P, [n * n, n * 2, P / 2, P * 2, P + n]), answer: P, answerText: `${Array.from({ length: n }, (_, i) => n - i).join(" × ")} = ${P} 種` };
    },
    science(lv) {
      const [title, lines, q, ans, w1, w2, why] = deal(`science${lv}`, SCIENCE_Q[lv]);
      return {
        prompt: `${qText("讀科學短文，回答問題")}<div class="notice" style="${fontKid}"><b>${esc(title)}</b>${lines.map((l) => `<div>${esc(l)}</div>`).join("")}</div>${enText(q, "read-q")}${revealZh(why)}`,
        options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${why}）`, speak: ans, cols: 1,
      };
    },
    asking(lv) {
      if (lv !== 2) return blankQ(["問句少了哪個字？", "", "「對不對？」要怎麼接？", "有禮貌的長問句，順序要對！"][lv - 1], deal(`asking${lv}`, ASKING[lv]));
      const [reply, ans, w1, w2, why] = deal("asking2", ASKING[2]);
      return { prompt: `${qText("這是回答，剛剛問了什麼？")}<div class="sentence" style="${fontKid}">💬 ${esc(reply)}</div>${revealZh(why)}`, options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${why}）`, speak: `${ans} ${reply}`, cols: 1 };
    },
    order(lv) {
      const eqn = (t) => `<div class="q-equation unit">${t}</div>`;
      const ask = (title, expr, ans, wrong, why) => ({ prompt: `${qText(title)}${eqn(`${expr} = ?`)}`, options: nOpts(ans, wrong), answer: ans, answerText: why });
      const a = rand(2, 9), b = rand(2, 9), c = rand(2, 9), d = rand(2, 9);
      if (lv === 1) {
        const t = rand(0, 2), N = rand(1, 20) + b * c;
        if (t === 0) return ask("先乘除，後加減！", `${a} + ${b} × ${c}`, a + b * c, [(a + b) * c, a + b + c, a + b * c + b, a + b * c - 1], `先算 ${b} × ${c} = ${b * c}，再加 ${a}，是 ${a + b * c}`);
        if (t === 1) return ask("先乘除，後加減！", `${N} − ${b} × ${c}`, N - b * c, [(N - b) * c, N - b - c, N - b * c + 2, N - b * c + b], `先算 ${b} × ${c} = ${b * c}，${N} − ${b * c} = ${N - b * c}`);
        return ask("先乘除，後加減！", `${a * d} + ${b * c} ÷ ${c}`, a * d + b, [a * d + b * c, a * d + b + c, a * d + b - 1, a * d + b + 1], `先算 ${b * c} ÷ ${c} = ${b}，${a * d} + ${b} = ${a * d + b}`);
      }
      if (lv === 2) {
        const t = rand(0, 2);
        if (t === 0) return ask("有括號，括號裡面先算！", `(${a} + ${b}) × ${c}`, (a + b) * c, [a + b * c, a * c + b, (a + b) * c + c, (a + b) * c - c], `先算 ${a} + ${b} = ${a + b}，再乘 ${c}，是 ${(a + b) * c}`);
        if (t === 1) return ask("有括號，括號裡面先算！", `${a} × (${b + d} − ${b})`, a * d, [a * (b + d) - b, a * d + a, a * d - a, a + d], `先算 ${b + d} − ${b} = ${d}，${a} × ${d} = ${a * d}`);
        return ask("有括號，括號裡面先算！", `(${c * d + b} − ${b}) ÷ ${c}`, d, [d + 1, d - 1, d + 2, b + d], `先算 ${c * d + b} − ${b} = ${c * d}，÷ ${c} = ${d}`);
      }
      if (lv === 3) {
        const t = rand(0, 2);
        if (t === 0) { const n = a * b + c * d; return ask("三個步驟，慢慢算！", `${a} × ${b} + ${c} × ${d}`, n, [(a * b + c) * d, n + 10, n - c, n + a], `${a * b} + ${c * d} = ${n}`); }
        if (t === 1) { const n = a * (b + c) + d; return ask("三個步驟，慢慢算！", `${a} × (${b} + ${c}) + ${d}`, n, [a * b + c + d, a * (b + c + d), n + a, n - a], `${a} × ${b + c} = ${a * (b + c)}，加 ${d} 是 ${n}`); }
        const M = a * b + rand(10, 40), n = M - a * b + d; return ask("三個步驟，慢慢算！", `${M} − ${a} × ${b} + ${d}`, n, [M - a * b - d, n + a, n + 1, n + 10, n - 2], `${M} − ${a * b} + ${d} = ${n}`);
      }
      const t = rand(0, 3);
      if (t === 0) { const n = (a + b) * c; return { prompt: `${qText("? 是多少？倒著推回去！")}${eqn(`(? + ${b}) × ${c} = ${n}`)}`, options: nOpts(a, [a + b, a + 1, a - 1, a + 2, c]), answer: a, answerText: `${n} ÷ ${c} = ${a + b}，${a + b} − ${b} = ${a}` }; }
      if (t === 1) { const n = rand(11, 48); return ask("聰明算法：先找能湊成 100 的！", `25 × ${n} × 4`, n * 100, [n * 10, n * 100 + 100, n * 100 - 100, n * 29], `25 × 4 = 100，100 × ${n} = ${n * 100}`); }
      if (t === 2) { const n = rand(4, 25); return ask("聰明算法：99 很接近 100！", `99 × ${n}`, 99 * n, [100 * n, 100 * n - 1, 99 * n + 10, 99 * n - 1], `100 × ${n} − ${n} = ${99 * n}`); }
      let x, y, z, l; do { [x, y, z] = [rand(2, 9), rand(2, 9), rand(2, 9)]; l = [[`(${x} + ${y}) × ${z}`, (x + y) * z], [`${x} + ${y} × ${z}`, x + y * z], [`${x} × (${y} + ${z})`, x * (y + z)], [`${x} × ${y} + ${z}`, x * y + z]]; } while (new Set(l.map((e) => e[1])).size < 4);
      const [ans, val] = pick(l);
      return { prompt: `${qText("哪一個算式的答案是這個數？")}<div class="q-equation">${val}</div>`, options: shuffle(l).map(([e]) => ({ label: e, value: e, cls: "word long" })), answer: ans, answerText: `${ans} = ${val}` };
    },
    speed(lv) {
      const V = pick([["火車", "🚆", 8, 18], ["汽車", "🚗", 4, 10], ["腳踏車", "🚲", 1, 2], ["遊覽車", "🚌", 5, 9]]), v = rand(V[2], V[3]) * 10, t = rand(2, 6), D = v * t;
      if (lv === 1) return { prompt: `${qText(`${V[0]} ${t} 小時走了 ${D} 公里，平均 1 小時走幾公里？`)}${emo(V[1])}`, options: nOpts(v, [v + 10, v - 10, D - t, v + 5, v + 20].filter((n) => n > 0)), answer: v, answerText: `${D} ÷ ${t} = ${v} 公里，時速 ${v} 公里` };
      if (lv === 2) {
        if (Math.random() < 0.35) { const m = rand(4, 9) * 10, k = rand(5, 12); return { prompt: `${qText(`公主走路 1 分鐘走 ${m} 公尺，走 ${k} 分鐘，一共走幾公尺？`)}${emo("🚶‍♀️")}`, options: nOpts(m * k, [m + k, m * k + m, m * k - m, m * k + 100]), answer: m * k, answerText: `${m} × ${k} = ${m * k} 公尺` }; }
        return { prompt: `${qText(`${V[0]}的時速是 ${v} 公里，開了 ${t} 小時，一共走幾公里？`.replace("開了", V[0] === "腳踏車" ? "騎了" : "開了"))}${emo(V[1])}`, options: nOpts(D, [v + t, D + v, D - v, D + 10]), answer: D, answerText: `${v} × ${t} = ${D} 公里` };
      }
      if (lv === 3) {
        if (Math.random() < 0.4) { const h = rand(7, 11); return { prompt: `${qText(`${V[0]}早上 ${h} 點出發，時速 ${v} 公里，要去 ${D} 公里遠的城堡，幾點會到？（24 小時制）`)}${emo(V[1])}`, options: nOpts(h + t, [t, h + t + 1, h + t - 1, h + t + 2]).map((o) => ({ label: `${o.value} 點`, value: o.value, cls: "word" })), answer: h + t, answerText: `${D} ÷ ${v} = ${t} 小時，${h} + ${t} = ${h + t} 點` }; }
        return { prompt: `${qText(`城堡在 ${D} 公里遠的地方，${V[0]}時速 ${v} 公里，要花幾小時？`)}${emo(V[1])}`, options: nOpts(t, [t + 1, t - 1, t + 2, t + 3].filter((n) => n > 0)), answer: t, answerText: `${D} ÷ ${v} = ${t} 小時` };
      }
      const k = rand(0, 3);
      if (k === 0) { const a = rand(4, 9) * 10, b = rand(4, 9) * 10, h = rand(2, 5); return { prompt: `${qText(`兩輛車相距 ${(a + b) * h} 公里，面對面同時出發，時速是 ${a} 和 ${b} 公里。幾小時後會相遇？`)}${emo("🚗🚙")}`, options: nOpts(h, [h + 1, h - 1, h + 2, h * 2].filter((n) => n > 0)), answer: h, answerText: `1 小時一共靠近 ${a + b} 公里，${(a + b) * h} ÷ ${a + b} = ${h}` }; }
      if (k === 1) { const s = rand(4, 6) * 10, g = rand(1, 3) * 10, m = rand(3, 9); return { prompt: `${qText(`妹妹在前面 ${g * m} 公尺，每分鐘走 ${s} 公尺。姐姐每分鐘走 ${s + g} 公尺，幾分鐘可以追上？`)}${emo("👧🏃‍♀️")}`, options: nOpts(m, [m + 1, m - 1, m + 2, g]), answer: m, answerText: `每分鐘追近 ${g} 公尺，${g * m} ÷ ${g} = ${m} 分鐘` }; }
      if (k === 2) { const s = rand(1, 9), M = s * 60; return { prompt: `${qText(`公主騎車每秒前進 ${s} 公尺，1 分鐘可以前進幾公尺？`)}${emo("🚲")}`, options: nOpts(M, [s * 10, s * 100, M + 60, M - 10, s + 60]), answer: M, answerText: `1 分鐘 = 60 秒，${s} × 60 = ${M} 公尺` }; }
      const [go, back, d] = pick([[30, 60, 60], [20, 30, 60], [40, 60, 120], [60, 90, 180], [40, 120, 120], [60, 30, 120], [30, 20, 120]]), h = d / go + d / back, avg = (2 * d) / h;
      return { prompt: `${qText(`去城堡 ${d} 公里，去的時候時速 ${go} 公里，回來時速 ${back} 公里。來回的平均時速是幾公里？`)}${emo("🏰")}`, options: nOpts(avg, [(go + back) / 2, go, back, avg + 10]), answer: avg, answerText: `來回 ${2 * d} 公里，花 ${h} 小時，${2 * d} ÷ ${h} = ${avg}` };
    },
    phrase(lv) {
      if (lv !== 3) return blankQ(["片語少了哪個字？", "後面要接哪個小小字？", "", "哪一句俗語最適合？"][lv - 1], deal(`phrase${lv}`, PHRASE[lv]));
      const [idiom, sent, ans, w1, w2, zh] = deal("phrase3", PHRASE[3]);
      return { prompt: `${qText("這句俗語真正的意思是什麼？")}${enText(idiom, "read-q")}<div class="sentence" style="${fontKid}">${esc(sent)}</div>${revealZh(zh)}`, options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${zh}）`, speak: sent, cols: 1 };
    },
    mystery(lv) {
      const [sent, ans, w1, w2, zh] = deal(`mystery${lv}`, MYSTERY[lv]), two = lv === 4;
      const body = two ? sent.split(" / ").map((x) => `<div class="sentence" style="${fontKid}">${esc(x).replace("___", BLANK)}</div>`).join("") : `<div class="sentence" style="${fontKid}">${esc(sent).replace(/\b[A-Z]{3,}\b/, (w) => `<b class="key-word">${w.toLowerCase()}</b>`)}</div>`;
      return { prompt: `${qText(two ? "哪一個字，兩句都可以用？" : "看前後文，粉紅色的字是什麼意思？")}${body}${revealZh(zh)}`, options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${zh}）`, speak: two ? sent.replace(" / ", " ").replace(/___/g, ans) : sent.replace(/\b[A-Z]{3,}\b/, (w) => w.toLowerCase()), cols: 1 };
    },
    volume(lv) {
      if (lv === 1) {
        const D = 2, W = rand(2, 3), hs = [];
        for (let y = 0; y < D; y++) { hs.push([]); for (let x = 0; x < W; x++) hs[y].push(x || y ? rand(1, Math.min(x ? hs[y][x - 1] : 9, y ? hs[y - 1][x] : 9)) : rand(2, 4)); }
        const all = hs.flat(), n = all.reduce((a, b) => a + b, 0);
        return { prompt: `${qText("一共有幾個方塊？後面看不到的也要算！")}<div class="pic wide">${isoSvg(hs)}</div>`, options: nOpts(n, [n - 1, n + 1, n - 2, n + 2, n + 3]), answer: n, answerText: `一疊一疊加：${all.join(" + ")} = ${n}` };
      }
      if (lv === 2) {
        const a = rand(2, 4), b = rand(2, 4), h = rand(2, 4), n = a * b * h;
        return { prompt: `${qText("每個小方塊是 1 立方公分，這個長方體是幾立方公分？")}<div class="pic wide">${isoSvg(Array.from({ length: b }, () => Array(a).fill(h)))}</div>`, options: nOpts(n, [a * b, n + a * b, n - a, n + b, a * b + h, a * h + b * h]), answer: n, answerText: `長 × 寬 × 高 = ${a} × ${b} × ${h} = ${n}` };
      }
      if (lv === 3) {
        if (Math.random() < 0.3) { const a = rand(3, 6), n = a ** 3; return { prompt: `${qText(`正方體的每一邊都是 ${a} 公分，體積是幾立方公分？`)}${emo("🎲")}`, options: nOpts(n, [a * a, a * 3, a * a * 6, n + a, n - a]), answer: n, answerText: `${a} × ${a} × ${a} = ${n}` }; }
        const a = rand(4, 10), b = rand(3, 8), h = rand(2, 6), n = a * b * h;
        return { prompt: `${qText(`禮物盒長 ${a} 公分、寬 ${b} 公分、高 ${h} 公分，體積是幾立方公分？`)}${emo("🎁")}`, options: nOpts(n, [a * b, a + b + h, n + a, n - b, n + 10, n - 10]), answer: n, answerText: `${a} × ${b} × ${h} = ${n}` };
      }
      const t = rand(0, 2);
      if (t === 0) { const a = rand(3, 9), b = rand(3, 8), h = rand(3, 9), n = a * b * h; return { prompt: `${qText(`盒子的體積是 ${n} 立方公分，長 ${a} 公分、寬 ${b} 公分，高是幾公分？`)}${emo("📦")}`, options: nOpts(h, [h + 1, h - 1, h + 2, a, b]), answer: h, answerText: `${n} ÷ ${a * b} = ${h} 公分` }; }
      if (t === 1) { const a = rand(2, 9), n = 6 * a * a; return { prompt: `${qText(`正方體的每一邊是 ${a} 公分，六個面都貼上貼紙，一共要貼幾平方公分？`)}${emo("🎲")}`, options: nOpts(n, [a * a, 4 * a * a, a ** 3, n + 6, n - a]), answer: n, answerText: `一面 ${a} × ${a} = ${a * a}，六面是 ${n}` }; }
      const [a, b] = pick([[20, 10], [50, 20], [40, 25], [25, 20], [50, 40]]), per = 1000 / (a * b), k = per >= 5 ? rand(2, 6) : per === 2 ? rand(5, 10) : rand(10, 20), h = per >= 1 ? per * k : k, n = (a * b * h) / 1000;
      return { prompt: `${qText(`魚缸裡面長 ${a} 公分、寬 ${b} 公分，水深 ${h} 公分。水有幾公升？（1000 立方公分 = 1 公升）`)}${emo("🐠")}`, options: nOpts(n, [n + 1, n - 1, n + 2, n * 10, n * 2].filter((v) => v > 0)), answer: n, answerText: `${a} × ${b} × ${h} = ${n * 1000}，就是 ${n} 公升` };
    },
    percent(lv) {
      if (lv === 1) {
        if (Math.random() < 0.6) { const n = pick([rand(1, 9) * 10, rand(1, 8) * 10 + 5, rand(11, 89)]); return { prompt: `${qText("一共 100 格，粉紅色占百分之幾？")}<div class="pic wide">${hundredSvg(n)}</div>`, options: pOpts(n, [100 - n, n + 10, n - 10, n + 1, n - 1]), answer: n, answerText: `100 格有 ${n} 格，就是 ${n}%` }; }
        const [a, b] = pick([[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [9, 10]]), n = (a * 100) / b;
        return { prompt: `${qText("這個分數等於百分之幾？")}<div class="q-equation">${frac(a, b)}</div>`, options: pOpts(n, [100 - n, n + 10, n - 10, n + 5, a * 10 + b]), answer: n, answerText: `100 分成 ${b} 份，拿 ${a} 份是 ${n}%` };
      }
      if (lv === 2) {
        const q = pick([10, 20, 25, 50, 75, 30]), N = (q % 10 ? 4 : 10) * rand(2, 12) * (q % 10 ? 2 : 1), n = (N * q) / 100;
        return { prompt: `${qText(`寶箱裡有 ${N} 顆寶石，其中 ${q}% 是粉紅色。粉紅色有幾顆？`)}${emo("💗")}`, options: nOpts(n, [N - n, n + 1, n + 2, n * 2, n - 1, q].filter((v) => v > 0)), answer: n, answerText: `${N} 的 ${q}% = ${N} × ${q} ÷ 100 = ${n}` };
      }
      if (lv === 3) {
        const P = rand(2, 20) * 50, z = rand(5, 9), pay = (P * z) / 10, item = pick([["洋裝", "👗"], ["皇冠", "👑"], ["背包", "🎒"], ["故事書", "📖"]]);
        if (Math.random() < 0.6) return { prompt: `${qText(`${item[0]}原價 ${P} 元，打 ${z} 折，要付多少元？`)}${emo(item[1])}`, options: nOpts(pay, [P - pay, pay + P / 10, pay - P / 10, P - z]), answer: pay, answerText: `${z} 折是 ${z * 10}%：${P} × ${z} ÷ 10 = ${pay} 元` };
        return { prompt: `${qText(`${item[0]}原價 ${P} 元，打 ${z} 折，便宜了多少元？`)}${emo(item[1])}`, options: nOpts(P - pay, [pay, P - pay + P / 10, P - pay + 10, z * 10]), answer: P - pay, answerText: `付 ${pay} 元，${P} − ${pay} = ${P - pay}，便宜 ${P - pay} 元` };
      }
      const t = rand(0, 2);
      if (t === 0) { const P = rand(2, 12) * 100, z = rand(5, 9), pay = (P * z) / 10; return { prompt: `${qText(`一件禮服打 ${z} 折後是 ${pay} 元，原價是多少元？`)}${emo("👗")}`, options: nOpts(P, [P + 100, P - 100, pay + 100, pay + z * 10, P + 50]), answer: P, answerText: `${pay} ÷ ${z} × 10 = ${P} 元` }; }
      if (t === 1) { const N = pick([10, 20, 25, 50]), k = rand(Math.ceil(N * 0.4), N - 1), n = (k * 100) / N; return { prompt: `${qText(`${N} 題答對了 ${k} 題，答對率是百分之幾？`)}${emo("💯")}`, options: pOpts(n, [k, 100 - n, n + 5, n - 5, n + 10, n - 10]), answer: n, answerText: `${k} ÷ ${N} = ${n}%` }; }
      const P = rand(2, 10) * 100, z = rand(6, 9), c = pick([20, 30, 50]), pay = (P * z) / 10 - c;
      return { prompt: `${qText(`鞋子原價 ${P} 元，先打 ${z} 折，再用 ${c} 元折價券，要付多少元？`)}${emo("👟")}`, options: nOpts(pay, [pay + c, P - c, pay + 10, pay - 10, pay + 2 * c]), answer: pay, answerText: `${P} × ${z} ÷ 10 = ${pay + c}，${pay + c} − ${c} = ${pay} 元` };
    },
    daily(lv) {
      const [title, lines, q, ans, w1, w2, why] = deal(`daily${lv}`, DAILY_Q[lv]);
      return {
        prompt: `${qText(["看懂卡片和公告", "看懂菜單和價錢", "看懂時間表", "看懂食譜、信和通知"][lv - 1])}<div class="notice" style="${fontKid}"><b>${esc(title)}</b>${lines.map((l) => `<div>${esc(l)}</div>`).join("")}</div>${enText(q, "read-q")}${revealZh(why)}`,
        options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${why}）`, speak: ans, cols: 1,
      };
    },
    bee(lv) {
      if (lv === 1) { const [w, a, b, zh] = deal("bee1", BEE); return { prompt: `${qText(`「${zh}」，哪一個拼對了？`)}${sayBtn(w)}`, options: shuffle([w, a, b]).map((x) => ({ label: x, value: x, cls: "sent" })), answer: w, answerText: `${w}（${zh}）`, speak: w, autoSpeak: true, cols: 1 }; }
      if (lv === 2) { const [g, a, w1, w2, w, zh] = deal("bee2", GAP); return { prompt: `${qText(`「${zh}」，少了哪幾個字母？`)}${enText(g)}${sayBtn(w)}`, options: shuffle([a, w1, w2]).map((x) => ({ label: x, value: x, cls: "word" })), answer: a, answerText: `${w}（${zh}）`, speak: w, autoSpeak: true, cols: 3 }; }
      if (lv === 3) return blankQ("聽起來很像，要選哪一個？", deal("bee3", HOMO));
      const it = deal("bee4", BEE), bad = it[rand(1, 2)];
      return { prompt: `${qText("抓蟲蟲！哪一個字拼錯了？")}<div class="scene-emoji" aria-hidden="true">🐛</div>`, options: shuffle([bad, ...others(BEE, it, 3).map((x) => x[0])]).map((x) => ({ label: x, value: x, cls: "word long" })), answer: bad, answerText: `正確是 ${it[0]}（${it[3]}）`, speak: it[0] };
    },
    angle(lv) {
      if (lv === 1) {
        const k = rand(0, 2), deg = [rand(20, 65), 90, rand(115, 160)][k], names = ["銳角", "直角", "鈍角"];
        return { prompt: `${qText("這是什麼角？")}<div class="pic wide">${raysSvg(deg, rand(0, 11) * 30)}</div>`, options: names.map((x) => ({ label: x, value: x, cls: "word" })), answer: names[k], answerText: ["比直角小，是銳角", "剛好 90 度，是直角", "比直角大，是鈍角"][k], cols: 3 };
      }
      if (lv === 2) {
        const line = Math.random() < 0.5, all = line ? 180 : 90, a = rand(line ? 4 : 3, line ? 15 : 7) * (line ? 10 : 10) + pick([0, 5]), ans = all - a;
        return { prompt: `${qText(`${line ? "一直線是 180 度" : "直角是 90 度"}，分成兩個角，一個是 ${a} 度，另一個是幾度？`)}<div class="q-equation unit">${all} − ${a} = ${BLANK}</div>`, options: nOpts(ans, [ans + 10, ans - 10, ans + 5, 270 - a, a]), answer: ans, answerText: `${all} − ${a} = ${ans} 度` };
      }
      if (lv === 3) {
        const a = rand(8, 15) * 5, b = rand(8, 15) * 5, c = 180 - a - b;
        return { prompt: `${qText("三角形三個角加起來是 180 度，? 是幾度？")}<div class="pic wide">${triSvg(a, b, [`${a}°`, `${b}°`, "?"])}</div>`, options: nOpts(c, [c + 10, c - 10, 180 - a, c + 5, c - 5].filter((v) => v > 0)), answer: c, answerText: `180 − ${a} − ${b} = ${c} 度` };
      }
      const t = rand(0, 2);
      if (t === 0) { const b = rand(8, 16) * 5, top = 180 - 2 * b; return { prompt: `${qText(`等腰三角形的頂角是 ${top} 度，底下兩個角一樣大，各是幾度？`)}<div class="pic wide">${triSvg(b, b, ["?", "?", `${top}°`])}</div>`, options: nOpts(b, [180 - top, b + 10, b - 10, b + 5]), answer: b, answerText: `(180 − ${top}) ÷ 2 = ${b} 度` }; }
      if (t === 1) { const w = rand(3, 9) * 2, h = rand(3, 9), A = (w * h) / 2; return { prompt: `${qText(`三角形的底是 ${w} 公分，高是 ${h} 公分，面積是幾平方公分？`)}<div class="scene-emoji" aria-hidden="true">📐</div>`, options: nOpts(A, [w * h, w + h, A + h, A - h, A + w]), answer: A, answerText: `底 × 高 ÷ 2 = ${w} × ${h} ÷ 2 = ${A}` }; }
      const a = rand(13, 22) * 5, b = rand(12, 20) * 5, c = rand(12, 18) * 5, d = 360 - a - b - c;
      return { prompt: `${qText(`四邊形四個角加起來是 360 度。三個角是 ${a}、${b}、${c} 度，最後一個是幾度？`)}<div class="scene-emoji" aria-hidden="true">🪁</div>`, options: nOpts(d, [d + 10, d - 10, d + 20, d + 5].filter((v) => v > 0)), answer: d, answerText: `360 − ${a} − ${b} − ${c} = ${d} 度` };
    },
    logic(lv) {
      if (lv === 1) {
        const [x, y, z] = shuffle(["🍎", "🌸", "⭐", "🎀", "🧁", "🐰"]).slice(0, 3), [a, b, c] = shuffle([2, 3, 4, 5, 6, 7, 8, 9]), mul = Math.random() < 0.5;
        return { prompt: `${qText(`每個圖代表一個數，${z} 是多少？`)}<div class="puzzle"><div>${x} + ${x} = ${2 * a}</div><div>${x} + ${y} = ${a + b}</div><div>${y} ${mul ? "×" : "+"} ${z} = ${mul ? b * c : b + c}</div></div>`, options: nOpts(c, [a, b, c + 1, c - 1, c + 2].filter((v) => v > 0)), answer: c, answerText: `${x} = ${a}，${y} = ${b}，${z} = ${c}` };
      }
      if (lv === 2) {
        const o = shuffle(["小玫", "小星", "小雨", "小葉"]), i = rand(0, 3), [big, small] = pick([["高", "矮"], ["重", "輕"], ["快", "慢"]]);
        const clues = shuffle([0, 1, 2].map((k) => (Math.random() < 0.5 ? `${o[k]}比${o[k + 1]}${big}` : `${o[k + 1]}比${o[k]}${small}`)));
        return { prompt: `${qText(`${[`誰最${big}`, `誰第二${big}`, `誰第三${big}`, `誰最${small}`][i]}？`)}<div class="puzzle text">${clues.map((x) => `<div>${x}</div>`).join("")}</div>`, options: shuffle(o).map((x) => ({ label: x, value: x, cls: "word" })), answer: o[i], answerText: `從${big}到${small}：${o.join("、")}` };
      }
      if (lv === 3) {
        const c = rand(2, 9), r = rand(2, 8), H = c + r, L = 2 * c + 4 * r;
        return { prompt: `${qText(`雞和兔子一共有 ${H} 隻，${L} 隻腳。兔子有幾隻？`)}<div class="scene-emoji" aria-hidden="true">🐔🐰</div>`, options: nOpts(r, [c, r + 1, r - 1, r + 2, H].filter((v) => v > 0)), answer: r, answerText: `全當成雞有 ${2 * H} 隻腳，多 ${L - 2 * H} 隻，${L - 2 * H} ÷ 2 = ${r} 隻兔子` };
      }
      const t = rand(0, 3), pic = (e) => `<div class="scene-emoji" aria-hidden="true">${e}</div>`;
      if (t === 0) { const d = rand(2, 9), n = rand(4, 9); return { prompt: `${qText(`一條 ${d * n} 公尺的路，每 ${d} 公尺種一棵樹，兩端都種，要種幾棵？`)}${pic("🌳")}`, options: nOpts(n + 1, [n, n, n - 1, n + 2]), answer: n + 1, answerText: `${d * n} ÷ ${d} = ${n} 段，兩端都種要多 1 棵：${n + 1} 棵` }; }
      if (t === 1) { const a = rand(2, 5), b = rand(3, 6), c = rand(2, 3); return { prompt: `${qText(`公主有 ${a} 件上衣、${b} 條裙子、${c} 雙鞋，可以搭出幾種穿法？`)}${pic("👗")}`, options: nOpts(a * b * c, [a + b + c, a * b, a * b * c + a, b * c, a * b + c]), answer: a * b * c, answerText: `${a} × ${b} × ${c} = ${a * b * c} 種` }; }
      if (t === 2) { const n = rand(4, 8), A = (n * (n - 1)) / 2; return { prompt: `${qText(`${n} 位公主，每兩位握手一次，一共握幾次手？`)}${pic("🤝")}`, options: nOpts(A, [n * (n - 1), n, A + 1, A - 1, 2 * n]), answer: A, answerText: `每人握 ${n - 1} 次，${n - 1} × ${n} ÷ 2 = ${A} 次` }; }
      const a = rand(9, 12), k = rand(11, 16), mom = 2 * a + k;
      return { prompt: `${qText(`公主今年 ${a} 歲，媽媽 ${mom} 歲。再過幾年，媽媽的年齡是公主的 2 倍？`)}${pic("👩‍👧")}`, options: nOpts(k, [k + 1, k - 1, k + 2, a, mom - a]), answer: k, answerText: `${k} 年後：${a + k} 歲和 ${mom + k} 歲，剛好 2 倍` };
    },
    dialog(lv) {
      const [say, ans, w1, w2, zh] = deal(`dialog${lv}`, DIALOG[lv]);
      return {
        prompt: `${qText(["她這樣問，你要怎麼回答？", "買東西、吃東西，怎麼回答？", "有禮貌的回答是哪一句？", "這句話真正的意思是什麼？"][lv - 1])}<div class="bubble-row"><span aria-hidden="true">👧</span><div class="bubble" style="${fontKid}">${esc(say)}</div></div>${sayBtn(say)}${revealZh(zh)}`,
        options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${zh}）`, speak: ans, cols: 1,
      };
    },
    tense(lv) { return blankQ(["連接詞：把兩件事連起來", "現在完成式：have ＋ 過去分詞", "如果…就…：If 句子", "被動句和關係代名詞"][lv - 1], deal(`tense${lv}`, TENSE[lv])); },
    factor(lv) {
      if (lv === 1) { const n = rand(3, 9), k = rand(4, 12), a = n * k; return numQ(`哪一個數是 ${n} 的倍數？`, a, upTo(12).map((d) => a - 6 + d).filter((v) => v > n && v % n), `${n} × ${k} = ${a}`); }
      if (lv === 2) { const N = pick([12, 16, 18, 20, 24, 28, 30, 32, 36, 40, 42, 45, 48]), fs = upTo(N / 2 | 0).filter((v) => v > 1 && N % v === 0), a = pick(fs); return numQ(`哪一個數是 ${N} 的因數？（可以整除）`, a, upTo(Math.min(N - 1, 20)).filter((v) => N % v), `${N} ÷ ${a} = ${N / a}，剛好整除`); }
      if (lv === 3) {
        const a = rand(12, 40), d1 = rand(-5, 5), d2 = rand(-4, 4), xs = [a + d1, a + d2, a - d1 - d2], u = pick(["分", "公分", "顆"]);
        return numQ(`${xs.join(u + "、")}${u}，平均是多少${u}？`, a, [a + 1, a - 1, a + 2, a - 2, a + 10, a * 3], `(${xs.join(" + ")}) ÷ 3 = ${a * 3} ÷ 3 = ${a}`);
      }
      const t = rand(0, 2);
      if (t === 0) { const a = pick([11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]); return numQ("哪一個是質數？（只有 1 和自己兩個因數）", a, [9, 15, 21, 25, 27, 33, 35, 39, 45, 49, 51], `${a} 只能被 1 和 ${a} 整除`); }
      if (t === 1) { const [x, y] = pick([[4, 6], [6, 8], [3, 5], [6, 9], [8, 12], [4, 10], [5, 6], [9, 12], [10, 15], [3, 7], [6, 10]]), a = (x * y) / gcd(x, y); return numQ(`${x} 和 ${y} 的最小公倍數是多少？`, a, [x * y === a ? a * 2 : x * y, a + x, a + y, a - x, x + y].filter((v) => v > 0 && !(v % x === 0 && v % y === 0 && v < a)), `${x} 和 ${y} 都能整除的最小的數是 ${a}`); }
      const [x, y] = pick([[12, 18], [16, 24], [20, 30], [18, 27], [24, 36], [15, 25], [28, 42], [30, 45], [32, 40], [14, 21], [36, 48]]), a = gcd(x, y);
      return numQ(`${x} 和 ${y} 的最大公因數是多少？`, a, [a * 2, a + 1, a - 1, a > 4 ? 2 : 6, 1, a + 3], `${x} ÷ ${a} = ${x / a}，${y} ÷ ${a} = ${y / a}，沒有更大的了`);
    },
    elapsed(lv) {
      const s5 = (a, b) => rand(a / 5, b / 5) * 5, pic = (e) => `<div class="scene-emoji" aria-hidden="true">${e}</div>`;
      const q = (text, e, ans, wrong, why) => ({ prompt: `${qText(text)}${pic(e)}`, options: sOpts(ans, shuffle([...new Set(wrong)].filter((x) => x !== ans)), "word long"), answer: ans, answerText: why });
      if (lv === 1) { const t = rand(1, 10) * 60 + s5(5, 55), d = s5(15, 55), e = t + d; return q(`現在是 ${hm(t)}，再過 ${d} 分鐘是幾點幾分？`, "⏰", hm(e), [hm(e + 10), hm(e - 10), hm(e + 60), hm(e - 5)], `${hm(t)} 再過 ${d} 分鐘是 ${hm(e)}${t % 60 + d >= 60 ? "（滿 60 分鐘進 1 小時）" : ""}`); }
      if (lv === 2) { const t = rand(1, 8) * 60 + s5(5, 55), d = s5(35, 170); return q(`電影 ${hm(t)} 開始，${hm(t + d)} 結束，演了多久？`, "🎬", span(d), [span(d + 10), span(d - 10), span(d + 60), span(d + 40)], `從 ${hm(t)} 到 ${hm(t + d)} 是 ${span(d)}`); }
      if (lv === 3) {
        const h = rand(13, 23), k = h - 12, m = String(s5(0, 55)).padStart(2, "0"), pm = h >= 18 ? "晚上" : "下午";
        return Math.random() < 0.5 ? q(`${pm} ${k}:${m}，用 24 小時制怎麼說？`, "🕐", `${h}:${m}`, [`${h - 10}:${m}`, `${h + 1}:${m}`, `${h - 1}:${m}`, `${k}:${m}`], `下午和晚上加 12：${k} + 12 = ${h}`)
          : q(`火車 ${h}:${m} 開，是幾點？`, "🚆", `${pm} ${k}:${m}`, [`上午 ${k}:${m}`, `${pm} ${(k % 11) + 1}:${m}`, `${pm} ${((k + 8) % 11) + 1}:${m}`], `${h} − 12 = ${k}，是${pm} ${k}:${m}`);
      }
      const t = s5(540, 710), d = s5(75, 200), back = Math.random() < 0.5;
      return back ? q(`公主搭火車 ${span(d)}，${ampm(t + d)} 到站。火車幾點開的？`, "🚂", ampm(t), [ampm(t + 10), ampm(t - 10), ampm(t + 60), ampm(t - 60)], `${ampm(t + d)} 往回數 ${span(d)}，是 ${ampm(t)}`)
        : q(`公主 ${ampm(t)} 出發，走了 ${span(d)}，幾點到城堡？`, "🏰", ampm(t + d), [ampm(t + d + 10), ampm(t + d - 10), ampm(t + d + 60), ampm(t + d - 60)], `${ampm(t)} 再過 ${span(d)}，是 ${ampm(t + d)}`);
    },
    detective(lv) {
      const d = deal(`detect${lv}`, DETECT), [q, ans, w1, w2, why] = d[lv + 1];
      return {
        prompt: `${qText(["找一找故事裡的線索", "為什麼？怎麼做到的？", "沒有直接寫出來，推論看看", "看上下文，猜字的意思"][lv - 1])}<div class="read-card"><span class="read-pic" aria-hidden="true">${d[0]}</span><p class="read-text" style="${fontKid}">${esc(d[1])}</p>${sayBtn(d[1])}</div>${enText(q, "read-q")}${revealZh(why)}`,
        options: shuffle([ans, w1, w2]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: `${ans}（${why}）`, speak: ans, cols: 1,
      };
    },
    craft(lv) {
      const c = deal(`craft${lv}`, CRAFT[lv]), say = lv === 4 ? c[3] : null, why = c[c.length - 1];
      return {
        prompt: `${qText(["哪一句的順序才對？", "哪一個問句才對？", "抓錯誤！只有一句是對的", "哪一句的意思一樣？"][lv - 1])}${say ? `<div class="sentence" style="${fontKid}">${esc(say)}</div>${sayBtn(say)}` : lv < 3 ? `<div class="craft-zh">${esc(why)}</div>` : `<div class="scene-emoji" aria-hidden="true">🕵️‍♀️</div>`}${lv > 2 ? revealZh(why) : ""}`,
        options: shuffle(c.slice(0, 3)).map((x) => ({ label: esc(x), value: x, cls: "sent" })), answer: c[0], answerText: `${c[0]}（${why}）`, speak: c[0], cols: 1,
      };
    },
    vocab(lv) {
      if (lv === 1) {
        const d = deal("defs", DEFS);
        return { prompt: `${qText("讀英文解釋，猜是哪個字")}<div class="sentence" style="${fontKid}">${esc(d[1])}</div>${sayBtn(d[1])}${revealZh(d[2])}`, options: shuffle([d, ...others(DEFS, d, 3)]).map((x) => ({ label: x[0], value: x[0], speak: x[0], cls: "word long" })), answer: d[0], answerText: `${d[0]}：${d[2]}`, speak: d[0] };
      }
      if (lv === 2) {
        const [w, ans, a, b, c, zh] = deal("syn", SYN);
        return { prompt: `${qText("哪一個字的意思一樣？")}${enText(w)}${sayBtn(w)}${revealZh(`${w} = ${ans}：${zh}`)}`, options: shuffle([ans, a, b, c]).map((x) => ({ label: x, value: x, speak: x, cls: "word long" })), answer: ans, answerText: `${w} = ${ans}（${zh}）`, speak: `${w}, ${ans}` };
      }
      return lv === 3 ? blankQ("字首字尾變魔法，選出對的字", deal("affix", AFFIX)) : blankQ("看整句的意思，選出對的字", deal("ctx", CTX));
    },
    decimal(lv) {
      if (lv === 1) {
        const t = rand(1, 29), n = t % 10 === 0 ? t + 1 : t;
        return { prompt: `${qText("一條糖果平分成 10 格，塗色的是多少條？")}${candyBar(n)}`, options: dOpts(n, [n + 1, n - 1, n + 10, n > 10 ? n - 10 : n * 10]), answer: n, answerText: `${Math.floor(n / 10) ? `${Math.floor(n / 10)} 整條又 ` : ""}${n % 10} 格，是 ${fd(n)}` };
      }
      if (lv === 2) {
        const big = Math.random() < 0.5, w = rand(1, 8), d = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]), list = shuffle([w * 10 + d[0], w * 10 + d[1], w * 10 + 10, (w + 1) * 10 + d[2]]), ans = big ? Math.max(...list) : Math.min(...list);
        return { prompt: `${qText(`哪一個數最${big ? "大" : "小"}？`)}`, options: list.map((v) => ({ label: v % 10 ? fd(v) : v / 10, value: v })), answer: ans, answerText: `先比整數，再比小數點後面：最${big ? "大" : "小"}的是 ${fd(ans)}` };
      }
      if (lv === 3) {
        const add = Math.random() < 0.5, x = rand(12, 68), y = rand(3, add ? 29 : x - 5), ans = add ? x + y : x - y;
        return { prompt: `${qText("小數點對齊，再算算看")}<div class="column-sum"><span>${fd(x)}</span><span>${add ? "+" : "−"} ${fd(y)}</span></div>`, options: dOpts(ans, [ans + 10, ans - 10, ans + 1, ans - 1]), answer: ans, answerText: `${fd(x)} ${add ? "+" : "−"} ${fd(y)} = ${fd(ans)}` };
      }
      const t = rand(0, 2);
      if (t === 0) { const k = rand(1, 9); return { prompt: `${qText("分數換成小數是多少？")}${frac(k, 10)}`, options: dOpts(k, [k * 10, 10 - k, k + 1, k + 10]), answer: k, answerText: `十分之${NUMZH(k)} = ${fd(k)}` }; }
      if (t === 1) { const cm = rand(1, 9), mm = rand(1, 9), v = cm * 10 + mm; return { prompt: `${qText(`緞帶長 ${cm} 公分 ${mm} 毫米，是幾公分？`)}<div class="scene-emoji" aria-hidden="true">🎀</div>`, options: dOpts(v, [mm * 10 + cm, v + 10, v * 10, v + 1], " 公分"), answer: v, answerText: `1 毫米 = 0.1 公分，所以是 ${fd(v)} 公分` }; }
      const a = rand(11, 29), n = rand(2, 4), left = 100 - a * n > 5 ? 100 - a * n : a, ok = 100 - a * n > 5;
      return ok ? { prompt: `${qText(`緞帶長 10 公尺，公主剪了 ${n} 段，每段 ${fd(a)} 公尺，還剩幾公尺？`)}<div class="scene-emoji" aria-hidden="true">✂️</div>`, options: dOpts(left, [100 - a, left + 10, a * n, left + 1], " 公尺"), answer: left, answerText: `${n} 段是 ${fd(a * n)} 公尺，10 − ${fd(a * n)} = ${fd(left)}` } : GEN.decimal(4);
    },
    bignum(lv) {
      if (lv === 1) {
        const h = rand(1, 9), t = rand(0, 9), o = rand(0, 9), n = h * 100 + t * 10 + o;
        if (Math.random() < 0.5) return { prompt: `${qText(`${h} 個百、${t} 個十、${o} 個一，合起來是多少？`)}`, options: nOpts(n, [h * 100 + o * 10 + t, t * 100 + h * 10 + o, n + 100, n + 10, n - 10, o * 100 + t * 10 + h].filter((v) => v > 9)), answer: n, answerText: `${h * 100} + ${t * 10} + ${o} = ${n}` };
        const d = rand(1, 9), k = rand(0, 2), m = [100, 10, 1][k], rest = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => v !== d)), num = [0, 1, 2].map((i) => (i === k ? d : rest[i])).join("");
        return { prompt: `${qText(`${num} 裡面的「${d}」代表多少？`)}<div class="bignum">${num}</div>`, options: nOpts(d * m, [d, d * 10, d * 100, d * 1000]), answer: d * m, answerText: `在${["百", "十", "個"][k]}位，代表 ${d * m}` };
      }
      if (lv === 2) {
        const add = Math.random() < 0.5, a = add ? rand(120, 600) : rand(300, 990), b = add ? rand(105, 390) : rand(105, a - 50), ans = add ? a + b : a - b;
        return { prompt: `${qText("三位數，直式算算看")}<div class="column-sum"><span>${a}</span><span>${add ? "+" : "−"} ${b}</span></div>`, options: nOpts(ans, [ans + 10, ans - 10, ans + 100, ans - 100, ans + 1]), answer: ans, answerText: `${a} ${add ? "+" : "−"} ${b} = ${ans}` };
      }
      if (lv === 3) {
        if (Math.random() < 0.5) {
          const a = rand(1, 9), b = pick([0, rand(1, 9)]), c = pick([0, rand(1, 9)]), d = rand(1, 9), n = a * 1000 + b * 100 + c * 10 + d, parts = [[a, "千"], [b, "百"], [c, "十"], [d, "一"]].filter(([v]) => v);
          return { prompt: qText(`${parts.map(([v, u]) => `${v} 個${u}`).join("、")}，合起來是多少？`), options: nOpts(n, [a * 1000 + c * 100 + b * 10 + d, a * 100 + b * 10 + d, a * 1000 + d * 100 + c * 10 + b, a * 1000 + b * 100 + d * 10 + c, n + 100, n + 1000]), answer: n, answerText: b && c ? `${n}` : `${n}（沒有的位數要寫 0）` };
        }
        const base = rand(1, 8) * 1000, big = Math.random() < 0.5, set = new Set(); const d1 = rand(1, 9), d2 = rand(1, 9);
        for (const v of [d1 * 100 + d2 * 10, d2 * 100 + d1 * 10, d1 * 100 + d2, d1 * 10 + d2, d1 * 100 + d2 * 10 + 5]) if (set.size < 4) set.add(base + v);
        while (set.size < 4) set.add(base + rand(1, 999));
        const list = shuffle([...set]), ans = big ? Math.max(...list) : Math.min(...list);
        return { prompt: `${qText(`哪一個數最${big ? "大" : "小"}？`)}`, options: list.map((v) => ({ label: v, value: v })), answer: ans, answerText: `從千位開始，一位一位比，最${big ? "大" : "小"}的是 ${ans}` };
      }
      if (Math.random() < 0.5) {
        const n = rand(1050, 9890), ans = Math.round(n / 100) * 100, dn = Math.floor(n / 100) * 100;
        return { prompt: `${qText("四捨五入到百位，大約是多少？")}<div class="bignum">${n}</div>`, options: nOpts(ans, [dn === ans ? dn + 100 : dn, Math.round(n / 1000) * 1000, ans + 200, ans - 200]), answer: ans, answerText: `看十位的 ${Math.floor(n / 10) % 10}：${Math.floor(n / 10) % 10 >= 5 ? "5 以上，進位" : "4 以下，捨去"}，大約 ${ans}` };
      }
      const ds = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 4), up = [...ds].sort((x, y) => x - y), dn = [...up].reverse(), big = Math.random() < 0.5, sw = (l, i) => { const c = [...l]; [c[i], c[i + 1]] = [c[i + 1], c[i]]; return +c.join(""); }, r = big ? dn : up, ans = +r.join("");
      return { prompt: `${qText(`用這四張數字卡，排出最${big ? "大" : "小"}的四位數`)}<div class="chips">${ds.map((x) => `<span>${x}</span>`).join("")}</div>`, options: nOpts(ans, [sw(r, 0), sw(r, 1), sw(r, 2)]), answer: ans, answerText: `${big ? "大的" : "小的"}數字放前面：${ans}` };
    },
    muldiv(lv) {
      if (lv === 1) {
        const a = rand(2, 9), b = rand(2, 9), t = rand(0, 2), [q, ans] = t === 0 ? [`${a * 10 + b} × 10`, (a * 10 + b) * 10] : t === 1 ? [`${a * 10} × ${b}`, a * b * 10] : [`${a} × 100`, a * 100];
        return { prompt: `${qText("整十、整百的乘法")}${eq(`${q} = ${BLANK}`)}`, options: nOpts(ans, [ans * 10, Math.floor(ans / 10), ans + 10, ans + 100, ans - 10]), answer: ans, answerText: `${q} = ${ans}` };
      }
      if (lv === 2) {
        const a = rand(12, 49), b = rand(3, 9), ans = a * b, t = Math.floor(a / 10), o = a % 10;
        return { prompt: `${qText("兩位數乘一位數")}<div class="column-sum"><span>${a}</span><span>× ${b}</span></div>`, options: nOpts(ans, [ans + 10, ans - 10, ans + b, ans - b, t * b * 10 + (o * b) % 10]), answer: ans, answerText: `${t * 10} × ${b} + ${o} × ${b} = ${t * 10 * b} + ${o * b} = ${ans}` };
      }
      if (lv === 3) {
        const d = rand(3, 9), q = rand(3, 9), r = rand(1, d - 1), n = d * q + r, say = (x, y) => `${x} 包，剩 ${y} 顆`, ans = say(q, r);
        return { prompt: `${qText(`${n} 顆糖果，每 ${d} 顆裝一包，可以裝幾包？剩幾顆？`)}${eq(`${n} ÷ ${d}`)}`, options: sOpts(ans, shuffle([say(q - 1, r), say(q + 1, r), say(q, r === 1 ? 2 : r - 1), say(q - 1, r === 1 ? 2 : r - 1)]), "word long"), answer: ans, answerText: `${d} × ${q} = ${d * q}，${n} − ${d * q} = ${r}，所以 ${ans}` };
      }
      const a = rand(5, 30), b = rand(2, 9), c = rand(2, 9), t = rand(0, 2);
      const [q, ans, bad, why] = t === 0 ? [`${a} + ${b} × ${c}`, a + b * c, (a + b) * c, `先算 ${b} × ${c} = ${b * c}`] : t === 1 ? [`${b * c + a} − ${b} × ${c}`, a, (b * c + a - b) * c, `先算 ${b} × ${c} = ${b * c}`] : [`(${a} + ${b}) × ${c}`, (a + b) * c, a + b * c, `有括號，先算 ${a} + ${b} = ${a + b}`];
      return { prompt: `${qText("先乘除、後加減，有括號先算！")}<div class="q-equation long">${q} = ${BLANK}</div>`, options: nOpts(ans, [bad, bad, ans + 10, ans + c, ans - 1].filter((v) => v > 0)), answer: ans, answerText: `${why}，答案是 ${ans}` };
    },
    units(lv) {
      const ask = (q, ans, cands, why) => ({ prompt: `${qText("單位換一換")}<div class="q-equation unit">${q}</div>`, options: nOpts(ans, cands), answer: ans, answerText: why });
      const big = rand(1, 9), one = (u, v, k, small) => Math.random() < 0.5 ? ask(`${big} ${u} = ${BLANK} ${v}`, big * k, [big * k * 10, big * k / 10, big * 100 + 10, big * 1000, big * k + k], `1 ${u} = ${k} ${v}，所以 ${big} ${u} = ${big * k} ${v}`)
        : ask(`${big} ${u} ${small} ${v} = ${BLANK} ${v}`, big * k + small, [big * 10 + small, big * k * 10 + small, big + small, (big + 1) * k + small, big * k], `${big * k} + ${small} = ${big * k + small} ${v}`);
      if (lv === 1) return Math.random() < 0.3 ? one("公分", "毫米", 10, rand(1, 9)) : one("公尺", "公分", 100, rand(5, 95));
      if (lv === 2) return pick([() => one("公斤", "公克", 1000, rand(1, 9) * 100), () => one("公升", "毫升", 1000, rand(1, 9) * 100), () => one("公里", "公尺", 1000, rand(1, 9) * 100)])();
      if (lv === 3) {
        const h = rand(1, 4), m = rand(1, 11) * 5;
        return pick([() => ask(`${h} 小時 ${m} 分鐘 = ${BLANK} 分鐘`, h * 60 + m, [h * 100 + m, h * 60, h * 60 + m + 10, h + m], `1 小時 = 60 分鐘，${h * 60} + ${m} = ${h * 60 + m}`), () => ask(`${h * 60 + m} 分鐘 = ${h} 小時 ${BLANK} 分鐘`, m, [m + 5, m + 10, m - 5, m + 40], `${h * 60 + m} − ${h * 60} = ${m}`),
          () => ask(`${h} 天 = ${BLANK} 小時`, h * 24, [h * 12, h * 60, h * 10, h * 24 + 4], `1 天 = 24 小時，${h} 天 = ${h * 24} 小時`), () => ask(`${h + 1} 個星期 = ${BLANK} 天`, (h + 1) * 7, [(h + 1) * 5, (h + 1) * 10, (h + 1) * 7 + 1, h * 7], `1 個星期 = 7 天，7 × ${h + 1} = ${(h + 1) * 7}`)])();
      }
      const [u, v, k] = pick([["公尺", "公分", 100], ["公斤", "公克", 1000], ["小時", "分鐘", 60]]), step = k / 10;
      if (Math.random() < 0.5) {
        const a = k + rand(5, 8) * step, b = rand(5, 9) * step, sum = a + b, f = (x) => `${Math.floor(x / k)} ${u}${x % k ? ` ${x % k} ${v}` : ""}`, ans = f(sum);
        return { prompt: `${qText("合起來是多少？")}<div class="q-equation unit">${f(a)} + ${b} ${v}</div>`, options: sOpts(ans, shuffle([f(sum + step), f(sum - step), f(sum + k), f(sum - k)]), "word long"), answer: ans, answerText: `滿 ${k} ${v} 就是 1 ${u}，答案是 ${ans}` };
      }
      const xs = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 4).map((x) => k + x * step), lab = xs.map((x, i) => (i % 2 ? `${x} ${v}` : `1 ${u} ${x - k} ${v}`)), hi = Math.max(...xs);
      return { prompt: qText(`換成一樣的單位再比：哪一個最${u === "公尺" ? "長" : u === "公斤" ? "重" : "久"}？`), options: xs.map((x, i) => ({ label: lab[i], value: x, cls: "word long" })), answer: hi, answerText: `1 ${u} = ${k} ${v}，最${u === "公尺" ? "長" : u === "公斤" ? "重" : "久"}的是 ${xs.indexOf(hi) % 2 ? "" : `${lab[xs.indexOf(hi)]}，也就是 `}${hi} ${v}` };
    },
    area(lv) {
      if (lv === 1) {
        const w = rand(3, 6), h = rand(2, 4), cut = rand(1, w - 1), cells = rectCells(w, h).filter(([x, y]) => !(y === 0 && x >= w - cut)), n = cells.length;
        return { prompt: `${qText("一格是 1 平方公分，面積是幾平方公分？")}<div class="pic wide">${gridSvg(cells)}</div>`, options: nOpts(n, [n + 1, n - 1, n + 2, w * h]), answer: n, answerText: `數一數有 ${n} 格，就是 ${n} 平方公分` };
      }
      const w = rand(3, 9), h = rand(2, w - 1), A = w * h, P = 2 * (w + h), pic = (tw, th) => `<div class="pic wide">${rectSvg(w, h, tw, th)}</div>`;
      if (lv === 2) return { prompt: `${qText("長方形的面積是幾平方公分？")}${pic(`${w} 公分`, `${h} 公分`)}`, options: nOpts(A, [P, w + h, A + w, A - h, A + h]), answer: A, answerText: `面積 = 長 × 寬 = ${w} × ${h} = ${A} 平方公分` };
      if (lv === 3) return { prompt: `${qText("繞一圈的周長是幾公分？")}${pic(`${w} 公分`, `${h} 公分`)}`, options: nOpts(P, [A, w + h, P + 2, P - 2]), answer: P, answerText: `周長 = (${w} + ${h}) × 2 = ${P} 公分` };
      if (Math.random() < 0.5) {
        const byArea = Math.random() < 0.5;
        return { prompt: `${qText(byArea ? `面積是 ${A} 平方公分，? 是幾公分？` : `周長是 ${P} 公分，? 是幾公分？`)}${pic(`${w} 公分`, "?")}`, options: nOpts(h, [h + 1, h - 1, h + 2, w].filter((v) => v > 0)), answer: h, answerText: byArea ? `${A} ÷ ${w} = ${h}` : `${P} ÷ 2 − ${w} = ${h}` };
      }
      const a = rand(3, 8), b = rand(2, 5), c = rand(2, 6), d = rand(2, 5), sum = a * b + c * d;
      return { prompt: `${qText("兩塊花圃的面積合起來是幾平方公尺？")}<div class="duo-rect"><span>${rectSvg(a, b, `${a} 公尺`, `${b} 公尺`, 8)}</span><span>${rectSvg(c, d, `${c} 公尺`, `${d} 公尺`, 8)}</span></div>`, options: nOpts(sum, [sum + a, sum - c, 2 * (a + b + c + d), sum + 10, a * b]), answer: sum, answerText: `${a} × ${b} + ${c} × ${d} = ${a * b} + ${c * d} = ${sum}` };
    },
    past(lv) {
      const v = deal(`past${lv}`, PAST), [base, past, wrong, tail, zh] = v, ing = (ACTS.find((x) => x[0] === base) || [])[1] || (/[^e]e$/.test(base) ? `${base.slice(0, -1)}ing` : `${base}ing`);
      if (lv === 1) return {
        prompt: `${qText(`「${base}」的過去式是哪一個？`)}${enText(base)}${sayBtn(base)}${revealZh(`昨天${zh}：${past} ${tail}`)}`,
        options: shuffle([past, wrong, ing, others(PAST, v, 1)[0][1]]).map((x) => ({ label: x, value: x, cls: "word long" })), answer: past, answerText: `${base} → ${past}`, speak: `${base}, ${past}`,
      };
      if (lv === 2) return blankQ("昨天發生的事，選出對的字", [`Yesterday I ___ ${tail}.`, past, base, ing, `昨天${zh}，用過去式 ${past}`]);
      if (lv === 3) {
        const k = pick([[`Yesterday I ___ ${tail}.`, past, `will ${base}`, base, "昨天：用過去式"], [`Tomorrow I ___ ${tail}.`, `will ${base}`, past, ing, "明天：用 will ＋ 原來的動詞"], [`Every day I ___ ${tail}.`, base, wrong, ing, "每天：用原來的動詞"]]);
        return blankQ("時光機！看時間選動詞", k);
      }
      const k = pick([[`Did you ___ ${tail}?`, base, past, ing, "Did 後面用原來的動詞"], [`I didn't ___ ${tail.replace(/^some /, "any ")}.`, base, past, ing, "didn't 後面用原來的動詞"], [`She ___ ${tail} last week.`, past, base, ing, "last week 是上星期，用過去式"]]);
      return blankQ("過去式偵探：問句和否定句", k);
    },
    grammar(lv) {
      if (lv === 1) {
        const [one, many, w1, w2, zh, e] = deal("plural", PLURAL);
        return { prompt: `${qText("一個變很多個，要怎麼寫？")}<div class="plural"><span>${e} ${one}</span><span>➜</span><span>${e}${e}${e} ${BLANK}</span></div>${revealZh(`${zh}：${one} → ${many}`)}`, options: shuffle([many, w1, w2]).map((x) => ({ label: x, value: x, cls: "sent" })), answer: many, answerText: `one ${one}, three ${many}`, speak: `one ${one}, three ${many}`, cols: 1 };
      }
      return lv === 2 ? blankQ("他、她、它、我的、你的，選哪一個？", deal("pronoun", PRONOUN)) : lv === 3 ? blankQ("小小字，大學問！選出對的字", deal("little", LITTLE)) : blankQ("比一比：更…、最…", deal("compar", COMPAR));
    },
    fraction(lv) {
      if (lv === 1) {
        const [k, n] = pick([[1, 2], [1, 3], [1, 4], [2, 3], [3, 4]]), opts = shuffle(fracOthers(k, n, [[1, 2], [1, 3], [1, 4], [2, 3], [3, 4], [1, 6]], 3));
        return { prompt: `<div class="q-text">哪一盤披薩剩下「${FRZH(k, n)}」？</div>${frac(k, n)}`, options: opts.map(([a, b]) => ({ label: pizza(a, b), value: `${a}/${b}`, cls: "pic-opt", aria: `${b} 等份裡有 ${a} 份` })), answer: `${k}/${n}`, answerText: `${FRZH(k, n)}：平分成 ${n} 份，拿 ${k} 份` };
      }
      if (lv === 2) {
        const [k, n] = deal("frac2", FRACS), near = FRACS.filter(([a, b]) => a === k || b === n || a + b === n), opts = fracOthers(k, n, near, 3);
        for (const f of shuffle(FRACS)) if (opts.length < 4 && opts.every(([c, d]) => f[0] * d !== c * f[1])) opts.push(f);
        return { prompt: `<div class="q-text">披薩剩下幾分之幾？</div><div class="pic">${pizza(k, n)}</div>`, options: shuffle(opts).map(([a, b]) => ({ label: frac(a, b), value: `${a}/${b}`, aria: FRZH(a, b) })), answer: `${k}/${n}`, answerText: `平分成 ${n} 份，剩 ${k} 份，是${FRZH(k, n)}` };
      }
      if (lv === 3) {
        const n = rand(2, 5), each = rand(2, n === 2 ? 8 : 4), total = n * each, e = pick(NUM_EMOJI);
        return { prompt: `<div class="q-text">下面有 ${total} 個圖，這些圖的${FRZH(1, n)}是幾個？</div>${frac(1, n)}<div class="count-grid many">${`<span>${e}</span>`.repeat(total)}</div>`, options: numOpts(each, 1, 12), answer: each, answerText: `${total} 個圖平分成 ${n} 份，每份 ${each} 個` };
      }
      if (Math.random() < 0.5) {
        const n = rand(4, 9), a = rand(1, n - 2), b = rand(1, n - 1 - a), add = Math.random() < 0.5, k = add ? a + b : a, left = add ? a : a + b;
        const set = new Set([k]); for (const v of shuffle(Array.from({ length: n }, (_, i) => i + 1))) if (set.size < 4) set.add(v);
        return { prompt: `<div class="q-text">分數${add ? "加" : "減"}法：分母一樣，只算上面！</div><div class="frac-row">${frac(left, n)}<span>${add ? "+" : "−"}</span>${frac(b, n)}<span>= ?</span></div>`, options: shuffle([...set]).map((v) => ({ label: frac(v, n), value: v, aria: FRZH(v, n) })), answer: k, answerText: `${left} ${add ? "+" : "−"} ${b} = ${k}，所以是${FRZH(k, n)}` };
      }
      const big = Math.random() < 0.6, sameTop = Math.random() < 0.6, fix = sameTop ? rand(1, 2) : rand(5, 9), pool = sameTop ? shuffle([3, 4, 5, 6, 7, 8, 9]).slice(0, 4).map((d) => [fix, d]) : shuffle(Array.from({ length: fix - 1 }, (_, i) => i + 1)).slice(0, 4).map((k) => [k, fix]);
      const ans = pool.reduce((x, y) => ((big ? y[0] / y[1] > x[0] / x[1] : y[0] / y[1] < x[0] / x[1]) ? y : x));
      return { prompt: `<div class="q-text">哪一個分數最${big ? "大" : "小"}？</div><div class="scene-emoji" aria-hidden="true">🍕</div>`, options: pool.map(([a, b]) => ({ label: frac(a, b), value: `${a}/${b}`, aria: FRZH(a, b) })), answer: `${ans[0]}/${ans[1]}`, answerText: `${FRZH(...ans)}（${sameTop ? "拿一樣多份時，分得越多份，每份越小" : "分母一樣，比上面的數"}）` };
    },
    action(lv) {
      const a = deal(`act${lv}`, ACTS), doing = `She is ${act(a[1], a)}.`, zh = `她正在${a[4]}。`, picture = `<div class="scene-emoji" aria-hidden="true">${a[5]}</div>`;
      if (lv === 1) return {
        prompt: `<div class="q-text">她正在做什麼？</div>${picture}${enText("What is she doing?", "sentence")}${sayBtn("What is she doing?")}${revealZh(zh)}`,
        options: shuffle([a, ...others(ACTS, a, 3)]).map((x) => ({ label: esc(act(x[1], x)), value: act(x[1], x), speak: act(x[1], x), cls: "sent" })), answer: act(a[1], a), answerText: `${doing}（${zh}）`, speak: doing, cols: 1,
      };
      if (lv === 2) return {
        prompt: `<div class="q-text">聽一聽、讀一讀，選出對的圖</div>${enText(doing, "sentence")}${sayBtn(doing)}${revealZh(zh)}`,
        options: shuffle([a, ...others(ACTS, a, 3)]).map((x) => ({ label: `<span class="big-emoji">${x[5]}</span>`, value: x[4], aria: x[4] })), answer: a[4], answerText: `${doing}（${zh}）`, speak: doing, autoSpeak: true,
      };
      const tail = a[3] ? ` ${a[3]}` : "", kinds = [["now", `Look! She is ___${tail} now.`, a[1], "現在正在做，用 is ＋ -ing"], ["every", `She ___${tail} every day.`, a[2], "每天都做，she 後面的動詞要加 s"], ["can", `She can ___${tail}.`, a[0], "can 後面用原來的動詞"]];
      const [, sent, ans, why] = lv === 3 ? kinds[0] : pick(kinds);
      return {
        prompt: `<div class="q-text">${lv === 3 ? "選出對的字" : "看線索，選出對的動詞"}</div>${picture}<div class="sentence" style="${fontKid}">${sent.replace("___", BLANK)}</div>${revealZh(why)}`,
        options: shuffle([a[0], a[1], a[2]]).map((x) => ({ label: x, value: x, speak: x, cls: "word long" })), answer: ans, answerText: `${sent.replace("___", ans)}（${why}）`, speak: sent.replace("___", ans), cols: 3,
      };
    },
    reading(lv) {
      const [e, text, zh, q, ans, ...wrong] = deal(`read${lv}`, READ_BANK[lv]);
      return {
        prompt: `<div class="q-text">讀故事，回答問題</div><div class="read-card"><span class="read-pic" aria-hidden="true">${e}</span><p class="read-text" style="${fontKid}">${esc(text)}</p>${sayBtn(text)}</div>${enText(q, "read-q")}${revealZh(zh)}`,
        options: shuffle([ans, ...wrong]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: ans, answerText: ans, speak: ans, cols: 1,
      };
    },
    times(lv) {
      if (lv === 1) {
        const n = rand(2, 5), each = pick([2, 3, 5]), e = pick(THINGS), ans = n * each;
        return { prompt: `<div class="q-text">有 ${n} 組，每組 ${each} 個，一共有幾個？</div><div class="groups">${`<span class="group">${e.repeat(each)}</span>`.repeat(n)}</div><div class="q-equation seq">${Array(n).fill(each).join(" + ")} = ${BLANK}</div>`,
          options: timesOpts(n, each), answer: ans, answerText: `${n} 個 ${each} 是 ${ans}，也可以寫成 ${each} × ${n} = ${ans}` };
      }
      if (lv === 2) {
        const r = rand(2, 5), c = rand(2, 6), e = pick(THINGS), ans = r * c;
        return { prompt: `<div class="q-text">${r} 排，每排 ${c} 個，一共有幾個？</div><div class="array" aria-hidden="true">${`<div>${`<i>${e}</i>`.repeat(c)}</div>`.repeat(r)}</div>${eq(`${c} × ${r} = ${BLANK}`)}`,
          options: timesOpts(r, c), answer: ans, answerText: `${Array(r).fill(c).join(" + ")} = ${ans}` };
      }
      const [a, b] = deal(`times${lv}`, TIMES), ans = a * b;
      if (lv === 3) return { prompt: `<div class="q-text">九九乘法，等於多少？</div><div class="bignum">${a} × ${b}</div>`, options: timesOpts(a, b), answer: ans, answerText: `${a} × ${b} = ${ans}（${a} × ${b - 1} = ${a * (b - 1)}，再加 ${a}）` };
      const divide = Math.random() < 0.5;
      return { prompt: divide ? `<div class="q-text">${ans} 顆寶石平分給 ${a} 位公主，每位有幾顆？</div>${eq(`${ans} ÷ ${a} = ${BLANK}`)}` : `<div class="q-text">? 要填多少？</div>${eq(`${a} × ${BLANK} = ${ans}`)}`,
        options: numOpts(b, 1, 10), answer: b, answerText: divide ? `每位 ${b} 顆，${b} × ${a} = ${ans}` : `${a} × ${b} = ${ans}` };
    },
    rhyme(lv) {
      if (lv === 3) {
        const it = deal("rhyme3", RHYME3), end = it[0].slice(1), first = it[0][0];
        const wrong = shuffle("bcdfghjklmnprstw".split("").filter((c) => c !== first)).slice(0, 2);
        return {
          prompt: `<div class="q-text">這是什麼？補上第一個字母</div><div class="scene-emoji" aria-hidden="true">${it[2]}</div><div class="sentence rhyme-word" style="${fontKid}">${BLANK}${end}</div>${revealZh(it[1])}`,
          options: shuffle([first, ...wrong]).map((c) => ({ label: c, value: c, speak: c, cls: "word" })), answer: first, answerText: `${it[0]}（${it[1]}）`, speak: it[0], cols: 3,
        };
      }
      const it = deal(`rhyme${lv}`, RHYME), same = pick(RHYME.filter((x) => x[3] === it[3] && x !== it));
      const opts = shuffle([same, ...others(RHYME.filter((x) => x[3] !== it[3]), null, 2)]);
      if (lv === 1) return {
        prompt: `<div class="q-text">哪一個字和「${it[0]}」押韻？</div><div class="scene-emoji" aria-hidden="true">${it[2]}</div>${enText(it[0])}${sayBtn(it[0])}${revealZh(`押韻就是後面的聲音一樣：${it[0]}、${same[0]}`)}`,
        options: opts.map((x) => ({ label: rhymeLabel(x), value: x[0], speak: x[0], aria: x[0], cls: "pic-opt" })), answer: same[0], answerText: `${it[0]} 和 ${same[0]} 押韻`, speak: `${it[0]}, ${same[0]}`, cols: 3,
      };
      return {
        prompt: `<div class="q-text">聽一聽，找出押韻的圖！</div><button class="btn speak-btn big-speak" data-say="${esc(it[0])}" aria-label="再聽一次">🔊</button>${revealZh(`${it[0]}（${it[1]}）`)}`,
        options: opts.map((x) => ({ label: x[0] === "king" ? rhymeLabel(x) : `<span class="big-emoji">${x[2]}</span>`, value: x[0], speak: x[0], aria: x[1] })), answer: same[0], answerText: `${it[0]} 和 ${same[0]} 押韻`, speak: `${it[0]}, ${same[0]}`, autoSpeak: true, cols: 3,
      };
    },
    bonds(lv) {
      if (lv === 1) {
        const n = rand(1, 9);
        return { prompt: `<div class="q-text">已經有 ${n} 顆草莓，還要幾顆才會湊成 10 顆？</div>${tenFrame(n)}`, options: numOpts(10 - n, 0, 10), answer: 10 - n, answerText: `${n} + ${10 - n} = 10` };
      }
      if (lv === 2) {
        const total = rand(4, 10), a = rand(1, total - 1);
        return { prompt: `<div class="q-text">${total} 可以分成 ${a} 和幾？</div><div class="bond" aria-hidden="true"><b>${total}</b><span>${a}</span><span>${BLANK}</span></div>${tenFrame(a, total, "🍬")}`, options: numOpts(total - a, 0, 10), answer: total - a, answerText: `${total} = ${a} + ${total - a}` };
      }
      const t = rand(1, 9), o = rand(0, 9), n = t * 10 + o;
      if (Math.random() < 0.5) return { prompt: `<div class="q-text">一捆是 10 根，一共有幾根？</div>${tensOnes(t, o)}`, options: numOpts(n, 10, 99), answer: n, answerText: `${t} 個十和 ${o} 個一是 ${n}` };
      return { prompt: `<div class="q-text">${n} 裡面有幾個十？</div><div class="bignum">${n}</div>`, options: numOpts(t, 0, 9), answer: t, answerText: `${n} = ${t} 個十和 ${o} 個一` };
    },
    ruler(lv) {
      if (lv === 1) {
        const lens = shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 3), cols = shuffle(PENCILS).slice(0, 3), longest = Math.random() < 0.5;
        const ans = lens.indexOf(longest ? Math.max(...lens) : Math.min(...lens));
        const svg = `<svg class="ruler" viewBox="0 0 ${10 * CM + 28} 96" role="img" aria-label="三枝鉛筆">${lens.map((l, i) => pencil(RX, l, cols[i][1], 8 + i * 30)).join("")}</svg>`;
        return { prompt: `<div class="q-text">哪一枝鉛筆最${longest ? "長" : "短"}？</div><div class="pic wide">${svg}</div>`,
          options: cols.map((c, i) => ({ label: `<span class="dot" style="background:${c[1]}"></span>${c[0]}`, value: i, cls: "word" })), answer: ans, answerText: `${cols[ans][0]}的鉛筆最${longest ? "長" : "短"}` };
      }
      if (lv === 2) {
        const len = rand(2, 10), c = pick(PENCILS);
        return { prompt: `<div class="q-text">從 0 開始量，鉛筆有幾公分？</div><div class="pic wide">${measureSvg(0, len, c[1])}</div>`, options: numOpts(len, 1, 10), answer: len, answerText: `${len} 公分` };
      }
      const start = rand(1, 4), len = rand(2, RULER_MAX - start), c = pick(PENCILS);
      return { prompt: `<div class="q-text">鉛筆不是從 0 開始喔！它有幾公分？</div><div class="pic wide">${measureSvg(start, len, c[1])}</div><div class="zh" data-reveal="${start + len} − ${start} = ${len}"></div>`,
        options: numOpts(len, 1, 10), answer: len, answerText: `${start + len} − ${start} = ${len} 公分` };
    },
    position(lv) {
      const [a, obj, pos] = deal(`pos${lv}`, POS_BANK), sent = posSentence(a, obj, pos), zh = `${a[1]}在${POS_OBJ[obj].zh}${POS_ZH[pos]}。`;
      if (lv === 1) return {
        prompt: `<div class="q-text">${a[1]}在${POS_OBJ[obj].zh}的哪裡？選英文</div><div class="pic wide">${posSvg(a, obj, pos)}</div>`,
        options: ["in", "on", "under", "next to"].map((x) => ({ label: x, value: x, speak: x, cls: "word" })), answer: pos, answerText: `${pos}（${POS_ZH[pos]}）`, speak: sent,
      };
      if (lv === 2) return {
        prompt: `<div class="q-text">讀一讀，選出對的圖</div>${enText(sent, "sentence")}${sayBtn(sent)}${revealZh(zh)}`,
        options: shuffle(POS_OBJ[obj].pos).map((x) => ({ label: posSvg(a, obj, x), value: x, cls: "pic-opt", aria: `${a[1]}在${POS_OBJ[obj].zh}${POS_ZH[x]}` })), answer: pos, answerText: `${sent}（${zh}）`, speak: sent, autoSpeak: true,
      };
      const otherPos = pick(POS_OBJ[obj].pos.filter((x) => x !== pos)), otherA = pick(POS_ANIMALS.filter((x) => x !== a));
      const opts = shuffle([sent, posSentence(a, obj, otherPos), posSentence(otherA, obj, pos)]);
      return {
        prompt: `<div class="q-text">看圖，選出正確的句子</div><div class="pic wide">${posSvg(a, obj, pos)}</div>`,
        options: opts.map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: sent, answerText: `${sent}（${zh}）`, speak: sent, cols: 1,
      };
    },
    opposites(lv) {
      if (lv === 3) {
        const [sent, ans, zh] = deal("opp3", OPP3), w = ans.toLowerCase(), o = oppOf(w)[3];
        const third = pick(OPP.filter((x) => x[0] !== w && x[0] !== o))[0];
        const fix = (x) => (sent.startsWith("___") || /\? ___/.test(sent) ? x[0].toUpperCase() + x.slice(1) : x);
        const opts = shuffle([w, o, third]);
        return {
          prompt: `<div class="q-text">讀一讀，填上相反的字</div><div class="sentence" style="${fontKid}">${esc(sent).replace("___", BLANK)}</div>${sayBtn(sent.replace("___", "blank"))}${revealZh(zh)}`,
          options: opts.map((x) => ({ label: fix(x), value: x, speak: x, cls: x.length >= 5 ? "word long" : "word" })), answer: w, answerText: `${sent.replace("___", ans)}（${zh}）`, speak: sent.replace("___", ans), cols: 3,
        };
      }
      const it = deal(`opp${lv}`, OPP), o = oppOf(it[3]);
      const opts = shuffle([o, it, ...others(OPP.filter((x) => x !== o && x !== it && !(OPP_AVOID[it[0]] || []).includes(x[0])), null, 2)]);
      if (lv === 1) return {
        prompt: `<div class="q-text">「${it[0]}」的相反是什麼？</div><div class="scene-emoji" aria-hidden="true">${it[2]}</div>${enText(it[0])}${sayBtn(it[0])}${revealZh(`${it[0]} 是「${it[1]}」`)}`,
        options: opts.map((x) => ({ label: oppLabel(x), value: x[0], speak: x[0], aria: x[0], cls: "pic-opt" })), answer: o[0], answerText: `${it[0]}（${it[1]}）↔ ${o[0]}（${o[1]}）`, speak: `${it[0]}, ${o[0]}`,
      };
      return {
        prompt: `<div class="q-text">聽一聽，找出相反的圖！</div><button class="btn speak-btn big-speak" data-say="${esc(it[0])}" aria-label="再聽一次">🔊</button>${revealZh(`${it[0]}（${it[1]}）`)}`,
        options: opts.map((x) => ({ label: `<span class="big-emoji">${x[2]}</span>`, value: x[0], aria: x[1] })), answer: o[0], answerText: `${it[0]}（${it[1]}）↔ ${o[0]}（${o[1]}）`, speak: `${it[0]}, ${o[0]}`, autoSpeak: true,
      };
    },
    chart(lv) {
      const n = lv === 1 ? 3 : 4, per = lv === 4 ? 5 : lv === 3 ? 2 : 1, max = lv === 1 || lv === 4 ? 6 : lv === 2 ? 9 : 8;
      let kinds, counts;
      do { kinds = shuffle(CHART_FRUITS).slice(0, n); counts = kinds.map(() => rand(1, max)); }
      while (new Set(counts).size < n); // every row differs, so "most" and "fewest" have one answer
      const real = counts.map((c) => c * per), name = (i) => kinds[i][1];
      const rows = kinds.map((k, i) => `<div class="crow"><span class="clabel">${k[1]}</span><span class="cicons">${`<i>${k[2]}</i>`.repeat(counts[i])}</span></div>`).join("");
      const key = per > 1 ? `<div class="ckey">💡 每 1 個圖代表 <b>${per}</b> 個水果</div>` : "";
      const graph = `<div class="chart" aria-hidden="true">${rows}</div>${key}`;
      const fruitOpts = (ans) => kinds.map((k, i) => ({ label: `<span class="big-emoji">${k[2]}</span>`, value: i, aria: k[1] }));
      const t = pick(lv === 1 ? ["most", "least", "count"] : lv === 2 ? ["diff", "sum", "most", "count"] : lv === 3 ? ["count", "diff", "sum"] : ["diff", "sum", "all"]);
      const hi = real.indexOf(Math.max(...real)), lo = real.indexOf(Math.min(...real));
      if (t === "most" || t === "least") {
        const ans = t === "most" ? hi : lo;
        return { prompt: `<div class="q-text">看圖表：哪一種水果${t === "most" ? "最多" : "最少"}？</div>${graph}`, options: fruitOpts(ans), answer: ans, answerText: `${name(ans)}${t === "most" ? "最多" : "最少"}，有 ${real[ans]} 個` };
      }
      if (t === "all") { const all = real.reduce((x, y) => x + y, 0); return { prompt: `<div class="q-text">看圖表：全部的水果一共有幾個？</div>${graph}`, options: numOpts(all, 0, 100), answer: all, answerText: `${real.join(" + ")} = ${all}` }; }
      const [a, b] = shuffle(kinds.map((_, i) => i)).slice(0, 2);
      if (t === "count") return { prompt: `<div class="q-text">看圖表：${name(a)}有幾個？</div>${graph}`, options: numOpts(real[a], 0, max * per + 2), answer: real[a], answerText: per > 1 ? `每個圖代表 ${per} 個：${per} × ${counts[a]} = ${real[a]}` : `${name(a)}有 ${real[a]} 個` };
      if (t === "sum") return { prompt: `<div class="q-text">看圖表：${name(a)}和${name(b)}一共有幾個？</div>${graph}`, options: numOpts(real[a] + real[b], 0, 60), answer: real[a] + real[b], answerText: `${real[a]} + ${real[b]} = ${real[a] + real[b]}` };
      const [big, small] = real[a] > real[b] ? [a, b] : [b, a], d = real[big] - real[small];
      return { prompt: `<div class="q-text">看圖表：${name(big)}比${name(small)}多幾個？</div>${graph}`, options: numOpts(d, 0, 30), answer: d, answerText: `${real[big]} − ${real[small]} = ${d}` };
    },
    storymath(lv) {
      let text, ans, work;
      const max = lv === 1 ? 10 : lv === 2 ? 20 : 100;
      if (lv === 3) {
        const [nums, say, solve] = deal("story3", STORY_TWO), n = nums();
        text = say(...n); [ans, work] = solve(...n);
      } else {
        const [f, op] = deal(`story${lv}`, STORY_BANK), big = rand(lv === 1 ? 3 : 11, max), small = rand(lv === 1 ? 1 : 2, lv === 1 ? big - 1 : 9);
        const a = op === "+" ? big - small : big, b = small;
        text = f(a, b); ans = op === "+" ? big : big - small; work = `${a} ${op} ${b}`;
      }
      return { prompt: `<div class="q-text">聽故事，算一算！</div><div class="story">${text}</div><div class="zh" data-reveal="${work} = ${ans}"></div>`,
        options: numOpts(ans, 0, max), answer: ans, answerText: `${work} = ${ans}` };
    },
    numwords(lv) {
      const it = deal(`numwords${lv}`, NUM_BANK[lv]);
      if (lv === 3) {
        const [a, b, op] = it, ans = op === "plus" ? a + b : a - b, en = `${NUMW[a]} ${op} ${NUMW[b]} is ___`;
        return {
          prompt: `<div class="q-text">讀一讀英文算式，答案是多少？</div><div class="sentence" style="${fontKid}">${en.replace("___", BLANK)}</div>${sayBtn(en.replace(" ___", ""))}${revealZh(`${a} ${op === "plus" ? "+" : "−"} ${b} = ${ans}`)}`,
          options: numOpts(ans, 0, 10), answer: ans, answerText: `${en.replace("___", NUMW[ans])}.（${a} ${op === "plus" ? "+" : "−"} ${b} = ${ans}）`,
          speak: `${NUMW[a]} ${op} ${NUMW[b]} is ${NUMW[ans]}`, autoSpeak: true,
        };
      }
      const [n, mode] = it, w = NUMW[n], pool = lv === 1 ? NUMW.slice(1, 11) : NUMW.slice(11, 21);
      if (mode === "read") {
        const lo = lv === 1 ? 1 : 11, hi = lv === 1 ? 10 : 20;
        return {
          prompt: `<div class="q-text">這個英文是數字幾？</div>${enText(w)}${sayBtn(w)}`,
          options: numOpts(n, lo, hi), answer: n, answerText: `${w} 是 ${n}（${NUMZH(n)}）`, speak: w, autoSpeak: true,
        };
      }
      return {
        prompt: `<div class="q-text">數一數，英文怎麼說？</div><div class="bignum">${n}</div>${dotsPic(n)}`,
        options: wordOpts(w, pool), answer: w, answerText: `${n} 是 ${w}`, speak: w,
      };
    },
    shapeeng(lv) {
      if (lv === 1) {
        const [s, mode] = deal("shapeeng1", SHAPE_BANK[1]), c = pick(EN_COLORS);
        if (mode === "pic") return {
          prompt: `<div class="q-text">這是什麼形狀？選英文</div><div class="pic">${cShape(s, c)}</div>`,
          options: wordOpts(s, EN_SHAPES), answer: s, answerText: `${s}（${SHAPES[s].zh}）`, speak: s,
        };
        const opts = shuffle([s, ...others(EN_SHAPES.filter((x) => x !== SHAPE_KIN[s]), s, 3)]);
        return {
          prompt: mode === "listen" ? `<div class="q-text">聽一聽，選出正確的形狀</div>${sayBtn(s)}` : `<div class="q-text">讀一讀，找出這個形狀</div>${enText(s)}${sayBtn(s)}`,
          options: opts.map((k) => ({ label: cShape(k, pick(EN_COLORS)), value: k, cls: "pic-opt", aria: SHAPES[k].zh })),
          answer: s, answerText: `${s}（${SHAPES[s].zh}）`, speak: s, autoSpeak: true,
        };
      }
      if (lv === 2) {
        const [c, s] = deal("shapeeng2", SHAPE_BANK[2]), phrase = `${/^[aeiou]/.test(c[0]) ? "an" : "a"} ${c[0]} ${s}`;
        const set = new Map([[`${c[0]}-${s}`, [c, s]]]);
        const cand = shuffle([[pick(EN_COLORS.filter((x) => x !== c)), s], [c, pick(EN_SHAPES.filter((x) => x !== s && x !== SHAPE_KIN[s]))], [pick(EN_COLORS), pick(EN_SHAPES)], [pick(EN_COLORS), pick(EN_SHAPES)], [pick(EN_COLORS.filter((x) => x !== c)), s]]);
        for (const [cc, ss] of cand) if (set.size < 4 && !(cc === c && ss === SHAPE_KIN[s])) set.set(`${cc[0]}-${ss}`, [cc, ss]);
        while (set.size < 4) { const cc = pick(EN_COLORS.filter((x) => x !== c)), ss = pick(EN_SHAPES); set.set(`${cc[0]}-${ss}`, [cc, ss]); }
        return {
          prompt: `<div class="q-text">找出：</div>${enText(phrase, "sentence")}${sayBtn(phrase)}`,
          options: shuffle([...set.entries()]).map(([k, [cc, ss]]) => ({ label: cShape(ss, cc), value: k, cls: "pic-opt", aria: `${cc[1]}${SHAPES[ss].zh}` })),
          answer: `${c[0]}-${s}`, answerText: `${phrase}（${c[1]}的${SHAPES[s].zh}）`, speak: phrase,
        };
      }
      const [c, s] = deal("shapeeng3", SHAPE_BANK[3]), n = rand(1, 5), items = [];
      for (let i = 0; i < n; i++) items.push([c, s]);
      while (items.length < 9) { const cc = pick(EN_COLORS), ss = pick(EN_SHAPES); if (cc !== c || (ss !== s && ss !== SHAPE_KIN[s])) items.push([cc, ss]); }
      const q = `How many ${c[0]} ${s}s?`;
      return {
        prompt: `<div class="q-text">讀一讀，數一數</div>${enText(q, "sentence")}${sayBtn(q)}<div class="shape-scene">${shuffle(items).map(([cc, ss]) => cShape(ss, cc)).join("")}</div>${revealZh(`有幾個${c[1]}的${SHAPES[s].zh}？`)}`,
        options: [1, 2, 3, 4, 5, 6].filter((v) => Math.abs(v - n) <= 3).slice(0, 4).map((v) => ({ label: v, value: v, speak: NUMW[v] })),
        answer: n, answerText: `${NUMW[n]}（${n} 個${c[1]}的${SHAPES[s].zh}）`, speak: `${NUMW[n]} ${c[0]} ${n === 1 ? s : s + "s"}`,
      };
    },
    sentences(lv) {
      if (lv === 1) {
        const [e, zh, en] = deal("sent1", SENT1);
        return {
          prompt: `<div class="q-text">這時候英文要說什麼？</div><div class="scene-emoji" aria-hidden="true">${e}</div><div class="situ">${esc(zh)}</div>`,
          options: wordOpts(en, SENT1.map((x) => x[2]).filter((x) => !sent1Clash(x, en)), 2, "sent"), answer: en, answerText: en, speak: en, cols: 1,
        };
      }
      if (lv === 2) {
        const [e, en, zh] = deal("sent2", SENT2);
        if (Math.random() < 0.5) {
          const opts = shuffle([[e, en, zh], ...others(SENT2.filter((x) => x[1] !== en && !sent2Clash(x[1], en)), null, 3)]);
          return {
            prompt: `<div class="q-text">聽一聽，哪一張圖是這句話？</div>${enText(en, "sentence")}${sayBtn(en)}${revealZh(zh)}`,
            options: opts.map((x) => ({ label: `<span class="big-emoji">${x[0]}</span>`, value: x[1], aria: x[2] })), answer: en, answerText: `${en}（${zh}）`, speak: en, autoSpeak: true,
          };
        }
        return {
          prompt: `<div class="q-text">看圖，選出正確的句子</div><div class="scene-emoji" aria-hidden="true">${e}</div>`,
          options: wordOpts(en, SENT2.map((x) => x[1]).filter((x) => !sent2Clash(x, en)), 2, "sent"), answer: en, answerText: `${en}（${zh}）`, speak: en, cols: 1,
        };
      }
      const [s, ans, choices, zh] = deal("sent3", SENT3), full = s.replace("___", ans).replace(/^\S+ (?=[A-Z])/u, (m) => (/\p{Extended_Pictographic}/u.test(m) ? "" : m));
      return {
        prompt: `<div class="q-text">句子少了一個字，選出正確的字</div><div class="sentence" style="${fontKid}">${esc(s).replace("___", BLANK)}</div>${revealZh(zh)}`,
        options: choices.map((w) => ({ label: w, value: w, speak: w, cls: "word" })), answer: ans, answerText: `${full}（${zh}）`, speak: full, cols: choices.length === 3 ? 3 : undefined,
      };
    },
  });

  // ---------- units & levels ----------
  // ---------- 國語 and 生活 (grades K-2) ----------
  // Chinese question: the whole question is read aloud. Bank row: [question, right, wrong, wrong, why, picture]; ___ marks the gap
  const zhQ = (title, [t, a, w1, w2, why, e]) => ({ prompt: `${qText(title)}${e ? emo(e) : ""}<div class="situ">${esc(t).replace("___", `<span class="zh-gap">＿＿</span>`)}</div>`, options: shuffle([a, w1, w2]).map((x) => ({ label: esc(x), value: x, cls: "sent" })), answer: a, answerText: t.includes("___") ? `${t.replace("___", a)}${why ? `（${why}）` : ""}` : `${a}（${why}）`, cols: 1 });
  const zhWord = (l) => shuffle(l).map((x) => ({ label: `<span class="zh-word">${x}</span>`, value: x, cls: "word" }));
  // 注音: [word, spelling, picture]
  const ZY1 = [["貓", "ㄇㄠ", "🐱"], ["狗", "ㄍㄡˇ", "🐶"], ["馬", "ㄇㄚˇ", "🐴"], ["鳥", "ㄋㄧㄠˇ", "🐦"], ["兔", "ㄊㄨˋ", "🐰"], ["虎", "ㄏㄨˇ", "🐯"], ["豬", "ㄓㄨ", "🐷"], ["牛", "ㄋㄧㄡˊ", "🐮"], ["蛇", "ㄕㄜˊ", "🐍"], ["蜂", "ㄈㄥ", "🐝"], ["花", "ㄏㄨㄚ", "🌷"], ["樹", "ㄕㄨˋ", "🌳"], ["車", "ㄔㄜ", "🚗"], ["書", "ㄕㄨ", "📖"], ["筆", "ㄅㄧˇ", "🖊️"], ["飯", "ㄈㄢˋ", "🍚"], ["火", "ㄏㄨㄛˇ", "🔥"], ["山", "ㄕㄢ", "⛰️"], ["水", "ㄕㄨㄟˇ", "💧"], ["門", "ㄇㄣˊ", "🚪"], ["手", "ㄕㄡˇ", "✋"], ["腳", "ㄐㄧㄠˇ", "🦶"], ["蛋", "ㄉㄢˋ", "🥚"], ["糖", "ㄊㄤˊ", "🍬"], ["湯", "ㄊㄤ", "🍲"], ["象", "ㄒㄧㄤˋ", "🐘"], ["床", "ㄔㄨㄤˊ", "🛏️"], ["燈", "ㄉㄥ", "💡"], ["球", "ㄑㄧㄡˊ", "⚽"], ["星", "ㄒㄧㄥ", "⭐"], ["雞", "ㄐㄧ", "🐔"], ["茶", "ㄔㄚˊ", "🍵"]];
  const ZY2 = [["蘋果", "ㄆㄧㄥˊ ㄍㄨㄛˇ", "🍎"], ["香蕉", "ㄒㄧㄤ ㄐㄧㄠ", "🍌"], ["西瓜", "ㄒㄧ ㄍㄨㄚ", "🍉"], ["草莓", "ㄘㄠˇ ㄇㄟˊ", "🍓"], ["葡萄", "ㄆㄨˊ ㄊㄠˊ", "🍇"], ["太陽", "ㄊㄞˋ ㄧㄤˊ", "☀️"], ["月亮", "ㄩㄝˋ ㄌㄧㄤˋ", "🌙"], ["蝴蝶", "ㄏㄨˊ ㄉㄧㄝˊ", "🦋"], ["烏龜", "ㄨ ㄍㄨㄟ", "🐢"], ["學校", "ㄒㄩㄝˊ ㄒㄧㄠˋ", "🏫"], ["氣球", "ㄑㄧˋ ㄑㄧㄡˊ", "🎈"], ["雨傘", "ㄩˇ ㄙㄢˇ", "☂️"], ["公車", "ㄍㄨㄥ ㄔㄜ", "🚌"], ["火車", "ㄏㄨㄛˇ ㄔㄜ", "🚂"], ["蛋糕", "ㄉㄢˋ ㄍㄠ", "🎂"], ["青蛙", "ㄑㄧㄥ ㄨㄚ", "🐸"]];
  const ZYKIN = { ㄅ: "ㄆ", ㄆ: "ㄅ", ㄇ: "ㄋ", ㄈ: "ㄏ", ㄉ: "ㄊ", ㄊ: "ㄉ", ㄋ: "ㄌ", ㄍ: "ㄎ", ㄏ: "ㄈ", ㄐ: "ㄑ", ㄑ: "ㄐ", ㄒ: "ㄑ", ㄓ: "ㄗ", ㄔ: "ㄘ", ㄕ: "ㄙ" }, ZYFIRST = [..."ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙ"];
  const TONE = ["", "ˊ", "ˇ", "ˋ"], TONEZH = ["第一聲", "第二聲", "第三聲", "第四聲"];
  const zyOpts = (l) => shuffle(l).map((x) => ({ label: `<span class="zy">${x}</span>`, value: x, aria: x, cls: "word" }));
  // 看圖認字: single characters with one clear picture
  const HANZI = [["貓", "🐱"], ["狗", "🐶"], ["馬", "🐴"], ["鳥", "🐦"], ["牛", "🐮"], ["羊", "🐑"], ["魚", "🐟"], ["花", "🌷"], ["樹", "🌳"], ["車", "🚗"], ["書", "📖"], ["火", "🔥"], ["山", "⛰️"], ["雨", "🌧️"], ["門", "🚪"], ["手", "✋"], ["蛋", "🥚"], ["床", "🛏️"], ["燈", "💡"], ["球", "⚽"], ["星", "⭐"], ["船", "⛵"]];
  const HANFILL = [["太___出來了。", "陽", "羊", "洋", "太陽", "☀️"], ["我愛吃蘋___。", "果", "過", "國", "蘋果", "🍎"], ["猴子愛吃香___。", "蕉", "教", "焦", "香蕉", "🍌"], ["夏天吃西___。", "瓜", "爪", "刮", "西瓜", "🍉"], ["晚上看月___。", "亮", "兩", "涼", "月亮", "🌙"], ["我去學___上課。", "校", "笑", "小", "學校", "🏫"], ["老___教我們寫字。", "師", "獅", "詩", "老師", "👩‍🏫"], ["我和朋___一起玩。", "友", "有", "又", "朋友", "👭"], ["祝你生___快樂。", "日", "目", "白", "生日", "🎂"], ["下雨要帶雨___。", "傘", "三", "山", "雨傘", "☂️"], ["今天玩得好快___。", "樂", "藥", "落", "快樂", "😀"], ["放學說___見。", "再", "在", "載", "再見", "👋"]];
  const HANLOOK = [["___上有白白的雲。", "天", "夫", "大", "天上", "☁️"], ["大象的耳朵很___。", "大", "太", "天", "很大", "🐘"], ["今天是___天，沒有下雨。", "晴", "睛", "情", "晴天有太陽，是日字旁", "☀️"], ["我用眼___看東西。", "睛", "晴", "請", "眼睛是目字旁", "👀"], ["小狗___得好快。", "跑", "抱", "泡", "跑步用腳，是足字旁", "🐕"], ["媽媽給我一個大大的擁___。", "抱", "跑", "飽", "擁抱用手，是提手旁", "🤗"], ["我吃得好___。", "飽", "抱", "跑", "吃飽，是食字旁", "🍚"], ["___你幫我開門。", "請", "清", "晴", "請人幫忙要說話，是言字旁", "🚪"], ["河水很___，看得到小魚。", "清", "請", "情", "水很清，是三點水", "🏞️"], ["樹上有一隻小___。", "鳥", "烏", "島", "小鳥，不要少寫一筆", "🐦"], ["我會自___穿衣服。", "己", "巳", "乙", "自己", "👕"], ["我___天都刷牙。", "每", "海", "母", "每天", "🪥"], ["我們坐火___去玩。", "車", "東", "連", "火車", "🚂"]];
  // 量詞: [thing, picture, right, wrong, wrong]; a second word that is also right never shows up as a wrong choice
  const LIANG1 = [["小狗", "🐶", "隻", "本", "張"], ["書", "📖", "本", "隻", "杯"], ["花", "🌷", "朵", "輛", "本"], ["汽車", "🚗", "輛", "朵", "杯"], ["蘋果", "🍎", "顆", "本", "張"], ["衣服", "👕", "件", "杯", "隻"], ["果汁", "🥤", "杯", "本", "朵"], ["圖畫", "🖼️", "張", "隻", "杯"], ["褲子", "👖", "條", "朵", "輛"], ["小貓", "🐱", "隻", "件", "朵"], ["星星", "⭐", "顆", "本", "件"], ["鉛筆", "✏️", "枝", "朵", "件"]];
  const LIANG2 = [["雨傘", "☂️", "把", "朵", "本"], ["剪刀", "✂️", "把", "件", "顆"], ["大樹", "🌳", "棵", "張", "隻"], ["房子", "🏠", "間", "枝", "杯"], ["船", "⛵", "艘", "朵", "顆"], ["飛機", "✈️", "架", "朵", "本"], ["蛋糕", "🍰", "塊", "隻", "本"], ["牛", "🐮", "頭", "本", "朵"], ["馬", "🐴", "匹", "張", "顆"], ["鞋子", "👟", "雙", "本", "朵"], ["帽子", "👒", "頂", "隻", "杯"], ["鑰匙", "🔑", "把", "朵", "杯"]];
  const LIANG3 = [["我穿上一___襪子。", "雙", "本", "顆", "襪子有兩隻，是一雙", "🧦"], ["桌上有一___飯。", "碗", "本", "雙", "用碗裝的", "🍚"], ["爸爸切了一___西瓜給我。", "片", "隻", "頂", "切下來薄薄的，是一片", "🍉"], ["妹妹喝了一___牛奶。", "杯", "張", "頂", "用杯子裝的", "🥛"], ["天上有一___彩虹。", "道", "隻", "頂", "一道彩虹", "🌈"], ["我送媽媽一___花，有好多朵。", "束", "艘", "頂", "好多朵綁在一起，是一束", "💐"], ["我寫了一___信給奶奶。", "封", "隻", "杯", "一封信", "✉️"], ["姐姐唱了一___歌。", "首", "隻", "杯", "一首歌", "🎤"], ["奶奶說了一___故事。", "個", "杯", "雙", "一個故事", "👵"], ["我們班有三十___同學。", "位", "本", "件", "人用「位」，很有禮貌", "🧒"], ["我用一___紙畫圖。", "張", "隻", "碗", "一張紙", "📄"]];
  // 相反詞: words that are too close never share a question
  const OPZ1 = [["大", "小"], ["高", "矮"], ["長", "短"], ["上", "下"], ["左", "右"], ["前", "後"], ["裡", "外"], ["快", "慢"], ["冷", "熱"], ["開", "關"], ["多", "少"], ["早", "晚"], ["新", "舊"], ["乾", "溼"], ["哭", "笑"], ["黑", "白"], ["輕", "重"], ["胖", "瘦"]];
  const OPZ2 = [["開心", "難過"], ["安靜", "吵鬧"], ["乾淨", "骯髒"], ["上課", "下課"], ["白天", "晚上"], ["左邊", "右邊"], ["進來", "出去"], ["打開", "關上"], ["強壯", "虛弱"], ["勇敢", "膽小"], ["簡單", "困難"], ["喜歡", "討厭"], ["前面", "後面"], ["開始", "結束"]];
  const OPZ3 = [["大象很重，羽毛很___。", "輕", "高", "快", "重的相反是輕", "🪶"], ["兔子跑得快，烏龜走得___。", "慢", "早", "高", "快的相反是慢", "🐢"], ["長頸鹿很高，小羊很___。", "矮", "遠", "晚", "高的相反是矮", "🐑"], ["夏天很熱，冬天很___。", "冷", "高", "重", "熱的相反是冷", "⛄"], ["白天有太陽，___有月亮。", "晚上", "中午", "早上", "白天的相反是晚上", "🌙"], ["長頸鹿的脖子長，小豬的脖子___。", "短", "少", "慢", "長的相反是短", "🐷"], ["裝滿書的書包很重，空書包很___。", "輕", "快", "高", "重的相反是輕", "🎒"], ["這雙鞋是新的，那雙破掉的是___的。", "舊", "高", "早", "新的相反是舊", "👟"], ["圖書館裡很安靜，遊樂園裡很___。", "吵鬧", "膽小", "困難", "安靜的相反是吵鬧", "🎡"], ["我上樓拿書，拿到了再___樓。", "下", "左", "外", "上的相反是下", "📚"], ["弟弟剛才在哭，現在___了。", "笑", "少", "矮", "哭的相反是笑", "😀"], ["進門時把門打開，進來後把門___。", "關上", "拿來", "吃完", "打開的相反是關上", "🚪"]];
  const SAMEZ = [["開心", "高興"], ["美麗", "漂亮"], ["馬上", "立刻"], ["幫忙", "幫助"], ["常常", "經常"], ["忽然", "突然"], ["安靜", "寧靜"], ["好像", "彷彿"], ["著急", "心急"], ["一起", "一同"], ["害怕", "恐懼"], ["聰明", "機靈"]];
  const ZKIN = ["小矮短少瘦輕", "大高長多胖重", "早前", "開心|喜歡", "強壯|勇敢", "打開|開始|上課", "骯髒|膽小|虛弱|難過", "吵鬧|骯髒", "困難|難過|討厭", "關上|結束|下課", "出去|下課", "溼冷", "晚後"].map((x) => (x.includes("|") ? x.split("|") : [...x])), zkin = (a, b) => ZKIN.some((g) => g.includes(a) && g.includes(b));
  // 句子
  const JUZI1 = [["你叫什麼名字", "？", "問別人，用問號", "👋"], ["現在幾點了", "？", "問別人，用問號", "⏰"], ["你要不要吃蘋果", "？", "問別人，用問號", "🍎"], ["誰在敲門呢", "？", "問別人，用問號", "🚪"], ["我每天都刷牙", "。", "把話說完了，用句號", "🪥"], ["小狗在草地上跑", "。", "把話說完了，用句號", "🐶"], ["今天是星期日", "。", "把話說完了，用句號", "📅"], ["我喜歡吃西瓜", "。", "把話說完了，用句號", "🍉"], ["哇，好漂亮的彩虹啊", "！", "很驚喜，用驚嘆號", "🌈"], ["太棒了，我們贏了", "！", "很高興，用驚嘆號", "🏆"], ["小心，有車子來了", "！", "很著急，用驚嘆號", "🚗"], ["天啊，這隻恐龍好大呀", "！", "很驚訝，用驚嘆號", "🦕"]];
  const JUZI2 = [["我每天都刷牙。", "我刷牙都每天。", "刷牙每天我都。", "🪥"], ["小狗在草地上跑。", "小狗跑草地在上。", "草地在小狗上跑。", "🐶"], ["媽媽帶我去公園玩。", "媽媽去帶公園我玩。", "公園帶媽媽去我玩。", "🌳"], ["我和弟弟一起畫畫。", "我一起弟弟和畫畫。", "和我畫畫弟弟一起。", "🖍️"], ["老師說故事給我們聽。", "故事說老師給我們聽。", "老師給故事聽我們說。", "👩‍🏫"], ["我喜歡吃蘋果。", "我吃喜歡蘋果。", "蘋果喜歡吃我。", "🍎"], ["天上有很多星星。", "星星很多有天上。", "有天上星星很多。", "⭐"], ["我把書放進書包裡。", "書包把我放進書裡。", "我放把書進書包裡。", "🎒"], ["爸爸開車送我上學。", "開車爸爸我送上學。", "上學爸爸車送我開。", "🚗"], ["小貓睡在椅子上。", "椅子睡在小貓上。", "小貓椅子睡在上。", "🐱"], ["妹妹今天穿紅色的裙子。", "裙子今天穿紅色的妹妹。", "妹妹裙子穿今天紅色的。", "👗"], ["下雨了，記得帶雨傘。", "雨傘了，記得帶下雨。", "帶下雨了，記得雨傘。", "☂️"]];
  const JUZI3 = [["因為下大雨，___我們不能去公園。", "所以", "但是", "如果", "因為……所以……", "🌧️"], ["我想買玩具，___錢不夠。", "但是", "因為", "所以", "前後意思不一樣，用但是", "🧸"], ["___明天下雨，我們就不去爬山。", "如果", "雖然", "但是", "如果……就……", "⛰️"], ["___他跑得很慢，但是他沒有放棄。", "雖然", "因為", "如果", "雖然……但是……", "🏃"], ["我們先洗手，___吃飯。", "再", "但是", "因為", "先……再……", "🧼"], ["你要喝牛奶，___喝果汁？", "還是", "因為", "所以", "兩個選一個，用還是", "🥛"], ["他生病了，___沒有來上學。", "所以", "雖然", "如果", "生病是原因，沒上學是結果", "🤒"], ["我肚子好餓，___我還沒吃早餐。", "因為", "所以", "如果", "還沒吃早餐是原因", "🍞"], ["弟弟一邊唱歌，___跳舞。", "一邊", "雖然", "所以", "一邊……一邊……", "🕺"], ["天黑了，___要開燈。", "所以", "雖然", "如果", "天黑是原因，開燈是結果", "💡"], ["雖然很累，___我很開心。", "但是", "因為", "如果", "雖然……但是……", "😀"], ["___天氣很冷，所以我穿上外套。", "因為", "但是", "雖然", "因為……所以……", "🧥"]];
  const JUZI4 = [["小美帶了兩個麵包。同學忘了帶早餐，小美分給他一個。", "小美是怎樣的人？", "樂於分享", "很愛生氣", "常常遲到", "她把麵包分給同學", "🍞"], ["早上地上溼溼的，樹葉上也有水珠，可是現在出太陽了。", "昨天晚上可能怎麼了？", "下過雨", "下過雪", "停電了", "地上和樹葉都是溼的", "💧"], ["哥哥換上泳衣，戴上泳鏡，拿著毛巾出門了。", "哥哥要去做什麼？", "游泳", "上學", "睡覺", "泳衣和泳鏡是游泳用的", "🏊"], ["弟弟把玩具收好，又把書放回書架。媽媽笑著說：「你真棒！」", "媽媽為什麼稱讚弟弟？", "他會自己收拾", "他跑得很快", "他吃完飯了", "他收好玩具和書", "🧸"], ["小安種了一顆種子，每天幫它澆水。過了幾天，土裡冒出綠綠的小芽。", "小安每天做什麼？", "澆水", "唱歌", "拔草", "文章說每天幫它澆水", "🌱"], ["姐姐說話很小聲，走路也輕輕的，因為小寶寶正在睡覺。", "姐姐為什麼要輕輕走路？", "怕吵醒寶寶", "怕跌倒", "鞋子破了", "小寶寶正在睡覺", "👶"], ["小兔子先到河邊喝水，再去草地吃草，最後回家睡覺。", "小兔子喝完水去哪裡？", "草地", "家裡", "山上", "先喝水，再去草地", "🐰"], ["爸爸點上蠟燭，大家一起唱歌，然後小玲吹蠟燭、切蛋糕。", "今天可能是什麼日子？", "小玲的生日", "開學的日子", "運動會", "唱歌、吹蠟燭、切蛋糕", "🎂"], ["小傑跑到車站時，車門剛關上，公車開走了。他只好再等下一班。", "小傑為什麼要再等？", "沒趕上公車", "公車壞了", "他想散步", "公車剛剛開走了", "🚌"], ["小狗看到主人回家，尾巴搖個不停，還跑過去轉圈圈。", "小狗現在覺得怎麼樣？", "很開心", "很害怕", "很想睡", "搖尾巴、轉圈圈是開心", "🐶"]];
  // 安全
  const SAFE1 = [["過馬路時，看到綠色的小人才可以___。", "走", "睡覺", "玩球", "綠燈可以走，紅燈要停", "🚦"], ["過馬路要走在哪裡？", "斑馬線上", "車子中間", "哪裡都可以", "走斑馬線，司機看得到你", "🚸"], ["紅燈亮了，要怎麼做？", "停下來等", "快點跑過去", "邊走邊玩", "紅燈要停", "🚥"], ["坐上汽車後，要先做什麼？", "繫好安全帶", "把頭伸出窗外", "站起來", "安全帶會保護你", "🚗"], ["騎腳踏車，頭上要戴什麼？", "安全帽", "皇冠", "耳機", "安全帽保護頭", "🚲"], ["球滾到馬路上了，要怎麼辦？", "請大人幫忙", "自己衝出去撿", "叫弟弟去撿", "馬路上有車，不可以衝出去", "⚽"], ["等公車時，要站在哪裡？", "站牌旁邊排隊", "馬路中間", "車子後面", "離馬路遠一點，排隊等", "🚌"], ["過馬路前，要先做什麼？", "看看左邊和右邊", "閉上眼睛", "低頭玩手機", "左看右看，沒有車再走", "👀"], ["走在路上，要走在哪裡？", "人行道", "快車道", "車子前面", "人行道是給人走的", "🚶"], ["搭手扶梯時，要怎麼做？", "站好、握扶手", "跑上跑下", "坐在上面玩", "站好握扶手才不會跌倒", "🏬"], ["晚上走在路上，穿什麼顏色比較安全？", "亮亮的顏色", "黑色", "深藍色", "亮的顏色，司機看得清楚", "🌙"], ["車子還沒停好，可以下車嗎？", "不可以，要等停好", "可以，跳下去", "可以，快一點就好", "等車停好，大人說好再下車", "🚙"]];
  const SAFE2 = [["熱水瓶裡的水很燙，想喝水要怎麼做？", "請大人倒水", "自己打開玩", "伸手摸摸看", "熱水會燙傷", "♨️"], ["手溼溼的，可以碰插頭嗎？", "不可以，會觸電", "可以，沒關係", "可以，快一點就好", "水會導電，很危險", "🔌"], ["看到打火機，要怎麼做？", "不玩，告訴大人", "點火玩玩看", "藏進書包", "玩火會發生火災", "🔥"], ["地上有水滑滑的，要怎麼做？", "擦乾，慢慢走", "跑過去滑一滑", "當作沒看到", "地板溼會滑倒", "💧"], ["剪刀要怎麼拿給別人？", "讓握把朝向別人", "把尖尖的朝向別人", "用丟的", "先合起來，握好再給人", "✂️"], ["桌上有不認識的藥，可以吃嗎？", "不可以，問大人", "可以，像糖果", "吃一顆就好", "亂吃藥很危險", "💊"], ["窗戶很高，可以爬上去看嗎？", "不可以，會掉下去", "可以，風很涼", "可以，抓緊就好", "爬窗戶非常危險", "🪟"], ["玩具要收好，不然會怎麼樣？", "有人踩到會跌倒", "玩具會長大", "玩具會肚子餓", "地上有玩具容易絆倒", "🧸"], ["廚房裡，媽媽正在煮湯，要怎麼做？", "離爐子遠一點", "在旁邊跑來跑去", "去拉鍋子", "爐火和熱湯都很燙", "🍲"], ["塑膠袋可以套在頭上玩嗎？", "不可以，會不能呼吸", "可以，很好玩", "可以，套一下就好", "會吸不到空氣", "🛍️"], ["地震了，先怎麼做？", "躲在桌子下保護頭", "坐電梯下樓", "站在窗戶旁邊", "趴下、掩護、穩住", "🏫"], ["小鈕扣和小珠子，可以放進嘴巴嗎？", "不可以，會噎到", "可以，嘗嘗看", "可以，不吞就好", "小東西會卡住喉嚨", "🔘"]];
  const SAFE3 = [["房子著火了，要打幾號？", "119", "110", "123", "火災和救護車打 119", "🔥"], ["有人受傷很嚴重，要叫救護車，打幾號？", "119", "110", "100", "救護車打 119", "🚑"], ["看到小偷，要找警察，打幾號？", "110", "119", "111", "警察打 110", "🚓"], ["消防隊的電話是幾號？", "119", "110", "101", "消防隊是 119", "🚒"], ["警察局的報案電話是幾號？", "110", "119", "120", "報案打 110", "👮"], ["打 119 時，要先說清楚什麼？", "在哪裡、發生什麼事", "今天吃什麼", "喜歡什麼卡通", "說清楚，他們才找得到你", "📞"], ["沒有事，可以打 119 玩嗎？", "不可以", "可以", "一天打一次就好", "會害真的需要的人等太久", "☎️"], ["誰會來滅火？", "消防員", "廚師", "郵差", "消防員會滅火和救人", "🧯"], ["誰會抓小偷？", "警察", "牙醫", "農夫", "警察保護大家", "🚓"], ["生病了，誰會幫我們看病？", "醫生", "司機", "消防員", "醫生會看病", "🩺"], ["門外有好多濃煙，出不去，要怎麼做？", "關上門，打 119 求救", "衝進濃煙裡", "躲進衣櫃", "濃煙有毒，關門可以擋住煙", "💨"], ["火災的時候，可以坐電梯嗎？", "不可以，走樓梯", "可以，比較快", "可以，一個人坐就好", "停電會被關在電梯裡", "🛗"]];
  const SAFE4 = [["不認識的人說：「我帶你去買糖果。」要怎麼做？", "不跟他走，去找大人", "跟他去一下", "請他多買一點", "不跟陌生人走", "🍬"], ["在百貨公司和媽媽走散了，要怎麼辦？", "找服務臺的阿姨幫忙", "自己走到外面找", "躲起來不出聲", "留在店裡，找穿制服的工作人員", "🏬"], ["有人摸你，讓你很不舒服，要怎麼做？", "大聲說不要，告訴大人", "忍住不說", "幫他保密", "身體是自己的，一定要告訴信任的大人", "🙅"], ["爸媽在忙，有不認識的人按門鈴，要怎麼做？", "不開門，去叫爸媽", "開門請他進來", "開門看看是誰", "不認識的人不開門", "🚪"], ["網路上不認識的人問你家住哪裡，要怎麼做？", "不說，告訴爸媽", "告訴他地址", "傳照片給他", "住址和電話不能給陌生人", "💻"], ["同學想在樓梯上推來推去玩，你要怎麼說？", "不行，會跌下去", "好啊，一起玩", "你先推我", "樓梯上不能推人", "🪜"], ["看到有人掉進水裡，要怎麼做？", "大聲叫大人來救", "自己跳下去救", "趕快回家", "自己跳下去也會有危險", "🌊"], ["路邊有一隻不認識的狗，要怎麼做？", "不摸牠，慢慢走開", "拉牠的尾巴", "跑過去抱牠", "不認識的狗可能會咬人", "🐕"], ["有人要你保守「讓你害怕的祕密」，要怎麼做？", "告訴信任的大人", "一直藏在心裡", "跟他打勾勾", "讓你害怕的事，一定要說出來", "🤫"], ["放學了，不認識的叔叔說：「媽媽叫我來接你。」要怎麼做？", "回去找老師", "坐上他的車", "給他看書包", "先找老師，打電話問媽媽", "🏫"]];
  // 健康
  const HEAL1 = [["吃飯前要先做什麼？", "洗手", "跑步", "睡覺", "把細菌洗掉", "🧼"], ["上完廁所要做什麼？", "沖水、洗手", "直接去吃飯", "直接去玩", "手上有細菌", "🚽"], ["早上起床和睡覺前，要做什麼？", "刷牙", "吃糖果", "看卡通", "刷牙才不會蛀牙", "🪥"], ["打噴嚏時，要怎麼做？", "用手肘或衛生紙遮住", "對著別人打", "張大嘴巴", "不把細菌噴給別人", "🤧"], ["流了好多汗，回家要做什麼？", "洗澡、換衣服", "直接睡覺", "穿上大外套", "洗乾淨才舒服", "🛁"], ["指甲太長了，要怎麼做？", "剪短", "用牙齒咬", "塗上果醬", "長指甲會藏細菌", "💅"], ["洗手要用什麼，才洗得乾淨？", "水和肥皂", "果汁", "沙子", "肥皂會把髒東西帶走", "🧼"], ["水果吃之前要做什麼？", "洗乾淨", "放在地上", "丟一丟", "把外面的髒東西洗掉", "🍎"], ["感冒咳嗽時，出門要戴什麼？", "口罩", "皇冠", "太陽眼鏡", "口罩保護自己和別人", "😷"], ["東西掉在地上髒了，可以吃嗎？", "不可以", "可以，吹一吹", "可以，擦衣服上", "地上有很多細菌", "🍪"]];
  const HEAL2 = [["哪一個要常常吃，身體才健康？", "青菜和水果", "糖果和汽水", "薯條和炸雞", "青菜水果有很多營養", "🥦"], ["口渴的時候，喝什麼最好？", "白開水", "汽水", "珍珠奶茶", "白開水沒有糖", "💧"], ["哪一種吃太多，容易蛀牙？", "糖果", "青菜", "白開水", "糖會讓牙齒壞掉", "🍬"], ["喝牛奶對什麼有幫助？", "骨頭和牙齒", "頭髮變紅色", "鞋子變大", "牛奶有很多鈣", "🥛"], ["早餐可以不吃嗎？", "不可以，上午會沒力氣", "可以，中午吃兩份", "可以，吃糖就好", "吃早餐才有精神", "🍳"], ["吃飯要怎麼吃？", "慢慢咬、慢慢吞", "大口吞下去", "一邊跑一邊吃", "慢慢咬，肚子才舒服", "🍚"], ["哪一種食物是豆、魚、蛋、肉類？", "雞蛋", "西瓜", "白飯", "雞蛋有蛋白質，幫助長高", "🥚"], ["哪一種食物會給我們很多力氣，是飯和麵那一類？", "白飯", "橘子", "青菜", "飯、麵、麵包是全穀雜糧類", "🍚"], ["挑食只吃肉，會怎麼樣？", "營養不夠", "變成超人", "不用刷牙", "每一種食物都要吃一點", "🍖"], ["食物發霉了，要怎麼做？", "丟掉不吃", "吃沒發霉的地方", "加糖再吃", "發霉的食物會讓人生病", "🍞"]];
  const HEAL3 = [["看書時，書要離眼睛多遠？", "大約 35 公分", "大約 5 公分", "貼著鼻子", "太近容易近視", "📖"], ["看螢幕 30 分鐘後，要怎麼做？", "休息 10 分鐘，看遠方", "再看一小時", "靠近一點看", "眼睛要休息", "📺"], ["小朋友晚上大約幾點睡最好？", "9 點", "12 點", "半夜 2 點", "早睡早起，才會長高", "🛏️"], ["每天到戶外跑跑跳跳，有什麼好處？", "身體強壯、保護眼睛", "會變矮", "會忘記寫字", "多到戶外活動，眼睛和身體都好", "🏃"], ["寫字時，要怎麼坐？", "背挺直，腳踩地", "趴在桌上", "躺在地上", "坐直才不會駝背", "✏️"], ["大太陽下玩，要記得什麼？", "戴帽子、多喝水", "穿厚外套", "不要喝水", "才不會中暑", "☀️"], ["運動前要先做什麼？", "暖身操", "吃很飽", "睡一覺", "暖身比較不容易受傷", "🤸"], ["跌倒流血了，要怎麼做？", "告訴大人，清洗傷口", "用髒手摸", "撒上沙子", "先用乾淨的水清洗傷口", "🩹"], ["覺得身體發燙、不舒服，要怎麼做？", "告訴爸媽或老師", "繼續跑步", "不要告訴別人", "可能發燒了，要看醫生", "🤒"], ["天氣變冷了，要怎麼做？", "多穿一件衣服", "穿短袖吹風", "把窗戶全打開睡覺", "穿暖一點，身體才舒服", "🧥"]];
  const HEAL4 = [["同學跌倒哭了，你可以怎麼做？", "問他痛不痛，幫他找老師", "笑他", "假裝沒看到", "關心別人", "🤝"], ["你很生氣的時候，怎麼做比較好？", "深呼吸，再好好說", "打人", "丟東西", "先冷靜，再把話說出來", "😤"], ["不小心弄壞同學的鉛筆，要怎麼做？", "說對不起，想辦法賠他", "藏起來", "說是別人弄的", "做錯事要說對不起", "✏️"], ["上臺說話很緊張，可以怎麼做？", "深呼吸，慢慢說", "跑出教室", "大聲哭", "緊張很正常，慢慢來", "🎤"], ["心裡很難過，可以怎麼做？", "跟爸媽或老師說", "一直不說話", "不吃飯", "說出來會舒服一點", "😢"], ["想玩同學的玩具，要怎麼說？", "請問可以借我玩嗎？", "拿來！", "你不給我，我就生氣", "要先問，同意了才拿", "🧸"], ["朋友幫了你，要說什麼？", "謝謝你", "走開", "再見", "別人幫忙要說謝謝", "💖"], ["玩遊戲輸了，怎麼做比較好？", "說恭喜，下次再努力", "不跟他當朋友", "把遊戲弄壞", "有輸有贏才好玩", "🎲"], ["好多人想玩盪鞦韆，要怎麼做？", "排隊輪流玩", "搶第一個", "推開別人", "輪流玩，大家都開心", "🎠"], ["弟弟不會穿鞋子，你可以怎麼做？", "慢慢教他", "笑他好笨", "把鞋子藏起來", "幫忙和教別人是好事", "👟"]];
  // 節日
  const FEST1 = [["端午節，我們會吃什麼？", "粽子", "月餅", "湯圓", "端午節吃粽子", "🐲"], ["中秋節，我們會吃什麼？", "月餅", "粽子", "年糕", "中秋節吃月餅、看月亮", "🌕"], ["元宵節，我們會吃什麼？", "湯圓", "粽子", "月餅", "元宵節吃湯圓", "🏮"], ["端午節，河上有什麼比賽？", "划龍舟", "滑雪", "放煙火", "端午節划龍舟", "🚣"], ["元宵節，小朋友會提什麼？", "燈籠", "粽子", "聖誕襪", "元宵節提燈籠", "🏮"], ["中秋節的晚上，大家會看什麼？", "圓圓的月亮", "太陽", "聖誕樹", "中秋節的月亮又圓又亮", "🌕"], ["過年時，長輩會給小朋友什麼？", "紅包", "粽子", "南瓜燈", "紅包裝著祝福", "🧧"], ["過年時，門口會貼什麼？", "春聯", "郵票", "考卷", "紅紅的春聯", "🧨"], ["過年見到人，要說什麼？", "新年快樂", "晚安", "生日快樂", "過年說吉祥話", "🧧"], ["聖誕節，屋子裡會擺什麼？", "聖誕樹", "龍舟", "春聯", "聖誕樹掛滿裝飾", "🎄"], ["萬聖節，小朋友會做什麼？", "變裝要糖果", "划龍舟", "包粽子", "萬聖節變裝要糖果", "🎃"], ["母親節，我們會對媽媽說什麼？", "媽媽，我愛你", "新年快樂", "聖誕快樂", "謝謝媽媽", "💐"]];
  const FEST2 = [["國曆 1 月 1 日是什麼日子？", "元旦", "聖誕節", "兒童節", "新的一年第一天", "🎆"], ["兒童節是幾月幾日？", "4 月 4 日", "8 月 8 日", "10 月 10 日", "台灣的兒童節是 4 月 4 日", "🎈"], ["父親節是幾月幾日？", "8 月 8 日", "4 月 4 日", "1 月 1 日", "八八唸起來像爸爸", "👨"], ["國慶日是幾月幾日？", "10 月 10 日", "8 月 8 日", "12 月 25 日", "也叫雙十節", "🎇"], ["聖誕節是幾月幾日？", "12 月 25 日", "10 月 10 日", "1 月 1 日", "12 月 25 日是聖誕節", "🎄"], ["母親節在哪一個月？", "5 月", "8 月", "12 月", "5 月的第二個星期日", "💐"], ["教師節在哪一個月？", "9 月", "4 月", "1 月", "9 月 28 日是教師節", "👩‍🏫"], ["中秋節是農曆幾月十五？", "八月", "一月", "五月", "農曆八月十五", "🌕"], ["端午節是農曆幾月初五？", "五月", "八月", "十二月", "農曆五月初五", "🐲"], ["元宵節是農曆幾月十五？", "正月", "五月", "八月", "農曆正月十五，正月就是一月", "🏮"]];
  const FEST3 = [["大家提著燈籠，吃著湯圓，還猜燈謎。", "元宵節", "端午節", "兒童節", "燈籠和燈謎", "🔎"], ["河上划龍舟，家裡有粽子的香味。", "端午節", "中秋節", "春節", "龍舟和粽子", "🔎"], ["一家人吃月餅和柚子，一起看圓圓的月亮。", "中秋節", "元宵節", "聖誕節", "月餅和柚子", "🔎"], ["穿新衣，拿紅包，到處聽到鞭炮聲。", "春節", "中秋節", "教師節", "紅包和鞭炮", "🔎"], ["除夕晚上，一家人圍著桌子吃團圓飯。", "春節", "端午節", "父親節", "除夕是過年的前一天", "🔎"], ["我做了一張卡片，送給爸爸，謝謝他。", "父親節", "母親節", "兒童節", "送給爸爸", "🔎"], ["我送媽媽一朵康乃馨。", "母親節", "父親節", "中秋節", "康乃馨送媽媽", "🔎"], ["我們寫卡片，謝謝老師每天教我們。", "教師節", "春節", "聖誕節", "謝謝老師", "🔎"], ["大家打扮成小鬼和巫婆，提著南瓜燈。", "萬聖節", "元宵節", "國慶日", "南瓜燈和變裝", "🔎"], ["家人一起去掃墓，想念祖先。", "清明節", "聖誕節", "中秋節", "清明節掃墓", "🔎"]];
  const FEST4 = [["一年裡，哪一個節日最先到？", "春節", "端午節", "中秋節", "春節在年初，端午在夏天，中秋在秋天", "📅"], ["這三個節日，哪一個在端午節後面最先到？", "中秋節", "元宵節", "春節", "端午是農曆五月，中秋是農曆八月", "📅"], ["春節過後十幾天，是哪一個節日？", "元宵節", "中秋節", "端午節", "春節是正月初一，元宵是正月十五", "🏮"], ["年獸的故事裡，年獸怕什麼？", "紅色和大聲音", "糖果", "月亮", "所以過年貼春聯、放鞭炮", "🧨"], ["嫦娥的故事裡，嫦娥飛到哪裡？", "月亮上", "海底", "山洞裡", "這是中秋節的故事", "🌕"], ["傳說中，端午節划龍舟、吃粽子是為了紀念誰？", "屈原", "嫦娥", "年獸", "傳說和詩人屈原有關", "🚣"], ["過年前，家裡要做什麼？", "大掃除", "划龍舟", "猜燈謎", "把家裡掃乾淨過新年", "🧹"], ["過年吃魚，是因為哪一句吉祥話？", "年年有餘", "生日快樂", "一路順風", "魚和餘唸起來一樣", "🐟"], ["過年吃年糕，是因為哪一句吉祥話？", "年年高升", "早日康復", "一路平安", "糕和高唸起來一樣", "🍡"], ["端午節在哪一個季節的時候？", "夏天", "冬天", "秋天", "端午節前後，天氣變熱了", "☀️"]];
  Object.assign(GEN, {
    zhuyin(lv) {
      if (lv === 4) { const it = deal("zy4", ZY2); return { prompt: `${qText("拼拼看，選出對的圖")}<div class="zy big">${it[1]}</div>`, options: shuffle([it, ...others(ZY2, it, 3)]).map((x) => ({ label: `<span class="big-emoji">${x[2]}</span>`, value: x[0], aria: x[0] })), answer: it[0], answerText: `${it[1]} 是${it[0]}` }; }
      const it = deal(`zy${lv}`, lv === 3 ? ZY1.filter((x) => x[0] !== "筆") : ZY1), [w, s, e] = it, f = s[0], base = s.replace(/[ˊˇˋ]/, ""), pic = `${emo(e)}<div class="zh-big">${w}</div>`;
      if (lv === 1) return { prompt: `${qText(`「${w}」的注音，第一個符號是哪一個？`)}${pic}`, options: zyOpts([f, ZYKIN[f], ...shuffle(ZYFIRST.filter((x) => x !== f && x !== ZYKIN[f] && !(w === "車" && x === "ㄐ"))).slice(0, 2)]), answer: f, answerText: `${w}：${s}` };
      if (lv === 2) { const k = ZYKIN[f] + s.slice(1), o = shuffle(ZY1.filter((x) => x[1] !== s && x[1] !== k)).slice(0, 2).map((x) => x[1]); return { prompt: `${qText(`「${w}」的注音是哪一個？`)}${pic}`, options: zyOpts([s, k, ...o]), answer: s, answerText: `${w}：${s}` }; }
      const t = Math.max(0, TONE.indexOf(s.slice(base.length)));
      return { prompt: `${qText(`「${w}」是第幾聲？`)}${pic}`, options: TONE.map((x, i) => ({ label: `<span class="zy">${base}${x}</span><small>${TONEZH[i]}</small>`, value: base + x, aria: `${base}${TONEZH[i]}`, cls: "word two-line" })), answer: s, answerText: `${w}：${s}（${TONEZH[t]}）` };
    },
    hanzi(lv) {
      if (lv === 1) { const it = deal("hz1", HANZI); return { prompt: `${qText("這個圖是哪一個字？")}${emo(it[1])}`, options: zhWord([it, ...others(HANZI, it, 3)].map((x) => x[0])), answer: it[0], answerText: it[0] }; }
      if (lv === 2) { const it = deal("hz2", HANZI); return { prompt: `${qText("讀一讀，選出對的圖")}<div class="zh-big">${it[0]}</div>`, options: shuffle([it, ...others(HANZI, it, 3)]).map((x) => ({ label: `<span class="big-emoji">${x[1]}</span>`, value: x[0], aria: "圖片" })), answer: it[0], answerText: it[0] }; }
      return zhQ(lv === 3 ? "缺了哪一個字？" : "長得好像，要選哪一個字？", deal(`hz${lv}`, lv === 3 ? HANFILL : HANLOOK));
    },
    liang(lv) {
      if (lv <= 2) { const [n, e, a, w1, w2] = deal(`lg${lv}`, lv === 1 ? LIANG1 : LIANG2); return { prompt: `${qText(`${n}要怎麼數？`)}${emo(e)}<div class="situ">一<span class="zh-gap">＿＿</span>${n}</div>`, options: zhWord([a, w1, w2]), answer: a, answerText: `一${a}${n}` }; }
      if (lv === 3) return zhQ("缺了哪一個字？", deal("lg3", LIANG3));
      const all = [...LIANG1, ...LIANG2], it = deal("lg4", all), o = shuffle(all.filter((x) => x !== it)).slice(0, 2), bad = `一${it[3]}${it[0]}`;
      return { prompt: qText("哪一個說錯了？"), options: shuffle([bad, ...o.map((x) => `一${x[2]}${x[0]}`)]).map((x) => ({ label: x, value: x, cls: "sent" })), answer: bad, answerText: `要說一${it[2]}${it[0]}`, cols: 1 };
    },
    xfan(lv) {
      if (lv === 3) return zhQ("想一想相反詞", deal("xf3", OPZ3));
      const bank = [null, OPZ1, OPZ2, null, SAMEZ][lv], it = deal(`xf${lv}`, bank), [a, b] = Math.random() < 0.5 ? it : [it[1], it[0]], l = [b];
      for (const p of shuffle(bank.filter((x) => x !== it))) { const x = pick(p); if (l.length < 4 && !l.some((y) => zkin(x, y)) && !zkin(x, a)) l.push(x); }
      return { prompt: `${qText(lv === 4 ? `哪一個和「${a}」的意思差不多？` : `「${a}」的相反是哪一個？`)}<div class="zh-big">${a}</div>`, options: zhWord(l), answer: b, answerText: lv === 4 ? `${a}和${b}意思差不多` : `${a}的相反是${b}` };
    },
    juzi(lv) {
      if (lv === 1) { const [t, a, why, e] = deal("jz1", JUZI1), names = { "。": "句號", "？": "問號", "！": "驚嘆號", "、": "頓號" }; return { prompt: `${qText("句子最後要放什麼？")}${emo(e)}<div class="situ">${t}<span class="zh-gap">＿</span></div>`, options: shuffle(a === "！" ? ["！", "？", "、"] : ["。", "？", "、"]).map((x) => ({ label: `<span class="zh-word">${x}</span><small>${names[x]}</small>`, value: x, aria: names[x], cls: "word two-line" })), answer: a, answerText: `${t}${a}（${why}）` }; }
      if (lv === 2) { const [a, w1, w2, e] = deal("jz2", JUZI2); return { prompt: `${qText("哪一句說對了？")}${emo(e)}`, options: shuffle([a, w1, w2]).map((x) => ({ label: x, value: x, cls: "sent" })), answer: a, answerText: a, cols: 1 }; }
      if (lv === 3) return zhQ("選一個詞，把句子接起來", deal("jz3", JUZI3));
      const [t, q, a, w1, w2, why, e] = deal("jz4", JUZI4);
      return { prompt: `<div class="story zh-story">${emo(e)}${t}</div>${qText(q)}`, options: shuffle([a, w1, w2]).map((x) => ({ label: x, value: x, cls: "sent" })), answer: a, answerText: `${a}（${why}）`, cols: 1 };
    },
    safe(lv) { return zhQ("安全小尖兵", deal(`sf${lv}`, [SAFE1, SAFE2, SAFE3, SAFE4][lv - 1])); },
    health(lv) { return zhQ("健康小達人", deal(`hl${lv}`, [HEAL1, HEAL2, HEAL3, HEAL4][lv - 1])); },
    fest(lv) { return zhQ(lv === 3 ? "這是哪一個節日？" : "節日小達人", deal(`fs${lv}`, [FEST1, FEST2, FEST3, FEST4][lv - 1])); },
  });

  const LV_TAG = ["", "🌱 第 1 關・基礎", "🚀 第 2 關・進階", "👑 第 3 關・挑戰", "🔮 第 4 關・大師"];
  const ENG_STORY = (n) => `${n}要學會英文魔法咒語，幫她找出正確的字！`;
  const UNITS = {
    count: { area: "math", name: "數一數", icon: "🔢", lv: ["1–20 數一數", "十個一數，數到 50", "數到 100、找規律"], gen: (l) => GEN.count(l), story: (n) => `${n}的魔法花園長出好多東西，幫她數一數！` },
    add10: { area: "math", name: "10 以內加減", icon: "➕", lv: ["10 以內加減", "找出缺少的數", "三個數連加連減（20 以內）"], gen: (l) => GEN.add10(l), story: (n) => `${n}在準備下午茶派對，幫她算一算！` },
    add20: { area: "math", name: "100 以內加減", icon: "🧮", lv: ["20 以內加減", "兩位數加減一位數", "兩位數加減、應用題"], gen: (l) => GEN.add20(l), story: (n) => `${n}要過魔法數學橋，算對才能過橋喔！` },
    compare: { area: "math", name: "比大小", icon: "⚖️", lv: ["20 以內比大小", "100 以內比大小", "算式比大小"], gen: (l) => GEN.compare(l), story: (n) => `${n}要公平分糖果，幫她比一比哪邊多！` },
    shapes: { area: "math", name: "認識形狀", icon: "🔺", lv: ["平面形狀", "立體形狀", "數一數邊和角"], gen: (l) => GEN.shapes(l), story: (n) => `${n}的城堡藏著好多形狀，幫她找出來！` },
    clock: { area: "math", name: "認識時鐘", icon: "🕒", lv: ["整點、半點", "幾點幾分", "過了多久"], gen: (l) => GEN.clock(l), story: (n) => `${n}要準時參加舞會，幫她看時鐘！` },
    money: { area: "math", name: "公主甜點店", icon: "💰", lv: ["數一數錢幣", "付剛好的錢", "找錢、合起來多少"], gen: (l) => GEN.money(l), story: (n) => `${n}開了一家甜點店，幫她算錢！` },
    pattern: { area: "math", name: "魔法寶石規律", icon: "💎", lv: ["AB 規律", "ABC、AAB 規律", "找出中間掉的寶石"], gen: (l) => GEN.pattern(l), story: (n) => `${n}的魔法項鍊散開了，幫她把寶石照規律排回去！` },
    zhuyin: { area: "zh", name: "注音小火車", icon: "🚂", easy: true, isNew: true, lv: ["第一個符號", "完整的注音", "第幾聲"], gen: (l) => GEN.zhuyin(l), story: (n) => `ㄅㄆㄇ的小火車要出發了，跟${n}一起拼拼看！` },
    hanzi: { area: "zh", name: "看圖認字", icon: "🀄", easy: true, isNew: true, lv: ["看圖選字", "看字選圖", "缺了哪個字"], gen: (l) => GEN.hanzi(l), story: (n) => `${n}在找躲起來的國字，一起認認看！` },
    liang: { area: "zh", name: "量詞小幫手", icon: "🌂", easy: true, isNew: true, lv: ["隻、本、朵、輛", "把、棵、間、艘", "句子裡的量詞"], gen: (l) => GEN.liang(l), story: (n) => `一隻狗、一朵花，跟${n}說說看其他東西要怎麼數！` },
    xfan: { area: "zh", name: "相反詞翻翻樂", icon: "🔄", easy: true, isNew: true, lv: ["一個字的相反", "兩個字的相反", "放進句子裡"], gen: (l) => GEN.xfan(l), story: (n) => `大的相反是小，跟${n}一起把詞翻過來！` },
    juzi: { area: "zh", name: "句子小工匠", icon: "📝", easy: true, isNew: true, lv: ["句號、問號、驚嘆號", "哪一句說對了", "因為、所以、但是"], gen: (l) => GEN.juzi(l), story: (n) => `${n}在寫日記，幫她把句子寫得更棒！` },
    safe: { area: "life", name: "安全小尖兵", icon: "🚦", easy: true, isNew: true, lv: ["馬路上的安全", "家裡的安全", "110 和 119"], gen: (l) => GEN.safe(l), story: (n) => `${n}要當安全小隊長，跟她一起保護自己！` },
    health: { area: "life", name: "健康小達人", icon: "🪥", easy: true, isNew: true, lv: ["乾乾淨淨", "吃得健康", "眼睛和身體"], gen: (l) => GEN.health(l), story: (n) => `${n}每天都很有精神，來看看她的健康祕密！` },
    fest: { area: "life", name: "節日小達人", icon: "🏮", easy: true, isNew: true, lv: ["節日吃什麼、做什麼", "是幾月幾日", "猜猜是哪個節日"], gen: (l) => GEN.fest(l), story: (n) => `一年有好多節日，跟${n}一起過節吧！` },
    review: { area: "special", review: true, name: "錯題複習", icon: "🔁", lv: ["複習之前答錯的題目", "", ""], gen: () => reviewQ(),
      story: (n) => `${n}把之前答錯的題目收進魔法書了，再挑戰一次，答對就能把它變成星星！` },
    battle: { area: "special", battle: true, name: "魔法對決", icon: "⚔️",
      lv: ["打敗調皮雲朵怪（基礎題）", "打敗搗蛋果凍怪（進階題）", "打敗迷糊影子怪（挑戰題）"],
      gen: (l) => { const pool = Object.keys(UNITS).filter((k) => UNITS[k].gen && !UNITS[k].battle && !UNITS[k].review && k !== "spell" && (l >= 4 || !UNITS[k].adv)); return UNITS[pick(pool)].gen(l); },
      story: (n) => `${n}變身成魔法少女！每答對一題就發射魔法，打敗搗蛋小怪獸，讓牠變成好朋友！` },
    lineup: { area: "math", name: "城堡排隊", icon: "🏰", lv: ["從門口數第幾位", "從前面或後面數", "前面、後面有幾位"], gen: (l) => GEN.lineup(l), story: (n) => `${n}的城堡要開舞會了，動物客人在門口排隊，幫她看看誰排第幾！` },
    candy: { area: "math", name: "魔法糖果分享", icon: "🍬", lv: ["湊成 10 顆", "平分給公主們", "幾個一數、一共幾顆"], gen: (l) => GEN.candy(l), story: (n) => `${n}做了好多魔法糖果，要分給好朋友，幫她算一算！` },
    numwords: { area: "eng", name: "英文數字魔法", icon: "🔟", lv: ["one 到 ten", "eleven 到 twenty", "英文加減法"], gen: (l) => GEN.numwords(l), story: (n) => `${n}的魔法城堡要用英文數字開門，幫她一起數！` },
    shapeeng: { area: "eng", name: "顏色形狀英文", icon: "🔷", lv: ["形狀的英文", "顏色加形狀", "How many？數一數"], gen: (l) => GEN.shapeeng(l), story: (n) => `${n}要用魔法積木蓋新城堡，用英文幫她找顏色和形狀！` },
    cando: { area: "eng", name: "動物本領秀", icon: "🐬", easy: true, lv: ["A bird can fly", "哪個動物會", "Yes, it can."], gen: (l) => GEN.cando(l), story: (n) => `動物們要表演拿手本領，跟${n}一起來看！` },
    fun: { area: "eng", name: "一起來玩", icon: "🪁", easy: true, lv: ["玩具和運動", "ride、fly、play", "朋友這樣說"], gen: (l) => GEN.fun(l), story: (n) => `${n}想找你一起玩，用英文說說看！` },
    bigger: { area: "eng", name: "大小比一比", icon: "🐘", easy: true, lv: ["big 和 small", "bigger 和 smaller", "誰是第一名"], gen: (l) => GEN.bigger(l), story: (n) => `大象和老鼠誰比較大？跟${n}用英文比一比！` },
    house: { area: "eng", name: "我的房子", icon: "🏠", easy: true, lv: ["房間和家具", "在哪個房間", "大家在哪裡"], gen: (l) => GEN.house(l), story: (n) => `歡迎到${n}的家！一起用英文認識每個房間！` },
    senses: { area: "eng", name: "五官小探險", icon: "👀", easy: true, lv: ["用身體的哪裡", "看聽聞嚐摸", "冷熱酸甜軟硬"], gen: (l) => GEN.senses(l), story: (n) => `用眼睛看、用耳朵聽，跟${n}一起去探險！` },
    town: { area: "eng", name: "小鎮走一走", icon: "🏘️", easy: true, lv: ["小鎮的地方", "我要去哪裡", "誰在哪裡工作"], gen: (l) => GEN.town(l), story: (n) => `${n}要去小鎮散步，看看有哪些好玩的地方！` },
    family: { area: "eng", name: "我的家人", icon: "👪", easy: true, lv: ["家人的英文", "讀句子選圖", "猜猜是哪位家人"], gen: (l) => GEN.family(l), story: (n) => `${n}想介紹家人給你認識，一起用英文說說看！` },
    clap: { area: "eng", name: "拍手唸單字", icon: "👏", easy: true, lv: ["看分段拍手", "自己聽拍幾下", "找出拍一樣多的字"], gen: (l) => GEN.clap(l), story: (n) => `英文字可以一段一段拍手唸，跟${n}一起拍拍看！` },
    combo: { area: "eng", name: "單字合體", icon: "🌻", easy: true, lv: ["兩個字變一個", "看圖選合體字", "少了哪一半"], gen: (l) => GEN.combo(l), story: (n) => `sun 加 flower 會變成什麼呢？跟${n}一起變魔法！` },
    whq: { area: "eng", name: "問問題時間", icon: "🙋", easy: true, lv: ["What、Who、Where", "要怎麼回答", "How many、How old"], gen: (l) => GEN.whq(l), story: (n) => `${n}有好多問題想問，用英文問問看！` },
    season: { area: "eng", name: "季節和月份", icon: "🍁", easy: true, lv: ["春夏秋冬", "讀句子猜季節", "下一個月是哪個"], gen: (l) => GEN.season(l), story: (n) => `春天、夏天、秋天、冬天，${n}最喜歡哪一個呢？` },
    write: { area: "eng", name: "寫對英文句子", icon: "✏️", easy: true, lv: ["開頭要大寫", "句號和問號", "中間要空一格"], gen: (l) => GEN.write(l), story: (n) => `${n}寫了一封英文信，幫她看看有沒有寫對！` },
    zoo: { area: "eng", name: "英文動物園", icon: "🦁", easy: true, lv: ["動物的叫聲", "長長的鼻子、耳朵", "動物住在哪裡"], gen: (l) => GEN.zoo(l), story: (n) => `${n}帶你逛動物園，聽聽看是誰在叫！` },
    spellit: { area: "eng", name: "拼字變變變", icon: "🪄", easy: true, lv: ["三個字母的字", "換一個字母", "尾巴的 e"], gen: (l) => GEN.spellit(l), story: (n) => `${n}用魔法棒一點，字母就變成新的字！` },
    aan: { area: "eng", name: "一個和好多個", icon: "🍎", easy: true, lv: ["a 和 an", "This 和 These", "cat 和 cats"], gen: (l) => GEN.aan(l), story: (n) => `${n}在數東西，一個和好多個說法不一樣喔！` },
    abc: { area: "eng", name: "字母小火車", icon: "🚃", easy: true, lv: ["下一個字母", "中間少了誰", "最前面是誰"], gen: (l) => GEN.abc(l), story: (n) => `${n}的字母小火車要出發了，車廂要排好喔！` },
    myday: { area: "eng", name: "我的一天", icon: "🌞", easy: true, lv: ["聽英文，選圖", "看圖選句子", "幾點鐘做什麼"], gen: (l) => GEN.myday(l), story: (n) => `從起床到睡覺，跟${n}一起用英文說說看！` },
    heshe: { area: "eng", name: "他和她", icon: "👫", easy: true, lv: ["He、She、It、They", "his 和 her", "The girl has a cat"], gen: (l) => GEN.heshe(l), story: (n) => `${n}要介紹好多朋友，是他還是她呢？` },
    sight: { area: "eng", name: "小小字寶寶", icon: "🐣", easy: true, lv: ["聽一聽，選出字", "看圖選字填空", "句子的順序"], gen: (l) => GEN.sight(l), story: (n) => `最常看到的小小字，跟${n}一起認識它們！` },
    mood: { area: "eng", name: "天氣和心情", icon: "🌦️", easy: true, lv: ["聽英文，選圖", "看圖選句子", "下雨要帶什麼"], gen: (l) => GEN.mood(l), story: (n) => `${n}想知道今天的天氣，還有大家的心情！` },
    cafe: { area: "eng", name: "公主小餐廳", icon: "🍽️", easy: true, lv: ["I want an apple", "一次點兩樣", "喜歡和不喜歡"], gen: (l) => GEN.cafe(l), story: (n) => `${n}開了小餐廳，聽聽客人要點什麼！` },
    phonics: { area: "eng", name: "自然發音屋", icon: "🔊", easy: true, lv: ["第一個字母", "最後一個字母", "中間的 a、e、i、o、u"], gen: (l) => GEN.phonics(l), story: (n) => `${n}的字母掉了，聽聲音幫她找回來！` },
    simon: { area: "eng", name: "跟我動一動", icon: "🙌", easy: true, lv: ["Touch your nose", "聽英文，選動作", "看圖選句子"], gen: (l) => GEN.simon(l), story: (n) => `${n}要帶大家做運動，聽聽看要做什麼！` },
    seeit: { area: "eng", name: "猜猜我是誰", icon: "🙈", easy: true, lv: ["Is it a cat?", "I see two cats", "簡單的英文謎語"], gen: (l) => GEN.seeit(l), story: (n) => `有人躲起來了！跟${n}一起讀英文猜猜看！` },
    novel: { area: "eng", name: "長篇小書房", icon: "📔", adv: true, lv: ["找出細節", "想想為什麼", "選出最好的題目"], gen: (l) => GEN.novel(l), story: (n) => `${n}的小書房來了新故事，比以前的都長喔！` },
    prep: { area: "eng", name: "介系詞小路標", icon: "🚏", adv: true, lv: ["時間：in、on、at", "through、across", "since、for、until"], gen: (l) => GEN.prep(l), story: (n) => `路標上的小字不見了，幫${n}把它們放回去！` },
    chain: { area: "eng", name: "故事接龍", icon: "🧵", adv: true, lv: ["接下來發生什麼", "中間少了哪一句", "哪一句跑錯地方"], gen: (l) => GEN.chain(l), story: (n) => `${n}的故事線斷掉了，幫她把句子接回去！` },
    verbs: { area: "eng", name: "動詞好朋友", icon: "🤝", adv: true, lv: ["to 還是 ing", "make、let、tell", "for、at 後面怎麼接"], gen: (l) => GEN.verbs(l), story: (n) => `${n}發現每個動詞都有自己的好朋友，幫它們牽手！` },
    cloze: { area: "eng", name: "短文填空", icon: "📝", adv: true, lv: ["短短的日記", "生活小故事", "長一點的故事"], gen: (l) => GEN.cloze(l), story: (n) => `${n}的故事書被小精靈擦掉了幾個字，幫她補回去！` },
    modify: { area: "eng", name: "句子化妝師", icon: "🎨", adv: true, lv: ["careful 和 carefully", "bored 和 boring", "too、enough、such"], gen: (l) => GEN.modify(l), story: (n) => `${n}想讓英文句子變得更漂亮，幫她選對字！` },
    science: { area: "eng", name: "科學閱讀", icon: "🔬", adv: true, lv: ["動物的祕密", "天氣和大自然", "身體和植物"], gen: (l) => GEN.science(l), story: (n) => `${n}想當小小科學家，用英文讀懂世界的祕密！` },
    asking: { area: "eng", name: "問句高手", icon: "🙋", adv: true, lv: ["do、does、did", "看回答，找問題", "附加問句"], gen: (l) => GEN.asking(l), story: (n) => `${n}要當小記者，用英文問出好問題！` },
    phrase: { area: "eng", name: "片語達人", icon: "🗝️", adv: true, lv: ["turn on、pick up", "good at、afraid of", "有趣的英文俗語"], gen: (l) => GEN.phrase(l), story: (n) => `${n}發現英文裡藏著祕密暗號，幫她解開來！` },
    mystery: { area: "eng", name: "神祕單字", icon: "🔮", adv: true, lv: ["看句子猜意思", "更難的字也猜得到", "從線索推理"], gen: (l) => GEN.mystery(l), story: (n) => `${n}遇到沒學過的字也不怕，線索就在句子裡！` },
    daily: { area: "eng", name: "生活閱讀", icon: "📰", adv: true, lv: ["邀請卡和公告", "菜單和價錢", "時間表和天氣"], gen: (l) => GEN.daily(l), story: (n) => `${n}在路上看到好多英文，讀懂了就能自己去玩！` },
    bee: { area: "eng", name: "拼字大賽", icon: "🐝", adv: true, lv: ["選出拼對的字", "補上缺的字母", "聽起來一樣的字"], gen: (l) => GEN.bee(l), story: (n) => `${n}要參加英文拼字大賽，每個字母都要對！` },
    dialog: { area: "eng", name: "對話小劇場", icon: "🎭", adv: true, lv: ["日常對話", "買東西、點餐", "有禮貌的回答"], gen: (l) => GEN.dialog(l), story: (n) => `${n}要去說英文的國家旅行，練習怎麼跟大家聊天！` },
    tense: { area: "eng", name: "時態魔法師", icon: "🪄", adv: true, lv: ["連接詞", "現在完成式", "If 如果句"], gen: (l) => GEN.tense(l), story: (n) => `${n}學會了最厲害的英文魔法，句子可以變長、變厲害！` },
    detective: { area: "eng", name: "閱讀偵探", icon: "🔎", adv: true, lv: ["找出線索", "為什麼？怎麼做？", "推論看看"], gen: (l) => GEN.detective(l), story: (n) => `${n}收到神祕的英文故事，讀一讀，找出藏在裡面的線索！` },
    craft: { area: "eng", name: "造句大師", icon: "🧱", adv: true, lv: ["句子的順序", "問句的順序", "抓出錯誤"], gen: (l) => GEN.craft(l), story: (n) => `${n}的英文句子被弄亂了，幫她把句子蓋得又正又漂亮！` },
    vocab: { area: "eng", name: "單字高手", icon: "🏅", adv: true, lv: ["讀英文解釋猜字", "意思一樣的字", "字首和字尾"], gen: (l) => GEN.vocab(l), story: (n) => `${n}要挑戰最難的單字，用英文想英文！` },
    past: { area: "eng", name: "時光機過去式", icon: "⏳", adv: true, lv: ["找出過去式", "Yesterday 填空", "昨天、每天、明天"], gen: (l) => GEN.past(l), story: (n) => `${n}坐上時光機回到昨天，說昨天的事，動詞會變身喔！` },
    grammar: { area: "eng", name: "文法小魔女", icon: "🧙‍♀️", adv: true, lv: ["一個和很多個", "he、her、mine", "小小字：is、does、because"], gen: (l) => GEN.grammar(l), story: (n) => `${n}在學英文魔法咒語，文法對了咒語才會成功！` },
    action: { area: "eng", name: "動作英文", icon: "🤸‍♀️", lv: ["看圖選動作", "讀句子選圖", "She is …ing 填空"], gen: (l) => GEN.action(l), story: (n) => `${n}的朋友們正在做好多事情，用英文說說看她們在做什麼！` },
    reading: { area: "eng", name: "公主讀故事", icon: "📚", lv: ["兩句小故事", "三句故事", "長一點的故事"], gen: (l) => GEN.reading(l), story: (n) => `${n}在圖書館找到一本英文故事書，陪她一起讀，再回答問題！` },
    rhyme: { area: "eng", name: "押韻魔法", icon: "🎵", lv: ["看圖找押韻", "聽音找押韻", "補上第一個字母"], gen: (l) => GEN.rhyme(l), story: (n) => `${n}在寫魔法歌，歌詞要押韻才會發光！幫她找押韻的字！` },
    position: { area: "eng", name: "動物在哪裡", icon: "📦", lv: ["看圖選 in / on / under / next to", "讀句子選圖", "看圖選句子"], gen: (l) => GEN.position(l), story: (n) => `${n}的動物朋友在城堡玩捉迷藏，用英文說出牠們躲在哪裡！` },
    opposites: { area: "eng", name: "相反詞魔法", icon: "🔄", lv: ["看圖找相反", "聽音找相反", "句子填相反詞"], gen: (l) => GEN.opposites(l), story: (n) => `${n}的魔法鏡子會把東西變成相反的樣子，用英文幫她找出來！` },
    sentences: { area: "eng", name: "公主說英文", icon: "💬", lv: ["打招呼和禮貌話", "I can / I am / I like", "句子填空"], gen: (l) => GEN.sentences(l), story: (n) => `${n}要去參加國外的舞會，跟她一起學會說英文句子！` },
    bignum: { area: "math", name: "大數魔法", icon: "💯", adv: true, lv: ["三位數、幾個百", "三位數加減", "四位數"], gen: (l) => GEN.bignum(l), story: (n) => `${n}的寶庫裡有好幾千顆寶石，數字好大！幫她看懂大數字！` },
    muldiv: { area: "math", name: "乘除高手", icon: "🧠", adv: true, lv: ["整十、整百的乘法", "兩位數乘一位數", "有餘數的除法"], gen: (l) => GEN.muldiv(l), story: (n) => `${n}要準備一百人的宴會，東西好多！幫她用乘法和除法算清楚！` },
    units: { area: "math", name: "單位換換換", icon: "🔁", adv: true, lv: ["公尺、公分、毫米", "公斤、公升、公里", "小時、天、星期"], gen: (l) => GEN.units(l), story: (n) => `${n}的魔法藥水要用對單位才會成功，幫她換一換！` },
    area: { area: "math", name: "花園周長面積", icon: "🌷", adv: true, lv: ["數方格算面積", "長方形面積", "長方形周長"], gen: (l) => GEN.area(l), story: (n) => `${n}要蓋一座新花園，幫她算算有多大、圍籬要多長！` },
    bus: { area: "math", name: "公車上下車", icon: "🚌", easy: true, lv: ["又上來幾位", "下車剩幾位", "先下車再上車"], gen: (l) => GEN.bus(l), story: (n) => `叭叭！${n}當公車司機，幫忙數數車上有幾位乘客！` },
    cups: { area: "math", name: "倒水小達人", icon: "🥛", easy: true, lv: ["哪杯水最多、最少", "一共倒滿幾杯", "多裝幾杯"], gen: (l) => GEN.cups(l), story: (n) => `派對要準備飲料，跟${n}一起倒水比一比！` },
    seat: { area: "math", name: "找找座位", icon: "🎟️", easy: true, lv: ["坐在第幾排", "第幾排第幾個", "說出座位"], gen: (l) => GEN.seat(l), story: (n) => `動物們來看${n}表演，幫大家找到座位吧！` },
    snack: { area: "math", name: "點心夠不夠", icon: "🍪", easy: true, lv: ["還少幾個", "剩下幾個", "要準備幾個"], gen: (l) => GEN.snack(l), story: (n) => `${n}請朋友吃點心，先算算夠不夠！` },
    hide: { area: "math", name: "躲貓貓數數", icon: "🎁", easy: true, lv: ["10 以內藏了幾個", "20 以內藏了幾個", "被拿走幾個"], gen: (l) => GEN.hide(l), story: (n) => `有些寶貝躲進禮物盒裡了，幫${n}算算看藏了幾個！` },
    pyramid: { area: "math", name: "數字金字塔", icon: "🔺", easy: true, lv: ["10 以內", "20 以內", "三層金字塔"], gen: (l) => GEN.pyramid(l), story: (n) => `${n}在蓋數字金字塔，兩個數字加起來就能往上疊！` },
    clips: { area: "math", name: "緞帶比長短", icon: "🎀", easy: true, lv: ["數方格量長度", "最長和最短", "長幾格"], gen: (l) => GEN.clips(l), story: (n) => `${n}要用緞帶綁蝴蝶結，一起量量看有多長！` },
    later: { area: "math", name: "時鐘走一走", icon: "🕐", easy: true, lv: ["再過 1 小時", "再過幾小時", "再過半小時"], gen: (l) => GEN.later(l), story: (n) => `舞會快開始了，跟${n}一起算算再過多久！` },
    tally: { area: "math", name: "正字小記者", icon: "📝", easy: true, lv: ["10 以內的正字", "記到 25", "哪個最多、最少"], gen: (l) => GEN.tally(l), story: (n) => `${n}當小記者，用正字把數量記下來！` },
    guess: { area: "math", name: "猜猜我是幾", icon: "🕵️", easy: true, lv: ["10 以內猜數字", "20 以內猜數字", "十位和個位"], gen: (l) => GEN.guess(l), story: (n) => `有個數字躲起來了，跟${n}一起看線索找出來！` },
    parity: { area: "math", name: "單數雙數", icon: "👯", easy: true, lv: ["每一隻都有伴嗎", "10 以內的單雙數", "看個位就知道"], gen: (l) => GEN.parity(l), story: (n) => `大家要兩個兩個牽手跳舞，${n}來看看誰沒有伴！` },
    solid: { area: "math", name: "立體形狀屋", icon: "🧊", easy: true, lv: ["東西像什麼形狀", "立體形狀的名字", "會不會滾"], gen: (l) => GEN.solid(l), story: (n) => `${n}的積木屋裡，有球、圓柱和正方體！` },
    hunt: { area: "math", name: "圖形大搜查", icon: "🔎", easy: true, lv: ["找出圖形", "找出顏色", "顏色和形狀都要對"], gen: (l) => GEN.hunt(l), story: (n) => `好多圖形混在一起，跟${n}一起找找看！` },
    skip: { area: "math", name: "一包一包數", icon: "🧦", easy: true, lv: ["2 個 2 個數", "5 個 5 個數", "10 個 10 個數"], gen: (l) => GEN.skip(l), story: (n) => `${n}要整理東西，一包一包數比較快喔！` },
    fruit: { area: "math", name: "水果密碼", icon: "🍓", easy: true, lv: ["水果代表多少", "兩個一樣的水果", "兩種水果加起來"], gen: (l) => GEN.fruit(l), story: (n) => `每種水果都藏著一個數字，幫${n}解開密碼！` },
    life: { area: "math", name: "生活小博士", icon: "🏠", easy: true, lv: ["最重、最長、最快", "要花多久時間", "要用哪個工具"], gen: (l) => GEN.life(l), story: (n) => `${n}想當生活小博士，一起想想看！` },
    robot: { area: "math", name: "箭頭機器人", icon: "🤖", easy: true, lv: ["跟著兩個箭頭走", "會轉彎的箭頭", "選箭頭走到星星"], gen: (l) => GEN.robot(l), story: (n) => `${n}有一個小機器人，按箭頭它就會走喔！` },
    shadow: { area: "math", name: "影子猜一猜", icon: "🌗", easy: true, lv: ["這是誰的影子", "找出對的影子", "影子倒過來了"], gen: (l) => GEN.shadow(l), story: (n) => `太陽出來了，${n}看到好多影子，猜猜是誰！` },
    cards: { area: "math", name: "數字卡比賽", icon: "🃏", easy: true, lv: ["20 以內最大、最小", "100 以內最大、最小", "排順序"], gen: (l) => GEN.cards(l), story: (n) => `${n}在玩數字卡，看看哪一張最大！` },
    equal: { area: "math", name: "兩邊一樣多", icon: "🟰", easy: true, lv: ["找一樣多的算式", "找不一樣的算式", "兩邊都是加法"], gen: (l) => GEN.equal(l), story: (n) => `${n}的天平兩邊要一樣多，才不會倒下來！` },
    dice: { area: "math", name: "骰子樂園", icon: "🎲", easy: true, lv: ["骰子是幾點", "兩顆加起來", "誰的點數多"], gen: (l) => GEN.dice(l), story: (n) => `${n}在骰子樂園玩，看看丟出幾點！` },
    eqpic: { area: "math", name: "看圖選算式", icon: "➕", easy: true, lv: ["合起來用加法", "不見了用減法", "加法變減法"], gen: (l) => GEN.eqpic(l), story: (n) => `${n}畫了好多圖，每張圖都藏著一個算式！` },
    mosaic: { area: "math", name: "彩色拼貼", icon: "🟦", easy: true, lv: ["找出一樣的", "找出不一樣的", "鏡子裡的樣子"], gen: (l) => GEN.mosaic(l), story: (n) => `${n}用彩色磁磚裝飾城堡，眼睛要看仔細喔！` },
    steps: { area: "math", name: "先後順序", icon: "👣", easy: true, lv: ["接下來會怎麼樣", "什麼最先發生", "中間少了什麼"], gen: (l) => GEN.steps(l), story: (n) => `${n}的故事圖片弄亂了，幫她排一排！` },
    seesaw: { area: "math", name: "動物翹翹板", icon: "⚖️", easy: true, lv: ["誰比較重", "誰站得最高、最低", "跟幾個蘋果一樣重"], gen: (l) => GEN.seesaw(l), story: (n) => `小動物們在玩翹翹板，跟${n}一起看看誰最重！` },
    sorting: { area: "math", name: "分類小幫手", icon: "🧺", easy: true, lv: ["找出不一樣的", "這些都是什麼", "會飛的、有輪子的"], gen: (l) => GEN.sorting(l), story: (n) => `${n}的房間好亂，幫她把東西分一分！` },
    hop: { area: "math", name: "小兔跳數線", icon: "🐰", easy: true, lv: ["小兔站在哪裡", "往前跳幾格", "往後退幾格"], gen: (l) => GEN.hop(l), story: (n) => `小兔要跳去找${n}，算算看會跳到哪裡！` },
    board: { area: "math", name: "百數表拼圖", icon: "🧩", easy: true, lv: ["1 到 20 少了誰", "1 到 50 少了誰", "100 以內少了誰"], gen: (l) => GEN.board(l), story: (n) => `${n}的數字拼圖掉了一片，幫她找回來！` },
    tens: { area: "math", name: "十格小火車", icon: "🚂", easy: true, lv: ["數一數、空幾格", "10 加多少", "湊成 10 再加"], gen: (l) => GEN.tens(l), story: (n) => `${n}的小火車一節有 10 格，幫她把座位填滿！` },
    twins: { area: "math", name: "數字雙胞胎", icon: "👯", easy: true, lv: ["一樣的兩個加起來", "單數和雙數", "分成一樣多的兩份"], gen: (l) => GEN.twins(l), story: (n) => `${n}遇見好多數字雙胞胎，來跟他們一起玩！` },
    room: { area: "math", name: "上下左右", icon: "🧸", easy: true, lv: ["上面、下面、左邊、右邊", "旁邊住著誰", "找角落和正中間"], gen: (l) => GEN.room(l), story: (n) => `小動物都住進${n}的城堡了，看看誰住在誰旁邊！` },
    cal: { area: "math", name: "月曆小管家", icon: "📅", easy: true, lv: ["昨天、明天、後天", "看月曆找星期幾", "過幾天是幾日"], gen: (l) => GEN.cal(l), story: (n) => `${n}在月曆上圈了舞會的日子，幫她看一看！` },
    solve: { area: "math", name: "神祕的 x", icon: "🗝️", adv: true, lv: ["加減裡的 x", "乘除裡的 x", "兩個步驟找 x"], gen: (l) => GEN.solve(l), story: (n) => `有個數字躲在 x 後面，幫${n}把它找出來！` },
    coord: { area: "math", name: "座標尋寶", icon: "🧭", adv: true, lv: ["看地圖說座標", "走幾格到哪裡", "長方形和最短的路"], gen: (l) => GEN.coord(l), story: (n) => `${n}拿到一張藏寶圖，看懂座標才找得到寶物！` },
    ratio: { area: "math", name: "魔法比例尺", icon: "⚖️", adv: true, lv: ["化成最簡單的比", "照比例配食譜", "照比例分寶石"], gen: (l) => GEN.ratio(l), story: (n) => `${n}的魔法飲料要照比例調，多一點少一點都不行！` },
    minus: { area: "math", name: "零下大冒險", icon: "🌡️", adv: true, lv: ["認識負數", "溫度上升和下降", "正負數相加"], gen: (l) => GEN.minus(l), story: (n) => `${n}來到零下的高山，要會看比 0 還小的數！` },
    circle: { area: "math", name: "圓形魔法陣", icon: "⭕", adv: true, lv: ["半徑和直徑", "繞圓形一圈", "圓形的面積"], gen: (l) => GEN.circle(l), story: (n) => `${n}要畫出完美的魔法陣，圓形的祕密都要知道！` },
    chance: { area: "math", name: "幸運抽抽樂", icon: "🎲", adv: true, lv: ["一定、可能、不可能", "機會是幾分之幾", "哪一盒最容易中獎"], gen: (l) => GEN.chance(l), story: (n) => `${n}來到園遊會抽獎，算一算機會有多大！` },
    order: { area: "math", name: "運算順序魔法", icon: "🧙", adv: true, lv: ["先乘除，後加減", "括號裡面先算", "三個步驟的算式"], gen: (l) => GEN.order(l), story: (n) => `${n}的魔法咒語順序不能錯，幫她算對先後！` },
    speed: { area: "math", name: "速度小火車", icon: "🚄", adv: true, lv: ["一小時走多遠", "一共走多遠", "要花多久"], gen: (l) => GEN.speed(l), story: (n) => `${n}當上了小火車的車長，算好速度才能準時到站！` },
    volume: { area: "math", name: "立體方塊屋", icon: "🧊", adv: true, lv: ["數方塊，藏起來的也算", "數出長方體的體積", "長 × 寬 × 高"], gen: (l) => GEN.volume(l), story: (n) => `${n}要用魔法方塊蓋城堡，幫她算算需要幾塊！` },
    percent: { area: "math", name: "打折高手", icon: "🏷️", adv: true, lv: ["認識百分之幾", "一堆東西的百分之幾", "打幾折要付多少"], gen: (l) => GEN.percent(l), story: (n) => `${n}去逛週年慶，算對折扣才不會買貴！` },
    logic: { area: "math", name: "邏輯推理", icon: "🧩", adv: true, lv: ["圖案代表多少", "誰最高？看線索", "雞兔同籠"], gen: (l) => GEN.logic(l), story: (n) => `${n}遇到守護城堡的謎題，要動動腦才能過關！` },
    angle: { area: "math", name: "角度偵探", icon: "📐", adv: true, lv: ["銳角、直角、鈍角", "算出另一個角", "三角形的內角"], gen: (l) => GEN.angle(l), story: (n) => `${n}要設計城堡的屋頂，角度要算得剛剛好！` },
    factor: { area: "math", name: "因數倍數平均", icon: "🧮", adv: true, lv: ["找倍數", "找因數", "算平均"], gen: (l) => GEN.factor(l), story: (n) => `${n}發現數字之間有祕密關係，幫她找出倍數、因數和平均！` },
    elapsed: { area: "math", name: "時間旅行", icon: "🚂", adv: true, lv: ["再過幾分鐘", "經過了多久", "24 小時制"], gen: (l) => GEN.elapsed(l), story: (n) => `${n}要搭火車去旅行，算對時間才不會遲到！` },
    decimal: { area: "math", name: "小數糖果", icon: "🍬", adv: true, lv: ["看糖果說小數", "小數比大小", "小數加減"], gen: (l) => GEN.decimal(l), story: (n) => `${n}的糖果棒可以掰成 10 小格，用小數算算有多少！` },
    fraction: { area: "math", name: "分數披薩", icon: "🍕", adv: true, lv: ["認識簡單的分數", "看披薩說分數", "一堆東西的幾分之一"], gen: (l) => GEN.fraction(l), story: (n) => `${n}開了披薩派對，要把披薩平分給大家，幫她算算每人幾分之幾！` },
    times: { area: "math", name: "乘法魔法", icon: "✖️", lv: ["一組一組數", "幾排幾個", "九九乘法"], gen: (l) => GEN.times(l), story: (n) => `${n}學會了複製魔法，東西會一組一組變出來！幫她算算一共有幾個！` },
    bonds: { area: "math", name: "數字合體魔法", icon: "🧩", lv: ["湊成 10", "數的分解", "十位和個位"], gen: (l) => GEN.bonds(l), story: (n) => `${n}的魔法數字要合體才能打開寶箱，幫她湊一湊、分一分！` },
    ruler: { area: "math", name: "魔法尺量一量", icon: "📏", lv: ["比長短", "從 0 開始量", "不是從 0 開始量"], gen: (l) => GEN.ruler(l), story: (n) => `${n}要做魔法棒，用尺幫她量一量鉛筆有多長！` },
    chart: { area: "math", name: "公主的魔法圖表", icon: "📊", lv: ["3 種水果、最多最少", "4 種水果、多幾個", "1 個圖代表 2 個"], gen: (l) => GEN.chart(l), story: (n) => `${n}的果園大豐收！看懂魔法圖表，幫她數一數每種水果有多少！` },
    storymath: { area: "math", name: "公主故事數學", icon: "📖", lv: ["10 以內的故事", "20 以內的故事", "100 以內、兩步驟故事"], gen: (l) => GEN.storymath(l), story: (n) => `${n}打開魔法故事書，每一頁都有一個數學謎題，幫她算出答案！` },
    letters: { area: "eng", name: "字母", icon: "🔤", lv: ["大小寫配對", "聽音找開頭字母", "缺了哪個字母"], gen: (l) => GEN.letters(l), story: ENG_STORY },
    spell: { area: "eng", name: "拼字魔法", icon: "🪄", lv: ["3–4 個字母", "4–6 個字母", "長單字，還有多的字母"], gen: (l) => GEN.spell(l), story: (n) => `${n}要用字母拼出魔法咒語，才能打開城堡大門！` },
    memory: { area: "eng", name: "翻牌記憶", icon: "🃏", memory: true, lv: ["找出 4 對", "找出 6 對", "找出 8 對"], gen: null, story: (n) => `${n}的魔法卡片翻過去了，幫她把圖和英文配成一對！` },
    wardrobe: { area: "eng", name: "公主衣櫥", icon: "👗", lv: ["看圖選英文", "聽音選衣服", "顏色加衣服"], gen: (l) => GEN.wardrobe(l), story: (n) => `${n}要準備去舞會，用英文幫她挑衣服和配件！` },
    days: { area: "eng", name: "舞會星期幾", icon: "📅", lv: ["星期幾的英文", "前一天、後一天", "Today / Tomorrow 句子"], gen: (l) => GEN.days(l), story: (n) => `${n}這個星期每天都有派對，用英文幫她看日曆！` },
  };
  const NEW_CATS = [];
  for (const [cat, w] of Object.entries(WORDS)) {
    UNITS[`words-${cat}`] = { area: "eng", group: "words", cat, isNew: NEW_CATS.includes(cat), name: `看圖選字・${w.zh}`, icon: w.icon, lv: ["看圖選字", "拼字找一找", "看字選圖"], gen: (l) => GEN.words(cat, l), story: ENG_STORY };
    UNITS[`listen-${cat}`] = { area: "eng", group: "listen", cat, isNew: NEW_CATS.includes(cat), name: `聽音選圖・${w.zh}`, icon: w.icon, lv: ["聽音選圖（4 選 1）", "聽音選圖（6 選 1）", "聽音選拼字"], gen: (l) => GEN.listen(cat, l), story: ENG_STORY };
  }

  // ---------- level 4 (master): a harder kind of thinking for every game, kept apart from levels 1-3 ----------
  // Three-step stories, some with a number that is not needed: [make numbers, text, solve -> [answer, working]]
  const STORY_HARD = [
    [() => [rand(20, 50), rand(5, 20), rand(5, 15), rand(2, 9)], (a, b, c, d) => `公主有 ${a} 顆寶石，撿到 ${b} 顆，送給朋友 ${c} 顆，又弄丟 ${d} 顆，現在有幾顆？`, (a, b, c, d) => [a + b - c - d, `${a} + ${b} − ${c} − ${d}`]],
    [() => [rand(12, 40), rand(3, 9), rand(6, 10)], (a, b, c) => `公主今年 ${c} 歲，她有 ${a} 張貼紙，用掉了 ${b} 張，還剩幾張貼紙？`, (a, b) => [a - b, `${a} − ${b}`]],
    [() => [rand(2, 6), rand(3, 9), rand(2, 9)], (a, b, c) => `每個籃子有 ${b} 顆蘋果，公主有 ${a} 籃，另外還有 ${c} 顆，一共有幾顆？`, (a, b, c) => [a * b + c, `${b} × ${a} + ${c}`]],
    [() => [rand(3, 6), rand(4, 9), rand(2, 9)], (a, b, c) => `一盒有 ${b} 塊餅乾，公主買了 ${a} 盒，吃掉 ${c} 塊，還剩幾塊？`, (a, b, c) => [a * b - c, `${b} × ${a} − ${c}`]],
    [() => [rand(15, 40), rand(3, 12), rand(3, 12)], (a, b, c) => `姐姐有 ${a} 朵花，妹妹比姐姐少 ${b} 朵，公主比妹妹多 ${c} 朵，公主有幾朵？`, (a, b, c) => [a - b + c, `${a} − ${b} + ${c}`]],
    [() => [rand(12, 30), rand(12, 30)], (a, b) => `蛋糕 ${a} 元，果汁 ${b} 元。公主兩樣都買，付了 100 元，要找回幾元？`, (a, b) => [100 - a - b, `100 − ${a} − ${b}`]],
    [() => [rand(2, 5), rand(5, 18)], (a, b) => `鉛筆一枝 ${b} 元，公主買 ${a} 枝，付了 100 元，要找回幾元？`, (a, b) => [100 - a * b, `100 − ${b} × ${a}`]],
    [() => [rand(20, 60), rand(5, 30)], (a, b) => `公主送給妹妹 ${b} 顆糖果以後，還剩 ${a} 顆。她原來有幾顆？`, (a, b) => [a + b, `${a} + ${b}`]],
    [() => [rand(10, 40), rand(15, 50)], (a, b) => `公主撿到 ${a} 個貝殼以後，一共有 ${a + b} 個。她原來有幾個？`, (a, b) => [b, `${a + b} − ${a}`]],
    [() => [rand(2, 5), rand(3, 9)], (a, b) => `${a * b} 顆草莓平分給 ${a} 位公主，每位吃掉 1 顆後，每位還剩幾顆？`, (a, b) => [b - 1, `${a * b} ÷ ${a} − 1`]],
    [() => [rand(10, 25), rand(3, 10)], (a, b) => `公主做了 ${a} 張卡片，王子比她多做 ${b} 張，他們一共做了幾張？`, (a, b) => [a + a + b, `${a} + ${a + b}`]],
    [() => [rand(4, 12), rand(4, 12)], (a, b) => `公主排隊看表演，她前面有 ${a} 人，後面有 ${b} 人，這一排一共有幾人？`, (a, b) => [a + b + 1, `${a} + 1 + ${b}`]],
  ];
  // Word order: [sentence, Chinese]. The last two words never make sense swapped.
  const ORDER = [["I like my red bag.", "我喜歡我的紅色包包。"], ["She has a small dog.", "她有一隻小狗。"], ["The cat is very happy.", "這隻貓很開心。"], ["We can play soccer.", "我們會踢足球。"],
    ["I want to eat pizza.", "我想吃披薩。"], ["He is my good friend.", "他是我的好朋友。"], ["The princess has a crown.", "公主有一頂皇冠。"], ["I can see the moon.", "我看得到月亮。"],
    ["They are in the castle.", "他們在城堡裡。"], ["My mom likes blue flowers.", "我媽媽喜歡藍色的花。"], ["The bird is in the tree.", "小鳥在樹上。"], ["I am going to school today.", "我今天要去上學。"],
    ["We are at the party.", "我們在派對上。"], ["She is reading a book.", "她正在讀一本書。"], ["The bear is under the table.", "熊在桌子下面。"], ["I drink milk every day.", "我每天喝牛奶。"],
    ["This is my new dress.", "這是我的新洋裝。"], ["He can ride a bike.", "他會騎腳踏車。"], ["I have two big eyes.", "我有兩隻大眼睛。"], ["The sun is very hot.", "太陽很熱。"]];
  const TENSW = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const bigNum = (n) => (n <= 20 ? NUMW[n] : `${TENSW[Math.floor(n / 10)]}${n % 10 ? `-${NUMW[n % 10]}` : ""}`);
  const RHYME_BIG = ["at", "og", "ee", "ox", "oat", "air"]; // groups with three words
  const scramble = (w) => { let t; do { t = shuffle(w.split("")).join(""); } while (t === w || !cleanWord(t)); return t; };
  const capFirst = (words) => { const t = words.map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : w)).join(" "); return `${t}.`; };
  const txt = (w) => `<span style="${fontKid}">${w}</span>`;

  const GEN4 = {
    count() {
      const step = pick([2, 3, 4, 5, 10]), up = Math.random() < 0.5, lo = rand(0, 40), seq = Array.from({ length: 6 }, (_, i) => lo + i * step);
      if (!up) seq.reverse();
      const k = rand(1, 4), ans = seq[k];
      return { prompt: `<div class="q-text">數列中間少了一個數，是多少？</div><div class="q-equation seq">${seq.map((v, i) => (i === k ? BLANK : v)).join(", ")}</div>`, options: numOpts(ans, 0, 100), answer: ans, answerText: `每次${up ? "多" : "少"} ${step}，是 ${ans}` };
    },
    add10() {
      let a, b, c, o1, o2, ans;
      do { a = rand(2, 12); b = rand(1, 9); c = rand(1, 9); o1 = pick(["+", "−"]); o2 = pick(["+", "−"]); ans = o1 === "+" ? a + b : a - b; if (ans < 0 || ans > 20) { ans = -1; continue; } ans = o2 === "+" ? ans + c : ans - c; } while (ans < 0 || ans > 20);
      const hideB = Math.random() < 0.5, hid = hideB ? b : c, line = (x, y) => `${a} ${o1} ${x} ${o2} ${y} = ${ans}`;
      return { prompt: `<div class="q-text">? 要填多少？</div><div class="q-equation long">${hideB ? line(BLANK, c) : line(b, BLANK)}</div>`, options: numOpts(hid, 0, 12), answer: hid, answerText: line(b, c) };
    },
    add20() {
      const b = rand(11, 49), c = rand(11, 49), sum = b + c, t = rand(0, 3);
      const [html, ans] = t === 0 ? [`${b} + ${BLANK} = ${sum}`, c] : t === 1 ? [`${BLANK} − ${b} = ${c}`, sum] : t === 2 ? [`${sum} − ${BLANK} = ${b}`, c] : [`${BLANK} + ${c} = ${sum}`, b];
      return { prompt: `<div class="q-text">兩位數偵探：? 是多少？</div>${eq(html)}`, options: numOpts(ans, 0, 100), answer: ans, answerText: html.replace(BLANK, ans) };
    },
    compare() {
      const side = () => { const plus = Math.random() < 0.5, a = plus ? rand(10, 60) : rand(30, 90), b = rand(3, 25); return [plus ? a + b : a - b, `${a} ${plus ? "+" : "−"} ${b}`]; };
      const [va, ta] = side(); let vb, tb;
      if (Math.random() < 0.3) { const d = rand(2, Math.min(9, va - 1)); [vb, tb] = [va, `${va - d} + ${d}`]; } else do { [vb, tb] = side(); } while (Math.abs(va - vb) > 12);
      return compareQ(ta, tb, 4, sym(va, vb), `${ta} = ${va}，${tb} = ${vb}，所以 ${va} ${fullSym[sym(va, vb)]} ${vb}`);
    },
    shapes() {
      const pool = Object.keys(SHAPES).filter((k) => SHAPES[k].corners > 0 && SHAPES[k].corners <= 6);
      const list = Array.from({ length: pick([2, 3]) }, () => pick(pool)), ans = list.reduce((n, k) => n + SHAPES[k].corners, 0), sides = Math.random() < 0.5;
      return { prompt: `<div class="q-text">這些圖形一共有幾${sides ? "條邊" : "個角"}？</div><div class="shape-scene few">${list.map((k) => shapeSvg(k, pick(SHAPE_COLORS))).join("")}</div>`, options: numOpts(ans, 3, 20), answer: ans, answerText: `${list.map((k) => SHAPES[k].corners).join(" + ")} = ${ans}` };
    },
    clock() {
      const hr = rand(1, 12), min = rand(0, 11) * 5, d = rand(2, 10) * 5, later = Math.random() < 0.6;
      const at = (m) => { const x = ((m % 720) + 720) % 720; return [Math.floor(x / 60) || 12, x % 60]; };
      const now = (hr % 12) * 60 + min, end = now + (later ? d : -d), key = ([H, M]) => `${H}:${M}`, ans = at(end);
      const set = new Map([[key(ans), ans]]);
      for (const m of shuffle([end + 60, end - 60, end + 5, end - 5, now + (later ? -d : d), end + 10])) if (set.size < 4) set.set(key(at(m)), at(m));
      return { prompt: `<div class="q-text">現在是 ${minName(hr, min)}，${d} 分鐘${later ? "後" : "前"}是幾點幾分？</div><div class="pic">${clockSvg(hr, min)}</div>`,
        options: shuffle([...set.values()]).map((t) => ({ label: minName(...t), value: key(t), cls: "word" })), answer: key(ans), answerText: minName(...ans) };
    },
    money() {
      if (Math.random() < 0.5) {
        const [a, b] = shuffle(SHOP).slice(0, 2), pa = rand(12, 48), pb = rand(12, 48), ans = 100 - pa - pb;
        return { prompt: `<div class="q-text">買${a.zh}和${b.zh}，付 100 元，要找回多少錢？</div><div class="shop-row">${shopItem(a, pa)}${shopItem(b, pb)}</div>`, options: numOpts(ans, 0, 100), answer: ans, answerText: `100 − ${pa} − ${pb} = ${ans} 元` };
      }
      const it = pick(SHOP), n = rand(2, 5), price = rand(3, 19), ans = n * price;
      return { prompt: `<div class="q-text">${it.zh}一個 ${price} 元，買 ${n} 個要幾元？</div>${shopItem(it, price)}`, options: numOpts(ans, 0, 100), answer: ans, answerText: `${Array(n).fill(price).join(" + ")} = ${ans} 元` };
    },
    pattern() {
      const t = rand(0, 2); let seq, why;
      if (t === 0) { const a = rand(1, 12), d = rand(1, 3); seq = [a]; for (let i = 0; i < 5; i++) seq.push(seq[i] + d + i); why = `每次多加 1：+${d}、+${d + 1}、+${d + 2}…`; }
      else if (t === 1) { const a = rand(1, 3); seq = [0, 1, 2, 3, 4].map((i) => a * 2 ** i); why = "每次變成 2 倍"; }
      else { const a = rand(3, 20), x = rand(4, 9), y = rand(1, 3); seq = [a]; for (let i = 0; i < 5; i++) seq.push(seq[i] + (i % 2 ? -y : x)); why = `先 +${x}，再 −${y}，一直重複`; }
      const ans = seq.pop();
      return { prompt: `<div class="q-text">祕密規律！下一個數是多少？</div><div class="q-equation seq">${seq.join(", ")}, ${BLANK}</div>`, options: numOpts(ans, 0, 80), answer: ans, answerText: `${why}，是 ${ans}` };
    },
    lineup() {
      const who = pick(WORDS.animals.list), pic = `<div class="pic small">${guestPic(who)}</div>`;
      if (Math.random() < 0.5) {
        const f = rand(2, 9), b = rand(2, 9), ans = f + b + 1;
        return { prompt: `<div class="q-text">${who[1]}的前面有 ${f} 位、後面有 ${b} 位，這一排一共有幾位？</div>${pic}`, options: numOpts(ans, 1, 25), answer: ans, answerText: `${f} + 1 + ${b} = ${ans} 位（要把${who[1]}也算進去）` };
      }
      const n = rand(7, 15), k = rand(2, n - 1), ans = n - k + 1;
      return { prompt: `<div class="q-text">一排有 ${n} 位，${who[1]}從前面數是第 ${k} 位，從後面數是第幾位？</div>${pic}`, options: numOpts(ans, 1, 16), answer: ans, answerText: `後面有 ${n - k} 位，所以是第 ${ans} 位` };
    },
    candy() {
      if (Math.random() < 0.5) {
        const kids = rand(2, 5), each = rand(2, 5), left = rand(1, kids - 1), total = kids * each + left, askLeft = Math.random() < 0.5, ans = askLeft ? left : each;
        return { prompt: `<div class="q-text">${total} 顆糖平分給 ${kids} 位公主，每位要一樣多，${askLeft ? "最後會剩下幾顆" : "每位最多拿幾顆"}？</div>${candyRow(total)}`, options: numOpts(ans, 0, 10), answer: ans, answerText: `每位 ${each} 顆，剩下 ${left} 顆` };
      }
      const a = rand(3, 9), b = rand(3, 9), ans = a * b;
      return { prompt: `<div class="q-text">${a} 個罐子，每罐 ${b} 顆糖，一共有幾顆？</div><div class="bignum">${b} × ${a}</div>`, options: numOpts(ans, 0, 99), answer: ans, answerText: `${Array(a).fill(b).join(" + ")} = ${ans}` };
    },
    bonds() {
      if (Math.random() < 0.5) {
        const t = rand(1, 7), o = rand(11, 19), ans = t * 10 + o;
        return { prompt: `<div class="q-text">${t} 個十和 ${o} 個一，合起來是多少？</div>${tensOnes(t, o)}`, options: numOpts(ans, 10, 99), answer: ans, answerText: `${t * 10} + ${o} = ${ans}` };
      }
      const a = rand(1, 19) * 5, ans = 100 - a;
      return { prompt: `<div class="q-text">100 可以分成 ${a} 和多少？</div><div class="bond" aria-hidden="true"><b>100</b><span>${a}</span><span>${BLANK}</span></div>`, options: shuffle([ans, ...shuffle([ans + 10, ans - 10, ans + 5, ans - 5, ...(ans < 11 || ans > 89 ? [ans + 15, ans - 15] : [])].filter((v) => v > 0 && v < 100)).slice(0, 3)]).map((v) => ({ label: v, value: v })), answer: ans, answerText: `${a} + ${ans} = 100` };
    },
    ruler() {
      const [c1, c2] = shuffle(PENCILS), sum = Math.random() < 0.5; let s1, l1, s2, l2;
      do { s1 = rand(0, 4); l1 = rand(2, RULER_MAX - s1); s2 = rand(0, 4); l2 = rand(2, RULER_MAX - s2); } while (l1 === l2);
      const ans = sum ? l1 + l2 : Math.abs(l1 - l2);
      return { prompt: `<div class="q-text">${sum ? "兩枝鉛筆接起來，一共有幾公分？" : "長的鉛筆比短的多幾公分？"}</div><div class="pic wide two-rulers">${measureSvg(s1, l1, c1[1])}${measureSvg(s2, l2, c2[1])}</div>`,
        options: numOpts(ans, 0, 20), answer: ans, answerText: sum ? `${l1} + ${l2} = ${ans} 公分` : `${Math.max(l1, l2)} − ${Math.min(l1, l2)} = ${ans} 公分` };
    },
    storymath() {
      const [nums, say, solve] = deal("story4", STORY_HARD), n = nums(), [ans, work] = solve(...n);
      return { prompt: `<div class="q-text">故事偵探：想清楚再算！</div><div class="story">${say(...n)}</div><div class="zh" data-reveal="${work} = ${ans}"></div>`, options: numOpts(ans, 0, 100), answer: ans, answerText: `${work} = ${ans}` };
    },
    letters() {
      const [cat, item] = pick(PICTURED.filter(([, i]) => i[0].length >= 4)), w = item[0], two = () => shuffle(w.split("").map((_, k) => k)).slice(0, 2).sort((a, b) => a - b); let ij = two(); while (!cleanGaps(w, ij)) ij = two();
      const [i, j] = ij, ans = `${w[i]} ${w[j]}`;
      const set = new Set([ans]); if (w[i] !== w[j] && cleanFill(w, ij, [w[j], w[i]])) set.add(`${w[j]} ${w[i]}`);
      while (set.size < 4) { const r = pick(LETTERS).toLowerCase(), t = Math.random() < 0.5 ? [w[i], r] : [r, w[j]]; if (cleanFill(w, ij, t)) set.add(t.join(" ")); }
      return { prompt: `<div class="q-text">缺了兩個字母，是哪兩個？</div><div class="pic small">${wordPic(cat, item)}</div><div class="spell" style="${fontKid}">${w.split("").map((c, k) => (k === i || k === j ? `<span class="miss">_</span>` : c)).join("")}</div>${sayBtn(w)}`,
        options: shuffle([...set]).map((x) => ({ label: txt(x.replace(" ", "、")), value: x, cls: "word" })), answer: ans, answerText: `${w}（${item[1]}）`, speak: w };
    },
    words(cat) {
      const list = WORDS[cat].list, item = pick(list);
      // wrong options are the words closest in length, so counting letters is not enough
      const near = shuffle(list.filter((x) => x !== item)).sort((x, y) => Math.abs(x[0].length - item[0].length) - Math.abs(y[0].length - item[0].length)).slice(0, 3);
      return { prompt: `<div class="q-text">字母被魔法打亂了，原來是哪個字？</div>${enText(scramble(item[0]))}<div class="zh" data-reveal="${esc(item[1])}"></div>`,
        options: shuffle([item, ...near]).map((c) => ({ label: txt(c[0]), value: c[0], cls: c[0].length >= 9 ? "word long" : "word" })), answer: item[0], answerText: `${item[0]}（${item[1]}）`, speak: item[0] };
    },
    listen(cat) {
      const [a, b, c] = shuffle(WORDS[cat].list), say = `${a[0]}, ${b[0]}`;
      return { prompt: `<div class="q-text">聽兩個字，選出順序正確的圖！</div><button class="btn speak-btn big-speak" data-say="${esc(say)}" aria-label="再聽一次">🔊</button><div class="zh" data-reveal="${esc(`${a[0]}（${a[1]}）→ ${b[0]}（${b[1]}）`)}"></div>`,
        options: shuffle([[a, b], [b, a], [a, c], [c, b]]).map(([x, y]) => ({ label: `<span class="duo">${wordPic(cat, x, true)}${wordPic(cat, y, true)}</span>`, value: `${x[0]}+${y[0]}`, cls: "pic-opt", aria: `${x[1]}、${y[1]}` })),
        answer: `${a[0]}+${b[0]}`, answerText: `${a[0]}、${b[0]}`, speak: say, autoSpeak: true };
    },
    spell() {
      const [, item] = pick(PICTURED.filter(([, i]) => i[0].length >= 5)), w = item[0];
      const extra = shuffle("abcdefghijklmnopqrstuvwxyz".split("").filter((c) => !w.includes(c))).slice(0, 4);
      return { type: "spell", word: w, tiles: cleanMix([...w.split(""), ...extra]), options: [], prompt: `<div class="q-text">沒有圖了！聽聲音、看中文拼出來</div><div class="situ">${esc(item[1])}</div>${sayBtn(w)}`, answer: w, answerText: `${w}（${item[1]}）`, speak: w, autoSpeak: true };
    },
    wardrobe() {
      const [x, y] = shuffle(CLOTHES), [c, d, e] = shuffle(CLOTH_COLORS), name = (p, q) => `${p[0]} ${x[0]} and ${q[0]} ${y[0]}`, ans = name(c, d);
      return { prompt: `<div class="q-text">讀一讀，哪一組是${heroName()}要的？</div>${enText(ans, "sentence")}${sayBtn(ans)}${revealZh(`${c[1]}的${x[1]}和${d[1]}的${y[1]}`)}`,
        options: shuffle([[c, d], [d, c], [c, e], [e, d]]).map(([p, q]) => ({ label: `<span class="duo">${clothSvg(x, p[2])}${clothSvg(y, q[2])}</span>`, value: name(p, q), cls: "pic-opt", aria: `${p[1]}${x[1]}、${q[1]}${y[1]}` })), answer: ans, answerText: ans, speak: ans };
    },
    days() {
      const k = rand(0, 6), n = rand(2, 3), later = Math.random() < 0.5, d = DAYS[k], ans = DAYS[(k + (later ? n : 7 - n)) % 7], en = later ? `Today is ${d[0]}. In ${NUMW[n]} days it will be ___.` : `Today is ${d[0]}. ${n === 2 ? "Two" : "Three"} days ago it was ___.`;
      return { prompt: `<div class="q-text">想一想，是星期幾？</div><div class="sentence" style="${fontKid}">${en.replace("___", BLANK)}</div>${sayBtn(en.replace("___", "what day"))}${revealZh(`今天是${d[1]}，${n} 天${later ? "後" : "前"}是${ans[1]}`)}`, options: dayOpts(ans), answer: ans[0], answerText: `${ans[0]}（${ans[1]}）`, speak: en.replace("___", ans[0]) };
    },
    numwords() {
      const n = rand(2, 9) * 10 + rand(1, 9), flip = (n % 10) * 10 + Math.floor(n / 10), set = new Set([n]);
      for (const v of shuffle([flip, n + 10, n - 10, n + 1, n - 1])) if (set.size < 4 && v > 20 && v < 100) set.add(v);
      while (set.size < 4) set.add(rand(21, 99));
      const opts = shuffle([...set]);
      if (Math.random() < 0.5) return { prompt: `<div class="q-text">這個英文是數字幾？</div>${enText(bigNum(n), "sentence")}${sayBtn(bigNum(n))}`, options: opts.map((v) => ({ label: v, value: v })), answer: n, answerText: `${bigNum(n)} 是 ${n}`, speak: bigNum(n), autoSpeak: true };
      return { prompt: `<div class="q-text">這個數字的英文怎麼說？</div><div class="bignum">${n}</div>`, options: opts.map((v) => ({ label: bigNum(v), value: v, speak: bigNum(v), cls: "sent" })), answer: n, answerText: `${n} 是 ${bigNum(n)}`, speak: bigNum(n), cols: 1 };
    },
    shapeeng() {
      let [s1, s2] = shuffle(EN_SHAPES); if (SHAPE_KIN[s1] === s2) [s1, s2] = [s2, s1]; const [c, c2, c3] = shuffle(EN_COLORS), items = Array.from({ length: 9 }, () => [pick([c, c, c2, c3]), pick([s1, s1, s2])]);
      const not = Math.random() < 0.5, ans = items.filter(([cc, ss]) => (not ? ss === s1 && cc !== c : cc === c)).length;
      const q = not ? `How many ${s1}s are not ${c[0]}?` : `How many shapes are ${c[0]}?`, zh = not ? `有幾個${SHAPES[s1].zh}不是${c[1]}？` : `有幾個形狀是${c[1]}？`;
      return { prompt: `<div class="q-text">讀清楚，再數一數</div>${enText(q, "sentence")}${sayBtn(q)}<div class="shape-scene">${items.map(([cc, ss]) => cShape(ss, cc)).join("")}</div>${revealZh(zh)}`, options: numOpts(ans, 0, 9), answer: ans, answerText: `${ans} 個（${zh}）`, speak: NUMW[ans] };
    },
    sentences() {
      const [en, zh] = deal("order", ORDER), w = en.slice(0, -1).split(" "), low = [w[0] === "I" ? "I" : w[0].toLowerCase(), ...w.slice(1)], n = low.length;
      const wrong = [[...low.slice(1), low[0]], [...low.slice(0, n - 2), low[n - 1], low[n - 2]]].map(capFirst);
      let mix; do { mix = shuffle(low); } while (mix.join() === low.join());
      return { prompt: `<div class="q-text">哪一句的順序是對的？</div><div class="chips" aria-hidden="true">${mix.map((x) => `<span>${x}</span>`).join("")}</div><div class="situ">${esc(zh)}</div>`, options: shuffle([en, ...wrong]).map((x) => ({ label: esc(x), value: x, speak: x, cls: "sent" })), answer: en, answerText: en, speak: en, cols: 1 };
    },
    opposites() {
      const pairs = shuffle(OPP.filter((_, i) => i % 2 === 0)), real = pairs.slice(0, 3).map((x) => [x[0], x[3]]), odd = [pairs[3][0], pairs[4][3]];
      return { prompt: `<div class="q-text">找出搗蛋鬼：哪一組<b>不是</b>相反詞？</div><div class="scene-emoji" aria-hidden="true">🕵️‍♀️</div>`, options: shuffle([odd, ...real]).map((x) => ({ label: `${x[0]} – ${x[1]}`, value: x.join("-"), speak: x.join(", "), cls: "sent" })), answer: odd.join("-"), answerText: `${odd[0]} 的相反是 ${pairs[3][3]}，不是 ${odd[1]}`, speak: `${odd[0]}, ${pairs[3][3]}` };
    },
    position() {
      const obj = pick(["box", "table"]), [p1, p2] = shuffle(obj === "box" ? pick([["in", "next to"], ["on", "next to"]]) : pick([["on", "under"], ["on", "next to"], ["under", "next to"]])), [a, b, c] = shuffle(POS_ANIMALS), svg = `<div class="pic wide">${posSvg(a, obj, p1, [b, p2])}</div>`;
      if (Math.random() < 0.5) {
        const q = `Where is the ${a[0]}?`, say = (x) => `It is ${x} the ${obj}.`;
        return { prompt: `<div class="q-text">看圖回答問題</div>${svg}${enText(q, "sentence")}${sayBtn(q)}${revealZh(`${a[1]}在${POS_OBJ[obj].zh}${POS_ZH[p1]}`)}`, options: shuffle([p1, p2, pick(["in", "on", "under", "next to"].filter((x) => x !== p1 && x !== p2))]).map((x) => ({ label: say(x), value: x, speak: say(x), cls: "sent" })), answer: p1, answerText: say(p1), speak: say(p1), cols: 1 };
      }
      const q = `Who is ${p1} the ${obj}?`;
      return { prompt: `<div class="q-text">看圖回答問題</div>${svg}${enText(q, "sentence")}${sayBtn(q)}${revealZh(`誰在${POS_OBJ[obj].zh}${POS_ZH[p1]}？`)}`, options: shuffle([a, b, c]).map((x) => ({ label: `The ${x[0]}.`, value: x[0], speak: `The ${x[0]}.`, cls: "sent" })), answer: a[0], answerText: `The ${a[0]}.（${a[1]}）`, speak: `The ${a[0]}.`, cols: 1 };
    },
    rhyme() {
      const g = pick(RHYME_BIG), same = RHYME.filter((x) => x[3] === g), odd = deal("rhyme4", RHYME.filter((x) => !RHYME_BIG.includes(x[3])));
      return { prompt: `<div class="q-text">找出搗蛋鬼：哪一個字<b>沒有</b>押韻？</div><div class="scene-emoji" aria-hidden="true">🕵️‍♀️</div>${revealZh(`${same.map((x) => x[0]).join("、")} 押韻`)}`, options: shuffle([odd, ...same]).map((x) => ({ label: txt(x[0]), value: x[0], speak: x[0], cls: "word" })), answer: odd[0], answerText: `${odd[0]}（${odd[1]}）沒有押韻`, speak: odd[0] };
    },
  };
  const LV4_TEXT = { zhuyin: "兩個字的注音", hanzi: "長得很像的字", liang: "找出說錯的", xfan: "意思差不多的詞", juzi: "讀短文回答", safe: "遇到這種事怎麼辦", health: "照顧心情、交朋友", fest: "節日的故事", count: "缺數偵探、倒著數", add10: "三個數，找出缺的數", add20: "兩位數，找出缺的數", compare: "兩邊都是算式", shapes: "好幾個圖形合起來算", clock: "幾分鐘後、幾分鐘前", money: "買兩樣找錢、買好幾個",
    pattern: "祕密數字規律", lineup: "不看圖，想一想", candy: "分不完剩幾顆、乘法", bonds: "超過 10 個一、湊成 100", ruler: "兩枝鉛筆比一比、加起來", chart: "1 個圖代表 5 個", storymath: "三步驟、找出沒用的數字",
    letters: "缺了兩個字母", spell: "沒有圖，多 4 個字母", memory: "找出 10 對", wardrobe: "兩件衣服、兩種顏色", days: "兩天後、三天前", numwords: "二十一到九十九", shapeeng: "not 和全部一起數", sentences: "排出正確的順序",
    opposites: "找出不是相反詞的", position: "兩隻動物，回答問題", rhyme: "找出沒押韻的", words: "打亂的字母", listen: "聽兩個字，記順序", battle: "打敗愛睡小火龍（大師題）", times: "缺了哪個數、除法", bignum: "大約多少、數字卡排大小", muldiv: "先乘除、後加減", units: "加起來、比一比", area: "缺了哪一邊、兩塊合起來", past: "問句和否定句", grammar: "比較級：bigger、biggest", detective: "看上下文猜字義", craft: "意思一樣的句子", vocab: "句子裡的難字", decimal: "換分數、單位、應用題", factor: "質數、公倍數、公因數", elapsed: "旅行應用題", dialog: "有趣的慣用語", tense: "被動句、who 和 that", bus: "原本有幾位", cups: "幾瓶倒滿幾杯", seat: "從右邊數過來", snack: "分一樣多", cando: "讀謎語猜動物", fun: "讀短文回答", bigger: "讀句子比一比", hide: "10 個一包藏起來", pyramid: "找下面的數字", clips: "接起來多長", later: "1 小時以前、半點再走", house: "讀短文回答", senses: "讀謎語猜東西", town: "看地圖找地方", tally: "多幾個、一共幾個", guess: "兩個線索", parity: "單雙數排隊", solid: "幾個面、蓋章印形狀", family: "有幾個兄弟姐妹", clap: "少了哪一段", combo: "放進句子裡", hunt: "多幾個", skip: "4 個、6 個一數", fruit: "三排密碼", life: "公分、公尺、公斤", whq: "看回答，猜問題", season: "節日在幾月", write: "名字、星期也要大寫", robot: "× 2、× 3 的箭頭", shadow: "兩個影子", cards: "排出最大的兩位數", equal: "一邊是減法", zoo: "誰比較大、比較快", spellit: "ee、oo、ai、oa", aan: "There is 和 There are", dice: "三顆骰子加起來", eqpic: "讀故事選算式", mosaic: "兩張疊在一起", steps: "把三件事排好", abc: "哪一排才對", myday: "get、go、take 選一選", heshe: "can 和 can't", seesaw: "聽線索，誰最重", sorting: "兩個線索都要對", hop: "每次跳 2、5、10", board: "上下左右差多少", sight: "am、is、are", mood: "這是什麼感覺", cafe: "多少錢", tens: "十幾減幾", twins: "差一點的雙胞胎", room: "走兩步遇到誰", cal: "下個星期、第幾個星期幾", phonics: "sh、ch、th、wh", simon: "I see with my eyes", seeit: "東西的謎語", solve: "兩邊都有 x、年齡應用題", coord: "負的座標、照鏡子、正中間", novel: "猜出沒寫的事", prep: "despite、instead of", ratio: "地圖、差多少、三個人分", minus: "減負數、負數乘法", chain: "把四句話排好", verbs: "stop to 和 stop ing", circle: "半圓、滾輪子、倒推直徑", chance: "骰子、襪子、排隊拍照", cloze: "最難的故事填空", modify: "比較級進階", order: "倒推、巧算、找算式", speed: "相遇、追上、平均速度", science: "太空和發明", asking: "有禮貌的長問句", volume: "找高度、表面、水有幾公升", percent: "找原價、答對率、折價券", phrase: "哪一句俗語最適合", mystery: "一個字、兩個意思", logic: "種樹、搭配、握手", angle: "等腰三角形、面積", daily: "食譜、信和通知", bee: "抓出拼錯的字", fraction: "比大小、分數加減", action: "現在、每天、can 怎麼選", reading: "故事偵探：猜猜為什麼" };
  for (const [id, u] of Object.entries(UNITS)) {
    if (u.review) { u.lv = u.lv.slice(0, 1); continue; }
    const kind = u.group || id, old = u.gen;
    u.lv.push(LV4_TEXT[kind]);
    if (GEN4[kind]) u.gen = (l) => (l === 4 ? GEN4[kind](u.cat) : old(l));
  }
  const maxLv = (id) => UNITS[id].lv.length;
  const lvBest = (id, n) => ((data.units[id] && data.units[id].lv && data.units[id].lv[n]) || {}).best || 0;
  const lvPerfect = (id, n) => !!((data.units[id] && data.units[id].lv && data.units[id].lv[n]) || {}).perfect;
  // Two stars open the next level; getting everything right opens the one after it too.
  const lvOpen = (id, n) => n === 1 || data.unlockAll || lvBest(id, n - 1) >= 2 || lvBest(id, n) > 0 || (n > 2 && lvPerfect(id, n - 2));
  const topOpen = (id) => { let t = 1; for (let n = 2; n <= maxLv(id); n++) if (lvOpen(id, n)) t = n; return t; };

  // ---------- celebration ----------
  const PRAISE = ["答對了！", "好棒！", "太厲害了！", "你真聰明！", "Great!", "Good job!", "讚喔！", "Super!"];
  function celebrate(text, big = false) {
    celebrateEl.innerHTML = "";
    celebrateEl.hidden = false;
    celebrateEl.appendChild(h(`<div class="praise ${big ? "big" : ""}">${esc(text || pick(PRAISE))}</div>`));
    const bits = big ? ["🔥", "⭐", "🌟", "💥", "👑", "✨"] : theme().bits;
    for (let i = 0; i < (big ? 24 : 14); i++) {
      const b = document.createElement("span");
      b.className = "bit"; b.textContent = pick(bits);
      const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * (big ? 260 : 180);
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

  function render(html) {
    stopTimer();
    stopSpeech(); document.querySelector(".modal-back.voice")?.remove();
    clearTimeout(celebrate.t); celebrateEl.hidden = true; celebrateEl.innerHTML = "";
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

  const OWL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><ellipse cx="100" cy="118" rx="70" ry="74" fill="#b07a4f"/><ellipse cx="100" cy="135" rx="44" ry="50" fill="#f3d9b1"/><circle cx="72" cy="95" r="27" fill="#fff"/><circle cx="128" cy="95" r="27" fill="#fff"/><circle cx="76" cy="98" r="12" fill="#2b3a55"/><circle cx="124" cy="98" r="12" fill="#2b3a55"/><path d="M92 118 L108 118 L100 132Z" fill="#ff922b"/></svg>`;
  const mascotHtml = (cls = "mascot") => `<img class="${cls}" src="assets/mascot.webp" alt="小貓頭鷹老師" onerror="this.onerror=null;this.src='data:image/svg+xml,${encodeURIComponent(OWL_SVG)}'">`;

  // The chosen princess is the hero of every game.
  const heroOf = () => PRINCESSES.find((p) => p.key === data.hero && data.stars >= p.stars) || null;
  const heroName = () => (heroOf() || { name: "小貓頭鷹" }).name;
  const heroImg = (size = "") => { const p = heroOf(); return p ? princessImg(p, size) : mascotHtml(`wpic ${size}`); };
  const castleImg = (size = "castle-img") => picImg("castle", "🏰", "城堡", size);
  const CHEER = ["加油！你可以的！", "慢慢看，想一想 🤔", "我們一起去城堡！", "你最棒了！", "Let's go! 💪"];

  function princessProgress() {
    const next = PRINCESSES.find((p) => data.stars < p.stars);
    if (!next) return `<div class="panel goal"><div class="goal-text">👑 ${PRINCESSES.length} 位公主和偶像全部都來了！你好厲害！</div></div>`;
    const prev = PRINCESSES[PRINCESSES.indexOf(next) - 1];
    const from = prev ? prev.stars : 0, pct = Math.round(((data.stars - from) / (next.stars - from)) * 100);
    return `<button class="btn panel goal" data-go="collection">
      <div class="goal-pic silhouette">${princessImg(next, "small")}</div>
      <div class="goal-body">
        <div class="goal-text">再 <b>${next.stars - data.stars}</b> 顆 ⭐ 就能見到下一位${next.magic ? "魔法少女" : next.key.startsWith("idol") ? "偶像" : "公主"}！</div>
        <div class="progress"><i style="width:${pct}%"></i></div>
      </div></button>`;
  }

  // Newest friends first; only the next few to win are shown, or the page gets endless
  const NEXT_FRIENDS = 6;
  function friendCards(pickText, mineText) {
    const got = PRINCESSES.filter((p) => data.stars >= p.stars), locked = PRINCESSES.filter((p) => data.stars < p.stars), me = heroOf();
    const list = data.stars ? [...got].reverse() : got, more = locked.length - NEXT_FRIENDS;
    if (got.includes(me)) { list.splice(list.indexOf(me), 1); list.unshift(me); }
    const card = (p, ok) => `<div class="card princess ${ok ? "" : "locked"}" data-friend="${p.key}">
        <div class="card-pic ${ok ? "" : "silhouette"}">${princessImg(p, "small")}</div>
        <div class="card-name">${ok ? p.name : `⭐ ${p.stars}`}</div>
        ${ok ? `<button class="btn small buddy-pick" data-hero="${p.key}" aria-pressed="${p === me}">${p === me ? mineText : pickText}</button>` : ""}</div>`;
    return `<div class="cards princesses">${list.map((p) => card(p, true)).join("")}</div>
      ${locked.length ? `<h3 class="next-title">🔒 接下來會認識誰？</h3><div class="cards princesses">${locked.slice(0, NEXT_FRIENDS).map((p) => card(p, false)).join("")}</div>` : ""}
      ${more > 0 ? `<p class="sec-hint more-friends">後面還有 ${more} 位新朋友，收集星星慢慢認識她們！</p>` : ""}`;
  }
  function showHeroPick(first) {
    render(`${first ? `<div class="topbar"><div class="title"></div><div class="star-badge">⭐ <span id="starCount">${data.stars}</span></div></div>` : topbar("👑 選主角", "home")}
      <div class="panel hero-pick">
        <h1 class="pick-title">👑 你想當哪一位公主？</h1>
        <p class="sec-hint">選一位公主當主角，一起去冒險學習！收集星星，還會有更多公主和偶像加入。</p>
        ${artPicker()}
        ${friendCards("我要當她", "✔ 我是她")}
      </div>`);
  }

  // ---------- daily quests ----------
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function daily() {
    const today = dayKey();
    if (!data.daily || data.daily.day !== today) data.daily = { day: today, rounds: 0, correct: 0, eng: 0, claimed: false };
    if (!data.days) data.days = { last: null, streak: 0, total: 0 };
    return data.daily;
  }
  const QUESTS = [
    { icon: "🎮", text: "玩完 3 輪", goal: 3, val: (d) => d.rounds },
    { icon: "✅", text: "答對 20 題", goal: 20, val: (d) => d.correct },
    { icon: "🔤", text: "玩 1 輪英文遊戲", goal: 1, val: (d) => d.eng },
  ];
  const questsDone = (d = daily()) => QUESTS.every((q) => q.val(d) >= q.goal);
  function recordDaily(correct, isEng) {
    const d = daily(), today = d.day;
    d.rounds++; d.correct += correct; if (isEng) d.eng++;
    if (data.days.last !== today) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      data.days.streak = data.days.last === dayKey(y) ? data.days.streak + 1 : 1;
      data.days.last = today; data.days.total = (data.days.total || 0) + 1;
    }
  }
  function dailyPanel() {
    const d = daily(), all = questsDone(d), streak = data.days.last === d.day || data.days.last === dayKey(new Date(Date.now() - 864e5)) ? data.days.streak : 0;
    const rows = QUESTS.map((q) => {
      const v = Math.min(q.val(d), q.goal), ok = v >= q.goal;
      return `<div class="quest ${ok ? "done" : ""}"><span class="qi">${ok ? "✅" : q.icon}</span><span class="qt">${q.text}</span><span class="qn">${v}/${q.goal}</span><div class="progress"><i style="width:${(v / q.goal) * 100}%"></i></div></div>`;
    }).join("");
    const foot = d.claimed ? `<div class="quest-foot">🎉 今天的任務都完成了，明天再來喔！</div>`
      : all ? `<button class="btn primary daily-claim" id="dailyClaim">${picImg("dailygift", "🎁", "每日禮物", "gift-img")} 領取每日禮物（+3 ⭐ 和貼紙）</button>` : "";
    return `<div class="panel daily">
      <div class="daily-head"><h2 class="sec-title">🌞 今天的任務</h2>${streak ? `<span class="day-streak">🔥 連續 ${streak} 天</span>` : ""}</div>
      ${rows}${foot}</div>`;
  }
  function claimDaily() {
    const d = daily();
    if (d.claimed || !questsDone(d)) return;
    d.claimed = true; data.stars += 3;
    const { s } = awardSticker();
    save(); sfx.sparkle(); sfx.fanfare();
    showHome();
    celebrate(`🎁 +3 ⭐ 和 ${s.item[0]} 貼紙！`, true);
    sayZh("好棒！今天的任務都完成了！");
  }

  function showHome() {
    areaTab = "easy"; areaScroll = 0; bookTab = "friends";
    if (!data.hero) return showHeroPick(true);
    const got = princessesFor(data.stars).length, stickers = Object.keys(data.stickers).length;
    render(`
      <div class="topbar"><div class="title"></div><div class="star-badge" aria-label="星星數">⭐ <span id="starCount">${data.stars}</span></div></div>
      <div class="hero">
        <div class="hero-main">${heroImg("mascot")}<button class="btn small change-hero" data-go="hero">👑 換主角</button></div>
        <div><h1>${heroName()}的<br>魔法學習冒險</h1><p>答對題目，幫${heroName()}走到城堡！</p></div>
      </div>
      ${princessProgress()}
      ${dailyPanel()}
      <div class="areas">
        <button class="btn area-btn math" data-go="area:math"><span class="big">🔢</span>數學<small>數數・加減・錢幣・時鐘</small></button>
        <button class="btn area-btn eng" data-go="area:eng"><span class="big">🔤</span>英文<small>字母・單字・拼字・翻牌</small></button>
        <button class="btn area-btn chinese" data-go="area:zh"><span class="big">📖</span>國語<small>注音・認字・詞語・句子</small></button>
        <button class="btn area-btn life" data-go="area:life"><span class="big">🌏</span>生活<small>安全・健康・節日</small></button>
      </div>
      <button class="btn pick-btn" data-go="surprise">🎲 幫我選遊戲<small>不知道玩什麼？按一下就出發！</small></button>
      <button class="btn battle-btn" data-go="play:battle">${picImg("monster-1", "☁️", "搗蛋小怪獸", "mon-mini")}<span class="bb-text">⚔️ 魔法對決<small>變身魔法少女，打敗搗蛋小怪獸！</small></span></button>
      ${(data.review || []).length >= 3 ? `<button class="btn review-btn" data-go="lv:review:1">🔁 錯題複習<small>有 ${data.review.length} 題答錯過，再練一次！</small></button>` : ""}
      <button class="btn collect-btn" data-go="collection">📒 收藏冊・背景 <small>👑 ${got}/${PRINCESSES.length}　🐾 ${stickers}/${STICKERS.length}</small></button>
      <div class="home-tools">
        <button class="btn small toggle" id="tTimer" aria-pressed="${data.timer}">⏱️ 計時挑戰：${data.timer ? "開" : "關"}</button>
        <button class="btn small toggle" id="tSound" aria-pressed="${data.sound}">🔔 音效：${data.sound ? "開" : "關"}</button>
        <button class="btn small toggle" id="tMusic" aria-pressed="${data.music}">🎵 音樂：${data.music ? "開" : "關"}</button>
        <button class="btn small toggle" id="tRead" aria-pressed="${readOn()}">🗣️ 唸題目：${readOn() ? "開" : "關"}</button>
      </div>
      <button class="btn small parent-link" data-go="parent">👪 家長小角落</button>
    `);
    document.getElementById("tTimer").onclick = () => { data.timer = !data.timer; save(); showHome(); };
    document.getElementById("tSound").onclick = () => { data.sound = !data.sound; save(); sfx.tap(); showHome(); };
    document.getElementById("tMusic").onclick = () => { data.music = !data.music; save(); syncMusic(); showHome(); };
    document.getElementById("tRead").onclick = () => { data.readAloud = !readOn(); save(); showHome(); if (readOn()) sayZh("我會把題目唸給你聽喔！"); else stopSpeech(); };
    const dc = document.getElementById("dailyClaim");
    if (dc) dc.onclick = claimDaily;
  }

  function unitCard(id) {
    const u = UNITS[id];
    const marks = UNITS[id].lv.map((_, i) => i + 1).map((n) => (lvBest(id, n) ? `⭐${lvBest(id, n)}` : lvOpen(id, n) ? "○" : "🔒")).join(" ");
    return `<button class="btn game-btn ${u.isNew ? "is-new" : ""}" data-go="play:${id}" data-unit="${id}">
      <span class="gicon">${u.icon}</span><span class="gname">${u.name.replace(/^.*・/, "")}</span>
      <span class="gstars">${marks}</span></button>`;
  }

  const unitsOf = (area, ok) => Object.keys(UNITS).filter((k) => UNITS[k].area === area && ok(UNITS[k])).map(unitCard).join("");
  // Suggestions: two games not played yet and one still missing stars; same picks all day until played
  const dayMix = (id) => { let n = 7; for (const c of dayKey() + id) n = (n * 31 + c.charCodeAt(0)) % 100003; return n; };
  const starSum = (id) => UNITS[id].lv.reduce((t, _, i) => t + lvBest(id, i + 1), 0);
  function suggest(area) {
    const ids = Object.keys(UNITS).filter((k) => UNITS[k].area === area && !UNITS[k].adv && !UNITS[k].group).sort((a, b) => dayMix(a) - dayMix(b));
    const easy = ids.filter((k) => UNITS[k].easy), rest = ids.filter((k) => !UNITS[k].easy), all = [...easy, ...rest];
    const fresh = all.filter((k) => !starSum(k)), going = all.filter((k) => starSum(k) && starSum(k) < UNITS[k].lv.length * 3), list = [...fresh.slice(0, going.length ? 2 : 3), ...going.slice(0, 1)];
    for (const k of [...going, ...all]) if (list.length < 3 && !list.includes(k)) list.push(k);
    return list;
  }
  const suggestHtml = (area) => `<div class="panel suggest"><h2 class="sec-title">🎯 今天玩這個</h2><div class="suggest-row">${suggest(area).map((k) => `<button class="btn suggest-btn" data-go="play:${k}"><span class="gicon">${UNITS[k].icon}</span><span>${UNITS[k].name}</span></button>`).join("")}</div></div>`;
  let areaTab = "easy", areaScroll = 0;
  const AREA_TABS = [["easy", "🌈 簡單"], ["base", "🌱 基礎"], ["adv", "🎓 挑戰"]], AREA_HINT = { easy: "大班～小二，看圖就會玩", base: "基本功，一關一關練", adv: "比較難，想挑戰再來" };
  const AREA_TITLE = { math: "🔢 數學", eng: "🔤 英文", zh: "📖 國語", life: "🌏 生活" };
  function showArea(area) {
    if (area === "zh" || area === "life") {
      render(`${topbar(AREA_TITLE[area], "home")}<p class="sec-hint tab-hint">${AREA_HINT.easy}</p><div class="games ${area === "zh" ? "chinese" : area}" data-area-page>${unitsOf(area, () => true)}</div>`);
      if (areaScroll) { window.scrollTo(0, areaScroll); areaScroll = 0; }
      return;
    }
    const cats = area === "eng" ? [["words", "🖼️", "看圖選字"], ["listen", "👂", "聽音選圖"]].map(([k, e, t]) => `<button class="btn game-btn" data-go="cats:${k}"><span class="gicon">${e}</span><span class="gname">${t}</span><span class="gstars">動物・食物・學校等 11 類</span></button>`).join("") : "";
    const inTab = (u) => !u.group && (areaTab === "easy" ? u.easy : areaTab === "adv" ? u.adv : !u.easy && !u.adv);
    render(`${topbar(AREA_TITLE[area], "home")}${suggestHtml(area)}${tabsHtml(`area:${area}`, AREA_TABS, areaTab)}
      <p class="sec-hint tab-hint">${AREA_HINT[areaTab]}</p>
      <div class="games ${area} ${areaTab === "adv" ? "adv" : ""}" data-area-page>${areaTab === "base" ? cats : ""}${unitsOf(area, inTab)}</div>`);
    if (areaScroll) { window.scrollTo(0, areaScroll); areaScroll = 0; }
  }

  function showCats(group) {
    const title = group === "words" ? "🖼️ 看圖選字" : "👂 聽音選圖";
    render(`${topbar(title, "area:eng")}
      <div class="games eng">${Object.keys(WORDS).map((c) => unitCard(`${group}-${c}`)).join("")}</div>`);
  }

  function showLevels(id) {
    const u = UNITS[id], back = u.group ? `cats:${u.group}` : u.area === "special" ? "home" : `area:${u.area}`;
    const btns = u.lv.map((_, i) => i + 1).map((n) => {
      const open = lvOpen(id, n), best = lvBest(id, n);
      return `<button class="btn level-btn lv${n}" ${open ? `data-go="lv:${id}:${n}"` : "disabled"} data-level="${n}">
        ${u.battle ? monImg(n, "lv-mon") : ""}<span class="lv-tag">${LV_TAG[n]}</span>
        <span class="lv-desc">${u.lv[n - 1]}${n === 4 ? "<br>🎁 拿 2 顆星以上，再多送 2 顆！" : ""}</span>
        <span class="lv-stars">${open ? (best ? "⭐".repeat(best) + "☆".repeat(3 - best) : "☆☆☆") : "🔒 上一關拿到 2 顆星就打開"}</span>
      </button>`;
    }).join("");
    render(`${topbar(`${u.icon} ${u.name}`, back)}<div class="levels">${btns}</div>`);
  }

  const tabsHtml = (base, tabs, now) => `<div class="tabs" role="group" aria-label="分頁">${tabs.map(([k, t]) => `<button class="btn tab" data-go="${base}:${k}" data-tab="${k}" aria-pressed="${k === now}">${t}</button>`).join("")}</div>`;
  let bookTab = "friends";
  function showCollection() {
    const themes = THEMES.map((t) => {
      const got = data.stars >= t.stars, mine = theme() === t;
      return `<button class="btn theme-pick ${got ? "" : "locked"}" ${got ? `data-theme-pick="${t.key}"` : "disabled"} aria-pressed="${mine}">
        <span class="theme-thumb" style="background-image:url('${t.img}')"></span>
        <span>${mine ? "✔ " : ""}${t.name}</span>${got ? "" : `<small>🔒 ⭐ ${t.stars}</small>`}</button>`;
    }).join("");
    const stickers = STICKERS.map((s) => {
      const n = data.stickers[s.key] || 0;
      return `<div class="card sticker ${n ? "" : "locked"}" ${n ? `data-say="${s.item[0]}" role="button" tabindex="0"` : ""}>
        <div class="card-pic ${n ? "" : "silhouette"}">${wordPic(s.cat, s.item, true)}</div>
        <div class="card-name">${n ? `${s.item[0]}${n > 1 ? ` ×${n}` : ""}` : "？"}</div></div>`;
    }).join("");
    const page = bookTab === "stickers" ? `<div class="panel">
        <h2 class="sec-title">🐾 單字貼紙 <small>${Object.keys(data.stickers).length}/${STICKERS.length}</small></h2>
        <p class="sec-hint">每玩完一輪打開寶箱得到一張貼紙，全部答對再多一張！點貼紙可以聽英文。</p>
        <div class="cards">${stickers}</div>
      </div>` : bookTab === "style" ? `<div class="panel">
        <h2 class="sec-title">🎨 背景主題</h2>
        <p class="sec-hint">星星越多，可以換的背景越多！</p>
        <div class="themes">${themes}</div>
      </div>
      <div class="panel">
        <h2 class="sec-title">🖌️ 公主畫風</h2>
        <p class="sec-hint">喜歡哪一種畫法？點一下就會換畫風（比較新的公主只有 3D 畫風）。</p>
        ${artPicker()}
      </div>` : `<div class="panel">
        <h2 class="sec-title">👑 公主、魔法少女和偶像 <small>${princessesFor(data.stars).length}/${PRINCESSES.length}</small></h2>
        <p class="sec-hint">收集星星，就會有新的公主和偶像加入！點「當主角」換一位去冒險。</p>
        ${friendCards("當主角", "✔ 主角")}
      </div>`;
    render(`${topbar("📒 我的收藏冊", "home")}${tabsHtml("collection", [["friends", "👑 朋友"], ["stickers", "🐾 貼紙"], ["style", "🎨 背景"]], bookTab)}${page}`);
  }

  // ---------- game ----------
  let game = null;

  const MONSTERS = [null, { k: "monster-1", e: "☁️", zh: "調皮雲朵怪" }, { k: "monster-2", e: "🟣", zh: "搗蛋果凍怪" }, { k: "monster-3", e: "👻", zh: "迷糊影子怪" }, { k: "monster-4", e: "🐲", zh: "愛睡小火龍" }];
  const monImg = (lv, cls = "mon-img") => picImg(MONSTERS[lv].k, MONSTERS[lv].e, MONSTERS[lv].zh, cls);
  const battleHtml = (g) => `<div class="battle" aria-hidden="true">
      <div class="b-hero">${heroImg("b-hero-img")}</div>
      <div class="b-beam" id="beam"></div>
      <div class="b-mon" id="mon">${monImg(g.lv)}<div class="hp"><i style="width:${((g.n - g.correct) / g.n) * 100}%"></i></div></div>
    </div>`;
  function battleHit(g, ok) {
    const mon = document.getElementById("mon"), beam = document.getElementById("beam");
    if (!mon) return;
    if (ok) {
      beam.classList.remove("fire"); void beam.offsetWidth; beam.classList.add("fire");
      mon.classList.remove("hit", "dodge"); void mon.offsetWidth; mon.classList.add("hit");
      mon.querySelector(".hp i").style.width = `${((g.n - g.correct) / g.n) * 100}%`;
      sfx.sparkle();
    } else { mon.classList.remove("hit", "dodge"); void mon.offsetWidth; mon.classList.add("dodge"); }
  }
  const pathHtml = (done, total) => {
    const pct = (done / total) * 100;
    return `<div class="path" aria-hidden="true">
      <div class="path-line"><i style="width:${pct}%"></i></div>
      <div class="walker" style="left:calc(${pct}% * .86)">${heroImg("walker-img")}</div>
      <div class="path-goal">${castleImg()}</div></div>`;
  };
  const gameTop = (g, count) => `<div class="topbar">
      <button class="btn" data-go="${g.back}" aria-label="離開">⬅️</button>
      <div class="title"><span class="tname"><span class="ticon">${g.u.icon} </span>${g.u.name.replace(/^.*・/, "")}</span>${g.u.review ? "" : `<small class="lv-chip lv${g.lv}">第 ${g.lv} 關</small>`}</div>
      ${g.streak >= 2 ? `<div class="streak" aria-label="連對">🔥 ${g.streak}</div>` : ""}
      ${data.timer && !g.mem ? `<div class="timer" id="timer">⏱️ 0:00</div>` : ""}
      <div class="qcount">${count}</div>
    </div>`;
  const BATTLE_CHEER = ["加油！發射魔法！✨", "慢慢看，想一想 🤔", "一起打敗小怪獸！", "你最棒了！", "Magic power! 💖"];
  const heroRow = () => `<div class="buddy-row"><div class="buddy" id="buddy">${heroImg("buddy-img")}</div><div class="feedback idle" id="fb">${pick(game && game.u.battle ? BATTLE_CHEER : CHEER)}</div><button class="btn read-q" data-read aria-label="唸題目">🗣️</button></div>`;

  function startGame(id, lv) {
    const u = UNITS[id];
    if (u.review && !(data.review || []).length) return showHome();
    if (!lvOpen(id, lv)) return showLevels(id);
    game = { id, u, lv, n: u.review ? Math.min(ROUND, (data.review || []).length) : ROUND, i: 0, correct: 0, streak: 0, maxStreak: 0, back: u.review ? "home" : `play:${id}`, seen: new Set() };
    const g = game;
    render(`${topbar(`${u.icon} ${u.name}`, g.back)}
      <div class="panel intro">
        <div class="intro-pics">${heroImg("intro-img")}<span class="intro-arrow">➜</span>${castleImg("intro-castle")}</div>
        <div class="intro-story">${u.story(heroName())}</div>
        <button class="btn small read-q" data-read aria-label="唸給我聽">🗣️ 唸給我聽</button>
        <div class="intro-lv">${u.review ? `📒 錯題本裡有 ${data.review.length} 題` : `${LV_TAG[lv]}：${u.lv[lv - 1]}`}</div>
        <button class="btn primary go-btn" id="goBtn">出發！✨</button>
      </div>`);
    document.getElementById("goBtn").onclick = () => { if (game !== g) return; g.start = Date.now(); sfx.tap(); if (u.memory) startMemory(g); else nextQuestion(); };
    setTimeout(() => { if (game === g && document.querySelector(".intro")) sayZh(u.story(heroName())); }, 300);
  }

  function nextQuestion() {
    const g = game;
    if (g.i >= g.n) return finishGame();
    let q, tries = 0;
    do { q = g.u.gen(g.lv); tries++; } while (g.seen.has(String(q.answer) + q.prompt.length) && tries < 10);
    g.seen.add(String(q.answer) + q.prompt.length);
    g.q = q; g.answered = false; g.pos = 0; g.mistakes = 0;

    const colsCls = q.cols === 3 ? "three" : q.cols === 1 ? "one" : q.options.length === 4 ? "four" : "";
    const body = q.type === "spell"
      ? `<div class="spell-box" id="spell" data-word="${q.word}">
          <div class="slots">${q.word.split("").map(() => `<span class="slot"></span>`).join("")}</div>
          <div class="tiles" id="tiles">${q.tiles.map((c, k) => `<button class="btn tile" data-ch="${c}" data-k="${k}">${c}</button>`).join("")}</div></div>`
      : `<div class="options ${colsCls}" id="opts">
          ${q.options.map((o, k) => `<button class="btn opt ${o.cls || ""}" data-k="${k}" ${o.value === q.answer ? 'data-correct="1"' : ""} ${o.aria ? `aria-label="${esc(o.aria)}"` : ""}>${o.label}</button>`).join("")}
        </div>`;
    render(`${gameTop(g, `${g.i + 1} / ${g.n}`)}
      ${g.u.battle ? battleHtml(g) : pathHtml(g.i, g.n)}
      <div class="panel question">${q.prompt}</div>
      ${body}
      ${heroRow()}
      <div class="next-row" id="nextRow"></div>`);
    if (data.timer) {
      const t = document.getElementById("timer");
      timerHandle = setInterval(() => { t.textContent = `⏱️ ${fmtTime(Date.now() - g.start)}`; }, 500);
      t.textContent = `⏱️ ${fmtTime(Date.now() - g.start)}`;
    }
    setTimeout(() => { if (game === g && g.q === q) sayZh(questionText(), () => { if (q.autoSpeak && game === g && g.q === q && !g.answered) speak(q.speak); }); }, 250);
    if (q.type === "spell") document.getElementById("tiles").addEventListener("click", onTile);
    else document.getElementById("opts").addEventListener("click", onAnswer);
  }

  /** Shared outcome of one question: stats, feedback, hero reaction, next step. */
  // Questions answered wrong are kept (newest first, up to 30) for the review game; a right answer there removes them.
  const REVIEW_MAX = 30;
  function addReview(g) {
    const q = g.q;
    if (!q || q.type === "spell" || g.u.review) return;
    const key = `${g.id}|${q.answer}|${q.prompt}`;
    data.review = (data.review || []).filter((r) => r.key !== key);
    data.review.unshift({ key, q: { prompt: q.prompt, options: q.options, answer: q.answer, answerText: q.answerText, speak: q.speak, autoSpeak: q.autoSpeak, cols: q.cols } });
    data.review.length = Math.min(data.review.length, REVIEW_MAX);
  }
  function reviewQ() {
    const g = game, used = (g.usedReview = g.usedReview || new Set());
    const pool = data.review.filter((r) => !used.has(r.key)), r = pool.length ? pool[0] : pick(data.review);
    used.add(r.key);
    return { ...r.q, rkey: r.key };
  }

  function resolve(ok, speakDelay = 200) {
    const g = game, st = unitStat(g.id);
    g.answered = true;
    st.answered++;
    document.querySelectorAll(".opt, .tile").forEach((b) => { b.disabled = true; });
    document.querySelectorAll("[data-reveal]").forEach((el) => { el.textContent = el.dataset.reveal; });
    const fb = document.getElementById("fb"), buddy = document.getElementById("buddy");
    if (ok) {
      g.correct++; st.correct++; g.streak++;
      g.maxStreak = Math.max(g.maxStreak, g.streak);
      if (g.streak > data.bestStreak) data.bestStreak = g.streak;
      sfx.correct();
      if (g.q.speak) speak(g.q.speak);
      const combo = [3, 5, 7, 10].includes(g.streak);
      const praise = combo ? `🔥 連對 ${g.streak} 題！` : pick(PRAISE);
      if (combo) sfx.combo();
      fb.className = "feedback good"; fb.textContent = combo ? praise : `🎉 ${praise}`;
      buddy.className = "buddy jump";
      const walker = document.querySelector(".walker");
      if (walker) walker.style.left = `calc(${((g.i + 1) / g.n) * 100}% * .86)`;
      const line = document.querySelector(".path-line i");
      if (line) line.style.width = `${((g.i + 1) / g.n) * 100}%`;
      if (g.u.battle) battleHit(g, true);
      if (g.u.review && g.q.rkey) data.review = data.review.filter((r) => r.key !== g.q.rkey);
      celebrate(praise, combo);
      save();
      g.i++;
      setTimeout(() => { if (game === g) nextQuestion(); }, 1300);
    } else {
      g.streak = 0;
      sfx.gentle();
      if (g.u.battle) battleHit(g, false);
      addReview(g);
      const hintSay = () => { if (game === g && g.q.speak) speak(g.q.speak); };
      if (readOn()) setTimeout(() => { if (game === g) sayZh(`沒關係！正確答案是 ${g.q.answerText}`, hintSay); }, 200);
      else if (g.q.speak) setTimeout(hintSay, speakDelay);
      fb.className = "feedback hint";
      buddy.className = "buddy think";
      fb.textContent = `沒關係！正確答案是「${g.q.answerText}」喔 💡`;
      save();
      g.i++;
      document.getElementById("nextRow").appendChild(h(`<button class="btn primary" id="nextBtn">下一題 ➜</button>`));
      document.getElementById("nextBtn").onclick = () => nextQuestion();
    }
  }

  function onAnswer(ev) {
    const btn = ev.target.closest(".opt");
    const g = game;
    if (!btn || !g || g.answered) return;
    const o = g.q.options[+btn.dataset.k];
    const ok = o.value === g.q.answer;
    if (ok) btn.classList.add("correct");
    else {
      btn.classList.add("tried");
      const right = document.querySelector('.opt[data-correct="1"]');
      if (right) right.classList.add("answer");
      if (o.speak && !readOn()) speak(o.speak);
    }
    resolve(ok, o.speak ? 1300 : 200);
  }

  function onTile(ev) {
    const t = ev.target.closest(".tile"), g = game;
    if (!t || !g || g.answered || t.disabled) return;
    const w = g.q.word, need = w[g.pos];
    if (t.dataset.ch === need) {
      t.disabled = true; t.classList.add("used");
      document.querySelectorAll(".hint-tile").forEach((x) => x.classList.remove("hint-tile"));
      const slot = document.querySelectorAll(".slot")[g.pos];
      slot.textContent = need; slot.classList.add("filled");
      g.pos++;
      sfx.tap();
      if (g.pos === w.length) resolve(g.mistakes === 0, 400);
    } else {
      g.mistakes++;
      t.classList.remove("shake"); void t.offsetWidth; t.classList.add("shake");
      sfx.gentle();
      document.getElementById("buddy").className = "buddy think";
      document.getElementById("fb").textContent = "再找找看，下一個字母是什麼？🤔";
      if (g.mistakes >= 2) {
        const hint = [...document.querySelectorAll(".tile:not(:disabled)")].find((x) => x.dataset.ch === need);
        if (hint) hint.classList.add("hint-tile");
      }
    }
  }

  // Memory: flip two cards, match each picture with its English word.
  function startMemory(g) {
    const n = [4, 6, 8, 10][g.lv - 1], seen = new Set();
    const pool = shuffle([...PICTURED, ...WORDS.colors.list.map((i) => ["colors", i])]).filter(([, i]) => !seen.has(i[0]) && !(i[0] === "desk" && seen.has("table")) && !(i[0] === "table" && seen.has("desk")) && seen.add(i[0])).slice(0, n);
    const cards = shuffle(pool.flatMap(([cat, item]) => [{ cat, item, kind: "pic" }, { cat, item, kind: "word" }]));
    g.mem = { n, cards, open: [], matched: 0, tries: 0, lock: false };
    render(`${gameTop(g, `0 / ${n} 對`)}
      ${pathHtml(0, n)}
      <div class="panel question"><div class="q-text">翻開兩張卡，把圖和英文配成一對！</div></div>
      <div class="mgrid">${cards.map((c, k) => `<button class="btn mcard" data-k="${k}" data-pair="${c.item[0]}" data-kind="${c.kind}" aria-label="卡片 ${k + 1}">
          <span class="mback">✨</span>
          <span class="mface">${c.kind === "pic" ? wordPic(c.cat, c.item, true) : `<span class="mword ${c.item[0].length >= 8 ? "long" : c.item[0].length >= 6 ? "mid" : ""}">${c.item[0]}</span>`}</span></button>`).join("")}</div>
      ${heroRow()}`);
    document.querySelector(".mgrid").addEventListener("click", onCard);
    setTimeout(() => { if (game === g) sayZh(questionText()); }, 250);
  }

  function onCard(ev) {
    const btn = ev.target.closest(".mcard"), g = game;
    if (!btn || !g || !g.mem) return;
    const m = g.mem;
    if (m.lock || btn.classList.contains("flipped")) return;
    btn.classList.add("flipped");
    m.open.push(btn);
    if (m.open.length < 2) { sfx.tap(); return; }
    m.tries++;
    const [a, b] = m.open;
    const fb = document.getElementById("fb"), buddy = document.getElementById("buddy");
    if (a.dataset.pair === b.dataset.pair) {
      a.classList.add("matched"); b.classList.add("matched"); a.disabled = b.disabled = true;
      m.open = []; m.matched++;
      sfx.correct(); speak(a.dataset.pair);
      fb.className = "feedback good"; fb.textContent = `🎉 ${a.dataset.pair}！`;
      buddy.className = "buddy jump";
      document.querySelector(".qcount").textContent = `${m.matched} / ${m.n} 對`;
      document.querySelector(".path-line i").style.width = `${(m.matched / m.n) * 100}%`;
      document.querySelector(".walker").style.left = `calc(${(m.matched / m.n) * 100}% * .86)`;
      celebrate(pick(PRAISE));
      if (m.matched === m.n) setTimeout(() => { if (game === g) finishGame(); }, 900);
    } else {
      m.lock = true;
      sfx.gentle();
      fb.className = "feedback hint"; fb.textContent = "不是一對，記住它們的位置喔 🤔";
      buddy.className = "buddy think";
      setTimeout(() => { if (game !== g) return; a.classList.remove("flipped"); b.classList.remove("flipped"); m.open = []; m.lock = false; }, 900);
    }
  }

  function awardSticker() {
    const missing = STICKERS.filter((s) => !data.stickers[s.key]);
    const s = pick(missing.length ? missing : STICKERS);
    const isNew = !data.stickers[s.key];
    data.stickers[s.key] = (data.stickers[s.key] || 0) + 1;
    return { s, isNew };
  }

  function finishGame() {
    const g = game, st = unitStat(g.id), m = g.mem;
    const ms = Date.now() - g.start;
    let earned, line, perfect;
    if (m) {
      earned = m.tries <= m.n * 1.5 ? 3 : m.tries <= m.n * 2.5 ? 2 : 1;
      st.answered += m.tries; st.correct += m.n;
      line = `翻了 ${m.tries} 次，找到 ${m.n} 對，得到 ${earned} 顆星星！`;
      perfect = m.tries === m.n;
    } else {
      earned = 1 + (g.correct >= Math.ceil(g.n * 0.6) ? 1 : 0) + (g.correct >= Math.ceil(g.n * 0.9) ? 1 : 0);
      line = `答對 ${g.correct} / ${g.n} 題，得到 ${earned} 顆星星！`;
      perfect = g.correct === g.n;
    }
    const questsBefore = questsDone();
    recordDaily(m ? m.n : g.correct, g.u.area === "eng");
    const questsNow = !questsBefore && questsDone() && !daily().claimed;
    const topBefore = g.u.review ? 1 : topOpen(g.id), bonus = g.lv === 4 && earned >= 2 ? 2 : 0; // master levels pay extra
    const princessBefore = princessesFor(data.stars).length;
    st.rounds++; st.stars += earned + bonus; data.stars += earned + bonus;
    const L = (st.lv[g.lv] = st.lv[g.lv] || { best: 0, rounds: 0 });
    L.rounds++; L.best = Math.max(L.best, earned); if (perfect) L.perfect = true;
    let newBest = false;
    if (data.timer && !m && (st.best == null || ms < st.best)) { st.best = ms; newBest = true; }
    const gifts = [awardSticker()];
    if (perfect) gifts.push(awardSticker());
    const topNow = g.u.review ? 1 : topOpen(g.id), unlocked = topNow > topBefore && topNow > g.lv, jumped = unlocked && topNow > g.lv + 1;
    const newPrincess = princessesFor(data.stars).slice(princessBefore);
    save();
    sfx.fanfare();
    if (newPrincess.length) sfx.magic();
    const praise = earned === 3 ? "超級厲害！" : earned === 2 ? "做得很好！" : "完成了！繼續加油！";
    render(`
      ${topbar(`${g.u.icon} ${g.u.name.replace(/^.*・/, "")}${g.u.review ? "" : `・第 ${g.lv} 關`}`, g.back)}
      <div class="panel result">
        <div class="arrive">${heroImg("arrive-img")}${g.u.battle ? monImg(g.lv, "arrive-castle friend") : castleImg("arrive-castle")}</div>
        <h2 style="font-size:clamp(30px,7.5vw,46px)">${g.u.battle ? `${MONSTERS[g.lv].zh}變成好朋友了！` : `${heroName()}走到城堡了！`}${praise}</h2>
        <div class="stars" aria-label="得到 ${earned} 顆星">${[1, 2, 3].map((k) => `<span class="${k <= earned ? "" : "dim"}">⭐</span>`).join("")}</div>
        <div class="line">${line}</div>
        ${g.maxStreak >= 3 ? `<div class="line">🔥 最多連對 ${g.maxStreak} 題</div>` : ""}
        ${data.timer && !m ? `<div class="line">⏱️ 用了 ${fmtTime(ms)}${newBest ? "（新紀錄！🏆）" : st.best != null ? `（最快 ${fmtTime(st.best)}）` : ""}</div>` : ""}
        ${newPrincess.map((p) => `<div class="reward princess-new"><div class="reward-pic">${princessImg(p)}</div><div class="reward-text">👑 ${p.name}加入了！</div></div>`).join("")}
        <button class="btn chest" id="chest" aria-label="打開寶箱"><img src="assets/pics/chest.webp" alt="" onerror="this.replaceWith('🎁')"><span>點我打開寶箱！</span></button>
        <div class="gifts" id="gifts" hidden>${gifts.map(({ s, isNew }) => `<div class="reward sticker-new" data-say="${s.item[0]}" role="button" tabindex="0"><div class="reward-pic">${wordPic(s.cat, s.item, true)}</div><div class="reward-text">${isNew ? "🎁 新貼紙" : "🎁 貼紙"}：${s.item[0]}</div></div>`).join("")}</div>
        ${bonus ? `<div class="unlock">🔮 大師獎勵：多得 ${bonus} 顆星星！</div>` : ""}
        ${unlocked ? `<div class="unlock">${jumped ? `🚀 全部答對！直接跳到第 ${topNow} 關！` : `🔓 第 ${topNow} 關打開了！`}</div>` : ""}
        ${questsNow ? `<div class="unlock quest-done">🌞 今天的任務完成了！回首頁領每日寶箱 🎁</div>` : ""}
        <div class="row-btns">
          ${unlocked ? `<button class="btn primary" data-go="lv:${g.id}:${topNow}">🚀 挑戰第 ${topNow} 關</button>` : ""}
          ${g.u.review && !data.review.length ? `<div class="unlock">🎉 錯題都複習完了！</div>` : `<button class="btn ${unlocked ? "" : "primary"}" data-go="lv:${g.id}:${g.lv}">🔁 再玩一次</button>`}
          <button class="btn" data-go="collection">📒 收藏冊</button>
          <button class="btn" data-go="home">🏠 回首頁</button>
        </div>
      </div>`);
    document.getElementById("chest").onclick = () => {
      document.getElementById("chest").remove();
      document.getElementById("gifts").hidden = false;
      sfx.sparkle();
      celebrate("🎁 打開了！");
    };
    game = null;
    celebrate(newPrincess.length ? "👑 新公主！" : `+${earned + bonus} ⭐`, !!newPrincess.length);
  }

  // ---------- parent corner ----------
  function parentTips() {
    const weak = Object.entries(UNITS).map(([id, u]) => ({ u, s: data.units[id] })).filter(({ s }) => s && s.answered >= 10 && s.correct / s.answered < 0.75)
      .sort((a, b) => a.s.correct / a.s.answered - b.s.correct / b.s.answered).slice(0, 4);
    const n = (data.review || []).length;
    if (!weak.length && !n) return "";
    return `<div class="tips">
      ${weak.length ? `<div>💡 建議多練習：${weak.map(({ u, s }) => `<b>${u.icon} ${u.name}</b>（${Math.round((s.correct / s.answered) * 100)}%）`).join("、")}</div>` : ""}
      ${n ? `<div>🔁 錯題本裡有 <b>${n}</b> 題，${n >= 3 ? "首頁可以玩「錯題複習」。" : "累積 3 題後首頁會出現「錯題複習」。"}</div>` : ""}
    </div>`;
  }
  function showParent() {
    const rows = Object.entries(UNITS).filter(([, u]) => !u.review).map(([id, u]) => {
      const s = data.units[id];
      const pct = s && s.answered ? Math.round((s.correct / s.answered) * 100) : null;
      const lvs = UNITS[id].lv.map((_, i) => i + 1).map((n) => `第${n}關 ${lvBest(id, n) ? "⭐".repeat(lvBest(id, n)) : lvOpen(id, n) ? "—" : "🔒"}`).join("　");
      return `<div class="stat-row" data-unit="${id}">
        <div class="sname">${u.icon} ${u.name}</div>
        <div class="pct">${pct == null ? "—" : `${pct}%`}</div>
        <div class="bar"><i style="width:${pct || 0}%"></i></div>
        <div class="smeta">玩過 ${s ? s.rounds : 0} 輪・答對 ${s ? `${s.correct}/${s.answered}` : "0/0"} 題${s && s.best != null ? `・最快 ${fmtTime(s.best)}` : ""}<br>${lvs}</div>
      </div>`;
    }).join("");
    render(`
      ${topbar("👪 家長小角落", "home")}
      <div class="panel parent">
        ${parentTips()}
        <h3 style="font-size:24px">各單元答對率</h3>
        <div class="stat-list">${rows}</div>
        <p>總星星：⭐ ${data.stars}　最多連對：🔥 ${data.bestStreak} 題。玩過 ${data.days?.total || 0} 天，最長連續 ${data.days?.streak || 0} 天。答對率以每題第一次作答計算。<br>
        每個單元有三關（翻牌記憶的答對率是「配對成功次數 ÷ 翻牌次數」）：第 1 關是大班到小一上的程度，第 2、3 關是小一下到小二的「超前」挑戰。上一關拿到 2 顆星，下一關才會打開。</p>
        <div class="row-btns">
          <button class="btn small toggle" id="tUnlock" aria-pressed="${data.unlockAll}">🔓 全部關卡直接打開：${data.unlockAll ? "開" : "關"}</button>
        </div>
        <div class="row-btns"><button class="btn small" id="voiceBtn">🔊 測試唸題目的聲音</button></div>
        <p>所有紀錄只存在這台裝置的瀏覽器（localStorage），不會上傳、沒有廣告、沒有追蹤。</p>
        <div class="row-btns"><button class="btn" id="resetBtn" style="color:#c92a2a">🗑️ 重設所有紀錄</button></div>
      </div>`);
    document.getElementById("tUnlock").onclick = () => { data.unlockAll = !data.unlockAll; save(); showParent(); };
    document.getElementById("resetBtn").onclick = confirmReset;
    document.getElementById("voiceBtn").onclick = () => voiceHelp(true);
  }

  function confirmReset() {
    const back = document.createElement("div");
    back.className = "modal-back";
    back.appendChild(h(`<div class="panel modal" role="dialog" aria-modal="true" aria-labelledby="mTitle">
      <h3 id="mTitle">確定要重設嗎？</h3>
      <p>星星、關卡、貼紙、好朋友、背景和答對率都會清除，無法復原。</p>
      <div class="row-btns">
        <button class="btn" id="mNo">取消</button>
        <button class="btn" id="mYes" style="background:#c92a2a;color:#fff">確定重設</button>
      </div></div>`));
    document.body.appendChild(back);
    back.querySelector("#mNo").onclick = () => back.remove();
    back.querySelector("#mYes").onclick = () => {
      const keep = { timer: data.timer, sound: data.sound, music: data.music, readAloud: data.readAloud };
      data = Object.assign(defaults(), keep); save(); applyTheme(); back.remove(); showParent();
    };
  }

  // ---------- navigation ----------
  function go(dest) {
    if (dest === "home") return showHome();
    if (dest === "parent") return showParent();
    if (dest === "collection") return showCollection();
    if (dest === "surprise") { const id = pick(["math", "eng", "zh", "life"].flatMap(suggest)); return startGame(id, topOpen(id)); }
    if (dest === "hero") return showHeroPick(false);
    const [kind, arg, lv] = dest.split(":");
    if (kind === "collection") { bookTab = arg; return showCollection(); }
    if (kind === "area") { if (lv) { areaTab = lv; areaScroll = window.scrollY; } return showArea(arg); }
    if (kind === "cats") return showCats(arg);
    if (kind === "play" && UNITS[arg]) return showLevels(arg);
    if (kind === "lv" && UNITS[arg]) return startGame(arg, +lv || 1);
    showHome();
  }

  document.addEventListener("click", (ev) => {
    ctx(); // unlock audio on first tap (iOS)
    primeSpeech(!!ev.target.closest("[data-read], [data-say]"));
    if (data.music && bgm.paused) syncMusic();
    const hp = ev.target.closest("[data-hero]");
    if (hp) { data.hero = hp.dataset.hero; save(); sfx.magic(); if (document.querySelector(".hero-pick")) showHome(); else showCollection(); return; }
    const ap = ev.target.closest("[data-art]");
    if (ap) { data.art = ap.dataset.art; save(); sfx.tap(); if (document.querySelector(".hero-pick")) showHeroPick(!data.hero); else showCollection(); return; }
    const tp = ev.target.closest("[data-theme-pick]");
    if (tp) { data.theme = tp.dataset.themePick; save(); applyTheme(); sfx.tap(); showCollection(); return; }
    if (ev.target.closest("[data-read]")) { say(zhClean(questionText()), "zh", { fail: () => voiceHelp(false) }); return; }
    const word = ev.target.closest("[data-say]");
    if (word) { speak(word.dataset.say); return; }
    const nav = ev.target.closest("[data-go]");
    if (nav && !nav.disabled) { game = null; if (document.querySelector("[data-area-page]") && /^(play|cats):/.test(nav.dataset.go)) areaScroll = window.scrollY; sfx.tap(); go(nav.dataset.go); }
  });

  applyTheme();

  showHome();

  // Offline play and "add to home screen". Automated test browsers skip it unless ?sw=1 asks for it.
  if ("serviceWorker" in navigator && location.protocol !== "file:" && (!navigator.webdriver || /[?&]sw=1\b/.test(location.search))) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
