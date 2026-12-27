// 整合測試：用 headless Chrome（CDP）打開本機頁面
// 執行：node --test tests/integration.test.js
// 需要本機預覽 http://127.0.0.1:8877/web/ 與 Chrome 遠端除錯埠（預設 9444）
const test = require("node:test");
const assert = require("node:assert/strict");

const BASE = process.env.SITE_URL || "http://127.0.0.1:8877/web/";
const CDP = process.env.CDP_URL || "http://127.0.0.1:9444";

async function open(width, height, mobile) {
  const res = await fetch(CDP + "/json/new?about:blank", { method: "PUT" });
  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") errors.push(msg.params.args.map((a) => a.value ?? a.description).join(" "));
    if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") errors.push(msg.params.entry.text + " " + (msg.params.entry.url || ""));
  };
  const send = (method, params = {}) => new Promise((resolve) => { id += 1; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ev = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
    return r.result?.result?.value;
  };
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  const goto = async () => {
    await send("Page.navigate", { url: BASE + "?v=" + Date.now() });
    for (let i = 0; i < 80; i++) {
      await sleep(250);
      if ((await ev("document.body.dataset.ready || ''")) === "true") break;
    }
    await sleep(1500);
  };
  const close = async () => { await fetch(CDP + "/json/close/" + target.id); ws.close(); };
  return { ev, sleep, goto, close, errors };
}

const clickTurtleInTable = (name) =>
  "[...document.querySelectorAll('.exposure-turtle-btn')].find(x => x.textContent.trim() === '" + name + "').click()";

test("桌機：頁面載入完成且沒有 JS 錯誤", async () => {
  const p = await open(1440, 900, false);
  try {
    await p.goto();
    assert.equal(await p.ev("document.body.dataset.ready"), "true");
    assert.equal(await p.ev("document.querySelectorAll('#exposure-table-body tr').length"), 12);
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("桌機：年份篩選 2017 會更新狀態文字", async () => {
  const p = await open(1440, 900, false);
  try {
    await p.goto();
    const before = await p.ev("document.querySelector('#view-status').textContent");
    await p.ev("document.querySelector('.year-btn[data-year=\"2017\"]').click()");
    await p.sleep(1200);
    const after = await p.ev("document.querySelector('#view-status').textContent");
    assert.notEqual(after, before);
    assert.match(after, /2017/);
    assert.equal(await p.ev("document.querySelector('.year-btn[data-year=\"2017\"]').getAttribute('aria-pressed')"), "true");
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("桌機：點明細表 Oki-8 開啟資料卡，三項暴露指標正確且不用捲就看得到", async () => {
  const p = await open(1440, 900, false);
  try {
    await p.goto();
    await p.ev(clickTurtleInTable("Oki-8"));
    await p.sleep(1500);
    const r = await p.ev("(() => { const c = document.querySelector('#info-card'); const cr = c.getBoundingClientRect(); const vis = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.top >= cr.top && b.bottom <= cr.bottom + 1; }; return { hidden: c.hidden, name: document.querySelector('#info-name').textContent, hits: document.querySelector('#info-exp-hits').textContent, ratio: document.querySelector('#info-exp-ratio').textContent, runs: document.querySelector('#info-exp-runs').textContent, dupRow: !!document.querySelector('#info-exp-aligned-days'), visHits: vis('#info-exp-hits'), visRatio: vis('#info-exp-ratio'), visRuns: vis('#info-exp-runs'), scrollTop: c.scrollTop }; })()");
    assert.equal(r.hidden, false);
    assert.equal(r.name, "Oki-8");
    assert.match(r.hits, /^49 次/);
    assert.match(r.ratio, /^23\.6%（49 ÷ 208 天）/);
    assert.match(r.runs, /同月對齊：有，6 段，最長 19 天/);
    assert.equal(r.dupRow, false, "重複的「同月高密度天數」列應已刪除");
    assert.equal(r.scrollTop, 0);
    assert.ok(r.visHits && r.visRatio && r.visRuns, "三項指標應在資料卡可視範圍內");
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("桌機：Ich-1 資料卡顯示跨年參考（非同期）指標", async () => {
  const p = await open(1440, 900, false);
  try {
    await p.goto();
    await p.ev(clickTurtleInTable("Ich-1"));
    await p.sleep(1500);
    const r = await p.ev("({hits: document.querySelector('#info-exp-hits').textContent, hitsLabel: document.querySelector('#info-exp-hits-label').textContent, ratio: document.querySelector('#info-exp-ratio').textContent, runs: document.querySelector('#info-exp-runs').textContent})");
    assert.match(r.hits, /^30 次/);
    assert.match(r.hitsLabel, /跨年參考/);
    assert.match(r.ratio, /^18\.8%（30 ÷ 160 天）/);
    assert.match(r.runs, /跨年參考（非同期）：有，7 段，最長 8 天/);
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("桌機：圖例有「紅點顏色越深」說明，提醒保留資料限制", async () => {
  const p = await open(1440, 900, false);
  try {
    await p.goto();
    const legend = await p.ev("document.querySelector('.legend').innerText");
    assert.match(legend, /紅點顏色越深 = 該段路徑經過的漁船作業密度越高/);
    const reminder = await p.ev("document.querySelector('.reminder-card').innerText");
    for (const s of ["探索性分析", "12 隻", "2017–2018", "非即時", "相關性不等於因果", "相對"]) {
      assert.ok(reminder.includes(s), "提醒缺少：" + s);
    }
    const finding = await p.ev("document.querySelector('#finding-title').closest('article').innerText");
    assert.match(finding, /我們用 12 隻日本蠵龜 2015–2019 年的歷史路徑/);
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("手機 390px：研究發現、明細表、小龜提醒沒有整頁橫向溢出", async () => {
  const p = await open(390, 844, true);
  try {
    await p.goto();
    const r = await p.ev("(() => { const de = document.documentElement; const right = (s) => Math.round(document.querySelector(s).getBoundingClientRect().right); const wrap = document.querySelector('.exposure-table-wrap'); return { cw: de.clientWidth, sw: de.scrollWidth, story: right('.story-grid'), finding: right('.story-grid > article'), reminder: right('.reminder-card'), tableWrapRight: Math.round(wrap.getBoundingClientRect().right), tableScrollable: wrap.scrollWidth > wrap.clientWidth }; })()");
    assert.ok(r.sw <= r.cw, "整頁 scrollWidth " + r.sw + " > clientWidth " + r.cw);
    assert.ok(r.finding <= r.cw, "研究發現右側 " + r.finding + " 超出 " + r.cw);
    assert.ok(r.reminder <= r.cw, "小龜提醒右側 " + r.reminder + " 超出 " + r.cw);
    assert.ok(r.tableWrapRight <= r.cw, "明細表容器右側超出頁面");
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("手機 390px：點海龜後資料卡直接看得到三項暴露指標", async () => {
  const p = await open(390, 844, true);
  try {
    await p.goto();
    await p.ev(clickTurtleInTable("Oki-8"));
    await p.sleep(2200);
    const r = await p.ev("(() => { const c = document.querySelector('#info-card'); const cr = c.getBoundingClientRect(); const ctl = document.querySelector('#controls').getBoundingClientRect(); const topLimit = Math.max(cr.top, ctl.bottom); const vis = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.top >= topLimit - 1 && b.bottom <= cr.bottom + 1 && b.right <= cr.right + 1; }; return { hidden: c.hidden, hits: document.querySelector('#info-exp-hits').textContent, ratio: document.querySelector('#info-exp-ratio').textContent, visHits: vis('#info-exp-hits'), visRatio: vis('#info-exp-ratio'), visRuns: vis('#info-exp-runs'), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; })()");
    assert.equal(r.hidden, false);
    assert.match(r.hits, /^49 次/);
    assert.match(r.ratio, /^23\.6%/);
    assert.ok(r.visHits && r.visRatio && r.visRuns, "手機資料卡三項指標應直接可見：" + JSON.stringify(r));
    assert.ok(r.sw <= r.cw);
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});
