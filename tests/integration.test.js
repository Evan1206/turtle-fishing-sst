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
  if (mobile) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const tap = async (x, y) => {
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await sleep(70);
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  return { ev, sleep, goto, close, errors, tap };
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
    assert.match(r.hits, /^49 天/);
    assert.match(r.ratio, /^23\.6%（49 ÷ 208 天）/);
    assert.match(r.runs, /2017–2018 同一月份：有，6 段，最長 19 天/);
    assert.equal(r.dupRow, false, "重複的「同月高密度天數」列應已刪除");
    assert.equal(r.scrollTop, 0);
    assert.ok(r.visHits && r.visRatio && r.visRuns, "三項指標應在資料卡可視範圍內");
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("桌機：Ich-1 資料卡顯示其他年份比對指標", async () => {
  const p = await open(1440, 900, false);
  try {
    await p.goto();
    await p.ev(clickTurtleInTable("Ich-1"));
    await p.sleep(1500);
    const r = await p.ev("({hits: document.querySelector('#info-exp-hits').textContent, hitsLabel: document.querySelector('#info-exp-hits-label').textContent, ratio: document.querySelector('#info-exp-ratio').textContent, runs: document.querySelector('#info-exp-runs').textContent})");
    assert.match(r.hits, /^30 天/);
    assert.match(r.hitsLabel, /比對/);
    assert.match(r.ratio, /^18\.8%（30 ÷ 160 天）/);
    assert.match(r.runs, /用 2017–2018 熱區比對：有，7 段，最長 8 天/);
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("桌機：圖例有「紅點越深」白話說明，提醒保留資料限制", async () => {
  const p = await open(1440, 900, false);
  try {
    await p.goto();
    const legend = await p.ev("document.querySelector('.legend').innerText");
    assert.match(legend, /紅點越深＝經過的漁船工作時間越長/);
    assert.match(await p.ev("document.querySelector('.legend').textContent"), /小船只是裝飾/);
    for (const s of ["同月", "非同期", "格·月", "暴露"]) assert.ok(!legend.includes(s), "圖例仍有難懂詞：" + s);
    const reminder = await p.ev("document.querySelector('.reminder-card').innerText");
    for (const s of ["探索性分析", "樣本只有 12 隻", "漁船資料只有 2017–2018", "不是即時資料", "不等於海龜被抓到", "相關性不等於因果", "「相對」而非「絕對」"]) {
      assert.ok(reminder.includes(s), "提醒缺少：" + s);
    }
    const finding = await p.ev("document.querySelector('#finding-title').closest('article').innerText");
    assert.match(finding, /我們把 12 隻日本蠵龜 2015–2019 年游過的路/);
    const guide = await p.ev("document.querySelector('.guide-card').innerText");
    assert.ok(!guide.includes("滑鼠"), "說明不應寫滑鼠");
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
    const r = await p.ev("(() => { const c = document.querySelector('#info-card'); const cr = c.getBoundingClientRect(); const ctl = document.querySelector('#controls').getBoundingClientRect(); const topLimit = Math.max(cr.top, ctl.bottom); const vis = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.top >= topLimit - 1 && b.bottom <= cr.bottom + 1 && b.right <= cr.right + 1; }; return { hidden: c.hidden, hits: document.querySelector('#info-exp-hits').textContent, ratio: document.querySelector('#info-exp-ratio').textContent, visHits: vis('#info-exp-hits'), visRatio: vis('#info-exp-ratio'), visRuns: vis('#info-exp-runs-short'), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; })()");
    assert.equal(r.hidden, false);
    assert.match(r.hits, /^49 天/);
    assert.match(r.ratio, /^23\.6%/);
    assert.ok(r.visHits && r.visRatio && r.visRuns, "手機資料卡三項指標應直接可見：" + JSON.stringify(r));
    assert.ok(r.sw <= r.cw);
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

// ---------- 手機卡片關閉與漁船圖層 ----------
const scrollMapIntoView = "(() => { const t = document.querySelector('#map').getBoundingClientRect().top + scrollY; window.scrollTo(0, t - 8); })()";

async function waitMarkers(p) {
  await p.ev(scrollMapIntoView);
  for (let i = 0; i < 40; i++) {
    await p.sleep(700);
    const n = await p.ev("document.querySelectorAll('#map .turtle-marker.is-animating-hidden').length");
    if (n === 0 && i > 3) break;
  }
  await p.sleep(800);
}

// 找一個目前點得到的海龜圖示（地圖上的海龜或正在游的海龜）
const findTurtle = (name) => `(() => {
  const want = ${JSON.stringify(name || "")};
  const ms = [...document.querySelectorAll('#map .turtle-marker')].filter((m) => !m.classList.contains('is-animating-hidden'));
  for (const m of ms) {
    if (want && m.textContent.trim() !== want) continue;
    const r = m.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cy < 0 || cy > innerHeight || cx < 0 || cx > innerWidth) continue;
    const h = document.elementFromPoint(cx, cy);
    if (h && h.closest('.turtle-marker') === m) return { name: m.textContent.trim(), c: [cx, cy] };
  }
  return null;
})()`;

const findBlank = `(() => {
  const m = document.querySelector('#map').getBoundingClientRect();
  for (let y = Math.max(m.top, 0) + 6; y < Math.min(m.bottom, innerHeight) - 6; y += 6) {
    for (let x = m.left + 6; x < m.right - 6; x += 6) {
      const h = document.elementFromPoint(x, y);
      if (!h || !h.closest('#map')) continue;
      if (h.closest('.info-card, .turtle-marker, .turtle-dock, .leaflet-control, .leaflet-marker-icon, .follow-hud, .empty-state, .controls, #controls, .leaflet-tooltip, .leaflet-popup')) continue;
      if (!(h.tagName === 'CANVAS' || h.classList.contains('leaflet-container') || h.closest('.leaflet-pane'))) continue;
      return [x, y];
    }
  }
  return null;
})()`;

const cardState = `(() => {
  const card = document.querySelector('#info-card');
  const c = document.querySelector('#info-close');
  const cr = c.getBoundingClientRect();
  const hit = document.elementFromPoint(cr.left + cr.width / 2, cr.top + cr.height / 2);
  const dock = document.querySelector('#turtle-dock');
  const dr = dock.getBoundingClientRect();
  return {
    hidden: card.hidden,
    name: document.querySelector('#info-name').textContent,
    closeHit: !card.hidden && !!hit && (hit === c || c.contains(hit)),
    closeCenter: [cr.left + cr.width / 2, cr.top + cr.height / 2],
    dockVisible: getComputedStyle(dock).display !== 'none' && dr.bottom > 0 && dr.top < innerHeight,
    fishingChecked: document.querySelector('#toggle-fishing').checked,
    boats: [...document.querySelectorAll('.boat-marker')].filter((b) => getComputedStyle(b).display !== 'none').length,
  };
})()`;

async function openCardByDock(p, name) {
  await p.ev("[...document.querySelectorAll('#turtle-buttons .dock-avatar-btn')].find(b => b.textContent.trim() === '" + name + "').click()");
  await p.sleep(2500);
  await p.ev(scrollMapIntoView);
  await p.sleep(600);
}

for (const [W, H] of [[390, 664], [360, 640]]) {
  test("手機 " + W + "×" + H + "：卡片打開時 × 看得到、點得到（elementFromPoint）", async () => {
    const p = await open(W, H, true);
    try {
      await p.goto();
      await waitMarkers(p);
      await openCardByDock(p, "Oki-8");
      const s = await p.ev(cardState);
      assert.equal(s.hidden, false, "資料卡應打開");
      assert.equal(s.closeHit, true, "× 中心點被其他元素蓋住：" + JSON.stringify(s));
      assert.equal(s.dockVisible, true, "卡片開著時底部頭像列應保留");
      await p.tap(s.closeCenter[0], s.closeCenter[1]);
      await p.sleep(1200);
      assert.equal((await p.ev(cardState)).hidden, true, "點 × 應關閉資料卡");
      assert.deepEqual(p.errors, []);
    } finally { await p.close(); }
  });
}

test("手機 390×664：點地圖空白處會關閉資料卡", async () => {
  const p = await open(390, 664, true);
  try {
    await p.goto();
    await waitMarkers(p);
    await openCardByDock(p, "Oki-8");
    assert.equal((await p.ev(cardState)).hidden, false);
    const blank = await p.ev(findBlank);
    assert.ok(blank, "找不到可點的地圖空白處");
    await p.tap(blank[0], blank[1]);
    await p.sleep(1500);
    assert.equal((await p.ev(cardState)).hidden, true, "點空白處應關閉資料卡");
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("手機 390×844：再點同一隻海龜會關閉資料卡", async () => {
  const p = await open(390, 844, true);
  try {
    await p.goto();
    await waitMarkers(p);
    const first = await p.ev(findTurtle(""));
    assert.ok(first, "找不到可點的海龜");
    await p.tap(first.c[0], first.c[1]);
    await p.sleep(3000);
    const opened = await p.ev(cardState);
    assert.equal(opened.hidden, false, "點海龜應打開資料卡");
    let same = null;
    for (let i = 0; i < 20 && !same; i++) {
      same = await p.ev(findTurtle(opened.name));
      if (!same) await p.sleep(700);
    }
    assert.ok(same, "找不到同一隻海龜的圖示：" + opened.name);
    await p.tap(same.c[0], same.c[1]);
    await p.sleep(1500);
    assert.equal((await p.ev(cardState)).hidden, true, "再點同一隻海龜應關閉資料卡");
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("手機 390×844：單選海龜時漁船熱區仍依開關顯示", async () => {
  const p = await open(390, 844, true);
  try {
    await p.goto();
    await waitMarkers(p);
    const before = await p.ev(cardState);
    assert.equal(before.fishingChecked, true);
    assert.ok(before.boats > 0, "全部海龜時應有漁船圖層");
    await openCardByDock(p, "Oki-8");
    const single = await p.ev(cardState);
    assert.equal(single.hidden, false);
    assert.equal(single.fishingChecked, true, "開關應維持開啟");
    assert.ok(single.boats > 0, "單選海龜時漁船圖層不應消失");
    await p.ev("document.querySelector('#toggle-fishing').click()");
    await p.sleep(1000);
    const off = await p.ev(cardState);
    assert.equal(off.fishingChecked, false);
    assert.equal(off.boats, 0, "關閉開關後漁船圖層應消失");
    await p.ev("document.querySelector('#toggle-fishing').click()");
    await p.sleep(1000);
    assert.ok((await p.ev(cardState)).boats > 0, "重新開啟後漁船圖層應回來");
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("手機 390×664：播放列顯示目前期間", async () => {
  const p = await open(390, 664, true);
  try {
    await p.goto();
    await waitMarkers(p);
    await openCardByDock(p, "Oki-8");
    const hud = await p.ev("document.querySelector('#follow-hud').innerText");
    assert.match(hud, /全部年份|20\d\d/);
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

test("手機 390×844：圖例顯示漁船顏色與虛線的白話說明", async () => {
  const p = await open(390, 844, true);
  try {
    await p.goto();
    await p.ev(scrollMapIntoView);
    await p.ev("document.querySelector('#legend-toggle').click()");
    assert.equal(await p.ev("document.querySelector('#legend-toggle').getAttribute('aria-expanded')"), "true");
    const legend = await p.ev("document.querySelector('.legend').innerText");
    assert.match(legend, /顏色＝累計作業小時，不是船的數量；小船只是裝飾/);
    await p.ev("document.querySelector('#legend-toggle').click()");
    assert.equal(await p.ev("document.querySelector('#legend-toggle').getAttribute('aria-expanded')"), "false");
    assert.match(legend, /紅點越深＝經過的漁船工作時間越長/);
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); }
});

for (const [W, H] of [[360, 640], [390, 664]]) {
  test("手機 " + W + "×" + H + "：三項主要指標完整可見，地圖至少露出 120px", async () => {
    const p = await open(W, H, true);
    try {
      await p.goto();
      await openCardByDock(p, "Oki-8");
      await p.ev("window.scrollTo({top: document.querySelector('#map').getBoundingClientRect().top + scrollY, behavior:'instant'})");
      await p.sleep(500);
      const measure = `(() => {
        const card = document.querySelector('#info-card');
        const cr = card.getBoundingClientRect();
        const body = card.querySelector('.info-card-body').getBoundingClientRect();
        const rows = [...card.querySelectorAll('.info-exp-new')].map(row => {
          const dt = row.querySelector('dt');
          const dd = [...row.querySelectorAll('dd')].find(e => getComputedStyle(e).display !== 'none');
          const r = row.getBoundingClientRect();
          const within = (e, b) => e.left >= b.left - 1 && e.right <= b.right + 1 && e.top >= b.top - 1 && e.bottom <= b.bottom + 1;
          const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
          const points = [];
          for (const el of [dt, dd]) {
            const range = document.createRange();
            range.selectNodeContents(el);
            for (const t of range.getClientRects()) {
              if (t.width < 1 || t.height < 1) continue;
              for (const [x,y] of [[t.left+1,t.top+1],[t.right-1,t.top+1],[t.left+1,t.bottom-1],[t.right-1,t.bottom-1],[(t.left+t.right)/2,(t.top+t.bottom)/2]]) {
                const h = document.elementFromPoint(x,y);
                points.push(!!h && (h === el || el.contains(h)));
              }
            }
          }
          return {
            label: dt.textContent.trim(), value: dd ? dd.textContent.trim() : '',
            full: r.width > 0 && r.height > 0 && within(r, viewport) && within(r, cr) && within(r, body),
            unobstructed: points.length > 0 && points.every(Boolean),
            font: Math.min(parseFloat(getComputedStyle(dt).fontSize), dd ? parseFloat(getComputedStyle(dd).fontSize) : 0),
            rect: [r.left,r.top,r.right,r.bottom].map(Math.round)
          };
        });
        const m = document.querySelector('#map').getBoundingClientRect();
        const d = document.querySelector('#turtle-dock').getBoundingClientRect();
        const top = Math.max(0, cr.bottom, m.top);
        const bottom = Math.min(innerHeight, d.top, m.bottom);
        let clearRows = 0;
        for (let y = Math.ceil(top); y < Math.floor(bottom); y++) {
          const h = document.elementFromPoint(m.left + 12, y);
          if (h && h.closest('#map') && !h.closest('.info-card,.turtle-dock,.leaflet-control,.follow-hud')) clearRows++;
        }
        const sw = document.querySelector('#map .turtle-marker.is-swimmer') || document.querySelector('#map .turtle-marker.is-selected');
        let turtleVisible = false;
        if (sw) {
          const bubble = sw.querySelector('.marker-bubble') || sw;
          const b = bubble.getBoundingClientRect();
          const h = document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
          turtleVisible = !!h && !!h.closest('.turtle-marker') && b.top >= top - 1 && b.bottom <= bottom + 1;
        }
        let fishingVisible = 0;
        if (typeof map !== 'undefined' && map.hasLayer(fishingLayer)) {
          fishingLayer.eachLayer(layer => {
            const q = map.latLngToContainerPoint(layer.getBounds().getCenter());
            const x = m.left + q.x, y = m.top + q.y;
            if (x > m.left && x < m.right && y > top && y < bottom) fishingVisible++;
          });
        }
        const all = document.querySelector('#turtle-buttons .dock-avatar-all');
        const ar = all.getBoundingClientRect();
        const ah = document.elementFromPoint(ar.left+ar.width/2, ar.top+ar.height/2);
        return {
          hidden: card.hidden, rows, mapHeight: Math.round(bottom-top), clearRows,
          turtleVisible, fishingVisible,
          allHit: !!ah && (ah === all || all.contains(ah)),
          allCenter: [ar.left+ar.width/2, ar.top+ar.height/2]
        };
      })()`;
      const r = await p.ev(measure);
      assert.equal(r.hidden, false);
      assert.equal(r.rows.length, 3);
      for (const row of r.rows) {
        assert.ok(row.full && row.unobstructed, "指標未完整顯示：" + JSON.stringify(row));
        assert.ok(row.font >= 13, "字級小於 13px：" + JSON.stringify(row));
      }
      assert.match(r.rows[0].value, /^49 天/);
      assert.match(r.rows[1].value, /^23.6%/);
      assert.match(r.rows[2].value, /有.*最長 19 天/);
      assert.ok(r.mapHeight >= 120 && r.clearRows >= 120, "地圖露出高度不足：" + JSON.stringify(r));
      assert.equal(r.turtleVisible, true, "露出的地圖應看得到海龜：" + JSON.stringify(r));
      assert.ok(r.fishingVisible > 0, "露出的地圖應看得到漁船格子");
      assert.equal(r.allHit, true, "選 Oki-8 後，頭像列的「全部」仍應點得到");
      assert.equal((await p.ev(cardState)).closeHit, true);

      await p.ev("document.querySelector('#info-more').click()");
      await p.sleep(500);
      assert.equal(await p.ev("document.querySelector('#info-area').getBoundingClientRect().height > 0"), true, "看更多應顯示其他資料");
      await p.ev("document.querySelector('#info-more').click()");
      await p.sleep(500);
      assert.equal(await p.ev("document.querySelector('#info-area').getBoundingClientRect().height"), 0, "收合應隱藏其他資料");

      await p.tap(r.allCenter[0], r.allCenter[1]);
      await p.sleep(1000);
      assert.equal((await p.ev(cardState)).hidden, true, "點固定的「全部」應關閉資料卡");
      assert.deepEqual(p.errors, []);
    } finally { await p.close(); }
  });
}

for (const [W, H, mobile] of [[390, 844, true], [375, 667, true], [360, 740, true], [1440, 900, false]]) {
  test((mobile ? "手機 " : "桌機 ") + W + "×" + H + "：每隻海龜與年份只顯示一個資料卡狀態", async () => {
    const p = await open(W, H, mobile);
    try {
      await p.goto();
      const r = await p.ev(`(() => {
        const $ = s => document.querySelector(s);
        const visible = s => { const e = $(s); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; };
        const failures = [];
        let empty = 0, present = 0, globalEmpty = 0;
        const years = ['all', '2015', '2016', '2017', '2018', '2019'];
        const buttons = [...document.querySelectorAll('#turtle-buttons .dock-avatar-btn[data-turtle]')].filter(b => b.dataset.turtle !== 'all');
        const periods = ${W} === 390 ? ['all', 'm01', 'm06', 'winter'] : ['all'];
        for (const year of (${W} === 390 ? years : ['all', '2016', '2018'])) {
          for (const id of [...buttons.map(b => b.dataset.turtle).filter((id, i) => ${W} === 390 || i % 3 === 0), 'all']) {
            for (const period of periods) {
              state.year = year;
              state.period = period;
              state.turtle = id;
              const inds = tracks.individuals.filter(i => id === 'all' || i.id === id);
              const has = inds.some(i => i.days.some(d => (year === 'all' || d[0].startsWith(year)) && (!periodMonths() || periodMonths().includes(Number(d[0].slice(5, 7))))));
              if (period === 'all') {
                render({ fit: false, animate: false });
              } else {
                // 月份與季節組合只更新提示，避免重複繪製整張地圖。
                const shown = inds.filter(i => segmentsFor(i).length > 0).map(ind => ({ ind }));
                updateEmptyState(shown);
                updateInfoCard(new Set(shown.map(x => x.ind.id)));
                layoutMobileCard();
              }
              const card = visible('#info-card'), popup = visible('#empty-state'), inline = visible('#info-empty');
              let ok;
              if (id === 'all') {
                ok = !card && popup === !has;
                if (!has) globalEmpty++;
              } else if (has) {
                present++;
                ok = card && !popup && !inline && visible('#info-exposure');
              } else {
                empty++;
                ok = card && !popup && inline && !visible('#info-exposure') && $('#info-empty-title').textContent.includes('沒有定位紀錄');
              }
              if (!ok) failures.push({ year, id, period, has, card, popup, inline });
            }
          }
        }
        $('.year-btn[data-year="all"]').click();
        selectTurtle('all', { toggle: false });
        return { failures: failures.slice(0, 10), count: failures.length, empty, present, globalEmpty };
      })()`);
      assert.equal(r.count, 0, JSON.stringify(r));
      assert.ok(r.empty > 0 && r.present > 0);

      await p.ev("document.querySelector('.year-btn[data-year=\"2018\"]').click()");
      await p.ev("[...document.querySelectorAll('#turtle-buttons .dock-avatar-btn')].find(b => b.textContent.trim() === 'Ich-1').click()");
      await p.sleep(700);
      await p.ev(scrollMapIntoView);
      await p.sleep(500);
      const view = await p.ev(`(() => {
        const hit = s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); const h = document.elementFromPoint(r.left+r.width/2, r.top+r.height/2); return !!h && (h === e || e.contains(h)); };
        return { title: document.querySelector('#info-empty-title').textContent, close: hit('#info-close'), jump: hit('#info-empty-jump'), back: hit('#info-empty-all') };
      })()`);
      assert.equal(view.title, "Ich-1 在2018 年沒有定位紀錄");
      assert.ok(view.close && view.jump && view.back, JSON.stringify(view));

      await p.ev("document.querySelector('#info-empty-jump').click()");
      await p.sleep(300);
      assert.deepEqual(await p.ev("[state.year, document.querySelector('#info-name').textContent, document.querySelector('#info-empty').hidden, document.querySelector('#empty-state').hidden]"), ["all", "Ich-1", true, true]);

      await p.ev("document.querySelector('.year-btn[data-year=\"2018\"]').click()");
      await p.sleep(300);
      assert.equal(await p.ev("document.querySelector('#info-empty').hidden"), false);
      await p.ev(scrollMapIntoView);
      await p.sleep(400);
      if (mobile) {
        const s = await p.ev(cardState);
        await p.tap(s.closeCenter[0], s.closeCenter[1]);
      } else {
        await p.ev("document.querySelector('#info-close').click()");
      }
      await p.sleep(400);
      assert.deepEqual(await p.ev("[document.querySelector('#info-card').hidden, document.querySelector('#empty-state').hidden, state.turtle]"), [true, true, "all"]);
      assert.deepEqual(p.errors, []);
    } finally { await p.close(); }
  });
}

for (const [W, H] of [[390, 844], [375, 667], [360, 740]]) {
  test("手機 " + W + "×" + H + "：預設地圖至少露出六成畫面，篩選與圖例可展開", async () => {
    const p = await open(W, H, true);
    try {
      await p.goto();
      await p.ev("render({ fit: true, animate: false })");
      await p.ev(scrollMapIntoView);
      await p.sleep(800);
      const r = await p.ev(`(() => {
        const $ = s => document.querySelector(s);
        const m = $('#map').getBoundingClientRect(), c = $('#controls').getBoundingClientRect(), d = $('#turtle-dock').getBoundingClientRect();
        const all = $('.dock-avatar-all').getBoundingClientRect();
        return {
          height: m.height, free: Math.min(innerHeight, d.top, m.bottom) - Math.max(0, c.bottom, m.top),
          legendOpen: $('#legend-toggle').getAttribute('aria-expanded'),
          filtersOpen: $('#mobile-filter-toggle').getAttribute('aria-expanded'),
          allLeft: all.left - d.left,
          markers: [...document.querySelectorAll('#map .turtle-marker:not(.is-swimmer) .marker-bubble')].map(e => e.getBoundingClientRect().width),
          fishing: map.hasLayer(fishingLayer),
          story: !!$('.oki-story-link'),
          sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth
        };
      })()`);
      assert.ok(r.height >= H - 1, JSON.stringify(r));
      assert.ok(r.free >= H * 0.6, JSON.stringify(r));
      assert.equal(r.legendOpen, "false");
      assert.equal(r.filtersOpen, "false");
      assert.ok(r.allLeft < 20);
      assert.equal(r.markers.length, 12);
      assert.ok(r.markers.every(w => w <= 32), JSON.stringify(r.markers));
      assert.equal(r.fishing, true);
      assert.equal(r.story, true);
      assert.ok(r.sw <= r.cw);

      await p.ev("document.querySelector('#mobile-filter-toggle').click()");
      await p.sleep(200);
      assert.equal(await p.ev("getComputedStyle(document.querySelector('#layer-switches')).display !== 'none' && getComputedStyle(document.querySelector('#timeline-controls')).display !== 'none'"), true);
      await p.ev("document.querySelector('#toggle-fishing').click()");
      assert.equal(await p.ev("map.hasLayer(fishingLayer)"), false);
      await p.ev("document.querySelector('#toggle-fishing').click()");
      assert.equal(await p.ev("map.hasLayer(fishingLayer)"), true);
      await p.ev("document.querySelector('#month-ticks .tl-tick[data-month=\"8\"]').click()");
      assert.equal(await p.ev("document.querySelector('#mobile-filter-label').textContent"), "收合");
      await p.ev("document.querySelector('#legend-toggle').click()");
      await p.sleep(200);
      assert.deepEqual(await p.ev("[document.querySelector('#legend-toggle').getAttribute('aria-expanded'), document.querySelector('#mobile-filter-toggle').getAttribute('aria-expanded'), document.querySelector('#mobile-filter-label').textContent]"), ["true", "false", "8 月"]);
      await p.ev("document.querySelector('#legend-toggle').click()");
      assert.deepEqual(p.errors, []);
    } finally { await p.close(); }
  });
}
