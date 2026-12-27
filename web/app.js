/* 尋找你的海龜朋友：年份／月份按鈕查詢 12 隻蠵龜 2015–2019 的路線，疊上 2017–2018 的漁船作業。 */

const DATA_URLS = {
  tracks: "../outputs/web/tracks.json",
  fishing: "../outputs/web/fishing_agg.json",
  summary: "../outputs/web/summary.json",
};

/* 12 隻海龜各自的造型：顏色、花紋、配件，讓每隻都認得出來。 */
const LOOKS = [
  { skin: "#8fd18a", skinDark: "#3f7d55", shell: "#ff8f70", shellDark: "#c9533a", pattern: "spots", accessory: "flower", bubble: "#ffd9cf" },
  { skin: "#9bda93", skinDark: "#3f7d55", shell: "#f6b73c", shellDark: "#b97d12", pattern: "stripes", accessory: "bow", bubble: "#ffe9b8" },
  { skin: "#86cfa6", skinDark: "#2f6b47", shell: "#9b7bea", shellDark: "#6547b8", pattern: "stars", accessory: "none", bubble: "#e3d9ff" },
  { skin: "#95d68c", skinDark: "#3f7d55", shell: "#4f9cf0", shellDark: "#245fa8", pattern: "rings", accessory: "glasses", bubble: "#d3e7ff" },
  { skin: "#8fd18a", skinDark: "#3f7d55", shell: "#f27bb5", shellDark: "#b5427f", pattern: "hearts", accessory: "flower", bubble: "#ffd9ec" },
  { skin: "#7fcf9a", skinDark: "#2f6b47", shell: "#2fbfae", shellDark: "#167a6e", pattern: "spots", accessory: "cap", bubble: "#c9f3ee" },
  { skin: "#93d489", skinDark: "#3f7d55", shell: "#e0703f", shellDark: "#9c4520", pattern: "stripes", accessory: "none", bubble: "#ffdccb" },
  { skin: "#8fd18a", skinDark: "#3f7d55", shell: "#6c8cff", shellDark: "#3a55c4", pattern: "stars", accessory: "bow", bubble: "#dbe2ff" },
  { skin: "#9ad79a", skinDark: "#3f7d55", shell: "#c9577f", shellDark: "#8a2f52", pattern: "rings", accessory: "glasses", bubble: "#f8d6e2" },
  { skin: "#86cfa6", skinDark: "#2f6b47", shell: "#8fb83a", shellDark: "#577a1c", pattern: "hearts", accessory: "flower", bubble: "#e6f2c4" },
  { skin: "#8fd18a", skinDark: "#3f7d55", shell: "#d77be0", shellDark: "#94409c", pattern: "spots", accessory: "cap", bubble: "#f6d8f8" },
  { skin: "#7fcf9a", skinDark: "#2f6b47", shell: "#2f8f7d", shellDark: "#17584b", pattern: "stripes", accessory: "bow", bubble: "#cdeee7" },
];
const ROUTE_COLORS = LOOKS.map((l) => l.shellDark);

/* 依 Okuyama et al. (2022) 整理各個體產後覓食去向與白話原因 */
const FORAGING_INFO = {
  "Oki-1": { dest: "北太平洋", reason: "產完蛋後沿黑潮往東進入北太平洋大洋覓食浮游生物（去大洋的母龜族群平均體型較小）。" },
  "Oki-2": { dest: "北太平洋", reason: "產完蛋後沿黑潮往東進入北太平洋大洋覓食浮游生物（去大洋的母龜族群平均體型較小）。" },
  "Ich-2": { dest: "北太平洋", reason: "產完蛋後前往北太平洋大洋覓食浮游生物（去大洋的母龜族群平均體型較小）。" },
  "Ich-3": { dest: "北太平洋", reason: "產完蛋後前往北太平洋大洋覓食浮游生物（去大洋的母龜族群平均體型較小）。" },
  "Oki-3": { dest: "東中國海", reason: "產完蛋後前往大陸棚覓食底棲獵物（去大陸棚的母龜族群平均體型較大）。" },
  "Oki-5": { dest: "東中國海", reason: "產完蛋後前往大陸棚覓食底棲獵物（去大陸棚的母龜族群平均體型較大）。" },
  "Oki-6": { dest: "東中國海", reason: "產完蛋後前往大陸棚覓食底棲獵物（去大陸棚的母龜族群平均體型較大）。" },
  "Oki-7": { dest: "東中國海", reason: "產完蛋後前往大陸棚覓食底棲獵物（去大陸棚的母龜族群平均體型較大）。" },
  "Oki-8": { dest: "東中國海", reason: "產完蛋後前往大陸棚覓食底棲獵物（去大陸棚的母龜族群平均體型較大）。" },
  "Ich-1": { dest: "東中國海", reason: "產完蛋後前往東中國海覓食；論文未標註牠的覓食類型。" },
  "Oki-4": { dest: "日本列島沿岸", reason: "產完蛋後在沿岸大陸棚底棲覓食；約 4 個月後漂往外海且持續停在水面，論文推測可能已死亡。" },
  "Ich-4": { dest: "日本列島沿岸", reason: "產完蛋後前往日本列島沿岸覓食；論文未標註牠的覓食類型。" },
};

const FISHING_PALETTE = ["#ffe3b0", "#f9c27a", "#f4a35c", "#ea7f45", "#d9603b", "#b8432a"];
const FISHING_YEARS = new Set(["2017", "2018"]);
const SEASONS = [
  { key: "spring", label: "春 3–5月", months: [3, 4, 5] },
  { key: "summer", label: "夏 6–8月", months: [6, 7, 8] },
  { key: "autumn", label: "秋 9–11月", months: [9, 10, 11] },
  { key: "winter", label: "冬 12–2月", months: [12, 1, 2] },
];

const state = { year: "all", period: "all", turtle: "all" };
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let tracks = null;
let fishing = null;
let exposureModel = null;
const lookOf = new Map();
let animFrame = null;
let animToken = 0;

const canvasRenderer = L.canvas({ padding: 0.3 });
const svgRenderer = L.svg({ padding: 0.3 });

const map = L.map("map", {
  center: [32, 150],
  zoom: 4,
  minZoom: 2,
  maxZoom: 11,
  zoomControl: false,
  worldCopyJump: false,
  zoomSnap: 0.25,
});

L.control.zoom({ position: "topright" }).addTo(map);

L.tileLayer("https://tiles.arcgis.com/tiles/C8EMgrsFcRFL6LrL/arcgis/rest/services/GEBCO_basemap_NCEI/MapServer/tile/{z}/{y}/{x}", {
  attribution: "底圖：GEBCO, NOAA NCEI",
  maxNativeZoom: 10,
  maxZoom: 11,
}).addTo(map);

const fishingLayer = L.layerGroup().addTo(map);
const boatLayer = L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map);
const exposureLayer = L.layerGroup().addTo(map);
const leaderLayer = L.layerGroup().addTo(map);

const loadingState = document.querySelector("#loading-state");
const viewStatus = document.querySelector("#view-status");
const fishingNote = document.querySelector("#fishing-note");
const routesToggle = document.querySelector("#toggle-routes");
const exposureToggle = document.querySelector("#toggle-exposure");
const fishingToggle = document.querySelector("#toggle-fishing");
let exposureWanted = true;
const infoCard = document.querySelector("#info-card");
const mapStage = document.querySelector(".map-stage");

/* ---------- 海龜插畫 ---------- */
function patternMarkup(look) {
  const c = look.shellDark;
  switch (look.pattern) {
    case "spots":
      return `<circle cx="25" cy="30" r="2.6" fill="${c}" opacity=".55"/><circle cx="39" cy="30" r="2.6" fill="${c}" opacity=".55"/><circle cx="32" cy="42" r="2.6" fill="${c}" opacity=".55"/>`;
    case "stripes":
      return `<path d="M20 30 q12 6 24 0 M21 39 q11 6 22 0" fill="none" stroke="${c}" stroke-width="2" opacity=".55" stroke-linecap="round"/>`;
    case "stars":
      return `<path d="M25 28 l1.4 3 3.2.3 -2.4 2.2.7 3.2 -2.9 -1.7 -2.9 1.7.7 -3.2 -2.4 -2.2 3.2 -.3z" fill="#fff6c9"/><path d="M39 36 l1.2 2.6 2.8.3 -2.1 1.9.6 2.8 -2.5 -1.5 -2.5 1.5.6 -2.8 -2.1 -1.9 2.8 -.3z" fill="#fff6c9"/>`;
    case "rings":
      return `<circle cx="32" cy="35" r="8" fill="none" stroke="${c}" stroke-width="2" opacity=".5"/><circle cx="32" cy="35" r="3.5" fill="none" stroke="${c}" stroke-width="2" opacity=".5"/>`;
    case "hearts":
      return `<path d="M32 41 c -6 -4 -7 -8 -4 -9.5 c 1.8 -1 3.4 0 4 1.2 c .6 -1.2 2.2 -2.2 4 -1.2 c 3 1.5 2 5.5 -4 9.5z" fill="#fff0f4" opacity=".9"/>`;
    default:
      return "";
  }
}

function accessoryMarkup(look) {
  switch (look.accessory) {
    case "flower":
      return `<g transform="translate(40 9)"><circle cx="0" cy="-3.2" r="2.6" fill="#ff9fbd"/><circle cx="3" cy="-1" r="2.6" fill="#ff9fbd"/><circle cx="1.9" cy="2.6" r="2.6" fill="#ff9fbd"/><circle cx="-1.9" cy="2.6" r="2.6" fill="#ff9fbd"/><circle cx="-3" cy="-1" r="2.6" fill="#ff9fbd"/><circle cx="0" cy="0" r="1.8" fill="#ffe27a"/></g>`;
    case "bow":
      return `<g transform="translate(24 9)"><path d="M0 0 L-6 -4 V4 Z" fill="#ff6f91" stroke="#c9425f" stroke-width="1"/><path d="M0 0 L6 -4 V4 Z" fill="#ff6f91" stroke="#c9425f" stroke-width="1"/><circle cx="0" cy="0" r="1.8" fill="#ffd166"/></g>`;
    case "glasses":
      return `<g fill="none" stroke="#3a2a4a" stroke-width="1.6"><circle cx="28.6" cy="10" r="3.4" fill="#bfe9ff" fill-opacity=".7"/><circle cx="35.4" cy="10" r="3.4" fill="#bfe9ff" fill-opacity=".7"/><path d="M32 10 h0.1"/></g>`;
    case "cap":
      return `<g><path d="M25 8 a7 6 0 0 1 14 0 z" fill="#fff" stroke="#d9534f" stroke-width="1.4"/><path d="M25 8 h16" stroke="#d9534f" stroke-width="2.2" stroke-linecap="round"/><circle cx="32" cy="3.2" r="1.6" fill="#d9534f"/></g>`;
    default:
      return "";
  }
}

function turtleArt(look) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <g class="flipper flipper-l"><ellipse cx="13" cy="20" rx="9" ry="5.5" transform="rotate(-35 13 20)" fill="${look.skin}" stroke="${look.skinDark}" stroke-width="2.2"/></g>
    <g class="flipper flipper-r"><ellipse cx="51" cy="20" rx="9" ry="5.5" transform="rotate(35 51 20)" fill="${look.skin}" stroke="${look.skinDark}" stroke-width="2.2"/></g>
    <ellipse cx="16" cy="47" rx="7" ry="4.5" transform="rotate(35 16 47)" fill="${look.skin}" stroke="${look.skinDark}" stroke-width="2.2"/>
    <ellipse cx="48" cy="47" rx="7" ry="4.5" transform="rotate(-35 48 47)" fill="${look.skin}" stroke="${look.skinDark}" stroke-width="2.2"/>
    <path d="M32 55 q-3 6 0 8 q3 -2 0 -8z" fill="${look.skin}" stroke="${look.skinDark}" stroke-width="2"/>
    <circle cx="32" cy="11" r="7.5" fill="${look.skin}" stroke="${look.skinDark}" stroke-width="2.2"/>
    <circle cx="29.3" cy="10" r="1.6" fill="#1f3b33"/>
    <circle cx="34.7" cy="10" r="1.6" fill="#1f3b33"/>
    <circle cx="29.8" cy="9.5" r="0.6" fill="#fff"/>
    <circle cx="35.2" cy="9.5" r="0.6" fill="#fff"/>
    <circle cx="26.5" cy="13" r="1.8" fill="#ff9f9f" opacity=".75"/>
    <circle cx="37.5" cy="13" r="1.8" fill="#ff9f9f" opacity=".75"/>
    <path d="M29.5 13.5 q2.5 2 5 0" fill="none" stroke="#1f3b33" stroke-width="1.3" stroke-linecap="round"/>
    ${accessoryMarkup(look)}
    <ellipse cx="32" cy="34" rx="17" ry="19" fill="${look.shell}" stroke="${look.shellDark}" stroke-width="2.4"/>
    <path d="M32 19 l7 5 l-2.5 8 h-9 l-2.5 -8z" fill="#fff3cf" fill-opacity=".55" stroke="${look.shellDark}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M18 30 l7 -3 l2 7 l-6 5z" fill="#fff" fill-opacity=".25" stroke="${look.shellDark}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M46 30 l-7 -3 l-2 7 l6 5z" fill="#fff" fill-opacity=".25" stroke="${look.shellDark}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M22 44 l6 -4 l4 6 l-4 5z" fill="#fff3cf" fill-opacity=".45" stroke="${look.shellDark}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M42 44 l-6 -4 l-4 6 l4 5z" fill="#fff3cf" fill-opacity=".45" stroke="${look.shellDark}" stroke-width="1.6" stroke-linejoin="round"/>
    ${patternMarkup(look)}
  </svg>`;
}

function boatArt() {
  return `<svg viewBox="0 0 80 64" aria-hidden="true" focusable="false"><use href="#boat-shape"></use></svg>`;
}

function placeArt(selector, index) {
  const el = document.querySelector(selector);
  if (el) el.innerHTML = turtleArt(LOOKS[index % LOOKS.length]);
}

/* ---------- 時間篩選 ---------- */
function monthOf(day) { return Number(day.slice(5, 7)); }

function periodMonths() {
  if (state.period === "all") return null;
  if (state.period.startsWith("m")) return [Number(state.period.slice(1))];
  const season = SEASONS.find((s) => s.key === state.period);
  return season ? season.months : null;
}

function dayMatches(day) {
  if (state.year !== "all" && !day.startsWith(state.year)) return false;
  const months = periodMonths();
  if (months && !months.includes(monthOf(day))) return false;
  return true;
}

function periodLabel() {
  const yearText = state.year === "all" ? "全部年份" : `${state.year} 年`;
  if (state.period === "all") return yearText;
  if (state.period.startsWith("m")) return `${yearText} · ${Number(state.period.slice(1))} 月`;
  const season = SEASONS.find((s) => s.key === state.period);
  return `${yearText} · ${season ? season.label : ""}`;
}

function segmentsFor(individual) {
  const segments = [];
  let current = [];
  individual.days.forEach((d) => {
    if (dayMatches(d[0])) current.push(d);
    else if (current.length) { segments.push(current); current = []; }
  });
  if (current.length) segments.push(current);
  return segments;
}

function visibleIndividuals() {
  return tracks.individuals.filter((ind) => state.turtle === "all" || ind.id === state.turtle);
}

/* ---------- 漁船 ---------- */
function sumCells(keys) {
  const acc = new Map();
  keys.forEach(([kind, key]) => {
    ((kind === "year" ? fishing.years[key] : fishing.months[key]) || []).forEach(([lon, lat, h]) => {
      const k = `${lon},${lat}`;
      acc.set(k, (acc.get(k) || 0) + h);
    });
  });
  return [...acc.entries()].map(([k, h]) => [...k.split(",").map(Number), h]);
}

function fishingCells() {
  if (!fishing) return null;
  const months = periodMonths();
  const years = state.year === "all" ? ["2017", "2018"] : [state.year];
  if (state.year !== "all" && !FISHING_YEARS.has(state.year)) return null;
  if (!months) {
    if (state.year === "all") return { cells: sumCells(years.map((y) => ["year", y])), scope: "2017–2018 年合計" };
    return { cells: fishing.years[state.year] || [], scope: `${state.year} 年` };
  }
  const keys = [];
  years.forEach((y) => months.forEach((m) => keys.push(["month", `${y}-${String(m).padStart(2, "0")}`])));
  const scope = state.year === "all" ? `2017–2018 年的${periodLabel().replace("全部年份 · ", "")}` : periodLabel();
  return { cells: sumCells(keys), scope };
}

function fishingColor(value, max) {
  const normalized = Math.log1p(value) / Math.log1p(Math.max(max, 1));
  const index = Math.min(FISHING_PALETTE.length - 1, Math.floor(normalized * FISHING_PALETTE.length));
  return FISHING_PALETTE[index];
}

/* 在漁船作業比較多的地方放幾艘裝飾小船。小船只是裝飾，不代表船的數量。 */
const boatMarkers = [];

function decorateBoats(cells, g) {
  boatLayer.clearLayers();
  boatMarkers.length = 0;
  const sorted = cells.filter((c) => c[2] > 0).sort((a, b) => b[2] - a[2]);
  const picked = [];
  const minSep = 7; // 度
  for (const cell of sorted) {
    if (picked.length >= 5) break;
    const lon = cell[0] > 180 ? cell[0] : cell[0];
    if (picked.every((p) => Math.hypot(p[0] - lon, p[1] - cell[1]) >= minSep)) picked.push([lon, cell[1]]);
  }
  const size = window.innerWidth < 700 ? 30 : 40;
  picked.forEach(([lon, lat]) => {
    const latlng = [lat + g / 2, lon + g / 2];
    const marker = L.marker(latlng, {
      icon: L.divIcon({ className: "boat-marker", html: boatArt(), iconSize: [size, size * 0.8], iconAnchor: [size / 2, size * 0.4] }),
      interactive: false,
      keyboard: false,
      zIndexOffset: -100,
    }).addTo(boatLayer);
    boatMarkers.push({ marker, latlng, size });
  });
}

function renderFishing() {
  fishingLayer.clearLayers();
  boatLayer.clearLayers();
  const legendFishing = document.querySelector("#legend-fishing");
  const result = fishingCells();
  if (!result) {
    fishingNote.hidden = false;
    fishingNote.textContent = `${state.year} 年無漁船作業資料（僅涵蓋 2017–2018 年）。`;
    legendFishing.hidden = true;
    return { available: false };
  }
  legendFishing.hidden = false;
  fishingNote.hidden = true;
  fishingNote.textContent = "";
  const max = result.cells.reduce((m, c) => Math.max(m, c[2]), 0);
  const g = fishing.grid_deg;
  result.cells.forEach(([lon, lat, hours]) => {
    if (hours <= 0) return;
    const tip = `${result.scope}<br>漁船作業：${Math.round(hours).toLocaleString("zh-TW")} 小時（累計）`;
    L.rectangle([[lat, lon], [lat + g, lon + g]], {
      stroke: false,
      fillColor: fishingColor(hours, max),
      fillOpacity: 0.07,
      renderer: canvasRenderer,
    }).bindTooltip(tip, { sticky: true, className: "turtle-tip" }).addTo(fishingLayer);
  });
  decorateBoats(result.cells, g);
  document.querySelector("#legend-max").textContent = Math.round(max).toLocaleString("zh-TW");
  document.querySelector("#legend-fishing-unit").textContent = `${result.scope} · 每格累計小時`;
  return { available: true, scope: result.scope };
}

/* ---------- 漁船高密度暴露分析（從真實資料即時計算） ---------- */
function normLon(lon) {
  let x = lon;
  while (x > 180) x -= 360;
  while (x < -180) x += 360;
  return x;
}

function isInFishingBbox(nlon, lat) {
  return nlon >= 120 && nlon < 180 && lat >= 15 && lat <= 45.25;
}

function binKey(lon, lat, g) {
  const nlon = normLon(lon);
  const blon = Math.round(Math.floor(nlon / g) * g * 100) / 100;
  const blat = Math.round(Math.floor(lat / g) * g * 100) / 100;
  return `${blon},${blat}`;
}

function quantile(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.floor((sorted.length - 1) * p)];
}

function computeExposureModel() {
  const g = fishing.grid_deg;
  const combinedGrid = new Map();
  ["2017", "2018"].forEach((y) => {
    (fishing.years[y] || []).forEach(([lon, lat, h]) => {
      if (h > 0) {
        const k = `${lon},${lat}`;
        combinedGrid.set(k, (combinedGrid.get(k) || 0) + h);
      }
    });
  });
  const refVals = [...combinedGrid.values()].sort((a, b) => a - b);
  const refP75 = quantile(refVals, 0.75);
  const refP90 = quantile(refVals, 0.90);

  const monthMaps = {};
  const monthVals = [];
  Object.entries(fishing.months || {}).forEach(([ym, arr]) => {
    const m = new Map();
    arr.forEach(([lon, lat, h]) => {
      if (h > 0) {
        m.set(`${lon},${lat}`, h);
        monthVals.push(h);
      }
    });
    monthMaps[ym] = m;
  });
  monthVals.sort((a, b) => a - b);
  const monthP75 = quantile(monthVals, 0.75);
  const monthP90 = quantile(monthVals, 0.90);

  const byId = new Map();
  tracks.individuals.forEach((ind) => {
    let days1718 = 0;
    let refDaysTotal = 0;
    let outBboxDays = 0;
    const aligned = { hitDays: 0, highDays: 0, maxHours: 0, uniqueCells: new Set(), cellMonthHours: new Map() };
    const ref = { hitDays: 0, highDays: 0, maxHours: 0, uniqueCells: new Set(), cellHours: new Map() };
    const dayMetrics = new Map();

    ind.days.forEach(([day, lat, lon]) => {
      const nlon = normLon(lon);
      const inBbox = isInFishingBbox(nlon, lat);
      const ym = day.slice(0, 7);
      const hasAlignedMonth = Boolean(monthMaps[ym]);
      if (hasAlignedMonth) days1718 += 1;
      else refDaysTotal += 1;

      if (!inBbox) {
        outBboxDays += 1;
        dayMetrics.set(day, { mode: "out_of_bbox", hours: 0, high: false, extreme: false });
        return;
      }

      const k = binKey(lon, lat, g);
      if (hasAlignedMonth) {
        const mh = monthMaps[ym].get(k) || 0;
        if (mh > 0) {
          aligned.hitDays += 1;
          const cmKey = `${ym}|${k}`;
          if (!aligned.cellMonthHours.has(cmKey)) {
            aligned.cellMonthHours.set(cmKey, mh);
          }
        }
        if (mh >= monthP75) {
          aligned.highDays += 1;
          aligned.uniqueCells.add(k);
        }
        if (mh > aligned.maxHours) aligned.maxHours = mh;
        dayMetrics.set(day, {
          mode: "aligned",
          hours: mh,
          high: mh >= monthP75,
          extreme: mh >= monthP90,
          ym,
          cellKey: k,
        });
      } else {
        const refH = combinedGrid.get(k) || 0;
        if (refH > 0) {
          ref.hitDays += 1;
          if (!ref.cellHours.has(k)) {
            ref.cellHours.set(k, refH);
          }
        }
        if (refH >= refP75) {
          ref.highDays += 1;
          ref.uniqueCells.add(k);
        }
        if (refH > ref.maxHours) ref.maxHours = refH;
        dayMetrics.set(day, {
          mode: "ref",
          hours: refH,
          high: refH >= refP75,
          extreme: refH >= refP90,
          ym,
          cellKey: k,
        });
      }
    });

    let alignedDedupHours = 0;
    aligned.cellMonthHours.forEach((h) => { alignedDedupHours += h; });
    let refDedupHours = 0;
    ref.cellHours.forEach((h) => { refDedupHours += h; });

    byId.set(ind.id, {
      ind,
      totalDays: ind.days.length,
      days1718,
      refDaysTotal,
      outBboxDays,
      aligned: {
        hitDays: aligned.hitDays,
        highDays: aligned.highDays,
        uniqueHighCells: aligned.uniqueCells.size,
        uniqueCellMonths: aligned.cellMonthHours.size,
        sumHours: alignedDedupHours,
        maxHours: aligned.maxHours,
      },
      ref: {
        hitDays: ref.hitDays,
        highDays: ref.highDays,
        uniqueHighCells: ref.uniqueCells.size,
        sumHours: refDedupHours,
        maxHours: ref.maxHours,
      },
      dayMetrics,
    });
    const rec = byId.get(ind.id);
    const fullRuns = splitExposureRuns(ind.days, rec);
    rec.runs = {
      aligned: summarizeExposureRuns(fullRuns, "aligned"),
      ref: summarizeExposureRuns(fullRuns, "ref"),
    };
  });

  exposureModel = {
    monthP75,
    monthP90,
    refP75,
    refP90,
    combinedCellCount: combinedGrid.size,
    monthCellMonthCount: monthVals.length,
    byId,
  };
}

function exposureTooltip(ind, d, m) {
  if (!m) return `${ind.name}<br>${d[0]}`;
  if (m.mode === "out_of_bbox") {
    return `${ind.name} · ${d[0]}<br>位置超出漁船資料範圍（120°E–180°E）`;
  }
  if (m.mode === "aligned") {
    const tag = m.extreme ? "極高密度（前 10%）" : m.high ? "高密度（前 25%）" : "低～中密度";
    return `<strong>${ind.name}</strong> · ${d[0]}<br>同月漁船作業：${Math.round(m.hours).toLocaleString("zh-TW")} 小時／格·月<br>${tag}（${m.ym} 同月對齊）`;
  }
  const tag = m.extreme ? "參考極高密度（前 10%）" : m.high ? "參考高密度（前 25%）" : "參考低～中密度";
  return `<strong>${ind.name}</strong> · ${d[0]}<br>2017–2018 兩年合計參考：${Math.round(m.hours).toLocaleString("zh-TW")} 小時／格<br>${tag}（非同期空間參考，非同時發生）`;
}

// 將連續高密度日切分成航段（區分 aligned 同月對齊 與 ref 跨年空間參考）
// 地圖畫線與資料卡「連續高暴露航段」共用這一套判斷。
function splitExposureRuns(seg, exp) {
  const runs = [];
  let cur = null;
  seg.forEach((d) => {
    const m = exp.dayMetrics.get(d[0]);
    if (m && m.high) {
      if (cur && cur.mode === m.mode) {
        cur.items.push({ d, m });
      } else {
        if (cur) runs.push(cur);
        cur = { mode: m.mode, items: [{ d, m }] };
      }
    } else if (cur) {
      runs.push(cur);
      cur = null;
    }
  });
  if (cur) runs.push(cur);
  return runs;
}

// 連續高暴露航段：同一模式（同月對齊／跨年參考）下，至少連續 2 個定位日都落在高密度網格。
function summarizeExposureRuns(runs, mode) {
  const multi = runs.filter((r) => r.mode === mode && r.items.length >= 2);
  return {
    count: multi.length,
    longest: multi.reduce((mx, r) => Math.max(mx, r.items.length), 0),
  };
}

function drawExposureRuns(ind, seg) {
  if (!exposureModel) return;
  const exp = exposureModel.byId.get(ind.id);
  if (!exp) return;
  const isSingle = state.turtle !== "all";

  const runs = splitExposureRuns(seg, exp);

  runs.forEach((run) => {
    const isAligned = run.mode === "aligned";
    const latlngs = run.items.map((x) => [x.d[1], x.d[2]]);
    const peak = run.items.reduce((best, x) => (x.m.hours > best.m.hours ? x : best), run.items[0]);

    if (latlngs.length >= 2) {
      const startDay = run.items[0].d[0];
      const endDay = run.items[run.items.length - 1].d[0];
      const seenCm = new Map();
      if (isAligned) {
        run.items.forEach((x) => {
          const cmKey = `${x.m.ym}|${x.m.cellKey}`;
          if (!seenCm.has(cmKey)) seenCm.set(cmKey, x.m.hours);
        });
      }
      let dedupRunH = 0;
      seenCm.forEach((h) => { dedupRunH += h; });
      const runTip = isAligned
        ? `<strong>${ind.name} · 同月高密度暴露航段</strong><br>${startDay} 至 ${endDay}（${run.items.length} 天，${seenCm.size} 個格·月）<br>所在網格同月作業合計（不重複）：${Math.round(dedupRunH).toLocaleString("zh-TW")} 小時（峰值 ${Math.round(peak.m.hours).toLocaleString("zh-TW")} 小時／格·月）`
        : `<strong>${ind.name} · 跨年空間參考航段（非同期）</strong><br>${startDay} 至 ${endDay}（${run.items.length} 天）<br>對照 2017–2018 兩年合計熱區（峰值 ${Math.round(peak.m.hours).toLocaleString("zh-TW")} 小時／格）`;

      L.polyline(latlngs, {
        color: "#ffffff",
        weight: isSingle ? 10 : 8,
        opacity: 0.72,
        interactive: false,
        renderer: svgRenderer,
      }).addTo(exposureLayer);

      L.polyline(latlngs, {
        color: isAligned ? "#d93829" : "#e07a18",
        weight: isSingle ? (isAligned ? 6.5 : 5.2) : (isAligned ? 5.2 : 4.0),
        opacity: isAligned ? 0.94 : 0.85,
        dashArray: isAligned ? null : "6 6",
        renderer: svgRenderer,
      }).bindTooltip(runTip, { sticky: true, className: "turtle-tip" }).addTo(exposureLayer);
    }

    // 標記點：單隻模式畫出每一天；總覽模式畫出每段最高峰點，避免畫面過度擁擠
    const pointsToDraw = isSingle ? run.items : [peak];
    pointsToDraw.forEach(({ d, m }) => {
      const radius = isAligned ? (m.extreme ? (isSingle ? 6.2 : 5.4) : (isSingle ? 4.8 : 4.2)) : (isSingle ? 4.5 : 3.8);
      const fillColor = isAligned ? (m.extreme ? "#9e1c16" : "#e54834") : (m.extreme ? "#c4620a" : "#f0942b");
      L.circleMarker([d[1], d[2]], {
        radius,
        color: "#ffffff",
        weight: 1.5,
        fillColor,
        fillOpacity: 0.95,
        renderer: svgRenderer,
      }).bindTooltip(exposureTooltip(ind, d, m), { className: "turtle-tip" }).addTo(exposureLayer);
    });
  });
}

function populateExposureFindings() {
  if (!exposureModel) return;
  const rows = [...exposureModel.byId.values()];
  const alignedTurtles = rows.filter((r) => r.days1718 > 0);
  const hitTurtles = alignedTurtles.filter((r) => r.aligned.highDays > 0);

  document.querySelector("#exp-kpi-aligned-n").textContent = `${alignedTurtles.length} / ${rows.length} 隻`;
  document.querySelector("#exp-kpi-hit-n").textContent = `${hitTurtles.length} / ${alignedTurtles.length} 隻`;
  document.querySelector("#exp-kpi-p75-month").textContent = `≥ ${exposureModel.monthP75.toFixed(1)} h`;
  document.querySelector("#exp-kpi-p75-ref").textContent = `≥ ${exposureModel.refP75.toFixed(1)} h`;

  const topAligned = [...hitTurtles].sort((a, b) => b.aligned.highDays - a.aligned.highDays);
  const topNames = topAligned.slice(0, 4).map((r) => `${r.ind.name}（${r.aligned.highDays} 天）`).join("、");
  const summaryEl = document.querySelector("#exposure-summary-text");
  if (summaryEl) {
    summaryEl.textContent = `在 2017–2018 年有同期漁船資料的 ${alignedTurtles.length} 隻海龜中，有 ${hitTurtles.length} 隻於同年同月經過高密度漁船網格（≥ ${exposureModel.monthP75.toFixed(1)} 小時／格·月），以 ${topNames} 最顯著；另 4 隻僅於 2015–2016 年追蹤，缺乏同期漁船資料。`;
  }

  const sorted = [...rows].sort((a, b) => {
    const aHas = a.days1718 > 0 ? 1 : 0;
    const bHas = b.days1718 > 0 ? 1 : 0;
    if (bHas !== aHas) return bHas - aHas;
    if (b.aligned.highDays !== a.aligned.highDays) return b.aligned.highDays - a.aligned.highDays;
    if (b.aligned.sumHours !== a.aligned.sumHours) return b.aligned.sumHours - a.aligned.sumHours;
    return b.ref.highDays - a.ref.highDays;
  });

  const tbody = document.querySelector("#exposure-table-body");
  if (!tbody) return;
  tbody.innerHTML = "";
  sorted.forEach((r) => {
    const tr = document.createElement("tr");
    const hasAligned = r.days1718 > 0;
    const alignedDaysText = hasAligned
      ? `<strong>${r.aligned.highDays} 天</strong><small>（${r.aligned.uniqueHighCells} 格）</small>`
      : `<span class="exp-na">無同期資料</span>`;
    const alignedHoursText = hasAligned
      ? `${Math.round(r.aligned.sumHours).toLocaleString("zh-TW")} h`
      : `<span class="exp-na">—</span>`;
    const refDaysText = r.refDaysTotal > 0
      ? `${r.ref.highDays} 天<small>（${r.ref.uniqueHighCells} 格）</small>`
      : `<span class="exp-na">無非同期定位</span>`;
    const yearsSpan = `${r.ind.start.slice(0, 4)}–${r.ind.end.slice(0, 4)}`;

    tr.innerHTML = `
      <td><button type="button" class="exposure-turtle-btn" data-turtle="${r.ind.id}">${r.ind.name}</button></td>
      <td>${yearsSpan}</td>
      <td>${alignedDaysText}</td>
      <td>${alignedHoursText}</td>
      <td>${refDaysText}</td>`;
    tr.querySelector("button").addEventListener("click", () => selectTurtle(r.ind.id, { scroll: true }));
    tbody.appendChild(tr);
  });
}

function applyExposureLayer() {
  if (exposureWanted) exposureLayer.addTo(map);
  else exposureLayer.remove();
  const legExp = document.querySelector("#legend-exposure");
  if (legExp) legExp.hidden = !exposureWanted;
}

/* ---------- 海龜路線 ---------- */
function markerSize() {
  const mobile = window.innerWidth < 700;
  if (state.turtle !== "all") return mobile ? 52 : 60;
  return mobile ? 44 : 48;
}

const turtleMarkers = [];

function turtleMarker(ind, latlng, { selected = false } = {}) {
  const look = lookOf.get(ind.id);
  const size = markerSize();
  const marker = L.marker(latlng, {
    icon: L.divIcon({
      className: `turtle-marker${selected ? " is-selected" : ""}`,
      html: `<span class="marker-bubble" style="width:${size}px;height:${size}px;background:${look.bubble}">${turtleArt(look)}</span><span class="marker-name">${ind.name}</span>`,
      iconSize: [Math.max(size, 56), size + 18],
      iconAnchor: [Math.max(size, 56) / 2, size / 2],
    }),
    riseOnHover: true,
    keyboard: true,
    title: `${ind.name} 的資料`,
    alt: `${ind.name} 的資料`,
  });
  marker.on("click", () => selectTurtle(ind.id, { scroll: true }));
  return marker;
}

function renderRoutes() {
  routeLayer.clearLayers();
  exposureLayer.clearLayers();
  leaderLayer.clearLayers();
  turtleMarkers.length = 0;
  const bounds = [];
  const shown = [];
  const animations = [];
  visibleIndividuals().forEach((ind) => {
    const look = lookOf.get(ind.id);
    const segments = segmentsFor(ind);
    if (!segments.length) return;
    let last = null;
    let longest = null;
    segments.forEach((seg) => {
      const latlngs = seg.map((d) => [d[1], d[2]]);
      latlngs.forEach((ll) => bounds.push(ll));
      if (latlngs.length >= 2) {
        L.polyline(latlngs, { color: "#ffffff", weight: 7, opacity: 0.8, interactive: false, renderer: svgRenderer }).addTo(routeLayer);
        const line = L.polyline(latlngs, { color: look.shellDark, weight: 3.6, opacity: 0.95, renderer: svgRenderer })
          .bindTooltip(`${ind.name}（${seg[0][0]} 至 ${seg[seg.length - 1][0]}）`, { sticky: true, className: "turtle-tip" })
          .addTo(routeLayer);
        line.outline = null;
        if (!longest || seg.length > longest.seg.length) longest = { seg, line, latlngs };
      }
      if (state.turtle !== "all" || latlngs.length < 2) {
        const exp = exposureModel ? exposureModel.byId.get(ind.id) : null;
        seg.forEach((d) => {
          const m = exp ? exp.dayMetrics.get(d[0]) : null;
          L.circleMarker([d[1], d[2]], {
            radius: 3.2, color: "#fff", weight: 1, fillColor: look.shellDark, fillOpacity: 1, renderer: svgRenderer,
          }).bindTooltip(exposureTooltip(ind, d, m), { className: "turtle-tip" }).addTo(routeLayer);
        });
      }
      drawExposureRuns(ind, seg);
      last = seg[seg.length - 1];
    });
    if (longest) animations.push({ ind, ...longest });
    if (last) {
      const marker = turtleMarker(ind, [last[1], last[2]], { selected: state.turtle === ind.id })
        .bindTooltip(`${ind.name}<br>最後位置 ${last[0]}<br>點一下看資料`, { className: "turtle-tip" })
        .addTo(routeLayer);
      turtleMarkers.push({ marker, ind, trueLatLng: L.latLng(last[1], last[2]), size: markerSize() });
    }
    shown.push({ ind });
  });
  return { bounds, shown, animations };
}


/* ---------- 重疊的海龜圖示稍微移開 ----------
   路線和真正的最後位置不動。圖示若疊在一起，就排開，並用虛線連回真正的最後位置。 */
function spreadMarkers() {
  leaderLayer.clearLayers();
  if (!map.hasLayer(routeLayer) || !turtleMarkers.length) {
    separateBoats();
    updateOffsetNote();
    return;
  }
  const pts = turtleMarkers.map((item) => {
    item.marker.setLatLng(item.trueLatLng);
    const p = map.latLngToContainerPoint(item.trueLatLng);
    return { item, x: p.x, y: p.y, ox: p.x, oy: p.y, size: item.size };
  });
  const n = pts.length;
  const parent = pts.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const halfW = (pt) => Math.max(pt.size, 56) / 2 + 4;
  const topOf = (pt) => pt.size / 2 + 2;
  const botOf = (pt) => pt.size / 2 + 22;
  const overlaps = (a, b, gap = 8) => {
    const sepX = halfW(a) + halfW(b) + gap;
    const dx = Math.abs(b.ox - a.ox);
    const dy = b.oy - a.oy;
    const sepY = dy >= 0 ? botOf(a) + topOf(b) + gap : botOf(b) + topOf(a) + gap;
    return dx < sepX && Math.abs(dy) < sepY;
  };
  const needOf = (a, b) => (a.size + b.size) / 2 + 28;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < needOf(pts[i], pts[j])) {
        parent[find(i)] = find(j);
      }
    }
  }
  const groups = new Map();
  pts.forEach((pt, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(pt);
  });
  groups.forEach((group) => {
    if (group.length < 2) return;
    const cx = group.reduce((sum, pt) => sum + pt.x, 0) / group.length;
    const cy = group.reduce((sum, pt) => sum + pt.y, 0) / group.length;
    const size = Math.max(...group.map((pt) => pt.size));
    const gap = size + 36;
    const k = group.length;
    const radius = Math.max(gap * 0.75, k === 2 ? gap / 2 : gap / (2 * Math.sin(Math.PI / k)));
    group.forEach((pt, idx) => {
      const ang = -Math.PI / 2 + (2 * Math.PI * idx) / k;
      pt.ox = cx + Math.cos(ang) * radius;
      pt.oy = cy + Math.sin(ang) * radius;
    });
  });
  for (let iter = 0; iter < 80; iter += 1) {
    let moved = false;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        let dx = pts[j].ox - pts[i].ox;
        let dy = pts[j].oy - pts[i].oy;
        let d = Math.hypot(dx, dy);
        const need = needOf(pts[i], pts[j]) + 6;
        if (overlaps(pts[i], pts[j]) || d < need) {
          if (d < 0.01) { dx = 1; dy = 0; d = 1; }
          const push = (need - d) / 2;
          const ux = dx / d;
          const uy = dy / d;
          pts[i].ox -= ux * push;
          pts[i].oy -= uy * push;
          pts[j].ox += ux * push;
          pts[j].oy += uy * push;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
  const mapSize = map.getSize();
  const clampPts = () => {
    pts.forEach((pt) => {
      const left = halfW(pt) + 6;
      const right = mapSize.x - halfW(pt) - 6;
      const top = topOf(pt) + 6;
      const bottom = mapSize.y - botOf(pt) - 6;
      pt.ox = Math.min(right, Math.max(left, pt.ox));
      pt.oy = Math.min(bottom, Math.max(top, pt.oy));
      // 右上角是縮放按鈕，圖示和名字都不要壓在上面。
      if (pt.ox + halfW(pt) > mapSize.x - 56 && pt.oy - topOf(pt) < 100) {
        pt.ox = Math.min(pt.ox, mapSize.x - 62 - halfW(pt));
        pt.oy = Math.max(pt.oy, 108 + topOf(pt));
      }
    });
  };
  clampPts();
  for (let iter = 0; iter < 60; iter += 1) {
    let moved = false;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        if (!overlaps(pts[i], pts[j], 6)) continue;
        let dx = pts[j].ox - pts[i].ox;
        let dy = pts[j].oy - pts[i].oy;
        let d = Math.hypot(dx, dy);
        if (d < 0.01) { dx = 1; dy = 0.2; d = Math.hypot(dx, dy); }
        const push = 4;
        pts[i].ox -= (dx / d) * push;
        pts[i].oy -= (dy / d) * push;
        pts[j].ox += (dx / d) * push;
        pts[j].oy += (dy / d) * push;
        moved = true;
      }
    }
    clampPts();
    if (!moved) break;
  }
  pts.forEach((pt) => {
    const dist = Math.hypot(pt.ox - pt.x, pt.oy - pt.y);
    const el = pt.item.marker.getElement();
    if (dist < 3) {
      pt.item.marker.setLatLng(pt.item.trueLatLng);
      if (el) el.classList.remove("is-spread");
      return;
    }
    const shown = map.containerPointToLatLng([pt.ox, pt.oy]);
    pt.item.marker.setLatLng(shown);
    if (el) el.classList.add("is-spread");
    const look = lookOf.get(pt.item.ind.id);
    L.polyline([pt.item.trueLatLng, shown], {
      color: "#6b5344",
      weight: 1.6,
      opacity: 0.75,
      dashArray: "3 4",
      interactive: false,
    }).addTo(leaderLayer);
    L.circleMarker(pt.item.trueLatLng, {
      radius: 4,
      color: "#fff",
      weight: 1.5,
      fillColor: look.shellDark,
      fillOpacity: 1,
      interactive: false,
    }).addTo(leaderLayer);
  });
  offsetCoveredRoute();
  separateBoats();
  updateOffsetNote();
}

/* 只有一隻海龜時，圖示若蓋住短路線，就把圖示挪到路線旁邊，並用虛線連回真正的最後位置。 */
function offsetCoveredRoute() {
  if (turtleMarkers.length !== 1) return;
  const item = turtleMarkers[0];
  const paths = [];
  routeLayer.eachLayer((layer) => {
    if (layer instanceof L.Polyline && !(layer instanceof L.Polygon) && layer.getLatLngs) {
      const lls = layer.getLatLngs();
      if (Array.isArray(lls) && lls.length >= 2 && lls[0] && lls[0].lat !== undefined) paths.push(lls);
    }
  });
  if (!paths.length) return;
  const pts = paths.flat().map((ll) => map.latLngToContainerPoint(ll));
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  const markerPt = map.latLngToContainerPoint(item.marker.getLatLng());
  const size = item.size;
  const covers = markerPt.x + size * 0.55 > minX && markerPt.x - size * 0.55 < maxX
    && markerPt.y + size * 0.55 > minY && markerPt.y - size * 0.55 < maxY;
  const routeSmall = (maxX - minX) < 180 && (maxY - minY) < 180;
  if (!covers || !routeSmall) return;
  const mapSize = map.getSize();
  const candidates = [
    [maxX + size * 0.85, (minY + maxY) / 2],
    [minX - size * 0.85, (minY + maxY) / 2],
    [(minX + maxX) / 2, maxY + size * 0.9],
    [(minX + maxX) / 2, minY - size * 0.9],
  ];
  const fits = ([x, y]) => x > 40 && x < mapSize.x - 40 && y > 36 && y < mapSize.y - 48;
  const spot = candidates.find(fits) || candidates[0];
  const shown = map.containerPointToLatLng(spot);
  item.marker.setLatLng(shown);
  const el = item.marker.getElement();
  if (el) el.classList.add("is-spread");
  const look = lookOf.get(item.ind.id);
  L.polyline([item.trueLatLng, shown], {
    color: "#6b5344", weight: 1.6, opacity: 0.75, dashArray: "3 4", interactive: false,
  }).addTo(leaderLayer);
  L.circleMarker(item.trueLatLng, {
    radius: 4, color: "#fff", weight: 1.5, fillColor: look.shellDark, fillOpacity: 1, interactive: false,
  }).addTo(leaderLayer);
}

function updateOffsetNote() {
  const note = document.querySelector("#legend-offset");
  if (!note) return;
  const any = turtleMarkers.some((item) => item.marker.getElement()?.classList.contains("is-spread"));
  note.hidden = !any || !map.hasLayer(routeLayer);
}

/* 裝飾小船若壓在海龜圖示上，就挪到旁邊；小船本來就不代表位置或數量。 */
function separateBoats() {
  if (!boatMarkers.length || !map.hasLayer(boatLayer)) return;
  const turtlePts = turtleMarkers
    .filter((item) => routeLayer.hasLayer(item.marker))
    .map((item) => {
      const pt = map.latLngToContainerPoint(item.marker.getLatLng());
      return { x: pt.x, y: pt.y, size: item.size };
    });
  const mapSize = map.getSize();
  boatMarkers.forEach((boat) => {
    boat.marker.setLatLng(boat.latlng);
    boat.marker.setOpacity(0.92);
    const origin = map.latLngToContainerPoint(boat.latlng);
    const hits = (x, y) => turtlePts.some((t) => Math.hypot(t.x - x, t.y - y) < (t.size + boat.size) / 2 + 12);
    const inside = (x, y) => x > 18 && x < mapSize.x - 18 && y > 18 && y < mapSize.y - 18;
    if (!hits(origin.x, origin.y)) return;
    let placed = false;
    for (const dist of [46, 64, 84, 108, 132]) {
      for (let a = 0; a < 16 && !placed; a += 1) {
        const ang = (a / 16) * Math.PI * 2;
        const x = origin.x + Math.cos(ang) * dist;
        const y = origin.y + Math.sin(ang) * dist;
        if (inside(x, y) && !hits(x, y)) {
          boat.marker.setLatLng(map.containerPointToLatLng([x, y]));
          placed = true;
        }
      }
      if (placed) break;
    }
    if (!placed) boat.marker.setOpacity(0);
  });
}

/* ---------- 路線動畫 ---------- */
function setStationaryMarkersHidden(hidden) {
  turtleMarkers.forEach((item) => {
    const el = item.marker.getElement();
    if (el) el.classList.toggle("is-animating-hidden", hidden);
  });
}

function setFollowFishingHidden(hidden) {
  document.body.classList.toggle("is-following", hidden);
  if (hidden) {
    fishingLayer.remove();
    boatLayer.remove();
  } else if (typeof applyFishingLayers === "function") {
    applyFishingLayers();
  }
  if (typeof updateFishingCopy === "function") updateFishingCopy();
}

function stopAnimation() {
  animToken += 1;
  const hud = document.querySelector("#follow-hud");
  if (hud) hud.classList.remove("is-on");
  document.body.dataset.follow = "off";
  setFollowFishingHidden(false);
  if (animFrame) cancelAnimationFrame(animFrame);
  animFrame = null;
  routeLayer.eachLayer((layer) => {
    if (layer._isSwimmer || layer._isFollowDiver) routeLayer.removeLayer(layer);
  });
  setStationaryMarkersHidden(false);
}

function pointAlong(latlngs, fraction) {
  if (latlngs.length === 1) return latlngs[0];
  const dists = [];
  let total = 0;
  for (let i = 1; i < latlngs.length; i += 1) {
    const d = Math.hypot(latlngs[i][0] - latlngs[i - 1][0], latlngs[i][1] - latlngs[i - 1][1]);
    dists.push(d);
    total += d;
  }
  let target = total * fraction;
  for (let i = 0; i < dists.length; i += 1) {
    if (target <= dists[i] || i === dists.length - 1) {
      const t = dists[i] ? Math.min(1, target / dists[i]) : 0;
      return [
        latlngs[i][0] + (latlngs[i + 1][0] - latlngs[i][0]) * t,
        latlngs[i][1] + (latlngs[i + 1][1] - latlngs[i][1]) * t,
      ];
    }
    target -= dists[i];
  }
  return latlngs[latlngs.length - 1];
}

function followCandidate(animations) {
  if (!animations.length) return null;
  if (state.turtle !== "all") {
    return animations.find((item) => item.ind.id === state.turtle) || animations[0];
  }
  if (animations.length === 1) return animations[0];
  return null;
}

function setFollowHud(on, name) {
  const hud = document.querySelector("#follow-hud");
  if (!hud) return;
  hud.classList.toggle("is-on", on);
  const label = hud.querySelector("span");
  if (label) label.textContent = on ? `正在跟著 ${name} 游` : "";
  document.body.dataset.follow = on ? "on" : "off";
}

function updateFollowLabel() {
  const el = document.querySelector("#follow-label");
  if (!el) return;
  const shown = tracks ? visibleIndividuals().filter((ind) => segmentsFor(ind).length) : [];
  if (state.turtle !== "all") {
    const ind = tracks.individuals.find((item) => item.id === state.turtle);
    el.textContent = ind ? `你揹著氣瓶，正在跟著 ${ind.name} 游` : "你揹著氣瓶，正在水裡找海龜朋友";
  } else if (shown.length === 1) {
    el.textContent = `你揹著氣瓶，正在跟著 ${shown[0].name} 游`;
  } else {
    el.textContent = "你揹著氣瓶，正在水裡找海龜朋友";
  }
}


function liftFollowView() {
  if (window.innerWidth >= 980 || infoCard.hidden) return;
  const cardH = Math.ceil(infoCard.getBoundingClientRect().height) || 112;
  map.panBy([0, Math.round(cardH * 0.62)], { animate: false });
}

function animateRoutes(animations) {
  stopAnimation();
  setFollowHud(false);
  if (reduceMotion.matches || !animations.length || !map.hasLayer(routeLayer)) return;
  const token = animToken;
  const follow = followCandidate(animations);
  const duration = follow ? 7200 : 3600;
  const overview = { center: map.getCenter(), zoom: map.getZoom() };
  let followZoom = overview.zoom;
  if (follow) {
    followZoom = Math.min(8, Math.max(overview.zoom + 0.5, 6));
    map.setView(follow.latlngs[0], followZoom, { animate: false });
    setFollowHud(true, follow.ind.name);
    setFollowFishingHidden(true);
  }
  const swimmers = [];
  const paths = [];
  let diver = null;
  if (follow) {
    diver = L.marker(follow.latlngs[0], {
      icon: L.divIcon({
        className: "follow-diver",
        html: '<svg viewBox="0 0 220 340" aria-hidden="true"><use href="#diver-shape"></use></svg><span>你</span>',
        iconSize: [54, 78],
        iconAnchor: [27, 40],
      }),
      interactive: false,
      keyboard: false,
      zIndexOffset: 400,
    }).addTo(routeLayer);
    diver._isFollowDiver = true;
  }
  const placeDiver = (fraction) => {
    if (!diver) return;
    const here = pointAlong(follow.latlngs, fraction);
    const prev = pointAlong(follow.latlngs, Math.max(0, fraction - 0.035));
    const a = map.latLngToContainerPoint(here);
    const b = map.latLngToContainerPoint(prev);
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    let dist = Math.hypot(dx, dy);
    if (dist < 1) { dx = -0.4; dy = 1; dist = Math.hypot(dx, dy); }
    const gap = window.innerWidth < 700 ? 62 : 78;
    diver.setLatLng(map.containerPointToLatLng([a.x + (dx / dist) * gap, a.y + (dy / dist) * gap]));
  };
  animations.forEach(({ ind, line, latlngs }) => {
    const el = line.getElement && line.getElement();
    if (el && el.getTotalLength) {
      const len = el.getTotalLength();
      el.style.transition = "none";
      el.style.strokeDasharray = `${len} ${len}`;
      el.style.strokeDashoffset = `${len}`;
      paths.push({ el, len });
    }
    const look = lookOf.get(ind.id);
    const size = window.innerWidth < 700 ? 30 : 40;
    const swimmer = L.marker(latlngs[0], {
      icon: L.divIcon({
        className: "turtle-marker is-swimmer",
        html: `<span class="marker-bubble" style="width:${size}px;height:${size}px;background:${look.bubble}">${turtleArt(look)}</span><span class="marker-name">${ind.name}</span>`,
        iconSize: [Math.max(size, 56), size + 18],
        iconAnchor: [Math.max(size, 56) / 2, size / 2],
      }),
      interactive: true,
      keyboard: false,
      zIndexOffset: 500,
      title: `${ind.name} 的資料`,
      alt: `${ind.name} 的資料`,
    }).addTo(routeLayer);
    swimmer._isSwimmer = true;
    swimmer.on("click", () => selectTurtle(ind.id, { scroll: true }));
    swimmers.push({ swimmer, latlngs });
  });
  const start = performance.now();
  const step = (now) => {
    if (token !== animToken) return;
    const t = Math.min(1, (now - start) / duration);
    const eased = t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
    paths.forEach(({ el, len }) => { el.style.strokeDashoffset = `${len * (1 - eased)}`; });
    swimmers.forEach(({ swimmer, latlngs }) => swimmer.setLatLng(pointAlong(latlngs, eased)));
    if (follow) {
      const here = pointAlong(follow.latlngs, eased);
      map.setView(here, followZoom, { animate: false });
      liftFollowView();
      placeDiver(eased);
    }
    if (t < 1) {
      animFrame = requestAnimationFrame(step);
    } else {
      paths.forEach(({ el }) => { el.style.strokeDasharray = ""; el.style.strokeDashoffset = ""; });
      swimmers.forEach(({ swimmer }) => routeLayer.removeLayer(swimmer));
      if (diver) routeLayer.removeLayer(diver);
      setStationaryMarkersHidden(false);
      animFrame = null;
      document.body.dataset.animation = "done";
      if (follow) {
        const end = pointAlong(follow.latlngs, 1);
        map.setView(end, followZoom, { animate: false });
        liftFollowView();
        spreadMarkers();
        setFollowHud(false);
        setFollowFishingHidden(false);
      }
    }
  };
  // 游動中的海龜會暫時取代停在旁邊的圖示，避免同一隻看起來像兩隻。
  setStationaryMarkersHidden(true);
  document.body.dataset.animation = "running";
  animFrame = requestAnimationFrame(step);
}

let lastAnimations = [];
let statusBase = "";
let fishingScope = "";
let fishingAvailable = false;
let fishingWanted = true;


function render({ fit = true, animate = true } = {}) {
  const fishingInfo = renderFishing();
  const { bounds, shown, animations } = renderRoutes();
  lastAnimations = animations;

  document.querySelector("#view-kicker").textContent =
    state.year === "all" && state.period === "all" ? "全部年份 · 2015–2019" : periodLabel();

  document.body.classList.toggle("is-single-turtle", state.turtle !== "all");
  const names = shown.map((s) => s.ind.name);
  let text = `${periodLabel()}：`;
  if (!shown.length) text += state.turtle === "all" ? "無海龜定位紀錄" : "這隻海龜此期間無定位紀錄";
  else if (shown.length === 1) text += names[0];
  else text += `${shown.length} 隻海龜路線`;
  statusBase = text;
  fishingScope = fishingInfo.available ? fishingInfo.scope : "";
  fishingAvailable = !!fishingInfo.available;

  updateFriendCards(new Set(shown.map((s) => s.ind.id)));
  updateInfoCard(new Set(shown.map((s) => s.ind.id)));
  updateFollowLabel();

  syncFishingControl();
  if (fit && bounds.length) {
    map.invalidateSize({ animate: false });
    const box = L.latLngBounds(bounds);
    const span = Math.max(
      Math.abs(box.getNorth() - box.getSouth()),
      Math.abs(box.getEast() - box.getWest()),
    );
    // 短路線（例如 2019 年的 Oki-8）要放大到路線本身看得見，不要停在太大的範圍。
    // GEBCO 海底地形底圖到第 10 級仍有細節，短路線可以放近一點。
    const maxZoom = span < 1.2 ? 8 : span < 4 ? 8 : 7;
    const mobile = window.innerWidth < 980;
    const cardOpen = mobile && state.turtle !== "all" && !infoCard.hidden;
    const cardH = cardOpen ? Math.ceil(infoCard.getBoundingClientRect().height) : 0;
    const padBottom = cardOpen ? cardH + 28 : 24;
    const padded = box.pad(span < 1.2 ? 0.35 : 0.16);
    map.fitBounds(padded, {
      animate: false,
      maxZoom,
      paddingTopLeft: [28, 36],
      paddingBottomRight: [28, padBottom],
    });
    // fitBounds 有時會再往下取整。若算出的倍率更高，就用那個倍率，讓路線不要縮在畫面中間。
    const wanted = Math.min(maxZoom, map.getBoundsZoom(padded, false, L.point(56, 36 + padBottom)));
    if (wanted > map.getZoom() + 0.01) {
      map.setView(padded.getCenter(), wanted, { animate: false });
    }
    if (cardOpen) liftFollowView();
  }
  spreadMarkers();
  if (animate) animateRoutes(animations);
  else stopAnimation();
}

/* ---------- 資料卡 ---------- */
function haversineKm(a, b) {
  const R = 6371;
  const la1 = (a[0] * Math.PI) / 180;
  const la2 = (b[0] * Math.PI) / 180;
  const dLat = la2 - la1;
  let dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function estimatedDistanceKm(ind) {
  let sum = 0;
  for (let i = 1; i < ind.days.length; i += 1) {
    sum += haversineKm([ind.days[i - 1][1], ind.days[i - 1][2]], [ind.days[i][1], ind.days[i][2]]);
  }
  return sum;
}

function updateInfoCard(shownIds) {
  if (state.turtle === "all") {
    infoCard.hidden = true;
    mapStage.classList.remove("has-card");
    return;
  }
  const ind = tracks.individuals.find((i) => i.id === state.turtle);
  if (!ind) return;
  const look = lookOf.get(ind.id);
  infoCard.hidden = false;
  mapStage.classList.add("has-card");
  const avatar = document.querySelector("#info-avatar");
  avatar.innerHTML = turtleArt(look);
  avatar.style.background = look.bubble;
  document.querySelector("#info-name").textContent = ind.name;
  document.querySelector("#info-id").textContent = `編號 ${ind.id}`;
  document.querySelector("#info-area").textContent = ind.release_area;
  const fInfo = FORAGING_INFO[ind.name];
  document.querySelector("#info-dest").textContent = fInfo ? fInfo.dest : "—";
  const reasonEl = document.querySelector("#info-reason");
  if (reasonEl) {
    reasonEl.textContent = fInfo ? fInfo.reason : "";
    reasonEl.hidden = !fInfo;
  }
  document.querySelector("#info-start").textContent = ind.start;
  document.querySelector("#info-end").textContent = ind.end;
  document.querySelector("#info-days").textContent = `${ind.days.length.toLocaleString("zh-TW")} 天`;
  document.querySelector("#info-points").textContent = `${ind.n_points.toLocaleString("zh-TW")} 筆`;
  document.querySelector("#info-distance").textContent = `約 ${Math.round(estimatedDistanceKm(ind)).toLocaleString("zh-TW")} 公里`;
  if (exposureModel) {
    const exp = exposureModel.byId.get(ind.id);
    if (exp) {
      const hasAligned = exp.days1718 > 0;
      const hasRef = exp.refDaysTotal > 0;
      document.querySelector("#info-exp-aligned-days").textContent = hasAligned
        ? `${exp.aligned.highDays} 天（${exp.aligned.uniqueHighCells} 格）`
        : "無同期漁船資料";
      document.querySelector("#info-exp-aligned-hours").textContent = hasAligned
        ? `${Math.round(exp.aligned.sumHours).toLocaleString("zh-TW")} 小時`
        : "—";
      document.querySelector("#info-exp-ref-days").textContent = hasRef
        ? `${exp.ref.highDays} 天（${exp.ref.uniqueHighCells} 格）`
        : "無非同期定位";

      // 高密度網格命中次數：一次＝一個定位日落在高密度網格
      const hitsEl = document.querySelector("#info-exp-hits");
      const hitsLabel = document.querySelector("#info-exp-hits-label");
      if (hasAligned) {
        hitsLabel.textContent = "高密度網格命中次數（同月）";
        hitsEl.textContent = `${exp.aligned.highDays} 次（${exp.aligned.uniqueHighCells} 格）`;
      } else {
        hitsLabel.textContent = "高密度網格命中次數（跨年空間參考）";
        hitsEl.textContent = `${exp.ref.highDays} 次（${exp.ref.uniqueHighCells} 格，非同期）`;
      }

      // 暴露比例＝高密度定位日 ÷ 分母定位日
      const ratioEl = document.querySelector("#info-exp-ratio");
      const ratioLabel = document.querySelector("#info-exp-ratio-label");
      const pct = (n, d) => (d > 0 ? `${((100 * n) / d).toFixed(1)}%` : "—");
      if (hasAligned) {
        ratioLabel.textContent = "暴露比例（同月）";
        ratioEl.textContent = `${pct(exp.aligned.highDays, exp.days1718)}（${exp.aligned.highDays} ÷ ${exp.days1718} 天；分母＝2017–2018 同月對齊定位日）`;
      } else {
        ratioLabel.textContent = "暴露比例（跨年空間參考，非同期）";
        ratioEl.textContent = `${pct(exp.ref.highDays, exp.totalDays)}（${exp.ref.highDays} ÷ ${exp.totalDays} 天；分母＝該個體全部定位日）`;
      }

      // 連續高暴露航段：同月對齊與跨年參考分開顯示
      const runText = (sum) => (sum.count > 0 ? `有，${sum.count} 段，最長 ${sum.longest} 天` : "無");
      const runLines = [];
      if (hasAligned) runLines.push(`同月對齊：${runText(exp.runs.aligned)}`);
      if (hasRef) runLines.push(`跨年參考（非同期）：${runText(exp.runs.ref)}`);
      document.querySelector("#info-exp-runs").textContent = runLines.join("\n") || "無";
      const notes = [];
      if (hasAligned) {
        notes.push(`2017–2018 同月對齊共 ${exp.days1718} 天，高密度門檻 ≥ ${exposureModel.monthP75.toFixed(1)} 小時／格·月（P75）；同月網格作業時數為該海龜所在網格之當月作業小時合計，同一格同一月只算一次。`);
        if (hasRef) {
          notes.push(`另有 ${exp.refDaysTotal} 天非同期定位，跨年參考僅計此非同期日（對照 2017–2018 合計 ≥ ${exposureModel.refP75.toFixed(1)} 小時／格）。`);
        }
      } else {
        notes.push(`此個體僅於 ${ind.start.slice(0, 4)}–${ind.end.slice(0, 4)} 追蹤（非同期定位共 ${exp.refDaysTotal} 天），無同期漁船資料；跨年參考以 2017–2018 合計 P75（≥ ${exposureModel.refP75.toFixed(1)} 小時／格）計算，非同時發生。`);
      }
      if (exp.outBboxDays > 0) {
        notes.push(`另有 ${exp.outBboxDays} 天游出 180°E 漁船資料範圍外。`);
      }
      document.querySelector("#info-exp-note").textContent = notes.join(" ");
    }
  }
  const period = document.querySelector("#info-period");
  const inView = shownIds.has(ind.id);
  period.textContent = inView
    ? `目前顯示：${periodLabel()} · ${ind.name}`
    : `${periodLabel()}無 ${ind.name} 紀錄（追蹤期間 ${ind.start} 至 ${ind.end}）。`;
}

/* ---------- 控制項 ---------- */
function buildMonthButtons() {
  const box = document.querySelector("#month-buttons");
  box.innerHTML = "";
  const mk = (value, label, disabled = false) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pill plain";
    b.dataset.period = value;
    b.textContent = label;
    b.disabled = disabled;
    b.setAttribute("aria-pressed", String(state.period === value));
    b.addEventListener("click", () => {
      state.period = value;
      syncPressed();
      render();
    });
    box.appendChild(b);
  };
  mk("all", state.year === "all" ? "所有月份" : "整年");
  const monthsWithData = new Set();
  tracks.individuals.forEach((ind) => ind.days.forEach((d) => {
    if (state.year === "all" || d[0].startsWith(state.year)) monthsWithData.add(monthOf(d[0]));
  }));
  SEASONS.forEach((season) => mk(season.key, season.label, !season.months.some((m) => monthsWithData.has(m))));
  for (let m = 1; m <= 12; m += 1) mk(`m${String(m).padStart(2, "0")}`, `${m} 月`, !monthsWithData.has(m));
}

function buildTurtleButtons() {
  const box = document.querySelector("#turtle-buttons");
  box.innerHTML = "";
  const all = document.createElement("button");
  all.type = "button";
  all.className = "pill plain";
  all.dataset.turtle = "all";
  all.textContent = "全部海龜";
  all.setAttribute("aria-pressed", String(state.turtle === "all"));
  all.addEventListener("click", () => selectTurtle("all"));
  box.appendChild(all);
  tracks.individuals.forEach((ind) => {
    const look = lookOf.get(ind.id);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pill";
    b.dataset.turtle = ind.id;
    b.innerHTML = `<span class="pill-avatar" style="background:${look.bubble}">${turtleArt(look)}</span>`;
    b.append(ind.name);
    b.setAttribute("aria-pressed", String(state.turtle === ind.id));
    b.addEventListener("click", () => selectTurtle(ind.id));
    box.appendChild(b);
  });
}

function buildFriendCards() {
  const grid = document.querySelector("#friend-grid");
  grid.innerHTML = "";
  tracks.individuals.forEach((ind) => {
    const look = lookOf.get(ind.id);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "friend";
    b.dataset.turtle = ind.id;
    b.setAttribute("aria-pressed", "false");
    const exp = exposureModel ? exposureModel.byId.get(ind.id) : null;
    let badgeHtml = "";
    if (exp) {
      if (exp.days1718 > 0 && exp.aligned.highDays > 0) {
        badgeHtml = `<span class="friend-badge is-high">同月高密度 ${exp.aligned.highDays} 天 · 格·月 ${Math.round(exp.aligned.sumHours).toLocaleString("zh-TW")}h</span>`;
      } else if (exp.days1718 > 0 && exp.refDaysTotal > 0) {
        badgeHtml = `<span class="friend-badge is-ref">17–18 同月 0 天 · 非同期參考 ${exp.ref.highDays} 天</span>`;
      } else if (exp.days1718 > 0) {
        badgeHtml = `<span class="friend-badge is-zero">17–18 同月高密度 0 天</span>`;
      } else {
        badgeHtml = `<span class="friend-badge is-ref">無同期資料 · 非同期參考 ${exp.ref.highDays} 天</span>`;
      }
    }
    b.innerHTML = `
      <span class="friend-avatar" style="background:${look.bubble}">${turtleArt(look)}</span>
      <span>
        <span class="friend-name">${ind.name}</span>
        <span class="friend-meta">${ind.release_area}<br><span class="friend-dates"><span>${ind.start}</span><span>至 ${ind.end}</span></span></span>
        ${badgeHtml}
      </span>`;
    b.addEventListener("click", () => selectTurtle(ind.id, { scroll: true }));
    grid.appendChild(b);
  });
}

function updateFriendCards(shownIds) {
  document.querySelectorAll(".friend").forEach((card) => {
    const id = card.dataset.turtle;
    card.setAttribute("aria-pressed", String(state.turtle === id));
    card.classList.toggle("is-away", !shownIds.has(id));
    card.title = shownIds.has(id) ? "" : "這段期間沒有這隻海龜的紀錄";
  });
}

function selectTurtle(id, { scroll = false } = {}) {
  state.turtle = id;
  syncPressed();
  render();
  setTimeout(() => map.invalidateSize({ animate: false }), 50);
  if (scroll && id !== "all") {
    document.querySelector(".map-card").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
  }
}

function syncPressed() {
  document.querySelectorAll(".year-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.year === state.year)));
  document.querySelectorAll("#month-buttons .pill").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.period === state.period)));
  document.querySelectorAll("#turtle-buttons .pill").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.turtle === state.turtle)));
}

function setupYearButtons() {
  document.querySelectorAll(".year-btn").forEach((b) => {
    b.addEventListener("click", () => {
      state.year = b.dataset.year;
      state.period = "all";
      buildMonthButtons();
      syncPressed();
      render();
    });
  });
}

function formatPValue(value) {
  if (value === 0) return "< 1e−300";
  return value < 0.001 ? value.toExponential(2) : value.toFixed(3);
}

function populateSummary(summary) {
  document.querySelector("#correlation").textContent = summary.correlation.toFixed(3);
  document.querySelector("#p-value").textContent = formatPValue(summary.p_value);
  document.querySelector("#n-cells").textContent = summary.n_cells.toLocaleString("zh-TW");
  document.querySelector("#n-individuals").textContent = summary.n_individuals.toLocaleString("zh-TW");
  document.querySelector("#conclusion-text").textContent = summary.conclusion_text;
}

async function loadData() {
  try {
    const [tracksRes, fishingRes, summaryRes] = await Promise.all([
      fetch(DATA_URLS.tracks), fetch(DATA_URLS.fishing), fetch(DATA_URLS.summary),
    ]);
    if (!tracksRes.ok || !fishingRes.ok) throw new Error("資料檔案無法讀取");
    [tracks, fishing] = await Promise.all([tracksRes.json(), fishingRes.json()]);
    if (summaryRes.ok) populateSummary(await summaryRes.json());

    tracks.individuals.forEach((ind, i) => lookOf.set(ind.id, LOOKS[i % LOOKS.length]));
    computeExposureModel();
    populateExposureFindings();
    placeArt("#brand-icon", 0);
    placeArt("#scene-turtle-a", 5);
    placeArt("#scene-turtle-b", 1);
    placeArt("#scene-turtle-c", 4);
    placeArt("#loading-turtle", 2);
    placeArt("#legend-turtle", 0);
    placeArt("#reminder-turtle", 3);
    placeArt("#guide-turtle", 6);
    placeArt("#footer-turtle", 7);

    placeInfoCard();
    setupYearButtons();
    buildMonthButtons();
    buildTurtleButtons();
    buildFriendCards();
    render({ animate: true });
    applyExposureLayer();
    loadingState.classList.add("is-hidden");
    requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    document.body.dataset.ready = "true";
  } catch (error) {
    loadingState.classList.add("has-error");
    loadingState.querySelector("strong").textContent = "海龜資料載入失敗";
    loadingState.querySelector("span").textContent = "請透過本機 HTTP 伺服器開啟頁面。";
    viewStatus.textContent = "資料載入失敗。";
    console.error(error);
  }
}


function applyFishingLayers() {
  const closeView = state.turtle !== "all" || document.body.classList.contains("is-following");
  const show = fishingAvailable && fishingWanted && !closeView;
  if (show) {
    fishingLayer.addTo(map);
    boatLayer.addTo(map);
  } else {
    fishingLayer.remove();
    boatLayer.remove();
  }
}

function syncFishingControl() {
  const label = fishingToggle.closest("label");
  if (!fishingAvailable) {
    fishingToggle.checked = false;
    fishingToggle.disabled = true;
    label.classList.add("is-disabled");
    label.title = "這段期間沒有漁船作業資料。漁船資料只有 2017–2018 年。";
  } else {
    fishingToggle.disabled = false;
    label.classList.remove("is-disabled");
    label.title = "";
    fishingToggle.checked = fishingWanted;
  }
  applyFishingLayers();
  updateFishingCopy();
}

function updateFishingCopy() {
  const legendFishing = document.querySelector("#legend-fishing");
  const closeView = state.turtle !== "all" || document.body.classList.contains("is-following");
  const shown = fishingAvailable && fishingWanted && !closeView;
  legendFishing.hidden = !shown;
  if (closeView) {
    fishingNote.hidden = true;
  } else if (!fishingAvailable) {
    fishingNote.hidden = false;
    fishingNote.textContent = `${state.year} 年無漁船作業資料（僅涵蓋 2017–2018 年）。`;
  } else if (!fishingWanted) {
    fishingNote.hidden = true;
  } else if (state.year === "all") {
    fishingNote.hidden = false;
    fishingNote.textContent = "漁船資料僅涵蓋 2017–2018 年；2015、2016、2019 年僅有海龜路線。";
  } else {
    fishingNote.hidden = true;
  }
  let extra = "";
  if (shown) extra = ` · 疊加 ${fishingScope} 漁船作業`;
  else if (fishingAvailable && !fishingWanted && !closeView) extra = " · 已關閉漁船作業";
  viewStatus.textContent = statusBase + extra;
}

L.DomEvent.disableClickPropagation(infoCard);
L.DomEvent.disableScrollPropagation(infoCard);

function placeInfoCard() {
  const mapEl = document.querySelector("#map");
  const mobile = window.innerWidth < 980;
  if (mobile && infoCard.parentElement !== mapEl) mapEl.appendChild(infoCard);
  if (!mobile && infoCard.parentElement !== mapStage) mapStage.appendChild(infoCard);
}

routesToggle.addEventListener("change", () => {
  if (routesToggle.checked) {
    routeLayer.addTo(map);
    leaderLayer.addTo(map);
    spreadMarkers();
  } else {
    stopAnimation();
    routeLayer.remove();
    leaderLayer.remove();
  }
});

if (exposureToggle) {
  exposureToggle.addEventListener("change", () => {
    exposureWanted = exposureToggle.checked;
    applyExposureLayer();
  });
}

fishingToggle.addEventListener("change", () => {
  if (fishingToggle.disabled) return;
  fishingWanted = fishingToggle.checked;
  applyFishingLayers();
  updateFishingCopy();
  separateBoats();
});

map.on("zoomend", () => spreadMarkers());

document.querySelector("#replay-btn").addEventListener("click", () => animateRoutes(lastAnimations));
document.querySelector("#info-close").addEventListener("click", () => selectTurtle("all"));
document.querySelector("#info-all").addEventListener("click", () => selectTurtle("all"));

const layerControls = document.querySelector(".layer-controls");
const controlCard = document.querySelector(".control-card");
if (layerControls && controlCard) controlCard.appendChild(layerControls);

const oceanFx = document.querySelector(".ocean-fx");
if (oceanFx) document.querySelector("#map").appendChild(oceanFx);
const followHud = document.createElement("div");
followHud.id = "follow-hud";
followHud.className = "follow-hud";
followHud.setAttribute("aria-hidden", "true");
followHud.innerHTML = "<i></i><span></span>";
document.querySelector("#map").appendChild(followHud);

loadData();

const resizeObserver = new ResizeObserver(() => {
  map.invalidateSize({ animate: false });
  spreadMarkers();
});
resizeObserver.observe(document.querySelector("#map"));
window.addEventListener("resize", () => placeInfoCard());
