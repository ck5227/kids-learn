// 自動把每個小遊戲的每一關各玩一輪（桌機 + 手機 + 平板），檢查 JS 錯誤、對外連線、跑版與按鈕大小。
// 用法：npm install && npx playwright install chromium && node tests/play-all.mjs
import { chromium, devices } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shots = path.join(root, "tests", "screenshots");
fs.mkdirSync(shots, { recursive: true });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json", ".json": "application/json", ".jpg": "image/jpeg", ".mp3": "audio/mpeg" };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const BASE = `http://127.0.0.1:${server.address().port}/`;

const MATH = ["count", "add10", "add20", "compare", "shapes", "clock", "money", "pattern", "lineup", "candy", "storymath", "chart", "ruler", "bonds", "times", "fraction", "bignum", "muldiv", "units", "area", "decimal", "factor", "elapsed", "logic", "angle", "volume", "percent", "order", "speed", "circle", "chance", "ratio", "minus", "solve", "coord", "tens", "twins", "room", "cal", "seesaw", "sorting", "hop", "board", "dice", "eqpic", "mosaic", "steps", "robot", "shadow", "cards", "equal", "hunt", "skip", "fruit", "life", "tally", "guess", "parity", "solid", "hide", "pyramid", "clips", "later", "bus", "cups", "seat", "snack"];
const CATS = ["animals", "colors", "fruits", "numbers", "food", "vehicles", "body", "nature", "home", "school", "jobs"];
const UNITS = [
  ...MATH.map((u) => ({ id: u, path: ["area:math", `play:${u}`] })),
  { id: "letters", path: ["area:eng", "play:letters"] },
  { id: "spell", path: ["area:eng", "play:spell"], spell: true },
  { id: "memory", path: ["area:eng", "play:memory"], memory: true },
  { id: "wardrobe", path: ["area:eng", "play:wardrobe"] },
  { id: "battle", path: ["play:battle"], battle: true },
  { id: "days", path: ["area:eng", "play:days"] },
  { id: "numwords", path: ["area:eng", "play:numwords"] },
  { id: "shapeeng", path: ["area:eng", "play:shapeeng"] },
  { id: "sentences", path: ["area:eng", "play:sentences"] },
  { id: "opposites", path: ["area:eng", "play:opposites"] },
  { id: "position", path: ["area:eng", "play:position"] },
  { id: "action", path: ["area:eng", "play:action"] },
  { id: "detective", path: ["area:eng", "play:detective"] },
  { id: "craft", path: ["area:eng", "play:craft"] },
  { id: "vocab", path: ["area:eng", "play:vocab"] },
  { id: "dialog", path: ["area:eng", "play:dialog"] },
  { id: "tense", path: ["area:eng", "play:tense"] },
  { id: "daily", path: ["area:eng", "play:daily"] },
  { id: "bee", path: ["area:eng", "play:bee"] },
  { id: "phrase", path: ["area:eng", "play:phrase"] },
  { id: "mystery", path: ["area:eng", "play:mystery"] },
  { id: "science", path: ["area:eng", "play:science"] },
  { id: "asking", path: ["area:eng", "play:asking"] },
  { id: "cloze", path: ["area:eng", "play:cloze"] },
  { id: "modify", path: ["area:eng", "play:modify"] },
  { id: "chain", path: ["area:eng", "play:chain"] },
  { id: "verbs", path: ["area:eng", "play:verbs"] },
  { id: "novel", path: ["area:eng", "play:novel"] },
  { id: "prep", path: ["area:eng", "play:prep"] },
  { id: "phonics", path: ["area:eng", "play:phonics"] },
  { id: "simon", path: ["area:eng", "play:simon"] },
  { id: "seeit", path: ["area:eng", "play:seeit"] },
  { id: "sight", path: ["area:eng", "play:sight"] },
  { id: "mood", path: ["area:eng", "play:mood"] },
  { id: "cafe", path: ["area:eng", "play:cafe"] },
  { id: "abc", path: ["area:eng", "play:abc"] },
  { id: "myday", path: ["area:eng", "play:myday"] },
  { id: "heshe", path: ["area:eng", "play:heshe"] },
  { id: "zoo", path: ["area:eng", "play:zoo"] },
  { id: "spellit", path: ["area:eng", "play:spellit"] },
  { id: "aan", path: ["area:eng", "play:aan"] },
  { id: "whq", path: ["area:eng", "play:whq"] },
  { id: "season", path: ["area:eng", "play:season"] },
  { id: "write", path: ["area:eng", "play:write"] },
  { id: "family", path: ["area:eng", "play:family"] },
  { id: "clap", path: ["area:eng", "play:clap"] },
  { id: "combo", path: ["area:eng", "play:combo"] },
  { id: "house", path: ["area:eng", "play:house"] },
  { id: "senses", path: ["area:eng", "play:senses"] },
  { id: "town", path: ["area:eng", "play:town"] },
  { id: "cando", path: ["area:eng", "play:cando"] },
  { id: "fun", path: ["area:eng", "play:fun"] },
  { id: "bigger", path: ["area:eng", "play:bigger"] },
  { id: "past", path: ["area:eng", "play:past"] },
  { id: "grammar", path: ["area:eng", "play:grammar"] },
  { id: "reading", path: ["area:eng", "play:reading"] },
  { id: "rhyme", path: ["area:eng", "play:rhyme"] },
  ...["zhuyin", "hanzi", "liang", "xfan", "juzi"].map((u) => ({ id: u, path: ["area:zh", `play:${u}`] })),
  ...["safe", "health", "fest"].map((u) => ({ id: u, path: ["area:life", `play:${u}`] })),
  ...CATS.map((c) => ({ id: `words-${c}`, path: ["area:eng", "cats:words", `play:words-${c}`] })),
  ...CATS.map((c) => ({ id: `listen-${c}`, path: ["area:eng", "cats:listen", `play:listen-${c}`] })),
];
const ALL_PATHS = UNITS.map((u) => u.path);
const LEVELS = process.env.LV ? process.env.LV.split(",").map(Number) : [1, 2, 3, 4];
if (process.env.UNIT) UNITS.splice(0, UNITS.length, ...UNITS.filter((u) => process.env.UNIT.split(",").includes(u.id)));
const ALL_UNITS = UNITS.length;
// SHARD=1/4: play a quarter of the games, then all the overall checks. Shards together cover every game and can run at the same time.
if (process.env.SHARD) { const [k, n] = process.env.SHARD.split("/").map(Number); UNITS.splice(0, UNITS.length, ...UNITS.filter((_, i) => i % n === k - 1)); }
const ROUNDS = UNITS.length * LEVELS.length;
const STARS = ROUNDS * 3 + (LEVELS.includes(4) ? UNITS.length * 2 : 0); // master levels pay 2 extra

const VIEWPORTS = [
  { name: "desktop", opts: { viewport: { width: 1280, height: 800 } } },
  { name: "mobile", opts: { ...devices["iPhone 13"], defaultBrowserType: undefined } },
  { name: "tablet", opts: { ...devices["iPad (gen 7)"], defaultBrowserType: undefined } },
];
const only = process.argv[2];

const problems = [];
const fail = (vp, where, msg) => { problems.push(`[${vp}] ${where}: ${msg}`); console.log(`  ✗ ${where}: ${msg}`); };

async function layoutCheck(page, vp, where) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = { overflow: document.documentElement.scrollWidth - vw, small: [], outside: [], broken: 0 };
    document.querySelectorAll("button").forEach((b) => {
      const rc = b.getBoundingClientRect();
      if (rc.width === 0) return;
      if (rc.height < 63.5 || rc.width < 63.5) out.small.push(`${b.textContent.trim().slice(0, 12)} ${Math.round(rc.width)}x${Math.round(rc.height)}`);
      if (rc.left < -1 || rc.right > vw + 1) out.outside.push(b.textContent.trim().slice(0, 12));
    });
    document.querySelectorAll(".panel, .q-equation, .count-grid, .compare-row, .spell, .story").forEach((el) => {
      if (el.scrollWidth > el.clientWidth + 2) out.outside.push(`${el.className} 內容溢出 ${el.scrollWidth}>${el.clientWidth}`);
    });
    document.querySelectorAll("img").forEach((i) => { if (i.complete && i.naturalWidth === 0) out.broken++; });
    return out;
  });
  if (r.overflow > 1) fail(vp, where, `水平捲動 ${r.overflow}px`);
  if (r.small.length) fail(vp, where, `按鈕小於 64px: ${r.small.join(", ")}`);
  if (r.outside.length) fail(vp, where, `超出畫面: ${r.outside.join(", ")}`);
  if (r.broken) fail(vp, where, `${r.broken} 張圖片壞掉`);
}

// The praise is on screen for about a second only, so a busy computer can miss it: count every praise instead.
const countPraise = (page) => page.addInitScript(() => { window.__praise = 0; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList?.contains("praise")) window.__praise++; }).observe(document, { childList: true, subtree: true }); });
// The game list is split into three tabs: open the one that has this game
async function toGame(page, step) {
  if (!/^(play|cats):/.test(step) || !(await page.$("[data-area-page]")) || (await page.$(`[data-area-page] [data-go="${step}"]`))) return page.click(`[data-go="${step}"]`);
  for (const t of ["easy", "base", "adv"]) {
    await page.click(`[data-tab="${t}"]`);
    if (await page.$(`[data-area-page] [data-go="${step}"]`)) return page.click(`[data-area-page] [data-go="${step}"]`);
  }
  throw new Error(`三個分頁都找不到 ${step}`);
}
// Many browsers at once can stop painting for a while; look at the page on a timer, not on the next painted frame
const stickerShown = (page) => page.waitForFunction(() => document.querySelector(".reward.sticker-new")?.getBoundingClientRect().height > 0, undefined, { polling: 50, timeout: 15000 });
async function answerRight(page) {
  const before = await page.evaluate(() => window.__praise);
  await page.click('.opt[data-correct="1"]');
  await page.waitForFunction((n) => window.__praise > n, before, { polling: 50, timeout: 20000 });
  await page.clock.runFor(1500);
}

async function playSpell(page, vp, where, wrong, shot) {
  const word = await page.getAttribute("#spell", "data-word");
  const before = await page.evaluate(() => window.__praise);
  if (shot) { await layoutCheck(page, vp, where); await page.screenshot({ path: path.join(shots, shot), fullPage: true }); }
  if (wrong) {
    // 按錯兩次：會搖一搖、第二次後提示正確字母
    for (let k = 0; k < 2; k++) await page.click(`.tile:not(:disabled):not([data-ch="${word[0]}"]) >> nth=0`);
    if (!(await page.$(".tile.hint-tile"))) fail(vp, where, "按錯兩次後沒有提示字母");
  }
  for (const ch of word) await page.click(`.tile:not(:disabled)[data-ch="${ch}"] >> nth=0`, { force: true });
  const filled = await page.$$eval(".slot.filled", (e) => e.map((x) => x.textContent).join(""));
  if (filled !== word) fail(vp, where, `拼出 ${filled}，預期 ${word}`);
  if (wrong) {
    await page.waitForSelector("#nextBtn");
    if (!/正確答案/.test(await page.textContent("#fb"))) fail(vp, where, "拼字錯過沒有提示");
    await layoutCheck(page, vp, `${where} 拼字提示`);
    await page.click("#nextBtn");
    return 1;
  }
  await page.waitForFunction((n) => window.__praise > n, before, { polling: 50, timeout: 20000 });
  await page.clock.runFor(1500);
  return 0;
}

async function playMemory(page, vp, where, lv) {
  const n = [4, 6, 8, 10][lv - 1];
  await page.waitForSelector(".mgrid");
  const pairs = await page.$$eval(".mcard", (e) => e.map((x) => x.dataset.pair));
  if (pairs.length !== n * 2) fail(vp, where, `卡片 ${pairs.length} 張，預期 ${n * 2}`);
  await layoutCheck(page, vp, `${where} 翻牌`);
  // 先翻錯一次：兩張會蓋回去
  const other = pairs.findIndex((p) => p !== pairs[0]);
  await page.click(".mcard >> nth=0");
  await page.click(`.mcard >> nth=${other}`);
  await page.waitForTimeout(450); // 等翻牌動畫結束再量大小
  await layoutCheck(page, vp, `${where} 翻開`);
  if (lv >= 3) await page.screenshot({ path: path.join(shots, `${vp}-memory-L${lv}.png`), fullPage: true });
  await page.clock.runFor(1000);
  if (await page.$$eval(".mcard.flipped", (e) => e.length)) fail(vp, where, "翻錯後卡片沒有蓋回去");
  const done = new Set();
  for (let i = 0; i < pairs.length; i++) {
    if (done.has(pairs[i])) continue;
    const j = pairs.findIndex((p, k) => k !== i && p === pairs[i]);
    await page.click(`.mcard >> nth=${i}`);
    await page.click(`.mcard >> nth=${j}`);
    done.add(pairs[i]);
  }
  await page.clock.runFor(1000);
  await page.waitForSelector(".result", { timeout: 20000 });
  const line = await page.textContent(".result .line");
  if (!line.includes(`翻了 ${n + 1} 次`) || !line.includes("3 顆")) fail(vp, where, `結果不符: ${line}`);
  await page.click("#chest");
  await stickerShown(page).catch(() => fail(vp, where, "打開寶箱後沒有貼紙"));
  if (lv < 4 && !(await page.$(`[data-go="lv:memory:${lv + 1}"]`))) fail(vp, where, "沒有解鎖下一關");
  await layoutCheck(page, vp, `${where} 結果`);
  console.log(`  ✓ ${where}: ${line.trim()}`);
}

// 離線用的 sw.js 檔案清單要是最新的
try { execFileSync(process.execPath, [path.join(root, "tools", "build-sw.mjs"), "--check"], { stdio: "pipe" }); console.log("✓ sw.js 是最新的"); }
catch (e) { problems.push("sw.js 過期：請執行 node tools/build-sw.mjs"); console.log("✗ sw.js 過期"); }

process.on("unhandledRejection", (e) => { console.log(`✗ 當機於 ${globalThis.CURRENT}: ${String(e?.message || e).split(String.fromCharCode(10))[0]}`); process.exit(1); });
const browser = await chromium.launch();
for (const vp of VIEWPORTS.filter((v) => !only || v.name === only)) {
  console.log(`\n=== ${vp.name} ===`);
  const ctx = await browser.newContext(vp.opts); ctx.setDefaultTimeout(150000); // a busy computer can be very slow
  const page = await ctx.newPage();
  await countPraise(page);
  page.on("pageerror", (e) => fail(vp.name, "pageerror", e.message));
  page.on("request", (r) => { const url = r.url(); if (!url.startsWith(BASE) && !/^(data|blob):/.test(url)) fail(vp.name, "network", `對外連線 ${url}`); });
  page.on("console", (m) => { if (m.type() === "error" && !/404|Failed to load resource/.test(m.text())) fail(vp.name, "console", m.text()); });
  await page.clock.install();
  await page.goto(BASE);
  // 第一次進來先選公主主角
  await page.waitForSelector(".hero-pick");
  await layoutCheck(page, vp.name, "選主角");
  await page.screenshot({ path: path.join(shots, `${vp.name}-hero-pick.png`), fullPage: true });
  const firstHeroes = await page.$$eval("[data-hero]", (e) => e.length);
  if (firstHeroes !== 4) fail(vp.name, "hero", `一開始可選 ${firstHeroes} 位主角，預期 4`);
  await page.click('[data-hero="princess-2"]');
  await page.waitForSelector(".area-btn");
  if (!(await page.$('.hero-main img[src*="princess-2"]'))) fail(vp.name, "hero", "首頁沒有顯示選的公主");
  await layoutCheck(page, vp.name, "home");
  await page.screenshot({ path: path.join(shots, `${vp.name}-home.png`), fullPage: true });
  if (process.env.LV) { // LV=4: test one level only, with every level unlocked
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem("kidsLearn.v1")); d.unlockAll = true; localStorage.setItem("kidsLearn.v1", JSON.stringify(d)); });
    await page.reload(); await page.waitForSelector(".area-btn");
  }
  const startStars = +(await page.textContent("#starCount"));

  for (const u of UNITS) for (const lv of LEVELS) {
    const where = `${u.id} 第${lv}關`; globalThis.CURRENT = `${vp.name} ${where}`;
    await page.evaluate(() => document.querySelector('[data-go="home"]')?.click());
    for (const step of u.path) await toGame(page, step);
    if (lv === 1) {
      await layoutCheck(page, vp.name, `${u.id} 選關`);
      if (await page.$(`[data-go="lv:${u.id}:2"]`)) fail(vp.name, where, "第 2 關一開始就打開了");
    }
    await page.click(`[data-go="lv:${u.id}:${lv}"]`);
    await page.waitForSelector(".intro #goBtn");
    if (!(await page.textContent(".intro-story")).includes("公主")) fail(vp.name, where, "開場故事沒有公主");
    if (lv === 1) await layoutCheck(page, vp.name, `${where} 開場`);
    if (lv === 1 && u.id === "money") await page.screenshot({ path: path.join(shots, `${vp.name}-intro.png`), fullPage: true });
    await page.click("#goBtn");
    if (u.memory) { await playMemory(page, vp.name, where, lv); continue; }
    let wrongs = 0;
    for (let q = 1; q <= 10; q++) {
      await page.waitForSelector(`.qcount:text-is("${q} / 10")`, { timeout: 20000 });
      if (u.battle) {
        const hp = await page.$eval(".battle .hp i", (i) => parseFloat(i.style.width)).catch(() => -1);
        if (!(await page.$(".battle .b-hero img")) || !(await page.$(".battle .b-mon img")) || hp !== (10 - (q - 1 - wrongs)) * 10) fail(vp.name, `${where} Q${q}`, `對決畫面不對（血量 ${hp}%）`);
      } else if (!(await page.$(".path .walker img, .path .walker [role=img]"))) fail(vp.name, `${where} Q${q}`, "小路上沒有公主");
      if (u.spell) { wrongs += await playSpell(page, vp.name, `${where} Q${q}`, q === 4, q === 2 && `${vp.name}-${u.id}-L${lv}.png`); continue; }
      const opts = await page.$$(".opt");
      const nCorrect = await page.$$eval('.opt[data-correct="1"]', (e) => e.length);
      const dupes = await page.$$eval(".opt", (e) => e.length - new Set(e.map((x) => x.textContent.trim() + (x.getAttribute("aria-label") || "") + x.querySelector("svg")?.outerHTML)).size);
      if (opts.length < 3 || nCorrect !== 1 || dupes) fail(vp.name, `${where} Q${q}`, `選項數 ${opts.length}、正解數 ${nCorrect}、重複 ${dupes}`);
      if (q === 2 || q === 7) await layoutCheck(page, vp.name, `${where} Q${q}`);
      if (q === 1 && !(await page.$(".buddy-row .read-q"))) fail(vp.name, where, "沒有唸題目按鈕");
      if (q === 2) await page.screenshot({ path: path.join(shots, `${vp.name}-${u.id}-L${lv}.png`), fullPage: true });
      if (q === 4) {
        // 故意答錯一題：應顯示溫和提示 + 下一題按鈕
        await page.click('.opt:not([data-correct="1"]) >> nth=0');
        await page.waitForSelector("#nextBtn");
        const fb = await page.textContent("#fb");
        if (!/正確答案/.test(fb)) fail(vp.name, `${where} Q${q}`, `答錯提示不正確: ${fb}`);
        if (!(await page.$(".opt.answer"))) fail(vp.name, `${where} Q${q}`, "沒有標示正確答案");
        await layoutCheck(page, vp.name, `${where} 答錯畫面`);
        await page.click("#nextBtn");
        wrongs++;
      } else {
        await answerRight(page);
      }
    }
    await page.waitForSelector(".result", { timeout: 20000 });
    const line = await page.textContent(".result .line");
    if (!line.includes(`答對 ${10 - wrongs} / 10`)) fail(vp.name, where, `結果不符: ${line}`);
    if (await page.$eval("#gifts", (g) => getComputedStyle(g).display !== "none")) fail(vp.name, where, "寶箱還沒打開就看到貼紙");
    await page.click("#chest");
    await stickerShown(page).catch(async () => fail(vp.name, where, `打開寶箱後沒有貼紙（寶箱還在：${!!(await page.$("#chest"))}；現在的畫面：${await page.evaluate(() => { const g = document.getElementById("gifts"); return `${g ? `gifts hidden=${g.hidden} ${g.getBoundingClientRect().width}x${g.getBoundingClientRect().height}` : "沒有 gifts"} ${document.body.innerText.replace(/\s+/g, " ").slice(0, 160)}`; })}）`));
    if (lv < 4 && !(await page.$(`[data-go="lv:${u.id}:${lv + 1}"]`))) fail(vp.name, where, "沒有解鎖下一關");
    await layoutCheck(page, vp.name, `${where} 結果`);
    if (await page.$(".princess-new")) await page.screenshot({ path: path.join(shots, `${vp.name}-result-princess.png`), fullPage: true });
    console.log(`  ✓ ${where}: ${line.trim()}`);
  }

  if (process.env.UNIT || process.env.LV) { await ctx.close(); continue; } // 只測單一遊戲時跳過後面的整體檢查
  // 星星有存進 localStorage、重新整理後還在
  await page.reload();
  await page.waitForSelector("#starCount");
  const stars = +(await page.textContent("#starCount"));
  if (stars !== startStars + STARS) fail(vp.name, "stars", `星星 ${stars}，預期 ${startStars + STARS}`);
  else console.log(`  ✓ 星星 ${stars}（重新整理後保留）`);

  // 每日任務：玩了很多輪，三個任務都完成，可以領每日寶箱（+3 星）
  const doneQuests = await page.$$eval(".daily .quest.done", (e) => e.length);
  if (doneQuests !== 3 || !(await page.$("#dailyClaim"))) fail(vp.name, "daily", `完成任務 ${doneQuests}/3，${(await page.$("#dailyClaim")) ? "" : "沒有"}領獎按鈕`);
  else {
    await layoutCheck(page, vp.name, "每日任務");
    await page.click("#dailyClaim", { force: true });
    await page.waitForSelector(".quest-foot");
    const after = +(await page.textContent("#starCount"));
    if (after !== stars + 3 || (await page.$("#dailyClaim"))) fail(vp.name, "daily", `領完星星 ${after}，預期 ${stars + 3}`);
    else console.log(`  ✓ 每日任務：3/3 完成、領到每日寶箱、${await page.textContent(".day-streak")}`);
    await page.screenshot({ path: path.join(shots, `${vp.name}-daily.png`), fullPage: true });
  }

  // 錯題複習：每輪故意答錯的題目會收進錯題本（最多 30 題）；複習時答對就移除，答錯的留著
  {
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem("kidsLearn.v1")).review.length);
    if (before !== 30 || !(await page.$('[data-go="lv:review:1"]'))) fail(vp.name, "review", `錯題本 ${before} 題（預期 30）或首頁沒有錯題複習按鈕`);
    await page.click('[data-go="lv:review:1"]');
    await page.waitForSelector(".intro #goBtn"); await page.click("#goBtn");
    for (let q = 1; q <= 10; q++) {
      await page.waitForSelector(`.qcount:text-is("${q} / 10")`, { timeout: 20000 });
      if (await page.$$eval('.opt[data-correct="1"]', (e) => e.length) !== 1) fail(vp.name, `review Q${q}`, "正解數不是 1");
      if (q === 3) { await page.click('.opt:not([data-correct="1"]) >> nth=0'); await page.waitForSelector("#nextBtn"); await page.click("#nextBtn"); }
      else { await answerRight(page); }
    }
    await page.waitForSelector(".result", { timeout: 20000 });
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem("kidsLearn.v1")).review.length);
    if (after !== 21) fail(vp.name, "review", `複習後錯題本 ${after} 題，預期 21（答對 9 題移除）`);
    if (await page.$('[data-go="lv:review:2"]')) fail(vp.name, "review", "錯題複習不應該有第 2 關");
    await layoutCheck(page, vp.name, "錯題複習結果");
    await page.click('[data-go="parent"]').catch(async () => { await page.click('[data-go="home"]'); await page.click('[data-go="parent"]'); });
    if (!(await page.$(".parent .tips"))) fail(vp.name, "review", "家長小角落沒有錯題提示");
    await page.click('[data-go="home"]');
    console.log(`  ✓ 錯題複習：錯題本 30 題 → 複習答對 9 題後剩 ${after} 題、家長小角落有提示`);
  }

  // 收藏冊：公主與貼紙
  await layoutCheck(page, vp.name, "首頁（有進度）");
  await page.screenshot({ path: path.join(shots, `${vp.name}-home-progress.png`), fullPage: true });
  await page.click(".collect-btn");
  await page.waitForSelector(".cards.princesses");
  const princesses = await page.$$eval("[data-friend]:not(.locked)", (e) => e.length);
  // Stars add up over replays, so the last princesses can need more than one pass gives
  const [expect, total] = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem("kidsLearn.v1")); return [window.__PRINCESS_STARS.filter((s) => s <= d.stars).length, window.__PRINCESS_STARS.length]; });
  const shown = expect + Math.min(6, total - expect), allCards = await page.$$eval("[data-friend]", (e) => e.length);
  if (total !== 146) fail(vp.name, "collection", `角色 ${total}，預期 146`);
  if (allCards !== shown) fail(vp.name, "collection", `角色卡 ${allCards}，預期 ${shown}`);
  if (princesses !== expect) fail(vp.name, "collection", `解鎖角色 ${princesses}，依星星應該是 ${expect}`);
  await layoutCheck(page, vp.name, "收藏冊朋友");
  let fallbacks = await page.$$eval(".card .emoji-pic", (e) => e.length);
  await page.click('[data-tab="stickers"]');
  await page.waitForLoadState("networkidle");
  const stickers = await page.$$eval(".card.sticker:not(.locked)", (e) => e.length);
  if ((await page.$$eval(".card.sticker", (e) => e.length)) !== 60) fail(vp.name, "collection", "貼紙不是 60 張");
  fallbacks += await page.$$eval(".card .emoji-pic", (e) => e.length);
  await layoutCheck(page, vp.name, "收藏冊貼紙");
  await page.click('[data-tab="friends"]');
  // 換主角、換背景
  await page.click('[data-hero="idol-1"]');
  if ((await page.getAttribute('[data-hero="idol-1"]', "aria-pressed")) !== "true") fail(vp.name, "hero", "換主角沒有成功");
  await page.click('[data-tab="style"]');
  for (const t of ["ice", "stage", "adventure"]) {
    await page.click(`[data-theme-pick="${t}"]`);
    await page.waitForFunction((t) => document.body.dataset.theme === t && getComputedStyle(document.body).getPropertyValue("--bg").includes(t), t);
    await page.screenshot({ path: path.join(shots, `${vp.name}-theme-${t}.png`) });
  }
  await page.waitForSelector(".themes");
  // 公主畫風切換：每種畫風的 15 張圖都要載入成功
  for (const [a, dir] of [["paint", "paint/"], ["3d", "3d/"]]) {
    await page.click('[data-tab="style"]');
    await page.click(`[data-art="${a}"]`);
    await page.waitForSelector(`[data-art="${a}"][aria-pressed="true"]`);
    await layoutCheck(page, vp.name, "收藏冊背景");
    await page.click('[data-tab="friends"]');
    await page.waitForLoadState("networkidle");
    const r = await page.$$eval("[data-friend] img", (imgs) => imgs.map((i) => i.getAttribute("src")));
    const wrong = r.filter((src) => !src.startsWith(`assets/pics/${dir}`) && !/princess-(19|2[0-9]|3[0-9]|4[0-9]|5[0-9]|6[0-9]|7[0-9]|8[0-9]|9[0-9]|10[0-9]|11[0-9]|12[0-9]|13[0-8])\./.test(src)); // newer princesses are 3D only
    const missing = await page.$$eval("[data-friend] .emoji-pic", (e) => e.length);
    if (r.length !== shown || wrong.length || missing) fail(vp.name, "art", `畫風 ${a}：${r.length} 張、路徑不對 ${wrong.length}、沒載入 ${missing}`);
    await page.screenshot({ path: path.join(shots, `${vp.name}-art-${a}.png`), fullPage: true });
  }
  if (stickers < 15) fail(vp.name, "collection", `貼紙只有 ${stickers} 張`);
  if (fallbacks) fail(vp.name, "collection", `${fallbacks} 張圖沒有載入（改用 emoji）`);
  await layoutCheck(page, vp.name, "收藏冊");
  await page.screenshot({ path: path.join(shots, `${vp.name}-collection.png`), fullPage: true });
  console.log(`  ✓ 收藏冊：角色 ${princesses}/146（依星星解鎖）、貼紙 ${stickers}/60、換主角與背景主題`);
  await page.click('[data-go="home"]');

  // 遊戲分頁：每個遊戲剛好在一個分頁裡、推薦 3 個、回來時停在原本的分頁和位置、幫我選
  for (const area of ["math", "eng"]) {
    await page.click(`[data-go="area:${area}"]`);
    const seen = [];
    for (const t of ["easy", "base", "adv"]) {
      await page.click(`[data-tab="${t}"]`);
      if ((await page.getAttribute(`[data-tab="${t}"]`, "aria-pressed")) !== "true") fail(vp.name, "tabs", `${area} ${t} 分頁沒有打開`);
      seen.push(...await page.$$eval("[data-area-page] [data-go]", (e) => e.map((b) => b.dataset.go)));
      await layoutCheck(page, vp.name, `${area} ${t} 分頁`);
    }
    const want = [...new Set(ALL_PATHS.filter((p) => p[0] === `area:${area}`).map((p) => p[1]))];
    const lost = want.filter((g) => seen.filter((x) => x === g).length !== 1);
    if (lost.length || seen.length !== want.length) fail(vp.name, "tabs", `${area}：分頁裡 ${seen.length} 個，應該 ${want.length} 個；不對的：${lost.join(", ")}`);
    if ((await page.$$eval(".suggest-btn", (e) => new Set(e.map((b) => b.dataset.go)).size)) !== 3) fail(vp.name, "tabs", `${area} 推薦不是 3 個不同的遊戲`);
    const last = page.locator("[data-area-page] [data-go]").last();
    await last.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    await last.click(); await page.click(`[data-go="area:${area}"]`);
    if ((await page.getAttribute('[data-tab="adv"]', "aria-pressed")) !== "true") fail(vp.name, "tabs", "回來後沒有停在原本的分頁");
    const y2 = await page.evaluate(() => window.scrollY);
    if (Math.abs(y2 - y) > 80) fail(vp.name, "tabs", `回來後位置跑掉：${y} → ${y2}`);
    await page.click('[data-go="home"]');
  }
  for (const area of ["zh", "life"]) {
    await page.click(`[data-go="area:${area}"]`);
    const seen = await page.$$eval("[data-area-page] [data-go]", (e) => e.map((b) => b.dataset.go)), want = ALL_PATHS.filter((p) => p[0] === `area:${area}`).map((p) => p[1]);
    if (seen.sort().join() !== want.sort().join()) fail(vp.name, "tabs", `${area}：有 ${seen.join(", ")}，應該是 ${want.join(", ")}`);
    await layoutCheck(page, vp.name, `${area} 頁面`);
    await page.click('[data-go="home"]');
  }
  await page.click('[data-go="surprise"]');
  await page.waitForSelector(".intro #goBtn", { timeout: 5000 }).catch(() => fail(vp.name, "surprise", "幫我選沒有打開遊戲"));
  for (let i = 0; i < 4 && !(await page.$("#tTimer")); i++) await page.click(".topbar [data-go]");
  console.log("  ✓ 遊戲分頁、今天玩這個、幫我選");

  // 計時挑戰模式
  await page.click("#tTimer");
  await page.click('[data-go="area:math"]');
  await toGame(page, "play:count");
  await page.click('[data-go="lv:count:1"]');
  if (!(await page.textContent(".intro-story")).includes("星光主唱")) fail(vp.name, "hero", "開場故事沒有換成新主角");
  await page.click("#goBtn");
  await page.waitForSelector("#timer");
  if (!(await page.$('.buddy img[src*="idol-1"]')) || !(await page.$('.walker img[src*="idol-1"]'))) fail(vp.name, "hero", "遊戲中沒有看到選的主角");
  await layoutCheck(page, vp.name, "計時模式");
  await page.screenshot({ path: path.join(shots, `${vp.name}-timer-buddy.png`), fullPage: true });
  for (let q = 1; q <= 10; q++) {
    await page.waitForSelector(`.qcount:text-is("${q} / 10")`);
    await page.clock.runFor(2000);
    await page.click('.opt[data-correct="1"]');
    await page.clock.runFor(1500);
  }
  await page.waitForSelector(".result");
  if (!/用了/.test(await page.textContent(".result"))) fail(vp.name, "timer", "結果沒有顯示時間");
  else console.log("  ✓ 計時挑戰模式");

  // 家長小角落：全部解鎖開關 + 重設
  await page.click('[data-go="home"] >> nth=-1');
  await page.click('[data-go="parent"]');
  await page.waitForSelector(".parent .stat-list");
  const rows = await page.$$eval(".stat-row", (r) => r.length);
  if (rows !== ALL_UNITS) fail(vp.name, "parent", `單元列數 ${rows}`);
  const pct = await page.$$eval(".stat-row .pct", (r) => r.map((x) => x.textContent.trim()));
  if (pct.filter((p) => /%/.test(p)).length !== UNITS.length + (UNITS.some((u) => u.id === "count") ? 0 : 1)) fail(vp.name, "parent", `有單元沒有答對率: ${pct.join(",")}`);
  await layoutCheck(page, vp.name, "家長小角落");
  await page.screenshot({ path: path.join(shots, `${vp.name}-parent.png`), fullPage: true });
  await page.click("#resetBtn");
  await page.waitForSelector(".modal");
  await layoutCheck(page, vp.name, "重設確認");
  await page.click("#mYes");
  await page.waitForFunction(() => document.querySelector("#starCount").textContent === "0");
  const left = await page.evaluate(() => JSON.parse(localStorage.getItem("kidsLearn.v1")));
  if (left.stars !== 0 || Object.keys(left.units).length || Object.keys(left.stickers).length) fail(vp.name, "reset", "重設後還有資料");
  await page.click("#tUnlock");
  await page.click('[data-go="home"]');
  await page.waitForSelector(".hero-pick");
  await page.click('[data-hero="princess-1"]');
  await page.click('[data-go="area:math"]');
  await toGame(page, "play:clock");
  if (!(await page.$('[data-go="lv:clock:4"]'))) fail(vp.name, "unlockAll", "全部解鎖後第 4 關沒有打開");
  else console.log("  ✓ 家長小角落：重設、全部解鎖");

  await ctx.close();

  // 跳級：第 1 關全對，第 3 關直接打開，第 4 關還鎖著
  {
    const c2 = await browser.newContext(vp.opts); c2.setDefaultTimeout(150000); const p2 = await c2.newPage();
    await countPraise(p2);
    p2.on("pageerror", (e) => fail(vp.name, "pageerror", e.message));
    await p2.clock.install(); await p2.goto(BASE);
    await p2.click('[data-hero="princess-1"]'); await p2.click('[data-go="area:math"]'); await toGame(p2, "play:times"); await p2.click('[data-go="lv:times:1"]'); await p2.click("#goBtn");
    for (let q = 1; q <= 10; q++) { await p2.waitForSelector(`.qcount:text-is("${q} / 10")`); await answerRight(p2); }
    await p2.waitForSelector(".result");
    if (!/直接跳到第 3 關/.test(await p2.textContent(".result"))) fail(vp.name, "jump", "全對後沒有跳級訊息");
    await layoutCheck(p2, vp.name, "跳級結果");
    await p2.click('[data-go="home"] >> nth=-1'); await p2.click('[data-go="area:math"]'); await toGame(p2, "play:times");
    if (!(await p2.$('[data-go="lv:times:2"]')) || !(await p2.$('[data-go="lv:times:3"]')) || (await p2.$('[data-go="lv:times:4"]'))) fail(vp.name, "jump", "跳級後打開的關卡不對");
    else console.log("  ✓ 全對跳級：第 3 關直接打開");
    await c2.close();
  }
}

// 離線：裝好 service worker 之後拔掉網路，還是能選公主、開遊戲、看到圖
if (!process.env.UNIT && (!only || only === "desktop") && (!process.env.SHARD || process.env.SHARD.startsWith("1/"))) {
  const octx = await browser.newContext({ viewport: { width: 1024, height: 768 } }); octx.setDefaultTimeout(150000);
  const op = await octx.newPage();
  op.on("pageerror", (e) => fail("offline", "pageerror", e.message));
  await op.goto(BASE + "?sw=1");
  await op.waitForSelector(".hero-pick");
  const want = (fs.readFileSync(path.join(root, "sw.js"), "utf8").match(/const FILES = (\[[\s\S]*?\]);/) || [])[1];
  const nFiles = want ? JSON.parse(want).length : 0;
  await op.evaluate(() => navigator.serviceWorker.ready);
  await op.waitForFunction(async (n) => { const k = await caches.keys(); if (!k.length) return false; return (await (await caches.open(k[0])).keys()).length >= n; }, nFiles, { timeout: 30000 })
    .catch(() => fail("offline", "cache", "離線檔案沒有全部存好"));
  await octx.setOffline(true);
  await op.reload();
  await op.waitForSelector(".hero-pick", { timeout: 10000 }).catch(() => fail("offline", "reload", "離線時打不開首頁"));
  await op.click('[data-hero="princess-1"]');
  await op.click('[data-go="area:eng"]'); await toGame(op, "play:wardrobe"); await op.click('[data-go="lv:wardrobe:1"]');
  await op.waitForSelector(".intro img");
  await op.waitForFunction(() => [...document.querySelectorAll(".intro img")].every((i) => i.complete && i.naturalWidth > 0), undefined, { timeout: 20000 })
    .catch(() => fail("offline", "images", "離線時圖片沒有出來"));
  await op.click("#goBtn");
  await op.waitForSelector(".opt");
  console.log(`
✓ 離線也能玩（快取 ${nFiles} 個檔案）`);
  await octx.close();
}
await browser.close();
server.close();

console.log(problems.length ? `\n共 ${problems.length} 個問題` : "\n全部通過 ✅");
process.exit(problems.length ? 1 : 0);
