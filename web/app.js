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

const FISHING_PALETTE = ["#e2ddc3", "#c0b17b", "#b59664", "#a77d50", "#a46e89", "#765e8b"];
const FISHING_OPACITY = [0.432, 0.468, 0.504, 0.528, 0.546, 0.564];
// 播放時每個月使用同一組小時範圍，顏色才能跨月比較。
const FISHING_MONTH_THRESHOLDS = [0, 5, 15, 40, 100, 300];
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

// 縮小地圖時，Leaflet 會把小於 1 像素的格子簡化掉。
// 直接畫原始方形，並讓很小的格子至少看得見。
function fishingMercatorY(lat) {
  const sin = Math.sin(Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
}

const drawCanvasPoly = canvasRenderer._updatePoly;
canvasRenderer._updatePoly = function (layer, closed) {
  if (!layer._fishingComposite) return drawCanvasPoly.call(this, layer, closed);
  if (!this._drawing) return;
  const ctx = this._ctx;
  const b = this._bounds;
  const scale = map.getZoomScale(map.getZoom(), 0) * 256;
  const origin = map.getPixelOrigin();
  let lastIndex = -1;
  let strokeReady = false;
  const cells = fishingLayer._cells;
  for (let i = 0; i < cells.length; i += 1) {
    const c = cells[i];
    let x0 = c.nx0 * scale - origin.x;
    let x1 = c.nx1 * scale - origin.x;
    if (x1 < b.min.x - 2 || x0 > b.max.x + 2) continue;
    let y0 = c.ny0 * scale - origin.y;
    let y1 = c.ny1 * scale - origin.y;
    if (y1 < b.min.y - 2 || y0 > b.max.y + 2) continue;
    const w = x1 - x0, h = y1 - y0;
    if (w < 2 || h < 2) {
      const dw = Math.max(w, 1.6), dh = Math.max(h, 1.6);
      x0 -= (dw - w) / 2; y0 -= (dh - h) / 2;
      x1 = x0 + dw; y1 = y0 + dh;
    }
    if (c.index !== lastIndex || strokeReady) {
      ctx.globalAlpha = FISHING_OPACITY[c.index];
      ctx.fillStyle = FISHING_PALETTE[c.index];
      lastIndex = c.index;
      strokeReady = false;
    }
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (w >= 5 && h >= 5) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = "#18364b";
      ctx.lineWidth = 0.5;
      ctx.strokeRect(x0, y0, w, h);
      strokeReady = true;
    }
  }
  ctx.globalAlpha = 1;
};

const map = L.map("map", {
  center: [32, 150],
  zoom: 4,
  minZoom: 2,
  maxZoom: 11,
  zoomControl: false,
  worldCopyJump: false,
  zoomSnap: 0.25,
});

L.control.zoom({ position: "topright", zoomInTitle: "放大地圖", zoomOutTitle: "縮小地圖" }).addTo(map);

L.tileLayer("https://tiles.arcgis.com/tiles/C8EMgrsFcRFL6LrL/arcgis/rest/services/GEBCO_basemap_NCEI/MapServer/tile/{z}/{y}/{x}", {
  attribution: "底圖：GEBCO, NOAA NCEI",
  maxNativeZoom: 10,
  maxZoom: 11,
}).addTo(map);


const boatLayer = L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map);
const exposureLayer = L.layerGroup().addTo(map);
const leaderLayer = L.layerGroup().addTo(map);

// 所有漁船格子由同一個畫布圖層繪製，切換月份時不必建立數千個地圖圖層。
const FishingCell = class {
  constructor(lon, lat, hours, g, index, scope) {
    this.lon = lon; this.lat = lat; this.hours = hours; this.g = g;
    this.index = index; this.scope = scope;
    this.nx0 = (lon + 180) / 360;
    this.nx1 = (lon + g + 180) / 360;
    this.ny0 = fishingMercatorY(lat + g);
    this.ny1 = fishingMercatorY(lat);
    this.options = { fillColor: FISHING_PALETTE[index], fillOpacity: FISHING_OPACITY[index] };
  }
  getBounds() {
    if (!this._bounds) this._bounds = L.latLngBounds([this.lat, this.lon], [this.lat + this.g, this.lon + this.g]);
    return this._bounds;
  }
};

const compositeFishing = new (L.Path.extend({
  _fishingComposite: true,
  initialize(options) { L.setOptions(this, options); },
  _updatePath() { this._renderer._updatePoly(this, true); },
  beforeAdd(m) { this.options.renderer = canvasRenderer; this._renderer = m.getRenderer(this); },
  _reset() { this._update(); },
  _project() {},
  _update() {
    const b = this._renderer._bounds;
    this._pxBounds = b ? L.bounds(b.min, b.max) : L.bounds([0, 0], [0, 0]);
    this._renderer._updatePoly(this, true);
  },
  _containsPoint() { return false; },
}))({ renderer: canvasRenderer, interactive: false });

const fishingLayer = new (L.Layer.extend({
  initialize() {
    this._cells = [];
    this._lookup = null;
    this._tip = null;
  },
  onAdd(m) {
    this._map = m;
    compositeFishing.addTo(m);
    m.on("mousemove", this._hover, this);
    m.on("click", this._hover, this);
    m.on("mouseout movestart zoomstart", this._hideTip, this);
  },
  onRemove(m) {
    this._hideTip();
    m.off("mousemove", this._hover, this);
    m.off("click", this._hover, this);
    m.off("mouseout movestart zoomstart", this._hideTip, this);
    compositeFishing.remove();
    this._map = null;
  },
  _changed() {
    this._lookup = null;
    if (!this._map) return;
    this._hideTip();
    compositeFishing.redraw();
  },
  clearLayers() {
    this._cells = [];
    this._changed();
    return this;
  },
  addLayer(cell) {
    this._cells.push(cell);
    this._changed();
    return this;
  },
  setCells(cells) {
    this._cells = cells.slice();
    this._changed();
    return this;
  },
  getLayers() { return this._cells.slice(); },
  eachLayer(fn) { this._cells.forEach(fn); return this; },
  _hideTip() {
    if (this._tip && this._map) this._map.removeLayer(this._tip);
  },
  _hover(e) {
    if (!this._map) return;
    if (e.originalEvent && e.originalEvent.target !== canvasRenderer._container) {
      this._hideTip();
      return;
    }
    if (!this._lookup) {
      this._lookup = new Map();
      for (const c of this._cells) this._lookup.set(c.lon + "," + c.lat, c);
    }
    const g = fishing ? fishing.grid_deg : 0.25;
    const lon = Math.floor(e.latlng.lng / g) * g;
    const lat = Math.floor(e.latlng.lat / g) * g;
    let cell = this._lookup.get(lon + "," + lat);
    if (!cell) {
      for (const [dx, dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]) {
        const c = this._lookup.get((lon + dx*g) + "," + (lat + dy*g));
        if (c && c.getBounds().contains(e.latlng)) { cell=c; break; }
      }
    }
    if (!cell) { this._hideTip(); return; }
    const h = cell.hours;
    const value = h < 10 ? Math.round(h * 10) / 10 : Math.round(h);
    const content = cell.scope + "<br>漁船作業：" + value.toLocaleString("zh-TW") + " 小時（累計）";
    if (!this._tip) this._tip = L.tooltip({ sticky: true, className: "turtle-tip", direction: "top" });
    this._tip.setLatLng(e.latlng).setContent(content);
    if (!this._map.hasLayer(this._tip)) this._tip.addTo(this._map);
  },
}))();
fishingLayer.addTo(map);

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
      return `<g class="turtle-bow" transform="translate(27.5 4.5)"><path d="M0 0 L-6 -4 V4 Z" fill="#ff6f91" stroke="#c9425f" stroke-width="1"/><path d="M0 0 L6 -4 V4 Z" fill="#ff6f91" stroke="#c9425f" stroke-width="1"/><circle cx="0" cy="0" r="1.8" fill="#ffd166"/></g>`;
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

function fishingColorIndex(value, max, fixedMonthly = false) {
  if (fixedMonthly) {
    let index = 0;
    for (let i = 1; i < FISHING_MONTH_THRESHOLDS.length; i += 1) {
      if (value >= FISHING_MONTH_THRESHOLDS[i]) index = i;
    }
    return index;
  }
  const normalized = Math.log1p(value) / Math.log1p(Math.max(max, 1));
  return Math.min(FISHING_PALETTE.length - 1, Math.floor(normalized * FISHING_PALETTE.length));
}

function fishingHoursLabel(value) {
  if (value === 0) return "0";
  if (value < 10 && !Number.isInteger(value)) return String(Math.round(value * 10) / 10);
  if (value >= 10000) return (Math.round(value / 1000) / 10).toLocaleString("zh-TW") + "萬";
  return Math.round(value).toLocaleString("zh-TW");
}

function fishingRange(index, max, fixedMonthly) {
  const thresholds = fixedMonthly
    ? FISHING_MONTH_THRESHOLDS
    : FISHING_PALETTE.map((_, i) => Math.expm1(Math.log1p(Math.max(max, 1)) * i / FISHING_PALETTE.length));
  const low = fishingHoursLabel(thresholds[index]);
  if (index === FISHING_PALETTE.length - 1) return fixedMonthly ? low + "+" : low + "+";
  return low + "–" + fishingHoursLabel(thresholds[index + 1]);
}

function fishingLegendColor(index) {
  const hex = FISHING_PALETTE[index];
  const alpha = FISHING_OPACITY[index];
  const bg = [7, 65, 96];
  return "rgb(" + [1, 3, 5].map((p, i) => Math.round(parseInt(hex.slice(p, p + 2), 16) * alpha + bg[i] * (1 - alpha))).join(", ") + ")";
}

function fishingGradient() {
  return "linear-gradient(90deg, " + FISHING_PALETTE.map((_, i) => {
    const color = fishingLegendColor(i);
    return color + " " + (i * 100 / 6).toFixed(3) + "%, " + color + " " + ((i + 1) * 100 / 6).toFixed(3) + "%";
  }).join(", ") + ")";
}

function updateFishingLegend(max, scope, fixedMonthly = false) {
  document.querySelector("#legend-max").textContent = Math.round(max).toLocaleString("zh-TW");
  document.querySelector("#legend-fishing-unit").textContent = scope + " · 每格累計小時";
  const scale = document.querySelector("#legend-scale-end");
  scale.firstChild.textContent = "多（";
  scale.lastChild.textContent = fixedMonthly ? " 小時以上）" : " 小時）";
  if (fixedMonthly) document.querySelector("#legend-max").textContent = "300";
  const ramp = document.querySelector(".legend-ramp");
  const mini = document.querySelector(".legend-mini-ramp");
  if (ramp) ramp.style.background = fishingGradient();
  if (mini) mini.style.background = fishingGradient();
  document.querySelectorAll(".fishing-numeric-legend").forEach((grid) => {
    grid.innerHTML = FISHING_PALETTE.map((_, i) =>
      '<span title="' + fishingRange(i, max, fixedMonthly) + ' 小時／格"><i style="background:' +
      fishingLegendColor(i) + '" aria-hidden="true"></i><b>' + fishingRange(i, max, fixedMonthly) + '</b></span>'
    ).join("");
  });
  if (fishing && fishing.months && !document.querySelector("#fishing-month-comparison")) renderFishingMonthComparison();
}

function addFishingCells(cells, max, scope, fixedMonthly = false) {
  const g = fishing.grid_deg;
  const added = [];
  for (const [lon, lat, hours] of cells) {
    if (hours <= 0) continue;
    added.push(new FishingCell(lon, lat, hours, g, fishingColorIndex(hours, max, fixedMonthly), scope));
  }
  fishingLayer.setCells(added);
}

/* ---------- 播放路線時，依月份切換漁船作業 ---------- */
function fishingMonthLabel(key) {
  return Number(key.slice(0, 4)) + " 年 " + Number(key.slice(5, 7)) + " 月";
}

let fishingMonthTotalsCache = null;
function fishingMonthTotals() {
  if (fishingMonthTotalsCache) return fishingMonthTotalsCache;
  const totals = {};
  Object.keys(fishing.months).sort().forEach((key) => {
    if (!FISHING_YEARS.has(key.slice(0, 4))) return;
    totals[key] = fishing.months[key].reduce((sum, c) => sum + (c[2] > 0 ? c[2] : 0), 0);
  });
  fishingMonthTotalsCache = totals;
  return totals;
}
function formatFishingTotal(value) {
  return Math.round(value).toLocaleString("zh-TW") + " 小時";
}
function renderFishingMonthComparison(current = null) {
  const host = document.querySelector("#legend-fishing");
  if (!host || !fishing || !fishing.months) return;
  let box = document.querySelector("#fishing-month-comparison");
  const totals = fishingMonthTotals();
  const keys = Object.keys(totals);
  if (!keys.length) return;
  if (!box) {
    box = document.createElement("details");
    box.id = "fishing-month-comparison";
    box.className = "fishing-month-comparison";
    const peak = keys.reduce((a, b) => totals[b] > totals[a] ? b : a, keys[0]);
    const max = totals[peak] || 1;
    let html = '<summary>比較每個月的漁船作業時數</summary>' +
      '<p>2017–2018 年中，<b>' + fishingMonthLabel(peak) + '</b>全圖合計最多：' + formatFishingTotal(totals[peak]) + '。</p>';
    for (const year of ["2017", "2018"]) {
      html += '<div class="month-bars-row"><span class="month-bars-year">' + year + ' 年</span><div class="month-bars">';
      for (let m = 1; m <= 12; m += 1) {
        const key = year + "-" + String(m).padStart(2, "0");
        const v = totals[key];
        const label = fishingMonthLabel(key) + "：" + (v === undefined ? "沒有資料" : formatFishingTotal(v));
        html += '<span class="month-bar" data-fish-month="' + key + '" title="' + label + '" aria-label="' + label + '" role="img"><i style="height:' + (v === undefined ? 0 : Math.max(2, v / max * 36)).toFixed(1) + 'px"></i><small>' + m + '</small></span>';
      }
      html += '</div></div>';
    }
    html += '<details class="month-values"><summary>查看每個月的小時數</summary><table><thead><tr><th scope="col">月份</th><th scope="col">2017 年（小時）</th><th scope="col">2018 年（小時）</th></tr></thead><tbody>';
    for (let m = 1; m <= 12; m += 1) {
      html += '<tr><th scope="row">' + m + ' 月</th>';
      for (const year of ["2017", "2018"]) {
        const v = totals[year + "-" + String(m).padStart(2, "0")];
        html += '<td>' + (v === undefined ? "沒有資料" : Math.round(v).toLocaleString("zh-TW")) + '</td>';
      }
      html += '</tr>';
    }
    html += '</tbody></table></details>';
    box.innerHTML = html;
    host.appendChild(box);
  }
  box.querySelectorAll(".month-bar").forEach((el) => el.classList.toggle("is-current", el.dataset.fishMonth === current));
}

function ensureFishingPlaybackPanel() {
  let panel = document.querySelector("#fishing-playback");
  if (panel) return panel;
  panel = document.createElement("div");
  panel.id = "fishing-playback";
  panel.className = "fishing-playback";
  panel.hidden = true;
  panel.innerHTML =
    '<div class="fishing-playback-title"><strong id="fishing-playback-title"></strong>' +
    '<span id="fishing-playback-source"></span></div>' +
    '<div class="fishing-playback-details" id="fishing-playback-details">' +
    '<div class="fishing-numeric-legend" aria-label="每格漁船作業小時"></div>' +
    '<div class="fishing-playback-note">數字與顏色＝每格當月作業小時，不是船的數量</div>' +
    '</div>';
  document.querySelector("#map").appendChild(panel);
  L.DomEvent.disableClickPropagation(panel);
  L.DomEvent.disableScrollPropagation(panel);
  return panel;
}

function monthsForFishingLabel(year) {
  const months = periodMonths();
  const m = months && months.length ? months[0] : 1;
  return year + "-" + String(m).padStart(2, "0");
}

function startFishingPlayback(swimmers, followEntry) {
  const months = periodMonths();
  const years = state.year === "all" ? ["2017", "2018"] : [state.year];
  const sequence = [];
  years.forEach((year) => {
    for (let m = 1; m <= 12; m += 1) {
      const key = year + "-" + String(m).padStart(2, "0");
      if (FISHING_YEARS.has(year) && (!months || months.includes(m)) && fishing.months[key]) sequence.push(key);
    }
  });
  fishingPlayback = {
    base: fishingBase,
    swimmers,
    followEntry: followEntry || (state.turtle !== "all" ? swimmers[0] : null),
    sequence,
    current: null,
    monthLayers: new Map(),
  };
  const panel = ensureFishingPlaybackPanel();
  panel.hidden = false;
  updateFishingPlayback(0);
}

function replaceFishingLayers(layers) {
  fishingLayer.setCells(layers);
}

function updateFishingPlayback(fraction) {
  const pb = fishingPlayback;
  if (!pb) return;
  pb.lastFraction = fraction;
  let key = null;
  let title = "";
  let source = "";
  if (pb.followEntry) {
    const entry = pb.followEntry;
    const seg = entry.seg || [];
    if (seg.length) {
      const sample = sampleArc(entry.table, fraction);
      const sub = seg.length <= 2 ? 1 : seg.length > 180 ? 2 : seg.length > 80 ? 3 : 4;
      const dayIndex = fraction >= 1 ? seg.length - 1 : Math.min(seg.length - 1, Math.floor(sample.index / sub));
      const date = seg[dayIndex][0];
      key = date.slice(0, 7);
      source = "跟隨 " + entry.ind.name;
    }
  } else if (pb.sequence.length) {
    const i = Math.min(pb.sequence.length - 1, Math.floor(Math.max(0, fraction) * pb.sequence.length));
    key = pb.sequence[i];
    source = "各海龜時間不同，漁船資料依月份播放";
  } else {
    // 沒有漁船資料的年份不編造正在播放的月份；有選單一月份時才顯示該月。
    key = monthsForFishingLabel(state.year);
  }
  if (!key) return;
  const enabled = fishingAvailable && fishingWanted;
  const renderKey = key + "|" + enabled;
  if (pb.current === renderKey) return;
  const previousMonth = pb.current ? pb.current.split("|")[0] : null;
  pb.current = renderKey;
  const panel = ensureFishingPlaybackPanel();
  const details = document.querySelector("#fishing-playback-details");
  const note = panel.querySelector(".fishing-playback-note");
  const hasMonth = FISHING_YEARS.has(key.slice(0, 4)) && fishing.months[key];

  if (!fishingAvailable) {
    let label = fishingMonthLabel(key);
    if (!pb.followEntry) {
      const selected = periodMonths();
      if (!selected || selected.length !== 1) label = periodLabel();
    }
    title = label + "：沒有漁船資料";
    source = "橘虛線只用 2017–2018 年的位置比對";
    details.hidden = true;
    return setPanel();
  }
  if (!enabled) {
    title = fishingMonthLabel(key) + "：漁船作業已關閉";
    details.hidden = true;
    // 關閉期間若月份改變，下一次開啟時要重畫。
    pb.needsRefresh = true;
    return setPanel();
  }
  details.hidden = false;

  if (hasMonth) {
    title = "漁船作業｜" + fishingMonthLabel(key);
    if (previousMonth !== key || pb.needsRefresh) {
      const cached = pb.monthLayers.get(key);
      if (cached) {
        fishingLayer.setCells(cached);
      } else {
        addFishingCells(fishing.months[key], 300, fishingMonthLabel(key), true);
        // 只保留最近幾個月份，避免手機占用太多記憶體。
        pb.monthLayers.set(key, fishingLayer.getLayers());
        if (pb.monthLayers.size > 3) pb.monthLayers.delete(pb.monthLayers.keys().next().value);
      }
    }
    const cells = fishing.months[key];
    let max = 0;
    cells.forEach((c) => { if (c[2] > max) max = c[2]; });
    updateFishingLegend(max, fishingMonthLabel(key), true);
    const totals = fishingMonthTotals();
    const keys = Object.keys(totals);
    const rank = 1 + keys.filter((k) => totals[k] > totals[key]).length;
    note.textContent = "全圖合計 " + formatFishingTotal(totals[key]) + "｜" + keys.length + " 個月中第 " + rank + "｜不是船的數量";
    renderFishingMonthComparison(key);
  } else {
    title = fishingMonthLabel(key) + "：沒有漁船資料";
    source = "參考用：" + pb.base.scope;
    if (previousMonth !== key || pb.needsRefresh) {
      replaceFishingLayers(pb.base.layers);
    }
    updateFishingLegend(pb.base.max, "參考用：" + pb.base.scope, false);
    note.textContent = "參考用的每格累計小時，不是這個月的資料";
  }
  pb.needsRefresh = false;

  function setPanel() {
    panel.dataset.month = key;
    document.querySelector("#fishing-playback-title").textContent = title;
    document.querySelector("#fishing-playback-source").textContent = source;
    panel.classList.toggle("is-reference", !hasMonth);
    positionFishingPlayback(true);
  }
  setPanel();
}

function positionFishingPlayback(force = false) {
  if (!fishingPlayback) return;
  const pb = fishingPlayback;
  const now = performance.now();
  if (!force && pb.positionAt && now - pb.positionAt < 300) return;
  pb.positionAt = now;
  const panel = document.querySelector("#fishing-playback");
  const mapEl = document.querySelector("#map");
  if (!panel || panel.hidden) return;

  if (window.innerWidth < 980) {
    if (!force && !panel.style.left) return;
    ["left", "right", "top", "bottom", "width", "maxWidth"].forEach((prop) => { panel.style[prop] = ""; });
    const offset = Math.ceil(panel.offsetHeight + 7) + "px";
    if (document.body.style.getPropertyValue("--fishing-playback-offset") !== offset) {
      document.body.style.setProperty("--fishing-playback-offset", offset);
    }
    return;
  }

  const m = mapEl.getBoundingClientRect();
  const obstacles = [];
  const selectors = ["#controls", "#info-card", ".legend", "#follow-hud", "#turtle-dock", ".hud-icons", ".leaflet-control-zoom", "#view-status", "#fishing-note", "#empty-state"];
  for (const selector of selectors) {
    for (const el of document.querySelectorAll(selector)) {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (el.hidden || cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0 || r.width < 2 || r.height < 2) continue;
      if (r.bottom <= m.top || r.top >= m.bottom) continue;
      obstacles.push({ left: r.left - m.left, right: r.right - m.left, top: r.top - m.top, bottom: r.bottom - m.top });
    }
  }
  const W = m.width, H = m.height;
  const card = document.querySelector("#info-card");
  const cardRect = card && !card.hidden ? card.getBoundingClientRect() : null;
  const right = cardRect && cardRect.width > 0 ? Math.min(W - 16, cardRect.left - m.left - 12) : W - 16;
  const width = Math.min(400, W - 28);
  const h = panel.offsetHeight || 76;
  const xs = [right - width, 16, (W - width) / 2, W - width - 16];
  const ys = [H - h - 90, H - h - 150, 166, 16, H - h - 16];
  for (const o of obstacles) {
    ys.push(o.top - h - 10, o.bottom + 10);
    xs.push(o.right + 10);
  }
  let best = null;
  // 優先放在地圖下方、資料卡左側的空位。
  const preferred = [];
  for (const x of xs) {
    for (const y of ys) {
      if (x < 8 || y < 8 || x + width > W - 8 || y + h > H - 8) continue;
      let overlap = 0;
      for (const o of obstacles) {
        const ow = Math.min(x + width + 5, o.right) - Math.max(x - 5, o.left);
        const oh = Math.min(y + h + 5, o.bottom) - Math.max(y - 5, o.top);
        if (ow > 0 && oh > 0) overlap += ow * oh;
      }
      const targetX = right - width;
      const targetY = H - h - 90;
      const distance = Math.abs(x - targetX) * 0.7 + Math.abs(y - targetY);
      preferred.push({ x, y, score: overlap * 100 + distance });
    }
  }
  for (const c of preferred) if (!best || c.score < best.score) best = c;
  if (best) {
    panel.style.left = Math.round(best.x) + "px";
    panel.style.top = Math.round(best.y) + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    panel.style.width = width + "px";
    panel.style.maxWidth = "none";
  }
}

function stopFishingPlayback() {
  if (!fishingPlayback) return;
  const pb = fishingPlayback;
  fishingPlayback = null;
  if (pb.base && fishingBase === pb.base) {
    replaceFishingLayers(pb.base.layers);
    updateFishingLegend(pb.base.max, pb.base.scope, false);
  }
  const panel = document.querySelector("#fishing-playback");
  if (panel) panel.hidden = true;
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

let fishingBase = null;
let fishingPlayback = null;

function renderFishing() {
  fishingLayer.clearLayers();
  boatLayer.clearLayers();
  const legendFishing = document.querySelector("#legend-fishing");
  const result = fishingCells();
  if (!result) {
    fishingNote.hidden = false;
    fishingNote.textContent = `${state.year} 年沒有漁船資料。漁船資料只有 2017–2018 年。`;
    legendFishing.hidden = true;
    return { available: false };
  }
  legendFishing.hidden = false;
  fishingNote.hidden = true;
  fishingNote.textContent = "";
  const max = result.cells.reduce((m, c) => Math.max(m, c[2]), 0);
  addFishingCells(result.cells, max, result.scope);
  fishingBase = { layers: fishingLayer.getLayers(), max, scope: result.scope };
  decorateBoats(result.cells, fishing.grid_deg);
  updateFishingLegend(max, result.scope);
  return { available: true, scope: result.scope };
}

/* ---------- 漁船高密度暴露分析（從真實資料即時計算） ---------- */




// 暴露計算已抽到 exposure.js（buildExposureModel 等純函式），此處只負責存結果。
function computeExposureModel() {
  exposureModel = buildExposureModel(tracks, fishing);
}

function exposureTooltip(ind, d, m) {
  if (!m) return `${ind.name}<br>${d[0]}`;
  if (m.mode === "out_of_bbox") {
    return `${ind.name} · ${d[0]}<br>位置超出漁船資料範圍（120°E–180°E）`;
  }
  if (m.mode === "aligned") {
    const tag = m.extreme ? "漁船非常多（前 10%）" : m.high ? "漁船很多（前 25%）" : "漁船不多";
    return `<strong>${ind.name}</strong> · ${d[0]}<br>這個月這一格的漁船工作：${Math.round(m.hours).toLocaleString("zh-TW")} 小時<br>${tag}（和 ${m.ym} 同一個月份）`;
  }
  const tag = m.extreme ? "比對：漁船非常多（前 10%）" : m.high ? "比對：漁船很多（前 25%）" : "比對：漁船不多";
  return `<strong>${ind.name}</strong> · ${d[0]}<br>2017–2018 兩年合計參考：${Math.round(m.hours).toLocaleString("zh-TW")} 小時／格<br>${tag}（只比對位置，不是同時發生）`;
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
        ? `<strong>${ind.name} · 同一個月份經過漁船很多海域</strong><br>${startDay} 至 ${endDay}（${run.items.length} 天）<br>經過的格子在同一個月份的漁船工作合計：${Math.round(dedupRunH).toLocaleString("zh-TW")} 小時（最多 ${Math.round(peak.m.hours).toLocaleString("zh-TW")} 小時）`
        : `<strong>${ind.name} · 用 2017–2018 熱區比對的路段</strong><br>${startDay} 至 ${endDay}（${run.items.length} 天）<br>對照 2017–2018 兩年合計熱區（峰值 ${Math.round(peak.m.hours).toLocaleString("zh-TW")} 小時／格）`;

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
    summaryEl.textContent = `2017–2018 年有追蹤的 ${alignedTurtles.length} 隻海龜中，有 ${hitTurtles.length} 隻曾在同一個月份游進漁船很多的海域。最多的是 ${topNames}。另外 4 隻只在 2015–2016 年被追蹤，那時沒有漁船資料。`;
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
      : `<span class="exp-na">沒有同年漁船資料</span>`;
    const alignedHoursText = hasAligned
      ? `${Math.round(r.aligned.sumHours).toLocaleString("zh-TW")} h`
      : `<span class="exp-na">—</span>`;
    const refDaysText = r.refDaysTotal > 0
      ? `${r.ref.highDays} 天<small>（${r.ref.uniqueHighCells} 格）</small>`
      : `<span class="exp-na">沒有其他年份的紀錄</span>`;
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
  if (state.turtle !== "all") return mobile ? 38 : 60;
  return mobile ? 30 : 48;
}

const turtleMarkers = [];

function markerWidth(size) {
  return window.innerWidth < 700 ? Math.max(size, 40) : Math.max(size, 56);
}

function turtleMarker(ind, latlng, { selected = false } = {}) {
  const look = lookOf.get(ind.id);
  const size = markerSize();
  const marker = L.marker(latlng, {
    icon: L.divIcon({
      className: `turtle-marker${selected ? " is-selected" : ""}`,
      html: `<span class="marker-bubble" style="width:${size}px;height:${size}px;background:${look.bubble}">${turtleArt(look)}</span><span class="marker-name">${ind.name}</span>`,
      iconSize: [markerWidth(size), size + 18],
      iconAnchor: [markerWidth(size) / 2, size / 2],
    }),
    riseOnHover: true,
    keyboard: true,
    title: `${ind.name} 的資料`,
    alt: `${ind.name} 的資料`,
  });
  marker.on("click", (e) => { L.DomEvent.stopPropagation(e); selectTurtle(ind.id, { scroll: true }); });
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
        const casing = L.polyline(latlngs, { color: "#ffffff", weight: 7, opacity: 0.8, interactive: false, renderer: svgRenderer }).addTo(routeLayer);
        casing._isStaticRoute = true;
        casing._baseOpacity = 0.8;
        const line = L.polyline(latlngs, { color: look.shellDark, weight: 3.6, opacity: 0.95, renderer: svgRenderer })
          .bindTooltip(`${ind.name}（${seg[0][0]} 至 ${seg[seg.length - 1][0]}）`, { sticky: true, className: "turtle-tip" })
          .addTo(routeLayer);
        line._isStaticRoute = true;
        line._baseOpacity = 0.95;
        line.outline = null;
        if (!longest || seg.length > longest.seg.length) longest = { seg, line, casing, latlngs };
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
  if (n > 1) arrangeMobileOverview(pts, mapSize);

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
  keepSelectedTurtleInMobileBand();
  separateBoats();
  updateOffsetNote();
}

// 手機總覽：縮小海龜圖示，並把圖示和名字排在控制列與底部頭像列之間。
function arrangeMobileOverview(pts, mapSize) {
  const mapEl = document.querySelector("#map");
  const m = mapEl.getBoundingClientRect();
  const c = document.querySelector("#controls").getBoundingClientRect();
  const dock = document.querySelector("#turtle-dock").getBoundingClientRect();
  const controlsBottom = Math.max(0, c.bottom - m.top);
  const top = controlsBottom < mapSize.y / 2 ? controlsBottom + 4 : 4;
  const dockTop = dock.height ? dock.top - m.top : mapSize.y;
  // 左下圖例與右下播放按鈕所在的一列也避開。
  const bottom = Math.min(mapSize.y, dockTop) - 44;
  const zoom = mapEl.querySelector(".leaflet-control-zoom");
  const z = zoom && zoom.getBoundingClientRect();
  const placed = [];
  const width = (pt) => Math.max(pt.size, 40);
  const conflict = (pt, x, y) => {
    const hw = width(pt) / 2;
    const l = x - hw, r = x + hw;
    const t = y - pt.size / 2, b = y + pt.size / 2 + 18;
    if (l < 4 || r > mapSize.x - 4 || t < top || b > bottom) return true;
    if (z && z.width && r > z.left - m.left - 3 && l < z.right - m.left + 3 &&
        b > z.top - m.top - 3 && t < z.bottom - m.top + 3) return true;
    return placed.some((q) => {
      const qw = width(q) / 2;
      return l < q.ox + qw + 3 && r > q.ox - qw - 3 &&
        t < q.oy + q.size / 2 + 18 + 3 && b > q.oy - q.size / 2 - 3;
    });
  };
  pts.forEach((pt) => {
    let found = !conflict(pt, pt.x, pt.y) ? [pt.x, pt.y] : null;
    for (let radius = 8; !found && radius <= 480; radius += 8) {
      const steps = Math.max(12, Math.ceil((2 * Math.PI * radius) / 10));
      for (let i = 0; i < steps; i += 1) {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / steps;
        const x = pt.x + Math.cos(a) * radius;
        const y = pt.y + Math.sin(a) * radius;
        if (!conflict(pt, x, y)) { found = [x, y]; break; }
      }
    }
    if (found) { pt.ox = found[0]; pt.oy = found[1]; }
    placed.push(pt);
  });
}

function keepSelectedTurtleInMobileBand() {
  if (window.innerWidth >= 980 || infoCard.hidden || state.turtle === "all" || turtleMarkers.length !== 1) return;
  const item = turtleMarkers[0];
  const band = mobileVisibleMapBand();
  const p = map.latLngToContainerPoint(item.marker.getLatLng());
  const minY = band.top + item.size / 2;
  const maxY = Math.max(minY, band.bottom - item.size / 2 - 18);
  if (p.y >= minY && p.y <= maxY && p.x >= 32 && p.x <= map.getSize().x - 32) return;
  const shown = map.containerPointToLatLng([
    Math.min(map.getSize().x - 32, Math.max(32, p.x)),
    Math.min(maxY, Math.max(minY, p.y)),
  ]);
  item.marker.setLatLng(shown);
  item.marker.getElement()?.classList.add("is-spread");
  L.polyline([item.trueLatLng, shown], {
    color: "#6b5344", weight: 1.6, opacity: 0.75, dashArray: "3 4", interactive: false,
  }).addTo(leaderLayer);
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
    // 跟隨播放時保留漁船熱區，讓使用者能對照海龜和漁船。
    if (typeof applyFishingLayers === "function") applyFishingLayers();
  } else if (typeof applyFishingLayers === "function") {
    applyFishingLayers();
  }
  if (typeof updateFishingCopy === "function") updateFishingCopy();
}

let animState = { paused: false, speed: 1, progress: 0 };

function setStaticRoutesDimmed(dimmed) {
  routeLayer.eachLayer((layer) => {
    if (layer._isStaticRoute && layer.setStyle) {
      layer.setStyle({ opacity: dimmed ? (layer._baseOpacity < 0.85 ? 0.12 : 0.16) : layer._baseOpacity });
    }
  });
}

function stopAnimation() {
  stopFishingPlayback();
  animToken += 1;
  animState.paused = false;
  animState.progress = 0;
  const hud = document.querySelector("#follow-hud");
  if (hud) {
    hud.classList.remove("is-on", "is-paused");
    const fill = hud.querySelector(".hud-progress-fill");
    if (fill) setPlaybackProgress(fill, 0);
  }
  document.body.dataset.follow = "off";
  document.body.dataset.animation = "idle";
  setFollowFishingHidden(false);
  if (animFrame) cancelAnimationFrame(animFrame);
  animFrame = null;
  routeLayer.eachLayer((layer) => {
    if (layer._isSwimmer || layer._isFollowDiver || layer._isLiveTrail) routeLayer.removeLayer(layer);
  });
  setStaticRoutesDimmed(false);
  setStationaryMarkersHidden(false);
  if (routesToggle.checked && !map.hasLayer(leaderLayer)) leaderLayer.addTo(map);
}

/* Catmull-Rom 平滑曲線取樣，讓日定位折線在動畫中變成自然水下彎弧 */
function smoothPath(latlngs) {
  if (latlngs.length <= 2) return latlngs.slice();
  const out = [];
  const sub = latlngs.length > 180 ? 2 : latlngs.length > 80 ? 3 : 4;
  for (let i = 0; i < latlngs.length - 1; i += 1) {
    const p0 = latlngs[Math.max(0, i - 1)];
    const p1 = latlngs[i];
    const p2 = latlngs[i + 1];
    const p3 = latlngs[Math.min(latlngs.length - 1, i + 2)];
    for (let s = 0; s < sub; s += 1) {
      const t = s / sub;
      const t2 = t * t;
      const t3 = t2 * t;
      const lat = 0.5 * (
        (2 * p1[0]) +
        (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
      );
      const lng = 0.5 * (
        (2 * p1[1]) +
        (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
      );
      out.push([lat, lng]);
    }
  }
  out.push(latlngs[latlngs.length - 1]);
  return out;
}

function buildArcTable(pts) {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const dLat = pts[i][0] - pts[i - 1][0];
    const cosLat = Math.cos(((pts[i][0] + pts[i - 1][0]) * 0.5 * Math.PI) / 180);
    const dLng = (pts[i][1] - pts[i - 1][1]) * Math.max(0.2, cosLat);
    total += Math.hypot(dLat, dLng);
    cum.push(total);
  }
  return { pts, cum, total };
}

function sampleArc(table, fraction) {
  const { pts, cum, total } = table;
  if (pts.length === 1 || total === 0) return { point: pts[0], index: 0 };
  const f = Math.max(0, Math.min(1, fraction));
  const target = total * f;
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= target) lo = mid;
    else hi = mid;
  }
  const segLen = cum[hi] - cum[lo];
  const t = segLen > 0 ? (target - cum[lo]) / segLen : 0;
  return {
    point: [
      pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t,
      pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t,
    ],
    index: lo,
  };
}

function trailUpTo(table, fraction) {
  const { pts } = table;
  if (pts.length <= 1) return pts;
  const s = sampleArc(table, fraction);
  const sliced = pts.slice(0, s.index + 1);
  sliced.push(s.point);
  return sliced;
}

/* 等速為主、僅在起游與停靠端做輕微加減速，避免中段突然衝刺 */
function smoothCruise(t) {
  const c = Math.max(0, Math.min(1, t));
  const a = 0.07; // 起游 7% 緩啟動
  const b = 0.09; // 收尾 9% 緩停靠
  const v = 1 / (1 - 0.5 * a - 0.5 * b);
  if (c < a) return (0.5 * v / a) * c * c;
  if (c <= 1 - b) return 0.5 * v * a + v * (c - a);
  const r = 1 - c;
  return 1 - (0.5 * v / b) * r * r;
}

function lerpAngle(current, target, alpha) {
  let diff = ((target - current + 540) % 360) - 180;
  return current + diff * alpha;
}

function headingDeg(fromLatLng, toLatLng) {
  const a = map.latLngToContainerPoint(fromLatLng);
  const b = map.latLngToContainerPoint(toLatLng);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.hypot(dx, dy) < 0.35) return null;
  // 海龜 SVG 預設頭朝正上方 (0°)，順時針為正
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

function followCandidate(animations) {
  if (!animations.length) return null;
  if (state.turtle !== "all") {
    return animations.find((item) => item.ind.id === state.turtle) || animations[0];
  }
  if (animations.length === 1) return animations[0];
  return null;
}

function setFollowHud(on, labelText, isFollowMode = false) {
  const hud = document.querySelector("#follow-hud");
  if (!hud) return;
  hud.classList.toggle("is-on", on);
  hud.classList.toggle("is-paused", animState.paused);
  const label = hud.querySelector(".hud-label");
  if (label) label.dataset.baseLabel = on ? labelText : "";
  if (label) label.textContent = on ? `${labelText} · ${periodLabel()}` : "";
  const speedBtn = hud.querySelector(".hud-speed");
  if (speedBtn) {
    speedBtn.textContent = `${animState.speed}×`;
    speedBtn.setAttribute("aria-label", `切換播放速度，目前 ${animState.speed}×`);
  }
  const pauseBtn = hud.querySelector(".hud-pause");
  if (pauseBtn) {
    pauseBtn.setAttribute("aria-label", animState.paused ? "繼續播放" : "暫停播放");
    pauseBtn.innerHTML = animState.paused
      ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5 L12.5 8 L5 12.5 Z" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3.5" width="2.8" height="9" rx="1" fill="currentColor"/><rect x="9.2" y="3.5" width="2.8" height="9" rx="1" fill="currentColor"/></svg>';
  }
  document.body.dataset.follow = on && isFollowMode ? "on" : "off";
  if (typeof layoutMobileCard === "function") layoutMobileCard();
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

function mobileVisibleMapBand() {
  const mapEl = document.querySelector("#map");
  const m = mapEl.getBoundingClientRect();
  const c = infoCard.getBoundingClientRect();
  const dock = document.querySelector("#turtle-dock");
  let bottom = m.height - 12;
  if (dock && getComputedStyle(dock).display !== "none") {
    bottom = dock.getBoundingClientRect().top - m.top - 6;
  }
  return { top: c.bottom - m.top + 6, bottom };
}

function mobileFollowOffsetY() {
  if (window.innerWidth >= 980 || infoCard.hidden) return 0;
  const band = mobileVisibleMapBand();
  const target = (band.top + band.bottom) / 2 - 8;
  return Math.round(map.getSize().y / 2 - target);
}

function liftFollowView() {
  const dy = mobileFollowOffsetY();
  if (dy !== 0) map.panBy([0, dy], { animate: false });
}

function centerMobileSelectedTurtle() {
  if (window.innerWidth >= 980 || infoCard.hidden || state.turtle === "all") return;
  const swimmer = [...document.querySelectorAll("#map .turtle-marker.is-swimmer")][0];
  let markerEl = swimmer;
  let ll = null;
  if (swimmer) {
    routeLayer.eachLayer((layer) => {
      if (layer._isSwimmer && layer.getElement() === swimmer) ll = layer.getLatLng();
    });
  }
  if (!ll && turtleMarkers.length === 1) ll = turtleMarkers[0].trueLatLng;
  if (!ll) return;
  const p = map.latLngToContainerPoint(ll);
  const band = mobileVisibleMapBand();
  const targetX = map.getSize().x / 2;
  const targetY = (band.top + band.bottom) / 2 - 8;
  map.panBy([p.x - targetX, p.y - targetY], { animate: false });
}

function makeMarkerSubpixel(marker) {
  let lastZ = null;
  marker._setPos = function (point) {
    if (this._icon) L.DomUtil.setPosition(this._icon, point);
    if (this._shadow) L.DomUtil.setPosition(this._shadow, point);
    this._zIndex = point.y + this.options.zIndexOffset;
    const z = Math.round(this._zIndex);
    if (this._icon && z !== lastZ) {
      this._icon.style.zIndex = String(z);
      lastZ = z;
    }
  };
  marker.update = function () {
    if (this._icon && this._map) this._setPos(this._map.latLngToLayerPoint(this._latlng));
  };
  marker.update();
}

function setPlaybackProgress(fill, fraction) {
  if (!fill) return;
  if (fill.dataset.smooth !== "true") {
    fill.style.width = "100%";
    fill.dataset.smooth = "true";
  }
  fill.style.transform = "scaleX(" + fraction.toFixed(5) + ")";
}

// 跟隨鏡頭只平移地圖，接近預先繪製的邊界時才重畫圖層。
function panFollowCamera(center, zoom) {
  if (map.getZoom() !== zoom) {
    map.setView(center, zoom, { animate: false });
    return;
  }
  const pane = map.getPane("mapPane");
  const current = map.project(center, zoom);
  const size = map.getSize();
  const panePos = L.DomUtil.getPosition(pane);
  const origin = map.getPixelOrigin();
  const x = size.x / 2 - (current.x - origin.x);
  const y = size.y / 2 - (current.y - origin.y);
  if (Math.abs(x - panePos.x) < 0.001 && Math.abs(y - panePos.y) < 0.001) return;
  L.DomUtil.setPosition(pane, L.point(x, y));
  map._lastCenter = L.latLng(center);
  map.fire("move");

  const topLeft = map.containerPointToLayerPoint([0, 0]);
  const renderer = canvasRenderer._bounds ? canvasRenderer : svgRenderer;
  const b = renderer._bounds;
  if (!b || topLeft.x < b.min.x + 8 || topLeft.y < b.min.y + 8 ||
      topLeft.x + size.x > b.max.x - 8 || topLeft.y + size.y > b.max.y - 8) {
    map.fire("moveend");
    map._lastCenter = L.latLng(center);
  }
}

function animateRoutes(animations) {
  stopAnimation();
  if (reduceMotion.matches || !animations.length || !map.hasLayer(routeLayer)) return;
  const token = animToken;
  const follow = followCandidate(animations);
  // 全部海龜 14 秒、跟隨單隻海龜 20 秒，讓路線與游動節奏清晰從容
  const baseDuration = follow ? 20000 : 14000;
  const overview = { center: map.getCenter(), zoom: map.getZoom() };
  let followZoom = overview.zoom;
  let camLat = null;
  let camLng = null;

  setStaticRoutesDimmed(true);

  const swimmers = [];
  let followEntry = null;

  animations.forEach(({ ind, latlngs, seg }) => {
    const smoothed = smoothPath(latlngs);
    const table = buildArcTable(smoothed);
    const look = lookOf.get(ind.id);
    const size = window.innerWidth < 700 ? 24 : 42;

    // 游過後慢慢留下的軌跡（柔和外框 + 主色線）
    const trailCasing = L.polyline([table.pts[0]], {
      color: "#ffffff",
      weight: follow ? 8 : 6.5,
      opacity: 0.72,
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
      renderer: svgRenderer,
    }).addTo(routeLayer);
    trailCasing._isLiveTrail = true;

    const trailLine = L.polyline([table.pts[0]], {
      color: look.shellDark,
      weight: follow ? 4.2 : 3.6,
      opacity: 0.96,
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
      renderer: svgRenderer,
    }).addTo(routeLayer);
    trailLine._isLiveTrail = true;

    const swimmer = L.marker(table.pts[0], {
      icon: L.divIcon({
        className: "turtle-marker is-swimmer",
        html: `<span class="marker-bubble" style="width:${size}px;height:${size}px;background:${look.bubble}"><span class="swimmer-rot">${turtleArt(look)}</span></span><span class="marker-name">${ind.name}</span>`,
        iconSize: [Math.max(size, 56), size + 18],
        iconAnchor: [Math.max(size, 56) / 2, size / 2],
      }),
      interactive: true,
      keyboard: false,
      zIndexOffset: 520,
      title: `${ind.name} 的資料`,
      alt: `${ind.name} 的資料`,
    }).addTo(routeLayer);
    swimmer._isSwimmer = true;
    swimmer.on("click", (e) => { L.DomEvent.stopPropagation(e); selectTurtle(ind.id, { scroll: true }); });

    const initAhead = sampleArc(table, Math.min(1, 0.03)).point;
    const initAngle = headingDeg(table.pts[0], initAhead) ?? 0;
    const entry = {
      ind,
      seg,
      swimmer,
      table,
      trailCasing,
      trailLine,
      angle: initAngle,
      phase: Math.random() * Math.PI * 2,
    };
    makeMarkerSubpixel(swimmer);
    entry.rotation = swimmer.getElement()?.querySelector(".swimmer-rot") || null;
    swimmers.push(entry);
    if (follow && follow.ind.id === ind.id) followEntry = entry;
  });

  let diver = null;
  let diverPos = null;
  if (followEntry) {
    followZoom = Math.min(8, Math.max(overview.zoom + 0.5, 6));
    const startPt = followEntry.table.pts[0];
    camLat = startPt[0];
    camLng = startPt[1];
    map.setView([camLat, camLng], followZoom, { animate: false });
    liftFollowView();
    setFollowHud(true, `正在跟著 ${followEntry.ind.name} 游`, true);
    setFollowFishingHidden(true);

    diver = L.marker(startPt, {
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
    makeMarkerSubpixel(diver);
    diverPos = [startPt[0], startPt[1]];
  } else {
    const count = swimmers.length;
    setFollowHud(true, count === 1 ? `正在重播 ${swimmers[0].ind.name} 路線` : `正在重播 ${count} 隻海龜路線`, false);
  }

  const placeDiverSmooth = (fraction, dtSec) => {
    if (!diver || !followEntry) return;
    const here = sampleArc(followEntry.table, fraction).point;
    const prev = sampleArc(followEntry.table, Math.max(0, fraction - 0.028)).point;
    const a = map.latLngToContainerPoint(here);
    const b = map.latLngToContainerPoint(prev);
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    let dist = Math.hypot(dx, dy);
    if (dist < 1) { dx = -0.4; dy = 1; dist = Math.hypot(dx, dy); }
    const gap = window.innerWidth < 700 ? 60 : 76;
    const targetLL = map.containerPointToLatLng([a.x + (dx / dist) * gap, a.y + (dy / dist) * gap]);
    const damp = 1 - Math.exp(-5.5 * dtSec);
    diverPos[0] += (targetLL.lat - diverPos[0]) * damp;
    diverPos[1] += (targetLL.lng - diverPos[1]) * damp;
    diver.setLatLng(diverPos);
  };

  startFishingPlayback(swimmers, followEntry);
  let elapsedMs = 0;
  let lastTs = performance.now();
  const hudFill = document.querySelector("#follow-hud .hud-progress-fill");

  const runSettle = () => {
    const settleStart = performance.now();
    const settleDur = 550;
    const startAngles = swimmers.map((s) => s.angle);
    setStationaryMarkersHidden(false);
    // 先把靜態標記淡入、游動中海龜平滑轉正並淡出，避免結束時突然閃跳
    turtleMarkers.forEach((item) => {
      const el = item.marker.getElement();
      if (el) el.style.opacity = "0";
    });
    const settleStep = (now) => {
      if (token !== animToken) return;
      const p = Math.min(1, (now - settleStart) / settleDur);
      const ease = 1 - (1 - p) ** 3;
      swimmers.forEach((entry, idx) => {
        const el = entry.swimmer.getElement();
        if (el) {
          el.style.opacity = String(1 - ease);
          const rot = entry.rotation && entry.rotation.parentNode ? entry.rotation : el.querySelector(".swimmer-rot");
          if (rot) {
            const ang = lerpAngle(startAngles[idx], 0, ease);
            rot.style.transform = `rotate(${ang.toFixed(1)}deg)`;
          }
        }
        entry.trailLine.setStyle({ opacity: 0.96 * (1 - ease) });
      if (entry.spreadLine) entry.spreadLine.setStyle({ opacity: .75 * (1 - ease) });
        entry.trailCasing.setStyle({ opacity: 0.72 * (1 - ease) });
      });
      turtleMarkers.forEach((item) => {
        const el = item.marker.getElement();
        if (el) el.style.opacity = String(ease);
      });
      routeLayer.eachLayer((layer) => {
        if (layer._isStaticRoute && layer.setStyle) {
          const fromOp = layer._baseOpacity < 0.85 ? 0.12 : 0.16;
          layer.setStyle({ opacity: fromOp + (layer._baseOpacity - fromOp) * ease });
        }
      });
      if (diver) {
        const dEl = diver.getElement();
        if (dEl) dEl.style.opacity = String(1 - ease);
      }
      if (p < 1) {
        animFrame = requestAnimationFrame(settleStep);
      } else {
        swimmers.forEach((entry) => {
          routeLayer.removeLayer(entry.swimmer);
          routeLayer.removeLayer(entry.trailLine);
          if (entry.spreadLine) routeLayer.removeLayer(entry.spreadLine);
          routeLayer.removeLayer(entry.trailCasing);
        });
        if (diver) routeLayer.removeLayer(diver);
        turtleMarkers.forEach((item) => {
          const el = item.marker.getElement();
          if (el) el.style.opacity = "";
        });
        setStaticRoutesDimmed(false);
        setStationaryMarkersHidden(false);
        if (routesToggle.checked && !map.hasLayer(leaderLayer)) leaderLayer.addTo(map);
        spreadMarkers();
        animFrame = null;
        document.body.dataset.animation = "done";
      stopFishingPlayback();
        setFollowHud(false, "", false);
        setFollowFishingHidden(false);
        if (followEntry) {
          spreadMarkers();
        }
      }
    };
    animFrame = requestAnimationFrame(settleStep);
  };

  // 播放時只移動圖示，不改動路線與實際位置；移開的圖示用虛線連回原位。
  let lastSwimmerSpread = -Infinity;
  const swimmerMobile = window.innerWidth < 700;
  const swHalfW = swimmerMobile ? 22 : 31;
  const swSize = swimmerMobile ? 24 : 42;
  const swCandidates = [[0, 0]];
  for (let ix = -4; ix <= 4; ix += 1) {
    for (let iy = -5; iy <= 5; iy += 1) {
      if (ix || iy) swCandidates.push([ix * (swHalfW + 2), iy * ((swSize + 23) / 2)]);
    }
  }
  swCandidates.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  function separateSwimmers(now) {
    const ms = map.getSize();
    const points = swimmers.map((entry) => map.latLngToContainerPoint(entry.swimmer.getLatLng()));
    const first = lastSwimmerSpread === -Infinity;
    if (first || now - lastSwimmerSpread >= 100) {
      lastSwimmerSpread = now;
      const mapRect = map.getContainer().getBoundingClientRect();
      const obstacles = [];
      for (const selector of ["#controls", "#follow-hud", "#fishing-playback", ".legend", "#map > .hud-icons", "#map-exit-link", "#turtle-dock", "#info-card", "#map .leaflet-control-zoom"]) {
        const el = document.querySelector(selector);
        if (!el || el.hidden || !el.checkVisibility()) continue;
        const q = el.getBoundingClientRect();
        if (q.width && q.height) obstacles.push({l:q.left-mapRect.left, r:q.right-mapRect.left, t:q.top-mapRect.top, b:q.bottom-mapRect.top});
      }
      const placed = [];
      swimmers.forEach((entry, i) => {
        const p0 = points[i];
        const prev = entry.spreadTarget || [0, 0];
        let best = prev, bestScore = Infinity;
        // 保留上一個位置的優先權，避免圖示來回跳動。
        const choices = [prev, ...swCandidates];
        for (const c of choices) {
          const x = p0.x + c[0], y = p0.y + c[1];
          let collisions = 0;
          for (const q of placed) {
            if (Math.abs(x - q[0]) < swHalfW * 2 && Math.abs(y - q[1]) < swSize + 21) collisions += 1;
          }
          let outside = 0;
          if (p0.x >= 0 && p0.x <= ms.x && p0.y >= 0 && p0.y <= ms.y) {
            outside = Math.max(0, swHalfW - x, x + swHalfW - ms.x) +
              Math.max(0, swSize / 2 - y, y + swSize / 2 + 20 - ms.y);
            for (const o of obstacles) {
              const ox = Math.min(x + swHalfW, o.r) - Math.max(x - swHalfW, o.l);
              const oy = Math.min(y + swSize / 2 + 20, o.b) - Math.max(y - swSize / 2, o.t);
              if (ox > 0 && oy > 0) outside += Math.min(ox, oy);
            }
          }
          const score = collisions * 10000 + outside * 100 + Math.hypot(c[0], c[1]) +
            0.65 * Math.hypot(c[0] - prev[0], c[1] - prev[1]);
          if (score < bestScore) { bestScore = score; best = c; }
          if (c[0] === 0 && c[1] === 0 && prev[0] === 0 && prev[1] === 0 && score === 0) break;
        }
        entry.spreadTarget = best;
        placed.push([p0.x + best[0], p0.y + best[1]]);
      });
    }
    swimmers.forEach((entry, i) => {
      const target = entry.spreadTarget || [0, 0];
      if (!entry.spread || first) entry.spread = [...target];
      else {
        entry.spread[0] += (target[0] - entry.spread[0]) * 0.45;
        entry.spread[1] += (target[1] - entry.spread[1]) * 0.45;
      }
    });
    // 過渡時若仍重疊，直接移到已排好的位置。
    for (let i = 0; i < swimmers.length; i += 1) {
      for (let j = 0; j < i; j += 1) {
        const a = swimmers[i], b = swimmers[j];
        if (Math.abs(points[i].x + a.spread[0] - points[j].x - b.spread[0]) < swHalfW * 2 - 2 &&
            Math.abs(points[i].y + a.spread[1] - points[j].y - b.spread[1]) < swSize + 19) {
          a.spread = [...(a.spreadTarget || [0, 0])];
          b.spread = [...(b.spreadTarget || [0, 0])];
        }
      }
    }
    swimmers.forEach((entry, i) => {
      const [dx, dy] = entry.spread;
      const el = entry.swimmer.getElement();
      if (el) el.style.translate = Math.abs(dx) < .1 && Math.abs(dy) < .1 ? "" : dx.toFixed(2) + "px " + dy.toFixed(2) + "px";
      const here = entry.swimmer.getLatLng();
      if (Math.hypot(dx, dy) > 8) {
        const shown = map.containerPointToLatLng([points[i].x + dx, points[i].y + dy]);
        if (!entry.spreadLine) {
          entry.spreadLine = L.polyline([here, shown], {
            color: "#34515d", weight: 1.3, opacity: .75, dashArray: "3 4",
            interactive: false, renderer: svgRenderer,
          }).addTo(routeLayer);
          entry.spreadLine._isLiveTrail = true;
        } else entry.spreadLine.setLatLngs([here, shown]);
        if (entry.spreadLine.getElement()) entry.spreadLine.getElement().style.display = "";
      } else if (entry.spreadLine && entry.spreadLine.getElement()) {
        entry.spreadLine.getElement().style.display = "none";
      }
    });
  }

  let followOffset = followEntry ? mobileFollowOffsetY() : 0;
  let smoothFollowOffset = followOffset;
  let followOffsetAt = -Infinity;
  const step = (now) => {
    if (token !== animToken) return;
    // 保留慢速畫格實際經過的時間；切到背景後回來則限制單次跳動。
    const rawDt = Math.min(250, Math.max(0, now - lastTs));
    lastTs = now;
    if (!animState.paused) {
      elapsedMs += rawDt * animState.speed;
    }
    const dtSec = (animState.paused ? 0 : rawDt) / 1000;
    const t = Math.min(1, elapsedMs / baseDuration);
    animState.progress = t;
    const eased = smoothCruise(t);
    updateFishingPlayback(eased);
    positionFishingPlayback(false);
    setPlaybackProgress(hudFill, t);

    // 先更新跟隨鏡頭（平滑阻尼），再算螢幕座標的朝向角
    if (followEntry && dtSec > 0) {
      const targetPt = sampleArc(followEntry.table, eased).point;
      const lookAhead = sampleArc(followEntry.table, Math.min(1, eased + 0.018)).point;
      const aimLat = targetPt[0] * 0.78 + lookAhead[0] * 0.22;
      const aimLng = targetPt[1] * 0.78 + lookAhead[1] * 0.22;
      const camAlpha = 1 - Math.exp(-4.2 * dtSec);
      camLat += (aimLat - camLat) * camAlpha;
      camLng += (aimLng - camLng) * camAlpha;
      if (now - followOffsetAt >= 400) {
        followOffset = mobileFollowOffsetY();
        followOffsetAt = now;
      }
      smoothFollowOffset += (followOffset - smoothFollowOffset) * (1 - Math.exp(-10 * dtSec));
      const pt = map.project([camLat, camLng], followZoom);
      const shifted = map.unproject([pt.x, pt.y + smoothFollowOffset], followZoom);
      panFollowCamera([shifted.lat, shifted.lng], followZoom);
    }

    swimmers.forEach((entry) => {
      const here = sampleArc(entry.table, eased).point;
      const ahead = sampleArc(entry.table, Math.min(1, eased + 0.016)).point;
      const behind = sampleArc(entry.table, Math.max(0, eased - 0.012)).point;
      if (entry.lastFraction === eased) return;
      entry.lastFraction = eased;
      entry.swimmer.setLatLng(here);
      const trailPts = trailUpTo(entry.table, eased);
      entry.trailCasing.setLatLngs(trailPts);
      entry.trailLine.setLatLngs(trailPts);

      const desired = headingDeg(behind, ahead);
      if (desired !== null && dtSec > 0) {
        const turnAlpha = 1 - Math.exp(-6.5 * dtSec);
        entry.angle = lerpAngle(entry.angle, desired, turnAlpha);
      }
      entry.phase += dtSec * 3.1;
      const el = entry.swimmer.getElement();
      if (el) {
        const rot = el.querySelector(".swimmer-rot");
        if (rot) {
          // 輕微划水起伏與自然游向旋轉（蝴蝶結與頭在同一個 SVG 內，完全貼合不脫落）
          const glideScale = 1 + Math.sin(entry.phase) * 0.025;
          const sway = Math.sin(entry.phase * 0.5) * 2.2;
          rot.style.transform = `rotate(${(entry.angle + sway).toFixed(1)}deg) scale(${glideScale.toFixed(3)})`;
        }
      }
    });

    if (swimmers.length > 1 && !followEntry) {
      separateSwimmers(now);
    }
    if (followEntry) {
      placeDiverSmooth(eased, dtSec);
    }

    if (t < 1) {
      animFrame = requestAnimationFrame(step);
    } else {
      if (followEntry) map.fire("moveend");
      runSettle();
    }
  };

  setStationaryMarkersHidden(true);
  leaderLayer.remove();
  document.body.dataset.animation = "running";
  animFrame = requestAnimationFrame(step);
}

let lastAnimations = [];
let statusBase = "";
let fishingScope = "";
let fishingAvailable = false;
let fishingWanted = true;


function render({ fit = true, animate = true } = {}) {
  stopFishingPlayback();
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

  const shownIds = new Set(shown.map((s) => s.ind.id));
  updateFriendCards(shownIds);
  updateTurtleDockAvailability(shownIds);
  updateEmptyState(shown);
  updateInfoCard(shownIds);
  layoutMobileCard();
  updateFollowLabel();

  syncFishingControl();
  if (window.innerWidth < 980) map.invalidateSize({ animate: false });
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
    const band = cardOpen ? mobileVisibleMapBand() : null;
    const fitTop = band ? Math.max(20, Math.round(band.top)) : 36;
    const fitBottom = band ? Math.max(20, Math.round(map.getSize().y - band.bottom)) : padBottom;
    map.fitBounds(padded, {
      animate: false,
      maxZoom,
      paddingTopLeft: [28, fitTop],
      paddingBottomRight: [28, fitBottom],
    });
    // fitBounds 有時會再往下取整。若算出的倍率更高，就用那個倍率，讓路線不要縮在畫面中間。
    const wanted = Math.min(maxZoom, map.getBoundsZoom(padded, false, L.point(56, fitTop + fitBottom)));
    if (wanted > map.getZoom() + 0.01) {
      map.setView(padded.getCenter(), wanted, { animate: false });
    }
  }
  spreadMarkers();
  if (animate) animateRoutes(animations);
  else stopAnimation();
  // 沒有路線可播放時，播放列會收起，資料卡要跟著往上移。
  if (window.innerWidth < 980 && infoCard.classList.contains("is-empty-period") && !infoCard.hidden) layoutMobileCard();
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
  const cardWasHidden = infoCard.hidden;
  infoCard.hidden = false;
  if (cardWasHidden && infoCardOpenedByUser) {
    infoCardOpenedByUser = false;
    setTimeout(() => { if (!infoCard.hidden) infoCard.focus({ preventScroll: true }); }, 60);
  }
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
      document.querySelector("#info-exp-aligned-hours").textContent = hasAligned
        ? `${Math.round(exp.aligned.sumHours).toLocaleString("zh-TW")} 小時`
        : "—";
      // 沒有同期資料的個體，命中次數本身就是跨年參考值，不再重複列一次
      const refRow = document.querySelector("#info-exp-ref-days").parentElement;
      refRow.hidden = !hasAligned;
      document.querySelector("#info-exp-ref-days").textContent = hasRef
        ? `${exp.ref.highDays} 天（${exp.ref.uniqueHighCells} 格）`
        : "沒有其他年份的紀錄";

      // 高密度網格命中次數：一次＝一個定位日落在高密度網格（前 25%）
      const hitsLabel = document.querySelector("#info-exp-hits-label");
      const hitsEl = document.querySelector("#info-exp-hits");
      if (hasAligned) {
        hitsLabel.textContent = "漁船很多海域的天數";
        hitsEl.textContent = `${exp.aligned.highDays} 天（${exp.aligned.uniqueHighCells} 格）`;
      } else {
        hitsLabel.textContent = "漁船很多海域的天數（比對）";
        hitsEl.textContent = `${exp.ref.highDays} 天（${exp.ref.uniqueHighCells} 格）`;
      }

      // 暴露比例＝高密度定位日 ÷ 分母定位日
      const ratioLabel = document.querySelector("#info-exp-ratio-label");
      const ratioEl = document.querySelector("#info-exp-ratio");
      const pct = (n, d) => {
        const r = exposureRatio(n, d);
        return r == null ? "—" : `${(100 * r).toFixed(1)}%（${n} ÷ ${d} 天）`;
      };
      if (hasAligned) {
        ratioLabel.textContent = "占追蹤天數的比例";
        ratioEl.textContent = pct(exp.aligned.highDays, exp.days1718);
      } else {
        ratioLabel.textContent = "占追蹤天數比例（比對）";
        ratioEl.textContent = pct(exp.ref.highDays, exp.totalDays);
      }

      // 連續高暴露航段：同月對齊與跨年參考分開顯示
      const runText = (sum) => (sum.count > 0 ? `有，${sum.count} 段，最長 ${sum.longest} 天` : "無");
      const runLines = [];
      if (hasAligned) runLines.push(`2017–2018 同一月份：${runText(exp.runs.aligned)}`);
      if (hasRef) runLines.push(`用 2017–2018 熱區比對：${runText(exp.runs.ref)}`);
      document.querySelector("#info-exp-runs").textContent = runLines.join("\n") || "無";
      const mainRun = hasAligned ? exp.runs.aligned : exp.runs.ref;
      document.querySelector("#info-exp-runs-short").textContent =
        (hasAligned ? "" : "比對：") + (mainRun.count > 0 ? "有，最長 " + mainRun.longest + " 天" : "沒有");

      // 只留一句必要說明
      const note = hasAligned
        ? `「漁船很多」＝當月漁船工作時數排前 25% 的海域；連續＝至少連續 2 天。`
        : `沒有同年漁船資料，以上是用 2017–2018 年熱區比對的結果。`;
      document.querySelector("#info-exp-note").textContent = exp.outBboxDays > 0
        ? `${note}另有 ${exp.outBboxDays} 天在漁船資料範圍外。`
        : note;
    }
  }
  const period = document.querySelector("#info-period");
  const inView = shownIds.has(ind.id);
  const cardEmpty = document.querySelector("#info-empty");
  cardEmpty.hidden = inView;
  infoCard.classList.toggle("is-empty-period", !inView);
  if (!inView) {
    const yrs = turtleYears(ind);
    document.querySelector("#info-empty-title").textContent = `${ind.name} 在${periodLabel()}沒有定位紀錄`;
    document.querySelector("#info-empty-desc").textContent =
      `追蹤期間：${ind.start} 至 ${ind.end}。`;
    const jump = document.querySelector("#info-empty-jump");
    jump.textContent = yrs.length === 1 ? `看 ${yrs[0]} 年的路線` : "看全部年份的路線";
    jump.dataset.targetYear = yrs.length === 1 ? yrs[0] : "all";
    const wholeYear = document.querySelector("#info-empty-year");
    wholeYear.hidden = !(state.period !== "all" && state.year !== "all" && yrs.includes(state.year));
    wholeYear.textContent = `看 ${state.year} 年整年`;
  }
  period.textContent = inView
    ? `目前顯示：${periodLabel()} · ${ind.name}`
    : `${periodLabel()}無 ${ind.name} 紀錄（追蹤期間 ${ind.start} 至 ${ind.end}）。`;
}

/* ---------- 無資料引導卡 ---------- */
function turtleYears(ind) {
  const ys = new Set();
  ind.days.forEach((d) => ys.add(d[0].slice(0, 4)));
  return [...ys].sort();
}

function updateEmptyState(shown) {
  const box = document.querySelector("#empty-state");
  if (!box) return;
  if (shown.length > 0) {
    box.hidden = true;
    return;
  }
  const avatarEl = document.querySelector("#empty-avatar");
  const titleEl = document.querySelector("#empty-title");
  const descEl = document.querySelector("#empty-desc");
  const jumpBtn = document.querySelector("#empty-jump-btn");
  const allBtn = document.querySelector("#empty-all-btn");

  if (state.turtle !== "all" && tracks) {
    const ind = tracks.individuals.find((i) => i.id === state.turtle);
    if (ind) {
      const look = lookOf.get(ind.id);
      const yrs = turtleYears(ind);
      avatarEl.innerHTML = turtleArt(look);
      avatarEl.style.background = look.bubble;
      avatarEl.hidden = false;
      titleEl.textContent = `${ind.name} 在${periodLabel()}沒有定位紀錄`;
      descEl.textContent = `牠的追蹤期間是 ${ind.start} 至 ${ind.end}（有紀錄年份：${yrs.join("、")}）。`;
      jumpBtn.textContent = yrs.length === 1 ? `看 ${ind.name} 的 ${yrs[0]} 年路線` : `看 ${ind.name} 全部年份路線`;
      jumpBtn.dataset.targetYear = yrs.length === 1 ? yrs[0] : "all";
      jumpBtn.hidden = false;
      allBtn.hidden = false;
    }
  } else {
    avatarEl.hidden = true;
    titleEl.textContent = `${periodLabel()}沒有海龜定位紀錄`;
    descEl.textContent = "可以點選有資料的月份，或切換回整年瀏覽完整路線。";
    jumpBtn.textContent = "回到整年";
    jumpBtn.dataset.targetYear = state.year;
    jumpBtn.hidden = false;
    allBtn.hidden = true;
  }
  // 單選海龜時，無資料提示直接放在該海龜的資料卡裡，只保留一個畫面。
  box.hidden = state.turtle !== "all";
}

/* ---------- 控制項：滑動年份分段、可拖曳月份時間軸、底部海龜頭像列 ---------- */
let hintTimer = null;
function hideTimelineHint() {
  clearTimeout(hintTimer);
  const el = document.querySelector("#timeline-hint");
  if (el) el.hidden = true;
}
function showTimelineHint(msg) {
  const el = document.querySelector("#timeline-hint");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

function positionYearThumb() {
  const thumb = document.querySelector("#year-thumb");
  const active = document.querySelector('.year-btn[aria-pressed="true"]');
  if (!thumb || !active) return;
  thumb.style.width = `${active.offsetWidth}px`;
  thumb.style.transform = `translateX(${active.offsetLeft}px)`;
}

function activeMonthsForYear() {
  const monthsWithData = new Set();
  if (!tracks) return monthsWithData;
  tracks.individuals.forEach((ind) => ind.days.forEach((d) => {
    if (state.year === "all" || d[0].startsWith(state.year)) monthsWithData.add(monthOf(d[0]));
  }));
  return monthsWithData;
}

function syncTimelineFill() {
  const fill = document.querySelector("#tl-rail-fill");
  const ticks = [...document.querySelectorAll("#month-ticks .tl-tick")];
  if (!fill || !ticks.length) return;
  const activeMonths = periodMonths();
  ticks.forEach((t) => {
    const m = Number(t.dataset.month);
    const isHit = activeMonths ? activeMonths.includes(m) : false;
    t.classList.toggle("is-selected", isHit);
    t.setAttribute("aria-pressed", String(state.period === `m${String(m).padStart(2, "0")}`));
  });
  if (!activeMonths || !activeMonths.length) {
    fill.style.opacity = "0";
    return;
  }
  const sorted = [...activeMonths].sort((a, b) => a - b);
  // 冬季 12–2 月跨年，用點亮三個刻度表現而不拉滿整條軌
  if (state.period === "winter") {
    fill.style.opacity = "0";
    return;
  }
  const firstPct = ((sorted[0] - 1) / 11) * 100;
  const lastPct = ((sorted[sorted.length - 1] - 1) / 11) * 100;
  fill.style.opacity = "1";
  fill.style.left = `${firstPct}%`;
  fill.style.width = `${Math.max(0, lastPct - firstPct)}%`;
}

function buildMonthButtons() {
  const ticksBox = document.querySelector("#month-ticks");
  const seasonsBox = document.querySelector("#season-buttons");
  const allBtn = document.querySelector("#month-all-btn");
  if (!ticksBox || !seasonsBox) return;

  const monthsWithData = activeMonthsForYear();
  const availList = [...monthsWithData].sort((a, b) => a - b);

  if (allBtn) {
    allBtn.textContent = state.year === "all" ? "全部" : "整年";
    allBtn.setAttribute("aria-pressed", String(state.period === "all"));
    allBtn.onclick = () => {
      hideTimelineHint();
      state.period = "all";
      syncPressed();
      render();
    };
  }

  ticksBox.innerHTML = "";
  for (let m = 1; m <= 12; m += 1) {
    const key = `m${String(m).padStart(2, "0")}`;
    const hasData = monthsWithData.has(m);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tl-tick" + (hasData ? "" : " is-empty");
    btn.dataset.month = String(m);
    btn.dataset.period = key;
    btn.setAttribute("aria-label", hasData ? `${m} 月` : `${m} 月（此年無紀錄）`);
    btn.setAttribute("aria-disabled", String(!hasData));
    btn.innerHTML = `<span class="tl-dot" aria-hidden="true"></span><span class="tl-num">${m}</span>`;
    btn.addEventListener("click", () => {
      if (!hasData) {
        const yText = state.year === "all" ? "目前範圍" : `${state.year} 年`;
        const hint = availList.length
          ? `${yText} ${m} 月無定位紀錄（有資料的月份：${availList.map((n) => `${n}月`).join("、")}）`
          : `${yText} ${m} 月無定位紀錄`;
        showTimelineHint(hint);
        return;
      }
      hideTimelineHint();
      state.period = state.period === key ? "all" : key;
      syncPressed();
      render();
    });
    ticksBox.appendChild(btn);
  }

  seasonsBox.innerHTML = "";
  const shortNames = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
  SEASONS.forEach((season) => {
    const hasData = season.months.some((m) => monthsWithData.has(m));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tl-season" + (hasData ? "" : " is-empty");
    b.dataset.period = season.key;
    b.textContent = shortNames[season.key] || season.label;
    b.title = hasData ? season.label : `${season.label}（無紀錄）`;
    b.setAttribute("aria-label", season.label);
    b.setAttribute("aria-pressed", String(state.period === season.key));
    b.setAttribute("aria-disabled", String(!hasData));
    b.addEventListener("click", () => {
      if (!hasData) {
        const yText = state.year === "all" ? "目前範圍" : `${state.year} 年`;
        showTimelineHint(`${yText} ${season.label} 無定位紀錄`);
        return;
      }
      hideTimelineHint();
      state.period = state.period === season.key ? "all" : season.key;
      syncPressed();
      render();
    });
    seasonsBox.appendChild(b);
  });

  syncTimelineFill();
}

/* 月份時間軸支援滑鼠／手指左右拖曳即時切換月份 */
function setupTimelineDrag() {
  const track = document.querySelector("#month-track");
  if (!track) return;
  let dragging = false;
  let moved = false;
  let startX = 0;

  const monthFromClientX = (clientX) => {
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return Math.min(12, Math.max(1, Math.round(ratio * 11) + 1));
  };

  const applyDragMonth = (m) => {
    const monthsWithData = activeMonthsForYear();
    if (!monthsWithData.has(m)) return;
    const key = `m${String(m).padStart(2, "0")}`;
    if (state.period !== key) {
      state.period = key;
      syncPressed();
      render({ fit: false, animate: false });
    }
  };

  track.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    track.classList.add("is-dragging");
    track.setPointerCapture?.(e.pointerId);
  });

  track.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    if (Math.abs(e.clientX - startX) > 6) moved = true;
    if (moved) applyDragMonth(monthFromClientX(e.clientX));
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove("is-dragging");
    if (moved) {
      e.preventDefault();
      render({ fit: true, animate: false });
    }
  };
  track.addEventListener("pointerup", endDrag);
  track.addEventListener("pointercancel", endDrag);
}

function buildTurtleButtons() {
  const box = document.querySelector("#turtle-buttons");
  if (!box) return;
  box.innerHTML = "";
  const all = document.createElement("button");
  all.type = "button";
  all.className = "dock-avatar-btn dock-avatar-all";
  all.dataset.turtle = "all";
  all.setAttribute("aria-pressed", String(state.turtle === "all"));
  all.innerHTML = `<span class="dock-avatar-ring dock-all-ring" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="2.6" fill="currentColor"/><circle cx="16" cy="8" r="2.6" fill="currentColor"/><circle cx="8" cy="16" r="2.6" fill="currentColor"/><circle cx="16" cy="16" r="2.6" fill="currentColor"/></svg></span><span class="dock-avatar-name">全部</span>`;
  all.addEventListener("click", () => selectTurtle("all"));
  box.appendChild(all);

  const scroller = document.createElement('div');
  scroller.className = 'dock-scroll';
  box.appendChild(scroller);
  tracks.individuals.forEach((ind) => {
    const look = lookOf.get(ind.id);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dock-avatar-btn";
    b.dataset.turtle = ind.id;
    b.title = `${ind.name}（${ind.release_area}）`;
    b.setAttribute("aria-pressed", String(state.turtle === ind.id));
    b.innerHTML = `<span class="dock-avatar-ring" style="--turtle-bg:${look.bubble}">${turtleArt(look)}</span><span class="dock-avatar-name">${ind.name}</span>`;
    b.addEventListener("click", () => selectTurtle(ind.id));
    scroller.appendChild(b);
  });
}

function updateTurtleDockAvailability(shownIds) {
  if (!tracks) return;
  // 計算當前年份／月份下所有有資料的海龜（不受單選狀態遮蔽）
  const activeInPeriod = new Set();
  tracks.individuals.forEach((ind) => {
    if (segmentsFor(ind).length) activeInPeriod.add(ind.id);
  });
  document.querySelectorAll("#turtle-buttons .dock-avatar-btn[data-turtle]").forEach((btn) => {
    const id = btn.dataset.turtle;
    if (id === "all") return;
    const has = activeInPeriod.has(id);
    btn.classList.toggle("is-away", !has);
    btn.title = has ? btn.dataset.turtle.split("_")[0] : `${btn.querySelector(".dock-avatar-name")?.textContent || id}：這段期間無定位紀錄`;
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
        badgeHtml = `<span class="friend-badge is-high">2017–2018 年經過漁船很多海域 ${exp.aligned.highDays} 天</span>`;
      } else if (exp.days1718 > 0 && exp.refDaysTotal > 0) {
        badgeHtml = `<span class="friend-badge is-ref">2017–2018 年經過 0 天 · 其他年份比對 ${exp.ref.highDays} 天</span>`;
      } else if (exp.days1718 > 0) {
        badgeHtml = `<span class="friend-badge is-zero">2017–2018 年經過漁船很多海域 0 天</span>`;
      } else {
        badgeHtml = `<span class="friend-badge is-ref">沒有同年漁船資料 · 用 2017–2018 熱區比對 ${exp.ref.highDays} 天</span>`;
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

let infoCardOpenedByUser = false;
function selectTurtle(id, { scroll = false, toggle = true } = {}) {
  infoCardOpenedByUser = true;
  // 再點一次同一隻海龜，回到全部海龜並收起資料卡。
  if (toggle && id !== "all" && state.turtle === id) {
    id = "all";
    scroll = false;
  }
  if (state.turtle !== id) setCardExpanded(false);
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
  requestAnimationFrame(positionYearThumb);
  const allMonthBtn = document.querySelector("#month-all-btn");
  if (allMonthBtn) allMonthBtn.setAttribute("aria-pressed", String(state.period === "all"));
  document.querySelectorAll("#season-buttons .tl-season").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.period === state.period)));
  syncTimelineFill();
  document.querySelectorAll("#turtle-buttons .dock-avatar-btn").forEach((b) => {
    const active = b.dataset.turtle === state.turtle;
    b.setAttribute("aria-pressed", String(active));
    if (active && window.innerWidth < 980) {
      // 只捲頭像列本身，並留出左側固定「全部」的位置。
      const list = b.dataset.turtle === "all" ? b.parentElement.querySelector(".dock-scroll") : b.parentElement;
      if (b.dataset.turtle === "all") {
        list.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        const pinned = 3;
        const lr = list.getBoundingClientRect(), br = b.getBoundingClientRect();
        let delta = 0;
        if (br.left < lr.left + pinned) delta = br.left - (lr.left + pinned);
        else if (br.right > lr.right - 6) delta = br.right - (lr.right - 6);
        if (delta) list.scrollTo({ left: list.scrollLeft + delta, behavior: "smooth" });
      }
    } else if (active) b.scrollIntoView?.({ behavior: "smooth", block: "nearest", inline: "center" });
  });
}

function setupYearButtons() {
  document.querySelectorAll(".year-btn").forEach((b) => {
    b.addEventListener("click", () => {
      hideTimelineHint();
      state.year = b.dataset.year;
      state.period = "all";
      buildMonthButtons();
      syncPressed();
      render();
    });
  });
  setupTimelineDrag();
  requestAnimationFrame(positionYearThumb);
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
  // 單選海龜或跟隨播放時，漁船熱區仍照「漁船作業」開關顯示，方便和海龜路線對照。
  const closeView = false;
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
  if (typeof fishingPlayback !== "undefined" && fishingPlayback) {
    const last = fishingPlayback.lastFraction || 0;
    if (fishingPlayback.current) {
      const enabledNow = fishingAvailable && fishingWanted;
      if (!fishingPlayback.current.endsWith("|" + enabledNow)) updateFishingPlayback(last);
    }
  }
  const legendFishing = document.querySelector("#legend-fishing");
  const closeView = false;
  const shown = fishingAvailable && fishingWanted && !closeView;
  legendFishing.hidden = !shown;
  if (closeView) {
    fishingNote.hidden = true;
  } else if (!fishingAvailable) {
    fishingNote.hidden = false;
    fishingNote.textContent = `${state.year} 年沒有漁船資料。漁船資料只有 2017–2018 年。`;
  } else if (!fishingWanted) {
    fishingNote.hidden = true;
  } else if (state.year === "all") {
    fishingNote.hidden = false;
    fishingNote.textContent = "漁船資料只有 2017–2018 年。2015、2016、2019 年只看得到海龜路線。";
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

function ensureMobileCardBody() {
  if (infoCard.querySelector(":scope > .info-card-body")) return;
  const body = document.createElement("div");
  body.className = "info-card-body";
  [...infoCard.childNodes].forEach((node) => {
    if (node.nodeType === 1 && node.id === "info-close") return;
    body.appendChild(node);
  });
  infoCard.appendChild(body);
}

const mobileBackAll = document.createElement("button");
mobileBackAll.type = "button";
mobileBackAll.id = "mobile-back-all";
mobileBackAll.className = "mobile-back-all";
mobileBackAll.textContent = "返回全部海龜";
mobileBackAll.hidden = true;
document.body.appendChild(mobileBackAll);
mobileBackAll.addEventListener("click", () => selectTurtle("all", { toggle: false }));

let mobilePanelUpdate = null;
function layoutMobileCard() {
  if (mobilePanelUpdate) mobilePanelUpdate();
  const mapEl = document.querySelector("#map");
  const controls = document.querySelector("#controls");
  const mobile = window.innerWidth < 980;
  const open = mobile && !infoCard.hidden && state.turtle !== "all";
  document.body.classList.toggle("card-open-mobile", open);
  const compact = open && window.innerHeight < 1000;
  infoCard.classList.toggle("is-mobile-compact", compact && !infoCard.classList.contains("is-expanded"));
  if (!open) {
    mapEl?.style.removeProperty("--mobile-open-map-height");
    infoCard.classList.remove("is-mobile-compact");
  }
  if (open && mapEl) {
    // 地圖高度先用整個畫面，圖例移到地圖下方，捲動仍看得到。
    const base = Math.max(window.innerHeight, 560);
    mapEl.style.setProperty("--mobile-open-map-height", base + "px");
  }
  // 頭像列還看得到時，用頭像列的「全部」返回；捲到看不到時，才顯示固定的「返回全部海龜」。
  const dockEl = document.querySelector("#turtle-dock");
  let dockVisible = false;
  if (dockEl && getComputedStyle(dockEl).display !== "none") {
    const dr = dockEl.getBoundingClientRect();
    dockVisible = dr.width > 40 && dr.bottom - Math.max(dr.top, 0) >= Math.min(dr.height, 44) * 0.8 && dr.top < window.innerHeight;
  }
  // × 或頭像列的「全部」只要有一個點得到，就不另外顯示；兩個都點不到時，顯示固定的「返回全部海龜」。
  const hittable = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
    const h = document.elementFromPoint(x, y);
    return !!h && (h === el || el.contains(h));
  };
  const closeReachable = hittable(document.querySelector("#info-close"));
  const dockAllReachable = dockVisible && hittable(document.querySelector("#turtle-buttons .dock-avatar-all"));
  mobileBackAll.hidden = !open || closeReachable || dockAllReachable;
  if (!mobile || !open || !mapEl || !controls || infoCard.parentElement !== mapEl) {
    infoCard.style.removeProperty("--mobile-card-top");
    infoCard.style.removeProperty("--mobile-card-max");
    return;
  }
  const m = mapEl.getBoundingClientRect();
  const c = controls.getBoundingClientRect();
  let top = Math.ceil(c.bottom - m.top + 8);
  const hud = document.querySelector("#follow-hud");
  if (hud && hud.classList.contains("is-on")) {
    const h = hud.getBoundingClientRect();
    if (h.height > 0) top = Math.max(top, Math.ceil(h.bottom - m.top + 6));
  }
  const dock = document.querySelector("#turtle-dock");
  let bottomReserve = 12;
  if (dock && getComputedStyle(dock).display !== "none") {
    const d = dock.getBoundingClientRect();
    bottomReserve = Math.max(12, Math.ceil(m.bottom - d.top + 10));
  }
  infoCard.style.setProperty("--mobile-card-top", top + "px");
  // 保留卡片下方至少 120px 的地圖，讓海龜和漁船格子看得到。
  const expanded = infoCard.classList.contains("is-expanded");
  const natural = Math.ceil(infoCard.querySelector(":scope > .info-card-body")?.scrollHeight || 180);
  const wanted = Math.min(natural + 20, expanded ? 320 : 400);
  const needed = Math.ceil(top + wanted + 128 + bottomReserve);
  const baseHeight = Math.max(window.innerHeight, 560);
  const expandedHeight = expanded ? Math.max(baseHeight, Math.ceil(top + 220 + 128 + bottomReserve)) : Math.max(baseHeight, needed);
  mapEl.style.setProperty("--mobile-open-map-height", expandedHeight + "px");
  const maxH = Math.max(64, Math.floor(mapEl.clientHeight - top - bottomReserve - 128));
  infoCard.style.setProperty("--mobile-card-max", maxH + "px");
}

function setCardExpanded(expanded) {
  infoCard.classList.toggle("is-expanded", expanded);
  const more = document.querySelector("#info-more");
  if (more) {
    more.textContent = expanded ? "收合" : "看更多";
    more.setAttribute("aria-expanded", String(expanded));
  }
}

document.querySelector("#info-more").addEventListener("click", () => {
  setCardExpanded(!infoCard.classList.contains("is-expanded"));
  layoutMobileCard();
  map.invalidateSize({ animate: false });
  const body = infoCard.querySelector(":scope > .info-card-body");
  if (body) body.scrollTop = 0;
  centerMobileSelectedTurtle();
  spreadMarkers();
  layoutMobileCard();
});

function placeInfoCard() {
  const mapEl = document.querySelector("#map");
  const mobile = window.innerWidth < 980;
  if (mobile) ensureMobileCardBody();
  if (mobile && infoCard.parentElement !== mapEl) mapEl.appendChild(infoCard);
  if (!mobile && infoCard.parentElement !== mapStage) mapStage.appendChild(infoCard);
  layoutMobileCard();
}

// 點地圖空白處（不是海龜圖示）就收起資料卡，回到全部海龜。
map.on("click", () => {
  if (state.turtle !== "all") selectTurtle("all", { toggle: false });
});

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

const oceanFx = document.querySelector(".ocean-fx");
if (oceanFx) document.querySelector("#map").appendChild(oceanFx);

const turtleDock = document.querySelector("#turtle-dock");
if (turtleDock) {
  document.querySelector("#map").appendChild(turtleDock);
  L.DomEvent.disableClickPropagation(turtleDock);
  L.DomEvent.disableScrollPropagation(turtleDock);
}

const emptyStateEl = document.querySelector("#empty-state");
if (emptyStateEl) {
  document.querySelector("#map").appendChild(emptyStateEl);
  L.DomEvent.disableClickPropagation(emptyStateEl);
}

document.querySelector("#empty-jump-btn")?.addEventListener("click", (e) => {
  const targetYear = e.currentTarget.dataset.targetYear || "all";
  state.year = targetYear;
  state.period = "all";
  buildMonthButtons();
  syncPressed();
  render();
});

document.querySelector("#empty-all-btn")?.addEventListener("click", () => {
  selectTurtle("all");
});

const followHud = document.createElement("div");
followHud.id = "follow-hud";
followHud.className = "follow-hud";
followHud.innerHTML = `
  <span class="hud-dot" aria-hidden="true"></span>
  <span class="hud-label"></span>
  <span class="hud-progress" aria-hidden="true"><span class="hud-progress-fill"></span></span>
  <button type="button" class="hud-ctrl hud-pause" aria-label="暫停播放" title="暫停／繼續"></button>
  <button type="button" class="hud-ctrl hud-speed" aria-label="切換播放速度，目前 1×" title="切換速度">1×</button>
`;
document.querySelector("#map").appendChild(followHud);
L.DomEvent.disableClickPropagation(followHud);

followHud.querySelector(".hud-pause")?.addEventListener("click", (e) => {
  e.stopPropagation();
  animState.paused = !animState.paused;
  const label = followHud.querySelector(".hud-label")?.dataset.baseLabel || "";
  setFollowHud(true, label, document.body.dataset.follow === "on");
});

followHud.querySelector(".hud-speed")?.addEventListener("click", (e) => {
  e.stopPropagation();
  const speeds = [0.5, 1, 1.5];
  const next = speeds[(speeds.indexOf(animState.speed) + 1) % speeds.length];
  animState.speed = next;
  e.currentTarget.textContent = `${next}×`;
});

/* ---------- 說明氣泡 ---------- */
const helpBtn = document.querySelector("#help-toggle");
const helpPop = document.querySelector("#help-pop");
function closeHelp() {
  if (helpBtn && helpPop) {
    helpPop.hidden = true;
    helpBtn.setAttribute("aria-expanded", "false");
  }
}
if (helpBtn && helpPop) {
  L.DomEvent.disableClickPropagation(helpPop);
  helpBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = helpPop.hidden;
    helpPop.hidden = !open;
    helpBtn.setAttribute("aria-expanded", String(open));
  });
}
document.addEventListener("click", (e) => {
  if (!e.target.closest("#help-pop") && !e.target.closest("#help-toggle")) closeHelp();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeHelp();
});

loadData();

/* ---------- 手機：收合篩選與圖例 ---------- */
(() => {
  const controls = document.querySelector("#controls");
  const mapEl = document.querySelector("#map");
  const legend = document.querySelector(".legend");
  const filterBtn = document.querySelector("#mobile-filter-toggle");
  const legendBtn = document.querySelector("#legend-toggle");
  const icons = document.querySelector(".hud-icons");
  const iconsHome = document.createComment("replay-help");
  const legendHome = document.createComment("legend");
  icons.before(iconsHome);
  legend.before(legendHome);
  L.DomEvent.disableClickPropagation(legend);
  L.DomEvent.disableScrollPropagation(legend);
  L.DomEvent.disableClickPropagation(icons);

  function syncOffsets() {
    if (window.innerWidth >= 980) {
      document.body.style.removeProperty("--mobile-controls-bottom");
      document.body.style.removeProperty("--mobile-tools-bottom");
      return;
    }
    const m = mapEl.getBoundingClientRect();
    const c = controls.getBoundingClientRect();
    const d = document.querySelector("#turtle-dock").getBoundingClientRect();
    document.body.style.setProperty("--mobile-controls-bottom", Math.ceil(c.bottom - m.top) + "px");
    document.body.style.setProperty("--mobile-tools-bottom", Math.ceil(m.bottom - d.top + 6) + "px");
    const legendMax = Math.max(120, Math.floor(d.top - c.bottom - 18));
    document.body.style.setProperty("--mobile-legend-max", legendMax + "px");
  }

  function setLegend(open) {
    legend.classList.toggle("is-open", open);
    legendBtn.setAttribute("aria-expanded", String(open));
    document.querySelector("#legend-toggle-label").textContent = open ? "收合圖例" : "圖例";
  }
  function setFilters(open) {
    controls.classList.toggle("filters-open", open);
    filterBtn.setAttribute("aria-expanded", String(open));
    updateFilterLabel();
    syncOffsets();
    layoutMobileCard();
    positionYearThumb();
  }
  function updateFilterLabel() {
    const open = controls.classList.contains("filters-open");
    let label = "篩選";
    if (state.period !== "all") {
      if (state.period.startsWith("m")) label = Number(state.period.slice(1)) + " 月";
      else {
        const season = SEASONS.find((s) => s.key === state.period);
        label = season ? season.label.slice(0, 1) + "季" : "篩選";
      }
    }
    document.querySelector("#mobile-filter-label").textContent = open ? "收合" : label;
    filterBtn.classList.toggle("is-filtered", state.period !== "all");
    filterBtn.setAttribute("aria-label", (open ? "收合" : label + "，展開") + "月份、季節與圖層設定（" + periodLabel() + "）");
  }

  filterBtn.addEventListener("click", () => {
    const open = !controls.classList.contains("filters-open");
    if (open) setLegend(false);
    closeHelp();
    setFilters(open);
    spreadMarkers();
  });
  legendBtn.addEventListener("click", () => {
    const open = !legend.classList.contains("is-open");
    if (open && controls.classList.contains("filters-open")) setFilters(false);
    closeHelp();
    setLegend(open);
    syncOffsets();
  });
  document.querySelector("#help-toggle").addEventListener("click", () => setLegend(false));

  let lastMobile = null;
  function place() {
    const mobile = window.innerWidth < 980;
    if (mobile !== lastMobile) {
      lastMobile = mobile;
      if (mobile) {
        mapEl.appendChild(legend);
        icons.classList.add("mobile-map-icons");
        mapEl.appendChild(icons);
      } else {
        legendHome.after(legend);
        iconsHome.after(icons);
        icons.classList.remove("mobile-map-icons");
        setLegend(false);
      }
    }
    syncOffsets();
    positionYearThumb();
  }

  function changeTo(year) {
    hideTimelineHint();
    state.year = year;
    state.period = "all";
    buildMonthButtons();
    syncPressed();
    render();
  }
  document.querySelector("#info-empty-jump").addEventListener("click", (e) => {
    changeTo(e.currentTarget.dataset.targetYear || "all");
  });
  document.querySelector("#info-empty-year").addEventListener("click", () => changeTo(state.year));
  document.querySelector("#info-empty-all").addEventListener("click", () => selectTurtle("all", { toggle: false }));

  mobilePanelUpdate = () => {
    updateFilterLabel();
    if (!infoCard.hidden) setLegend(false);
    syncOffsets();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    setLegend(false);
    if (window.innerWidth < 980 && controls.classList.contains("filters-open")) setFilters(false);
  });
  place();
  window.addEventListener("resize", place);
  new ResizeObserver(syncOffsets).observe(controls);
})();

const resizeObserver = new ResizeObserver(() => {
  map.invalidateSize({ animate: false });
  spreadMarkers();
  positionYearThumb();
});
resizeObserver.observe(document.querySelector("#map"));
window.addEventListener("resize", () => {
  placeInfoCard();
  positionYearThumb();
});
window.addEventListener("scroll", () => {
  if (window.innerWidth < 980 && !infoCard.hidden) layoutMobileCard();
}, { passive: true });

/* 按 Esc 關閉海龜資料卡，並把焦點還給對應的海龜 */
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || infoCard.hidden) return;
  const id = state.turtle;
  document.querySelector("#info-close").click();
  const button = [...document.querySelectorAll("#turtle-buttons .dock-avatar-btn")].find((b) => b.dataset.turtle === id);
  if (button) button.focus({ preventScroll: true });
});

(() => {
  const exitLink = document.querySelector("#map-exit-link");
  if (!exitLink) return;
  L.DomEvent.disableClickPropagation(exitLink);
  L.DomEvent.disableScrollPropagation(exitLink);
})();


/* ---------- 讀屏（VoiceOver）輔助：不改變畫面 ---------- */
(() => {
  const mapEl = document.querySelector("#map");
  if (!mapEl) return;

  // 路線與紅點是滑鼠提示用的圖形：移出 Tab 順序，也不讓讀屏逐一朗讀無名圖形。
  const cleanVectors = () => {
    mapEl.querySelectorAll("path.leaflet-interactive").forEach((p) => {
      if (p.getAttribute("tabindex") !== "-1") p.setAttribute("tabindex", "-1");
      if (p.getAttribute("aria-hidden") !== "true") p.setAttribute("aria-hidden", "true");
      if (p.getAttribute("focusable") !== "false") p.setAttribute("focusable", "false");
    });
    mapEl.querySelectorAll("svg.leaflet-zoom-animated").forEach((svg) => {
      if (!svg.hasAttribute("aria-hidden")) svg.setAttribute("aria-hidden", "true");
      if (!svg.hasAttribute("focusable")) svg.setAttribute("focusable", "false");
    });
    mapEl.querySelectorAll(".boat-marker").forEach((b) => {
      if (!b.hasAttribute("aria-hidden")) b.setAttribute("aria-hidden", "true");
    });
    mapEl.querySelectorAll(".turtle-marker").forEach((m) => {
      const name = (m.getAttribute("title") || "").replace(/ 的資料$/, "");
      if (!name) return;
      const label = `${name}，打開這隻海龜的資料`;
      if (m.getAttribute("aria-label") !== label) m.setAttribute("aria-label", label);
      if (m.classList.contains("is-swimmer")) {
        if (m.getAttribute("aria-hidden") !== "true") m.setAttribute("aria-hidden", "true");
      } else if (m.getAttribute("role") === "button" && typeof state !== "undefined" && tracks) {
        const ind = tracks.individuals.find((i) => i.name === name);
        const pressed = String(!!ind && state.turtle === ind.id);
        if (m.getAttribute("aria-pressed") !== pressed) m.setAttribute("aria-pressed", pressed);
      }
    });
    const attr = mapEl.querySelector(".leaflet-control-attribution a");
    if (attr && !attr.getAttribute("aria-label")) attr.setAttribute("aria-label", "Leaflet 地圖程式庫");
  };
  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; cleanVectors(); updateSummary(); });
  };
  new MutationObserver(schedule).observe(mapEl, { childList: true, subtree: true, attributes: true, attributeFilter: ["tabindex", "class"] });

  // 地圖的文字替代
  const summary = document.querySelector("#map-text-summary");
  function updateSummary() {
    if (!summary || typeof tracks === "undefined" || !tracks) return;
    const names = [...mapEl.querySelectorAll(".turtle-marker:not(.is-swimmer)")]
      .map((m) => (m.getAttribute("title") || "").replace(/ 的資料$/, ""))
      .filter(Boolean);
    const uniq = [...new Set(names)];
    const sel = state.turtle !== "all" ? tracks.individuals.find((i) => i.id === state.turtle) : null;
    const who = sel ? `目前只看 ${sel.name}。` : "";
    const text = `地圖文字說明：${periodLabel()}，地圖上有 ${uniq.length} 隻海龜${uniq.length ? "：" + uniq.join("、") : ""}。${who}每隻海龜的路線與經過漁船很多海域的天數，請見下方「12 位海龜朋友」與明細表。`;
    if (summary.textContent !== text) summary.textContent = text;
  }
  cleanVectors();
  setTimeout(updateSummary, 800);
})();
