// 唸題目的聲音測試：用假的語音引擎模擬各種裝置。用法：node tests/voice.mjs
import { chromium } from "playwright"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp" };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(0);
await new Promise((r) => srv.once("listening", r));
const BASE = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch();
fs.mkdirSync(path.join(root, "tests", "screenshots"), { recursive: true });
let bad = 0; const check = (ok, name, info = "") => { if (!ok) bad++; console.log(`${ok ? "✓" : "✗"} ${name} ${ok ? "" : info}`); };
// mode: ok | firstSilent (the chosen voice never starts) | dead (nothing ever starts) | none (no speech at all)
const fake = (mode) => {
  const log = window.__said = []; window.__mode = mode;
  if (mode === "none") { delete window.speechSynthesis; delete Window.prototype.speechSynthesis; delete window.SpeechSynthesisUtterance; return; }
  let cur = null, lastCancel = -1e9;
  const voice = { name: "假中文", lang: "zh-TW", localService: true };
  const eng = { paused: false, getVoices: () => [voice, { name: "fake en", lang: "en-US", localService: true }], addEventListener() {}, resume() {}, get speaking() { return !!cur; }, pending: false,
    cancel() { lastCancel = performance.now(); const u = cur; cur = null; if (u) setTimeout(() => u.onerror?.({ error: "interrupted" }), 0); },
    speak(u) {
      const e = { text: u.text, lang: u.lang, voice: u.voice?.name || null, started: false, ended: false }; log.push(e);
      if (performance.now() - lastCancel < 30) { e.dropped = true; return; } // like Chrome and Safari: dropped right after cancel()
      if (window.__mode === "dead" || (window.__mode === "firstSilent" && u.voice)) { cur = u; return; }
      cur = u; setTimeout(() => { if (cur !== u) return; e.started = true; u.onstart?.(); setTimeout(() => { if (cur !== u) return; cur = null; e.ended = true; u.onend?.(); }, 900); }, 20);
    } };
  Object.defineProperty(window, "speechSynthesis", { value: eng, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.voice = null; } };
};
async function open(mode, unit, lv, size) {
  const c = await b.newContext({ viewport: size || { width: 390, height: 800 }, serviceWorkers: "block" }), p = await c.newPage(); c.setDefaultTimeout(60000);
  p.on("pageerror", (e) => check(false, "pageerror", e.message));
  await p.addInitScript(fake, mode);
  await p.addInitScript(() => localStorage.setItem("kidsLearn.v1", JSON.stringify({ hero: "princess-2", unlockAll: true })));
  await p.goto(BASE);
  if (unit) { await p.evaluate((d) => { const e = document.createElement("button"); e.dataset.go = d; document.body.appendChild(e); e.click(); e.remove(); }, `lv:${unit.id}:${lv}`); await p.click("#goBtn"); await p.waitForSelector(".question"); }
  return { p, c, said: () => p.evaluate(() => window.__said) };
}
const bus = { id: "bus" }, lis = { id: "listen-animals" };
{ const { p, c, said } = await open("ok", bus, 1); await p.waitForTimeout(600); await p.click("[data-read]"); await p.waitForTimeout(600);
  const l = (await said()).at(-1); check(l.started && /公車|車/.test(l.text), "正常裝置：自動唸到一半按按鈕，會重新唸題目", JSON.stringify(l)); await c.close(); }
{ const { p, c, said } = await open("ok", lis, 1); await p.waitForTimeout(600); const n = (await said()).length; await p.click("[data-read]"); await p.waitForTimeout(1300);
  const l = (await said()).slice(n); check(l.length === 1 && l[0].lang === "zh-TW" && l[0].ended, "英文聽力題：按按鈕時英文不會插進來切掉中文", JSON.stringify(l)); await c.close(); }
{ const { p, c, said } = await open("ok", lis, 1); await p.waitForTimeout(2600);
  const l = await said(); check(l.at(-1).lang === "en-US" && l.at(-1).ended, "英文聽力題：沒按按鈕時，唸完中文會接著唸英文", JSON.stringify(l)); await c.close(); }
{ const { p, c, said } = await open("firstSilent", bus, 1); await p.click("[data-read]"); await p.waitForTimeout(4200);
  const l = (await said()).at(-1); check(l.started && !l.voice, "選到的語音沒出聲：自動換預設語音", JSON.stringify(l)); check(!(await p.$(".modal-back.voice")), "換語音成功時不跳說明"); await c.close(); }
for (const mode of ["dead", "none"]) { const { p, c } = await open(mode, bus, 1); check(!(await p.$(".modal-back.voice")), `${mode}：沒按按鈕時不跳說明`); await p.click("[data-read]"); await p.waitForSelector(".modal-back.voice", { timeout: 15000 }).catch(() => {});
  check(!!(await p.$(".modal-back.voice")), `${mode}：完全沒聲音時跳出說明`); await p.screenshot({ path: path.join(root, "tests", "screenshots", `voice-${mode}.png`) }); await p.click("#vClose"); await p.click('.opt[data-correct="1"]'); await p.waitForSelector('.qcount:text-is("2 / 10")'); check(true, `${mode}：關掉說明後可以繼續玩`); await c.close(); }
{ const { p, c } = await open("ok"); await p.click('[data-go="parent"]'); await p.click("#voiceBtn"); await p.waitForTimeout(300); check(/正在播放（假中文）/.test(await p.textContent("#vState")), "家長小角落可以測試聲音"); await c.close(); }
// 每個遊戲每一關都有文字可唸
{ const { p, c, said } = await open("ok"); const empty = []; let n = 0;
  const areas = ["math", "eng", "zh", "life"], ids = new Set();
  for (const a of areas) { await p.evaluate((x) => { document.querySelector('[data-go="home"]')?.click(); document.querySelector(`[data-go="area:${x}"]`).click(); }, a);
    const tabs = await p.$$eval("[data-tab]", (e) => e.map((x) => x.dataset.tab));
    for (const t of tabs.length ? tabs : [null]) { if (t) await p.click(`[data-tab="${t}"]`); for (const g of await p.$$eval('[data-area-page] [data-go^="play:"]', (e) => e.map((x) => x.dataset.go))) ids.add(g.slice(5)); } }
  for (const id of ids) for (const lv of [1, 2, 3, 4]) {
    const r = await p.evaluate(async ([id, lv]) => { const go = (d) => { const e = document.createElement("button"); e.dataset.go = d; document.body.appendChild(e); e.click(); e.remove(); }; go(`lv:${id}:${lv}`); const g = document.getElementById("goBtn"); if (!g) return "no start"; g.click(); if (!document.querySelector(".question")) return "skip"; window.__said.length = 0; document.querySelector(".buddy-row [data-read]").click(); await new Promise((r) => setTimeout(r, 130)); return window.__said.some((s) => /[\u4e00-\u9fff]|[a-z]{2}/i.test(s.text)) ? "ok" : "empty"; }, [id, lv]);
    n++; if (r !== "ok" && r !== "skip") empty.push(`${id}:${lv} ${r}`);
  }
  check(!empty.length && n > 500, `${ids.size} 個遊戲、${n} 關按按鈕都有文字可唸`, empty.join(", ")); await c.close(); }
await b.close(); srv.close(); console.log(bad ? `\n${bad} 個問題 ❌` : "\n全部通過 ✅"); process.exit(bad ? 1 : 0);
