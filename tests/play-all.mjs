// 自動把每個小遊戲的每一關各玩一輪（桌機 + 手機 + 平板），檢查 JS 錯誤、對外連線、跑版與按鈕大小。
// 用法：npm install && npx playwright install chromium && node tests/play-all.mjs
import { chromium, devices } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shots = path.join(root, "tests", "screenshots");
fs.mkdirSync(shots, { recursive: true });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".mp3": "audio/mpeg" };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const BASE = `http://127.0.0.1:${server.address().port}/`;

const MATH = ["count", "add10", "add20", "compare", "shapes", "clock"];
const CATS = ["animals", "colors", "fruits", "numbers"];
const UNITS = [
  ...MATH.map((u) => ({ id: u, path: ["area:math", `play:${u}`] })),
  { id: "letters", path: ["area:eng", "play:letters"] },
  ...CATS.map((c) => ({ id: `words-${c}`, path: ["area:eng", "cats:words", `play:words-${c}`] })),
  ...CATS.map((c) => ({ id: `listen-${c}`, path: ["area:eng", "cats:listen", `play:listen-${c}`] })),
];
const LEVELS = [1, 2, 3];
const ROUNDS = UNITS.length * LEVELS.length;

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

const browser = await chromium.launch();
for (const vp of VIEWPORTS.filter((v) => !only || v.name === only)) {
  console.log(`\n=== ${vp.name} ===`);
  const ctx = await browser.newContext(vp.opts);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => fail(vp.name, "pageerror", e.message));
  page.on("request", (r) => { const url = r.url(); if (!url.startsWith(BASE) && !/^(data|blob):/.test(url)) fail(vp.name, "network", `對外連線 ${url}`); });
  page.on("console", (m) => { if (m.type() === "error" && !/404|Failed to load resource/.test(m.text())) fail(vp.name, "console", m.text()); });
  await page.clock.install();
  await page.goto(BASE);
  await page.waitForSelector(".area-btn");
  await layoutCheck(page, vp.name, "home");
  await page.screenshot({ path: path.join(shots, `${vp.name}-home.png`), fullPage: true });
  const startStars = +(await page.textContent("#starCount"));

  for (const u of UNITS) for (const lv of LEVELS) {
    const where = `${u.id} 第${lv}關`;
    await page.evaluate(() => document.querySelector('[data-go="home"]')?.click());
    for (const step of u.path) await page.click(`[data-go="${step}"]`);
    if (lv === 1) {
      await layoutCheck(page, vp.name, `${u.id} 選關`);
      if (await page.$(`[data-go="lv:${u.id}:2"]`)) fail(vp.name, where, "第 2 關一開始就打開了");
    }
    await page.click(`[data-go="lv:${u.id}:${lv}"]`);
    let wrongs = 0;
    for (let q = 1; q <= 10; q++) {
      await page.waitForSelector(`.qcount:text-is("${q} / 10")`, { timeout: 5000 });
      const opts = await page.$$(".opt");
      const nCorrect = await page.$$eval('.opt[data-correct="1"]', (e) => e.length);
      const dupes = await page.$$eval(".opt", (e) => e.length - new Set(e.map((x) => x.textContent.trim() + (x.getAttribute("aria-label") || "") + x.querySelector("svg")?.outerHTML)).size);
      if (opts.length < 3 || nCorrect !== 1 || dupes) fail(vp.name, `${where} Q${q}`, `選項數 ${opts.length}、正解數 ${nCorrect}、重複 ${dupes}`);
      if (q === 2 || q === 7) await layoutCheck(page, vp.name, `${where} Q${q}`);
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
        await page.click('.opt[data-correct="1"]');
        await page.waitForSelector(".celebrate .praise");
        await page.clock.runFor(1500);
      }
    }
    await page.waitForSelector(".result", { timeout: 5000 });
    const line = await page.textContent(".result .line");
    if (!line.includes(`答對 ${10 - wrongs} / 10`)) fail(vp.name, where, `結果不符: ${line}`);
    if (await page.$eval("#gifts", (g) => getComputedStyle(g).display !== "none")) fail(vp.name, where, "寶箱還沒打開就看到貼紙");
    await page.click("#chest");
    await page.waitForSelector(".reward.sticker-new", { state: "visible", timeout: 3000 }).catch(() => fail(vp.name, where, "打開寶箱後沒有貼紙"));
    if (lv < 3 && !(await page.$(`[data-go="lv:${u.id}:${lv + 1}"]`))) fail(vp.name, where, "沒有解鎖下一關");
    await layoutCheck(page, vp.name, `${where} 結果`);
    if (await page.$(".princess-new")) await page.screenshot({ path: path.join(shots, `${vp.name}-result-princess.png`), fullPage: true });
    console.log(`  ✓ ${where}: ${line.trim()}`);
  }

  // 星星有存進 localStorage、重新整理後還在
  await page.reload();
  await page.waitForSelector("#starCount");
  const stars = +(await page.textContent("#starCount"));
  if (stars !== startStars + ROUNDS * 3) fail(vp.name, "stars", `星星 ${stars}，預期 ${startStars + ROUNDS * 3}`);
  else console.log(`  ✓ 星星 ${stars}（重新整理後保留）`);

  // 收藏冊：公主與貼紙
  await layoutCheck(page, vp.name, "首頁（有進度）");
  await page.screenshot({ path: path.join(shots, `${vp.name}-home-progress.png`), fullPage: true });
  await page.click(".collect-btn");
  await page.waitForSelector(".cards.princesses");
  const princesses = await page.$$eval("[data-friend]:not(.locked)", (e) => e.length);
  const stickers = await page.$$eval(".card.sticker:not(.locked)", (e) => e.length);
  const fallbacks = await page.$$eval(".card .emoji-pic", (e) => e.length);
  if (princesses !== 10) fail(vp.name, "collection", `解鎖好朋友 ${princesses}，預期 10`);
  // 選夥伴、換背景
  await page.click('[data-buddy="idol-1"]');
  if ((await page.getAttribute('[data-buddy="idol-1"]', "aria-pressed")) !== "true") fail(vp.name, "buddy", "選夥伴沒有成功");
  for (const t of ["ice", "stage", "adventure"]) {
    await page.click(`[data-theme-pick="${t}"]`);
    await page.waitForFunction((t) => document.body.dataset.theme === t && getComputedStyle(document.body).getPropertyValue("--bg").includes(t), t);
    await page.screenshot({ path: path.join(shots, `${vp.name}-theme-${t}.png`) });
  }
  await page.waitForSelector(".themes");
  if (stickers < 15) fail(vp.name, "collection", `貼紙只有 ${stickers} 張`);
  if (fallbacks) fail(vp.name, "collection", `${fallbacks} 張圖沒有載入（改用 emoji）`);
  await layoutCheck(page, vp.name, "收藏冊");
  await page.screenshot({ path: path.join(shots, `${vp.name}-collection.png`), fullPage: true });
  console.log(`  ✓ 收藏冊：好朋友 ${princesses}/11、貼紙 ${stickers}/20、夥伴與背景主題`);
  await page.click('[data-go="home"]');

  // 計時挑戰模式
  await page.click("#tTimer");
  await page.click('[data-go="area:math"]');
  await page.click('[data-go="play:count"]');
  await page.click('[data-go="lv:count:1"]');
  await page.waitForSelector("#timer");
  if (!(await page.$('.buddy img[src*="idol-1"]'))) fail(vp.name, "buddy", "遊戲中沒有看到選的夥伴");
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
  if (rows !== UNITS.length) fail(vp.name, "parent", `單元列數 ${rows}`);
  const pct = await page.$$eval(".stat-row .pct", (r) => r.map((x) => x.textContent.trim()));
  if (pct.some((p) => !/%/.test(p))) fail(vp.name, "parent", `有單元沒有答對率: ${pct.join(",")}`);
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
  await page.click('[data-go="area:math"]');
  await page.click('[data-go="play:clock"]');
  if (!(await page.$('[data-go="lv:clock:3"]'))) fail(vp.name, "unlockAll", "全部解鎖後第 3 關沒有打開");
  else console.log("  ✓ 家長小角落：重設、全部解鎖");

  await ctx.close();
}
await browser.close();
server.close();

console.log(problems.length ? `\n共 ${problems.length} 個問題` : "\n全部通過 ✅");
process.exit(problems.length ? 1 : 0);
