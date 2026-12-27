/* 海龜世界：年份／月份按鈕查詢 12 隻蠵龜 2015–2019 的路線，並疊上 2017–2018 的漁船作業。 */

const DATA_URLS = {
  tracks: "../outputs/web/tracks.json",
  fishing: "../outputs/web/fishing_agg.json",
  summary: "../outputs/web/summary.json",
};

const TURTLE_COLORS = [
  "#ff7f6e", "#f2a93b", "#9b6bdf", "#3f8efc", "#ef5da8", "#2bb3a3",
  "#d9603b", "#6c8cff", "#c05780", "#7a9e2f", "#e07be0", "#2f7d6d",
];

const FISHING_PALETTE = ["#ffe3b0", "#f9c27a", "#f4a35c", "#ea7f45", "#d9603b", "#b8432a"];
const FISHING_YEARS = new Set(["2017", "2018"]);
const SEASONS = [
  { key: "spring", label: "春 3–5月", months: [3, 4, 5] },
  { key: "summer", label: "夏 6–8月", months: [6, 7, 8] },
  { key: "autumn", label: "秋 9–11月", months: [9, 10, 11] },
  { key: "winter", label: "冬 12–2月", months: [12, 1, 2] },
];

const state = {
  year: "all",
  period: "all", // "all" | "m01".."m12" | "spring" | ...
  turtle: "all",
};

let tracks = null;
let fishing = null;
const colorOf = new Map();

const map = L.map("map", {
  center: [32, 150],
  zoom: 4,
  minZoom: 2,
  maxZoom: 9,
  zoomControl: true,
  preferCanvas: true,
  worldCopyJump: false,
});

L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}", {
  attribution: "底圖：Esri, GEBCO, NOAA, National Geographic",
  maxZoom: 10,
}).addTo(map);

const fishingLayer = L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map);

const loadingState = document.querySelector("#loading-state");
const viewStatus = document.querySelector("#view-status");
const fishingNote = document.querySelector("#fishing-note");
const routesToggle = document.querySelector("#toggle-routes");
const fishingToggle = document.querySelector("#toggle-fishing");

function turtleSvg(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><use href="#turtle-shape"></use></svg>`;
}

function monthOf(day) {
  return Number(day.slice(5, 7));
}

function periodMonths() {
  if (state.period === "all") return null;
  if (state.period.startsWith("m")) return [Number(state.period.slice(1))];
  const season = SEASONS.find((s) => s.key === state.period);
  return season ? season.months : null;
}

function dayMatches(day) {
  const year = day.slice(0, 4);
  if (state.year !== "all" && year !== state.year) return false;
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

/* 把一隻海龜的逐日位置，切成符合目前年份／月份的連續片段。 */
function segmentsFor(individual) {
  const segments = [];
  let current = [];
  individual.days.forEach((d) => {
    if (dayMatches(d[0])) {
      current.push(d);
    } else if (current.length) {
      segments.push(current);
      current = [];
    }
  });
  if (current.length) segments.push(current);
  return segments;
}

function visibleIndividuals() {
  return tracks.individuals.filter((ind) => state.turtle === "all" || ind.id === state.turtle);
}

/* ---------- 漁船資料 ---------- */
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
    if (state.year === "all") {
      return { cells: sumCells(years.map((y) => ["year", y])), scope: "2017–2018 年合計" };
    }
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

function renderFishing() {
  fishingLayer.clearLayers();
  const legendFishing = document.querySelector("#legend-fishing");
  const result = fishingCells();
  if (!result) {
    fishingNote.hidden = false;
    fishingNote.textContent = `${state.year} 年只有海龜路線，沒有漁船作業資料。漁船資料只有 2017–2018 年。`;
    legendFishing.hidden = true;
    return { available: false };
  }
  legendFishing.hidden = false;
  if (state.year === "all") {
    fishingNote.hidden = false;
    fishingNote.textContent = "漁船作業只涵蓋 2017–2018 年；2015、2016、2019 年只有海龜路線。";
  } else {
    fishingNote.hidden = true;
  }
  const max = result.cells.reduce((m, c) => Math.max(m, c[2]), 0);
  const g = fishing.grid_deg;
  result.cells.forEach(([lon, lat, hours]) => {
    if (hours <= 0) return;
    const tip = `${result.scope}<br>漁船作業：${Math.round(hours).toLocaleString("zh-TW")} 小時`;
    L.rectangle([[lat, lon], [lat + g, lon + g]], {
      stroke: false,
      fillColor: fishingColor(hours, max),
      fillOpacity: 0.62,
    }).bindTooltip(tip, { sticky: true, className: "turtle-tip" }).addTo(fishingLayer);
  });
  document.querySelector("#legend-max").textContent = Math.round(max).toLocaleString("zh-TW");
  document.querySelector("#legend-fishing-unit").textContent = `${result.scope} · 每格累計小時`;
  return { available: true, scope: result.scope };
}

/* ---------- 海龜路線 ---------- */
function renderRoutes() {
  routeLayer.clearLayers();
  const bounds = [];
  const shown = [];
  visibleIndividuals().forEach((ind) => {
    const color = colorOf.get(ind.id);
    const segments = segmentsFor(ind);
    if (!segments.length) return;
    let last = null;
    let dayCount = 0;
    segments.forEach((seg) => {
      const latlngs = seg.map((d) => [d[1], d[2]]);
      latlngs.forEach((ll) => bounds.push(ll));
      dayCount += seg.length;
      if (latlngs.length >= 2) {
        L.polyline(latlngs, { color: "#ffffff", weight: 6, opacity: 0.75, interactive: false }).addTo(routeLayer);
        L.polyline(latlngs, { color, weight: 3.2, opacity: 0.95 })
          .bindTooltip(`${ind.name}（${seg[0][0]} 至 ${seg[seg.length - 1][0]}）`, { sticky: true, className: "turtle-tip" })
          .addTo(routeLayer);
      }
      if (state.turtle !== "all" || latlngs.length < 2) {
        seg.forEach((d) => {
          L.circleMarker([d[1], d[2]], {
            radius: 3.2,
            color: "#fff",
            weight: 1,
            fillColor: color,
            fillOpacity: 1,
          }).bindTooltip(`${ind.name}<br>${d[0]}`, { className: "turtle-tip" }).addTo(routeLayer);
        });
      }
      last = seg[seg.length - 1];
    });
    if (last) {
      const size = 34;
      L.marker([last[1], last[2]], {
        icon: L.divIcon({
          className: "route-end-marker",
          html: `<span style="display:grid;place-items:center;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:3px solid #fff">${turtleSvg(size - 10)}</span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        }),
        riseOnHover: true,
      })
        .bindTooltip(`${ind.name}<br>最後位置 ${last[0]}`, { className: "turtle-tip" })
        .addTo(routeLayer);
    }
    shown.push({ ind, dayCount });
  });
  return { bounds, shown };
}

function render({ fit = true } = {}) {
  const fishingInfo = renderFishing();
  const { bounds, shown } = renderRoutes();

  document.querySelector("#view-kicker").textContent =
    state.year === "all" && state.period === "all" ? "全部年份 · 2015–2019" : periodLabel();

  const names = shown.map((s) => s.ind.name);
  let text = `${periodLabel()}：`;
  if (!shown.length) {
    text += "這段期間沒有海龜定位紀錄。";
  } else {
    text += `有 ${shown.length} 隻海龜的路線（${names.join("、")}）。`;
  }
  if (fishingInfo.available) text += `底色是${fishingInfo.scope}的漁船作業。`;
  viewStatus.textContent = text;

  updateFriendCards(new Set(shown.map((s) => s.ind.id)));

  if (fit && bounds.length) {
    map.invalidateSize({ animate: false });
    map.fitBounds(L.latLngBounds(bounds).pad(0.15), { animate: false, maxZoom: 7 });
  }
}

/* ---------- 控制項 ---------- */
function buildMonthButtons() {
  const box = document.querySelector("#month-buttons");
  box.innerHTML = "";
  const mk = (value, label, disabled = false) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pill";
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
  SEASONS.forEach((s) => mk(s.key, s.label));
  const monthsWithData = new Set();
  tracks.individuals.forEach((ind) => ind.days.forEach((d) => {
    if (state.year === "all" || d[0].startsWith(state.year)) monthsWithData.add(monthOf(d[0]));
  }));
  for (let m = 1; m <= 12; m += 1) {
    mk(`m${String(m).padStart(2, "0")}`, `${m} 月`, !monthsWithData.has(m));
  }
}

function buildTurtleButtons() {
  const box = document.querySelector("#turtle-buttons");
  box.innerHTML = "";
  const mk = (id, label, color) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pill";
    b.dataset.turtle = id;
    if (color) b.innerHTML = `<span class="dot" style="background:${color}"></span>`;
    b.append(label);
    b.setAttribute("aria-pressed", String(state.turtle === id));
    b.addEventListener("click", () => selectTurtle(id));
    box.appendChild(b);
  };
  mk("all", "全部海龜");
  tracks.individuals.forEach((ind) => mk(ind.id, ind.name, colorOf.get(ind.id)));
}

function buildFriendCards() {
  const grid = document.querySelector("#friend-grid");
  grid.innerHTML = "";
  tracks.individuals.forEach((ind) => {
    const color = colorOf.get(ind.id);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "friend";
    b.dataset.turtle = ind.id;
    b.setAttribute("aria-pressed", "false");
    b.innerHTML = `
      <span class="friend-avatar" style="background:${color}">${turtleSvg(36)}</span>
      <span>
        <span class="friend-name">${ind.name}</span>
        <span class="friend-meta">${ind.start} 至<br>${ind.end}</span>
      </span>`;
    b.addEventListener("click", () => selectTurtle(state.turtle === ind.id ? "all" : ind.id));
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

function selectTurtle(id) {
  state.turtle = id;
  syncPressed();
  render();
}

function syncPressed() {
  document.querySelectorAll(".year-btn").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.year === state.year));
  });
  document.querySelectorAll("#month-buttons .pill").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.period === state.period));
  });
  document.querySelectorAll("#turtle-buttons .pill").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.turtle === state.turtle));
  });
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
      fetch(DATA_URLS.tracks),
      fetch(DATA_URLS.fishing),
      fetch(DATA_URLS.summary),
    ]);
    if (!tracksRes.ok || !fishingRes.ok) throw new Error("資料檔案無法讀取");
    [tracks, fishing] = await Promise.all([tracksRes.json(), fishingRes.json()]);
    if (summaryRes.ok) populateSummary(await summaryRes.json());

    tracks.individuals.forEach((ind, i) => colorOf.set(ind.id, TURTLE_COLORS[i % TURTLE_COLORS.length]));
    setupYearButtons();
    buildMonthButtons();
    buildTurtleButtons();
    buildFriendCards();
    render();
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

routesToggle.addEventListener("change", () => {
  if (routesToggle.checked) routeLayer.addTo(map);
  else routeLayer.remove();
});

fishingToggle.addEventListener("change", () => {
  if (fishingToggle.checked) fishingLayer.addTo(map);
  else fishingLayer.remove();
});

loadData();

const resizeObserver = new ResizeObserver(() => {
  map.invalidateSize({ animate: false });
});
resizeObserver.observe(document.querySelector("#map"));
