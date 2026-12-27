// 單元測試：暴露計算（web/exposure.js）
const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../web/exposure.js");
const tracks = require("../outputs/web/tracks.json");
const fishing = require("../outputs/web/fishing_agg.json");

const model = E.buildExposureModel(tracks, fishing);
const byName = (n) => [...model.byId.values()].find((r) => r.ind.name === n);
const pct1 = (x) => (100 * x).toFixed(1) + "%";

test("門檻：同月前 25% = 30.4 小時／格·月，跨年前 25% = 153.7 小時／格", () => {
  assert.equal(Number(model.monthP75.toFixed(1)), 30.4);
  assert.equal(Number(model.refP75.toFixed(1)), 153.7);
  assert.equal(Number(model.monthP90.toFixed(1)), 132.4);
});

test("quantile：空陣列回 0，P75 取排序後第 floor((n-1)*0.75) 個", () => {
  assert.equal(E.quantile([], 0.75), 0);
  assert.equal(E.quantile([1, 2, 3, 4, 5], 0.75), 4);
});

test("12 隻海龜都有暴露結果", () => {
  assert.equal(model.byId.size, 12);
});

test("Oki-8 同月對齊：命中 49 次（17 格），分母 208 天", () => {
  const r = byName("Oki-8");
  assert.equal(r.days1718, 208);
  assert.equal(r.aligned.highDays, 49);
  assert.equal(r.aligned.uniqueHighCells, 17);
});

test("Oki-8 暴露比例 23.6%（49 ÷ 208）", () => {
  const r = byName("Oki-8");
  assert.equal(pct1(E.exposureRatio(r.aligned.highDays, r.days1718)), "23.6%");
});

test("Oki-8 同月連續高暴露航段：6 段，最長 19 天", () => {
  const r = byName("Oki-8");
  assert.deepEqual(r.runs.aligned, { count: 6, longest: 19 });
});

test("Oki-8 跨年參考與同月分開：非同期 9 天，參考命中 7 天，不併入同月 49", () => {
  const r = byName("Oki-8");
  assert.equal(r.refDaysTotal, 9);
  assert.equal(r.ref.highDays, 7);
  assert.deepEqual(r.runs.ref, { count: 1, longest: 7 });
  assert.equal(r.days1718 + r.refDaysTotal, r.totalDays);
});

test("Ich-1 無同期資料，跨年參考命中 30 次（16 格）", () => {
  const r = byName("Ich-1");
  assert.equal(r.days1718, 0);
  assert.equal(r.aligned.highDays, 0);
  assert.equal(r.totalDays, 160);
  assert.equal(r.ref.highDays, 30);
  assert.equal(r.ref.uniqueHighCells, 16);
});

test("Ich-1 暴露比例 18.8%（30 ÷ 160）", () => {
  const r = byName("Ich-1");
  assert.equal(pct1(E.exposureRatio(r.ref.highDays, r.totalDays)), "18.8%");
});

test("Ich-1 跨年參考連續高暴露航段：7 段，最長 8 天；同月為 0", () => {
  const r = byName("Ich-1");
  assert.deepEqual(r.runs.ref, { count: 7, longest: 8 });
  assert.deepEqual(r.runs.aligned, { count: 0, longest: 0 });
});

test("暴露比例：分母為 0 時回 null", () => {
  assert.equal(E.exposureRatio(0, 0), null);
  assert.equal(E.exposureRatio(3, 4), 0.75);
});

const dm = (modes) => {
  const m = new Map();
  modes.forEach((x, i) => m.set("d" + i, x && { mode: x[0], high: x[1] }));
  return { dayMetrics: m };
};
const days = (n) => Array.from({ length: n }, (_, i) => ["d" + i, 0, 0]);

test("連續航段：至少連續 2 天才算一段，單日高密度不算", () => {
  const exp = dm([["aligned", true], ["aligned", false], ["aligned", true], ["aligned", true], ["aligned", true]]);
  const runs = E.splitExposureRuns(days(5), exp);
  assert.deepEqual(E.summarizeExposureRuns(runs, "aligned"), { count: 1, longest: 3 });
});

test("連續航段：同月對齊與跨年參考相鄰時切開，不合併", () => {
  const exp = dm([["aligned", true], ["aligned", true], ["ref", true], ["ref", true], ["ref", true]]);
  const runs = E.splitExposureRuns(days(5), exp);
  assert.equal(runs.length, 2);
  assert.deepEqual(E.summarizeExposureRuns(runs, "aligned"), { count: 1, longest: 2 });
  assert.deepEqual(E.summarizeExposureRuns(runs, "ref"), { count: 1, longest: 3 });
});

test("連續航段：超出漁船範圍或無資料的日子會中斷航段", () => {
  const exp = dm([["ref", true], ["ref", true], ["out_of_bbox", false], ["ref", true], null, ["ref", true]]);
  const runs = E.splitExposureRuns(days(6), exp);
  assert.deepEqual(E.summarizeExposureRuns(runs, "ref"), { count: 1, longest: 2 });
});

test("門檻判定：high 等於作業小時 >= 對應門檻（同月與跨年各自判斷）", () => {
  for (const r of model.byId.values()) {
    for (const m of r.dayMetrics.values()) {
      if (m.mode === "aligned") assert.equal(m.high, m.hours >= model.monthP75);
      if (m.mode === "ref") assert.equal(m.high, m.hours >= model.refP75);
    }
  }
});
