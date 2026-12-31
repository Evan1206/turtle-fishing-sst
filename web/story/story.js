/* v3 Scientific Documentary Scrollytelling Engine */
(async function () {
  const recordMode = new URLSearchParams(window.location.search).get("record") === "1";
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const hudDate = document.getElementById("hud-date");
  const hudStep = document.getElementById("hud-step");
  const hudFill = document.getElementById("hud-fill");
  const hudKnob = document.getElementById("hud-knob");
  const heroStage = document.getElementById("hero-stage");
  const legend = document.getElementById("legend");
  const legHigh = document.getElementById("leg-high");
  const legCbar = document.getElementById("leg-cbar");
  const cbarTitle = document.getElementById("cbar-title");
  const legCells = document.getElementById("leg-cells");
  const cartoTools = document.getElementById("carto-tools");
  const scaleLabel = document.getElementById("scale-label");
  const scaleRule = document.getElementById("scale-rule");
  const streakTicksEl = document.getElementById("streak-ticks");
  const dotMatrixEl = document.getElementById("dot-matrix");
  const turtleChipsEl = document.getElementById("turtle-chips");
  const btnAutoplay = document.getElementById("btn-autoplay");
  const autoplayIco = document.getElementById("autoplay-ico");
  const autoplayLabel = document.getElementById("autoplay-label");
  const methodsModal = document.getElementById("methods-modal");

  try {
    const [tracks, fishing, markerSvg] = await Promise.all([
      fetch("data/tracks.json?v=20261231").then((r) => r.json()),
      fetch("data/fishing_agg.json?v=20261231").then((r) => r.json()),
      fetch("assets/caretta-marker.svg?v=20261231").then((r) => r.text())
    ]);

    const expModel = buildExposureModel(tracks, fishing);
    const oki8 = tracks.individuals.find((x) => x.name === "Oki-8");
    const rec = expModel.byId.get(oki8.id);
    const days = oki8.days; // [date, lat, lon, n]
    const N = days.length; // 217

    const idxOf = (dStr) => {
      const i = days.findIndex((d) => d[0] === dStr);
      return i >= 0 ? i : 0;
    };
    const idxJul06 = idxOf("2018-07-06"); // 31 -> 32 days inclusive (0..31)
    const idxJul12 = idxOf("2018-07-12"); // 36
    const idxJul19 = idxOf("2018-07-19"); // 43
    const idxSep12 = idxOf("2018-09-12"); // 98
    const idxSep30 = idxOf("2018-09-30"); // 116
    const idxDec31 = idxOf("2018-12-31"); // 207
    const idxEnd = N - 1;                 // 216 (2019-01-09)

    const alignedDays = days.filter((d) => {
      const m = rec.dayMetrics.get(d[0]);
      return m && m.mode === "aligned";
    });
    const ratio = exposureRatio(rec.aligned.highDays, rec.days1718);

    window.__storyStats = {
      stayDays: idxJul06 + 1,
      calendarDays: Math.round((new Date(days[N - 1][0] + "T00:00:00Z") - new Date(days[0][0] + "T00:00:00Z")) / 86400000) + 1,
      fixDays: N,
      highDays: rec.aligned.highDays,
      denom: rec.days1718,
      ratio,
      cells: rec.aligned.uniqueHighCells,
      runs: rec.runs.aligned.count,
      longest: rec.runs.aligned.longest,
      refHigh: rec.ref.highDays,
      threshold: expModel.monthP75
    };

    // Populate UI numbers from computed data
    document.getElementById("stat-high").textContent = String(rec.aligned.highDays);
    document.getElementById("stat-ratio").textContent = (ratio * 100).toFixed(1) + "%";

    // Build 19 streak ticks (Ch 04)
    const tickEls = [];
    for (let i = 0; i < rec.runs.aligned.longest; i++) {
      const t = document.createElement("span");
      t.className = "streak-tick";
      streakTicksEl.appendChild(t);
      tickEls.push(t);
    }

    // Build 208-dot chronological matrix (Ch 05)
    alignedDays.forEach((d) => {
      const m = rec.dayMetrics.get(d[0]);
      const dot = document.createElement("span");
      dot.className = "m-dot" + (m && m.high ? " is-high" : "");
      dot.title = d[0] + (m && m.hours ? ` · ${m.hours.toFixed(1)} 小時/月` : "");
      dotMatrixEl.appendChild(dot);
    });

    // Build 11 other turtle chips (Ch 07)
    const others = tracks.individuals.filter((x) => x.name !== "Oki-8");
    others.forEach((ind) => {
      const c = document.createElement("li");
      c.className = "t-chip";
      c.textContent = ind.name;
      turtleChipsEl.appendChild(c);
    });

    // Basemap fallback canvas (eliminates flashes during zoom)
    const fb = document.getElementById("basemap-fallback");
    const fbCtx = fb.getContext("2d");
    function drawFb() {
      fb.width = window.innerWidth;
      fb.height = window.innerHeight;
      const g = fbCtx.createRadialGradient(fb.width * 0.5, fb.height * 0.35, 30, fb.width * 0.5, fb.height * 0.5, fb.height * 0.9);
      g.addColorStop(0, "#0b2236");
      g.addColorStop(1, "#040f1a");
      fbCtx.fillStyle = g;
      fbCtx.fillRect(0, 0, fb.width, fb.height);
    }
    drawFb();
    window.addEventListener("resize", drawFb);

    // Initialize Leaflet Map
    const map = L.map("map", {
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      touchZoom: false,
      zoomSnap: 0,
      preferCanvas: true,
      fadeAnimation: false,
      zoomAnimation: false
    }).setView([27.37, 128.63], 7.4);

    // 第 3 級南半球部分底圖不存在，改用第 2 級底圖放大顯示。
    const BaseTileLayer = L.TileLayer.extend({
      createTile(coords, done) {
        if (coords.z !== 3 || coords.y <= 5) {
          return L.TileLayer.prototype.createTile.call(this, coords, done);
        }
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        const n = 8;
        const x = ((coords.x % n) + n) % n;
        const img = new Image();
        img.onload = () => {
          canvas.getContext("2d").drawImage(img, (x % 2) * 128, (coords.y % 2) * 128, 128, 128, 0, 0, 256, 256);
          done(null, canvas);
        };
        img.onerror = () => done(new Error("底圖載入失敗"), canvas);
        img.src = "tiles-dark/2/" + Math.floor(x / 2) + "/" + Math.floor(coords.y / 2) + ".png?v=20261231";
        return canvas;
      }
    });
    new BaseTileLayer("tiles-dark/{z}/{x}/{y}.png?v=20261231", {
      minZoom: 2,
      maxZoom: 8,
      maxNativeZoom: 3,
      noWrap: false,
      keepBuffer: 4, zIndex: 1
    }).addTo(map);

    // 4–8 倍使用較清楚的區域底圖；沒有覆蓋的地方露出全球底圖。
    const detailTiles = {"4":["5/0","5/1","5/12","5/13","5/14","5/15","6/0","6/1","6/12","6/13","6/14","6/15","7/0","7/1","7/12","7/13","7/14","7/15"],"5":["11/25","11/26","11/27","11/28","11/29","12/25","12/26","12/27","12/28","12/29","13/25","13/26","13/27","13/28","13/29","14/25","14/26","14/27","14/28","14/29"],"6":["23/51","23/52","23/53","23/54","23/55","23/56","23/57","24/51","24/52","24/53","24/54","24/55","24/56","24/57","25/51","25/52","25/53","25/54","25/55","25/56","25/57","26/51","26/52","26/53","26/54","26/55","26/56","26/57","27/51","27/52","27/53","27/54","27/55","27/56","27/57","28/51","28/52","28/53","28/54","28/55","28/56","28/57"],"7":["47/104","47/105","47/106","47/107","47/108","47/109","47/110","47/111","47/112","47/113","48/104","48/105","48/106","48/107","48/108","48/109","48/110","48/111","48/112","48/113","49/104","49/105","49/106","49/107","49/108","49/109","49/110","49/111","49/112","49/113","50/104","50/105","50/106","50/107","50/108","50/109","50/110","50/111","50/112","50/113","51/104","51/105","51/106","51/107","51/108","51/109","51/110","51/111","51/112","51/113","52/104","52/105","52/106","52/107","52/108","52/109","52/110","52/111","52/112","52/113","53/104","53/105","53/106","53/107","53/108","53/109","53/110","53/111","53/112","53/113","54/104","54/105","54/106","54/107","54/108","54/109","54/110","54/111","54/112","54/113","55/104","55/105","55/106","55/107","55/108","55/109","55/110","55/111","55/112","55/113","56/104","56/105","56/106","56/107","56/108","56/109","56/110","56/111","56/112","56/113"],"8":["100/210","100/211","100/212","100/213","100/214","100/215","100/216","100/217","100/218","100/219","100/220","100/221","100/222","100/223","100/224","100/225","101/210","101/211","101/212","101/213","101/214","101/215","101/216","101/217","101/218","101/219","101/220","101/221","101/222","101/223","101/224","101/225","102/210","102/211","102/212","102/213","102/214","102/215","102/216","102/217","102/218","102/219","102/220","102/221","102/222","102/223","102/224","102/225","103/210","103/211","103/212","103/213","103/214","103/215","103/216","103/217","103/218","103/219","103/220","103/221","103/222","103/223","103/224","103/225","104/210","104/211","104/212","104/213","104/214","104/215","104/216","104/217","104/218","104/219","104/220","104/221","104/222","104/223","104/224","104/225","105/210","105/211","105/212","105/213","105/214","105/215","105/216","105/217","105/218","105/219","105/220","105/221","105/222","105/223","105/224","105/225","106/210","106/211","106/212","106/213","106/214","106/215","106/216","106/217","106/218","106/219","106/220","106/221","106/222","106/223","106/224","106/225","107/210","107/211","107/212","107/213","107/214","107/215","107/216","107/217","107/218","107/219","107/220","107/221","107/222","107/223","107/224","107/225","108/210","108/211","108/212","108/213","108/214","108/215","108/216","108/217","108/218","108/219","108/220","108/221","108/222","108/223","108/224","108/225","109/210","109/211","109/212","109/213","109/214","109/215","109/216","109/217","109/218","109/219","109/220","109/221","109/222","109/223","109/224","109/225","110/210","110/211","110/212","110/213","110/214","110/215","110/216","110/217","110/218","110/219","110/220","110/221","110/222","110/223","110/224","110/225","111/210","111/211","111/212","111/213","111/214","111/215","111/216","111/217","111/218","111/219","111/220","111/221","111/222","111/223","111/224","111/225","112/210","112/211","112/212","112/213","112/214","112/215","112/216","112/217","112/218","112/219","112/220","112/221","112/222","112/223","112/224","112/225","95/210","95/211","95/212","95/213","95/214","95/215","95/216","95/217","95/218","95/219","95/220","95/221","95/222","95/223","95/224","95/225","96/210","96/211","96/212","96/213","96/214","96/215","96/216","96/217","96/218","96/219","96/220","96/221","96/222","96/223","96/224","96/225","97/210","97/211","97/212","97/213","97/214","97/215","97/216","97/217","97/218","97/219","97/220","97/221","97/222","97/223","97/224","97/225","98/210","98/211","98/212","98/213","98/214","98/215","98/216","98/217","98/218","98/219","98/220","98/221","98/222","98/223","98/224","98/225","99/210","99/211","99/212","99/213","99/214","99/215","99/216","99/217","99/218","99/219","99/220","99/221","99/222","99/223","99/224","99/225"]};
    const detailAvailable = Object.fromEntries(Object.entries(detailTiles).map(([z, list]) => [z, new Set(list)]));
    const DetailTileLayer = L.TileLayer.extend({
      createTile(coords, done) {
        const n = Math.pow(2, coords.z);
        const x = ((coords.x % n) + n) % n;
        const set = detailAvailable[coords.z];
        if (!set || !set.has(coords.y + "/" + x)) {
          const empty = document.createElement("div");
          empty.style.width = "256px";
          empty.style.height = "256px";
          setTimeout(() => done(null, empty), 0);
          return empty;
        }
        const img = document.createElement("img");
        img.alt = "";
        img.onload = () => done(null, img);
        img.onerror = () => done(new Error("底圖載入失敗"), img);
        img.src = "tiles-dark/" + coords.z + "/" + coords.y + "/" + x + ".webp?v=20261231";
        return img;
      }
    });
    new DetailTileLayer("", {
      minZoom: 3.5,
      maxZoom: 8,
      maxNativeZoom: 8,
      noWrap: false,
      keepBuffer: 4,
      zIndex: 2,
      fadeAnimation: false
    }).addTo(map);

    // Scientific 0.25° Grid Fishing Layer (NO fake dots/motes, preserves true 0.25° cell scale)
    const GridFishingLayer = L.Layer.extend({
      onAdd(m) {
        this._map = m;
        this._canvas = L.DomUtil.create("canvas", "fishing-grid-canvas");
        this._canvas.style.position = "absolute";
        this._canvas.style.top = "0";
        this._canvas.style.left = "0";
        this._canvas.style.pointerEvents = "none";
        this._canvas.style.zIndex = "210";
        m.getPanes().overlayPane.appendChild(this._canvas);
        this._cells = [];
        this._mode = "none"; // "month" | "overlap17" | "none"
        this._alpha = 0;
        m.on("move zoom resize viewreset", this._redraw, this);
        this._redraw();
      },
      setData(mode, cells, alpha) {
        this._mode = mode;
        this._cells = cells || [];
        this._alpha = alpha;
        this._redraw();
      },
      _colorForHours(h) {
        // Calibrated log-like ramp matching the numeric colorbar (>0, 30.4 P75, 132 P90, 500+)
        // Darker, less saturated ramp so the white high-overlap route stays readable on top
        if (h < 10)  return [107, 96, 85, 0.156];
        if (h < 30.4) return [118, 104, 90, 0.216];
        if (h < 80)  return [119, 97, 85, 0.276];
        if (h < 132.4) return [111, 85, 77, 0.324];
        if (h < 350) return [100, 72, 68, 0.36];
        return [86, 60, 59, 0.396];
      },
      _redraw() {
        const m = this._map;
        if (!m || !this._canvas) return;
        const size = m.getSize();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const topLeft = m.containerPointToLayerPoint([0, 0]);
        L.DomUtil.setPosition(this._canvas, topLeft);
        if (this._canvas.width !== Math.round(size.x * dpr) || this._canvas.height !== Math.round(size.y * dpr)) {
          this._canvas.width = Math.round(size.x * dpr);
          this._canvas.height = Math.round(size.y * dpr);
          this._canvas.style.width = size.x + "px";
          this._canvas.style.height = size.y + "px";
        }
        const ctx = this._canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, size.x, size.y);
        if (this._mode === "none" || this._alpha <= 0.01 || !this._cells.length) return;

        const g = fishing.grid_deg || 0.25;
        ctx.save();
        ctx.globalAlpha = this._alpha;

        if (this._mode === "month") {
          for (let i = 0; i < this._cells.length; i++) {
            const [lon, lat, h] = this._cells[i];
            if (h <= 0) continue;
            const pNW = m.latLngToContainerPoint([lat + g, lon]);
            const pSE = m.latLngToContainerPoint([lat, lon + g]);
            if (pSE.x < -20 || pNW.x > size.x + 20 || pSE.y < -20 || pNW.y > size.y + 20) continue;
            const w = Math.max(1.5, pSE.x - pNW.x);
            const ht = Math.max(1.5, pSE.y - pNW.y);
            const [r, gr, b, a] = this._colorForHours(h);
            ctx.fillStyle = `rgba(${r},${gr},${b},${a})`;
            ctx.fillRect(pNW.x, pNW.y, w, ht);
            if (w >= 6) {
              ctx.strokeStyle = h >= 30.4 ? "rgba(214, 190, 160, 0.14)" : "rgba(255, 255, 255, 0.05)";
              ctx.lineWidth = 0.6;
              ctx.strokeRect(pNW.x + 0.3, pNW.y + 0.3, w - 0.6, ht - 0.6);
            }
          }
        } else if (this._mode === "overlap17") {
          // Unexaggerated Ch 05 display: ONLY outline the 17 actual 0.25° overlap cells
          for (let i = 0; i < this._cells.length; i++) {
            const [lon, lat] = this._cells[i];
            const pNW = m.latLngToContainerPoint([lat + g, lon]);
            const pSE = m.latLngToContainerPoint([lat, lon + g]);
            const w = Math.max(3, pSE.x - pNW.x);
            const ht = Math.max(3, pSE.y - pNW.y);
            ctx.fillStyle = "rgba(173, 129, 118, 0.144)";
            ctx.fillRect(pNW.x, pNW.y, w, ht);
            ctx.strokeStyle = "rgba(194, 154, 144, 0.85)";
            ctx.lineWidth = 1.1;
            ctx.strokeRect(pNW.x, pNW.y, w, ht);
          }
        }
        ctx.restore();
      }
    });
    const gridLayer = new GridFishingLayer();
    gridLayer.addTo(map);

    // Collect the exact 17 unique high-exposure 0.25° cells for Ch 05
    const overlap17Set = new Map();
    alignedDays.forEach((d) => {
      const m = rec.dayMetrics.get(d[0]);
      if (m && m.high && m.cellKey) {
        const [lon, lat] = m.cellKey.split(",").map(Number);
        overlap17Set.set(m.cellKey, [lon, lat]);
      }
    });
    const overlap17Cells = [...overlap17Set.values()];

    // Cartographic Place Labels (major geographic features, zoom-gated)
    const placeDefs = [
      { name: "沖永良部島", lat: 27.25, lon: 128.63, cls: "geo-label geo-label-island", minZ: 5.0, maxZ: 9 },
      { name: "琉球群島", lat: 26.25, lon: 127.8, cls: "geo-label", minZ: 4.6, maxZ: 7.4 },
      { name: "東　海", lat: 30.1, lon: 124.8, cls: "geo-label geo-label-sea", minZ: 4.2, maxZ: 8.5 },
      { name: "九　州", lat: 32.55, lon: 130.9, cls: "geo-label", minZ: 4.2, maxZ: 8.5 },
      { name: "日本本州", lat: 36.1, lon: 138.2, cls: "geo-label", minZ: 2.0, maxZ: 6.2 },
      { name: "太平洋", lat: 27.5, lon: 145.5, cls: "geo-label geo-label-sea", minZ: 2.0, maxZ: 4.6 },
      { name: "北太平洋", lat: 36.5, lon: 168.0, cls: "geo-label geo-label-sea", minZ: 2.0, maxZ: 3.8 }
    ];
    const placeMarkers = placeDefs.map((pl) => {
      const mk = L.marker([pl.lat, pl.lon], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: "",
          html: `<div class="${pl.cls}">${pl.name}</div>`,
          iconSize: [0, 0]
        })
      }).addTo(map);
      return { pl, mk };
    });

    function updatePlacesAndScale() {
      const z = map.getZoom();
      const occupied = [];
      const blocked = document.querySelectorAll(".hud, .legend:not(.is-hidden) > :not(.is-hidden), .carto-tools:not(.is-hidden)");
      const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > -3 &&
                            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -3;
      for (const el of blocked) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height) occupied.push(r);
      }
      const step = document.body.dataset.step;
      const chapter = document.querySelector('.chapter[data-step="' + step + '"] .ch-inner');
      if (chapter) {
        const r = chapter.getBoundingClientRect();
        if (step === "3") {
          for (const el of chapter.children) occupied.push(el.getBoundingClientRect());
        } else if (r.width && r.height) occupied.push(r);
      }
      const turtle = document.getElementById("caretta-map-el");
      if (turtle && step !== "0") {
        const r = turtle.getBoundingClientRect();
        if (r.width && r.height) occupied.push(r);
      }
      // 島嶼名稱優先保留，其餘地名遇到重疊時換到附近位置。
      const ordered = [...placeMarkers].sort((a, b) => Number(b.pl.cls.includes("island")) - Number(a.pl.cls.includes("island")));
      for (const { pl, mk } of ordered) {
        const el = mk.getElement();
        if (!el) continue;
        const label = el.firstElementChild;
        if (!(z >= pl.minZ && z <= pl.maxZ)) { el.style.opacity = "0"; continue; }
        let shown = false;
        if (label) {
          label.style.translate = "0px 0px";
          const base = label.getBoundingClientRect();
          const width = base.width, height = base.height;
          const offsets = [[0, 0], [0, -height - 8], [0, height + 8], [width / 2 + 8, 0],
            [-width / 2 - 8, 0], [-width - 12, 0], [0, -2 * (height + 8)],
            [0, 2 * (height + 8)], [-width - 12, height + 8], [-width - 12, -height - 8],
            [width + 12, 0], [width + 12, height + 8]];
          for (const [dx, dy] of offsets) {
            const r = {left: base.left + dx, right: base.right + dx, top: base.top + dy, bottom: base.bottom + dy};
            if (r.left < 4 || r.right > window.innerWidth - 4 || r.top < 4 || r.bottom > window.innerHeight - 4) continue;
            if (occupied.some(o => hit(r, o))) continue;
            label.style.translate = dx + "px " + dy + "px";
            occupied.push(r);
            shown = true;
            break;
          }
        } else shown = true;
        el.style.opacity = shown ? "1" : "0";
      }
      // Dynamic metric scale bar
      const c = map.getCenter();
      const mPerPx = (156543.03392 * Math.cos((c.lat * Math.PI) / 180)) / Math.pow(2, z);
      const targetPx = 52;
      const rawKm = (mPerPx * targetPx) / 1000;
      const niceSteps = [20, 50, 100, 200, 500, 1000, 2000, 3000];
      let chosen = niceSteps[0];
      for (const s of niceSteps) {
        if (s >= rawKm * 0.72) { chosen = s; break; }
      }
      const px = Math.max(28, Math.min(82, Math.round((chosen * 1000) / mPerPx)));
      scaleLabel.textContent = chosen + " km";
      scaleRule.style.width = px + "px";
    }
    map.on("move zoom", updatePlacesAndScale);
    let placeFrame = 0;
    const queuePlaces = () => {
      if (placeFrame) return;
      placeFrame = requestAnimationFrame(() => { placeFrame = 0; updatePlacesAndScale(); });
    };
    window.addEventListener("scroll", queuePlaces, { passive: true });
    window.addEventListener("resize", queuePlaces);

    // Other 11 turtles layer (Ch 07, seamless across 180° dateline)
    const otherGroup = L.layerGroup().addTo(map);
    const otherPalette = ["#8ca9c4", "#7eb8c9", "#9b93c9", "#c9a67e", "#7ea89c", "#b88ea8", "#8cb5a8", "#a8a280", "#849ec9", "#c49482", "#88b0c4"];
    const otherPolylines = others.map((ind, idx) => {
      const ll = ind.days.map((d) => [d[1], d[2] < 0 ? d[2] + 360 : d[2]]);
      const pl = L.polyline(ll, {
        color: otherPalette[idx % otherPalette.length],
        weight: 1.45,
        opacity: 0,
        interactive: false
      }).addTo(otherGroup);
      return pl;
    });

    const projectorQuery = window.matchMedia("(min-width: 1000px) and (min-height: 650px)");

    // Oki-8 exact daily median route layers (NO over-smoothing)
    const routeBase = L.polyline([], { color: "#5fd3c9", weight: 2.3, opacity: 0.92, lineJoin: "round", lineCap: "round", interactive: false }).addTo(map);
    const routeGlow = L.polyline([], { color: "#5fd3c9", weight: 6.5, opacity: 0.16, lineJoin: "round", lineCap: "round", interactive: false }).addTo(map);
    const highGroup = L.layerGroup().addTo(map);

    if (projectorQuery.matches) {
      routeBase.setStyle({ color: "#8cebe2", weight: 3.4, opacity: 1 });
      routeGlow.setStyle({ color: "#03101b", weight: 6.5, opacity: .75 });
      routeBase.bringToFront();
    }
    // Start island point marker
    const startDot = L.circleMarker([days[0][1], days[0][2]], {
      radius: 4.5, color: "#5fd3c9", weight: 1.5, fillColor: "#06131f", fillOpacity: 1, interactive: false
    }).addTo(map);

    // Anatomical Caretta caretta map marker
    const turtleIcon = L.divIcon({
      className: "",
      html: `<div class="caretta-marker-wrap" id="caretta-map-el">${markerSvg}</div>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22]
    });
    const turtleMarker = L.marker([days[0][1], days[0][2]], { icon: turtleIcon, interactive: false, keyboard: false, zIndexOffset: 500 }).addTo(map);
    turtleMarker.setOpacity(0);

    // Compute exact bounds helper
    function boundsForIndices(i0, i1) {
      let minLat = 90, maxLat = -90, minLon = 999, maxLon = -999;
      for (let i = i0; i <= i1; i++) {
        const [, lat, lon] = days[i];
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
      }
      return { minLat, maxLat, minLon, maxLon };
    }

    function fitCam(b, padTop, padBot, padLR, maxZ) {
      if (window.innerWidth < 700 && padTop < 200) {
        const hud = document.querySelector(".hud");
        if (hud) padTop = Math.max(padTop, hud.getBoundingClientRect().bottom + 22);
      }
      const w = Math.max(220, window.innerWidth - padLR * 2);
      const h = window.innerWidth < 700
        ? Math.max(70, window.innerHeight - padTop - padBot)
        : Math.max(220, window.innerHeight - padTop - padBot);
      const cLat = (b.minLat + b.maxLat) / 2;
      const cLon = (b.minLon + b.maxLon) / 2;
      const dLon = Math.max(0.4, b.maxLon - b.minLon);
      const dLat = Math.max(0.4, b.maxLat - b.minLat);
      const zLon = Math.log2((w * 360) / (dLon * 256));
      const zLat = Math.log2((h * 180) / (dLat * 256 / Math.cos((cLat * Math.PI) / 180)));
      const zoom = Math.min(maxZ, Math.max(2.1, Math.min(zLon, zLat) - 0.12));
      // Offset latitude slightly down/up to center in available clear map window
      const shiftPx = (padTop - padBot) * 0.5;
      const degPerPx = (360 / (256 * Math.pow(2, zoom))) * Math.cos((cLat * Math.PI) / 180);
      return { lat: cLat + shiftPx * degPerPx, lng: cLon, zoom };
    }

    // Chapter definitions with exact dates, autonomous swim durations (5-7.5s), and restrained documentary FX
    const chapters = [
      {
        mood: "doc-open",
        fromIdx: 0, toIdx: 0, swimSec: 0.1, dwellSec: 5.5,
        fishMode: "none", fishMonth: null,
        fx: { caustics: 0.82, volumetric: 0.88, fresnel: 0.78, dof: 0.86, tint: [0.30, 0.76, 0.84] },
        cam: () => ({ lat: 27.45, lng: 128.63, zoom: 7.5 })
      },
      {
        mood: "doc-data",
        fromIdx: 0, toIdx: idxJul12, swimSec: 6.0, dwellSec: 9.5,
        fishMode: "none", fishMonth: null,
        fx: { caustics: 0.28, volumetric: 0.24, fresnel: 0.22, dof: 0.34, tint: [0.28, 0.78, 0.82] },
        cam: () => fitCam(boundsForIndices(0, idxJul12), 108, 250, 32, 6.8)
      },
      {
        mood: "doc-data",
        fromIdx: idxJul12, toIdx: idxJul19, swimSec: 5.0, dwellSec: 8.5,
        fishMode: "month", fishMonth: "2018-07",
        fx: { caustics: 0.08, volumetric: 0.06, fresnel: 0.08, dof: 0.22, tint: [0.68, 0.56, 0.36] },
        cam: () => {
          if (window.innerWidth < 700) {
            const panel = document.querySelector('.chapter[data-step="2"] .ch-inner');
            const leg = document.querySelector("#legend").getBoundingClientRect();
            return fitCam(boundsForIndices(idxJul12, idxJul19), Math.max(130, leg.bottom + 28), panel.offsetHeight + 50, 42, 7.3);
          }
          return fitCam(boundsForIndices(idxJul12, idxJul19), 130, 215, 42, 7.3);
        }
      },
      {
        mood: "doc-climax",
        fromIdx: idxSep12, toIdx: idxSep30, swimSec: 7.2, dwellSec: 10.7,
        fishMode: "month", fishMonth: "2018-09",
        fx: { caustics: 0.06, volumetric: 0.05, fresnel: 0.06, dof: 0.36, tint: [0.76, 0.34, 0.26] },
        cam: () => fitCam(boundsForIndices(idxSep12, idxSep30), 210, 108, 44, 7.5)
      },
      {
        mood: "doc-summary",
        fromIdx: idxSep30, toIdx: idxDec31, swimSec: 6.8, dwellSec: 10.3,
        fishMode: "overlap17", fishMonth: null,
        fx: { caustics: 0.06, volumetric: 0.05, fresnel: 0.06, dof: 0.18, tint: [0.32, 0.68, 0.78] },
        cam: () => {
        if (window.innerWidth < 700) {
          const panel = document.querySelector(".summary-inner");
          const legend = document.querySelector("#legend");
          const bottom = panel ? Math.max(365, panel.offsetHeight + 54) : 365;
          const hud = document.querySelector(".hud");
          let top = hud ? hud.getBoundingClientRect().bottom + 22 : 105;
          if (window.innerWidth < 700 && legend) {
            top = Math.max(top, Math.min(legend.getBoundingClientRect().bottom + 18, window.innerHeight - bottom - 90));
          }
          return fitCam(boundsForIndices(0, idxDec31), top, bottom, 30, 5.7);
        }
        return fitCam(boundsForIndices(0, idxDec31), 105, 365, 30, 5.7);
      }
      },
      {
        mood: "doc-quiet",
        fromIdx: idxDec31, toIdx: idxEnd, swimSec: 5.0, dwellSec: 18.0,
        fishMode: "none", fishMonth: null,
        fx: { caustics: 0.04, volumetric: 0.04, fresnel: 0.04, dof: 0.12, tint: [0.22, 0.54, 0.66] },
        cam: () => fitCam(boundsForIndices(0, idxEnd), 110, 200, 36, 5.6)
      },
      {
        mood: "doc-wide",
        fromIdx: idxEnd, toIdx: idxEnd, swimSec: 0.1, dwellSec: 7.0,
        fishMode: "none", fishMonth: null,
        fx: { caustics: 0.66, volumetric: 0.78, fresnel: 0.76, dof: 0.52, tint: [0.36, 0.78, 0.86] },
        cam: () => {
          if (window.innerWidth >= 700) return { lat: 29.5, lng: 156.5, zoom: 2.38 };
          const panel = document.querySelector(".ch-end .ch-inner");
          const end = boundsForIndices(0, idxEnd);
          let minLat = end.minLat, maxLat = end.maxLat, minLon = end.minLon, maxLon = end.maxLon;
          for (const ind of others) for (const d of ind.days) {
            const lon = d[2] < 0 ? d[2] + 360 : d[2];
            minLat = Math.min(minLat, d[1]); maxLat = Math.max(maxLat, d[1]);
            minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
          }
          const hud = document.querySelector(".hud").getBoundingClientRect();
          const top = hud.bottom + 38, bottom = panel.offsetHeight + 65;
          const cLat = (minLat + maxLat) / 2, cLon = (minLon + maxLon) / 2;
          const width = Math.max(120, window.innerWidth - 64);
          const height = Math.max(100, window.innerHeight - top - bottom);
          const zLon = Math.log2(width * 360 / (Math.max(1, maxLon - minLon) * 256));
          const zLat = Math.log2(height * 180 / (Math.max(1, maxLat - minLat) * 256 / Math.cos(cLat * Math.PI / 180)));
          const zoom = Math.max(2, Math.min(2.38, zLon, zLat));
          const degPerPx = (360 / (256 * Math.pow(2, zoom))) * Math.cos(cLat * Math.PI / 180);
          let lng = cLon;
          const lonPerPx = 360 / (256 * Math.pow(2, zoom));
          if (zLon < zoom) lng = minLon + (window.innerWidth / 2 - 30) * lonPerPx;
          return {lat: cLat + (top - bottom) * .5 * degPerPx, lng: lng, zoom};
        }
      }
    ];

    // Keep each projector chapter's route inside the area not covered by its text.
    chapters.forEach((ch, i) => {
      const original = ch.cam;
      ch.cam = () => {
        if (!projectorQuery.matches || i === 0) return original();
        const hudBottom = document.querySelector(".hud").getBoundingClientRect().bottom;
        const panel = document.querySelector('.chapter[data-step="' + i + '"] .ch-inner');
        if (i === 6) {
          const base = original();
          // Fill wide screens so the same world map does not repeat at the edges.
          const fillZoom = Math.log2(window.innerWidth / 256);
          if (fillZoom <= 2.38) return base;
          return { lat: 29.5, lng: 150, zoom: Math.max(base.zoom, fillZoom) };
        }
        if (i === 3) {
          const topBlock = panel.querySelector(".climax-top").getBoundingClientRect();
          const foot = panel.querySelector(".climax-foot").getBoundingClientRect();
          const top = hudBottom + 12 + Math.max(topBlock.height + 16, legend.offsetHeight) + 24;
          return fitCam(boundsForIndices(ch.fromIdx, ch.toIdx), hudBottom + topBlock.height + 64, foot.height + 100, 44, 7.5);
        }
        const ranges = {
          1: [0, idxJul12, 6.8],
          2: [idxJul12, idxJul19, 7.3],
          4: [0, idxDec31, 5.7],
          5: [0, idxEnd, 5.6]
        };
        const [a, b, maxZ] = ranges[i];
        let top = hudBottom + 24;
        // The legend is at the upper right; reserve its height so routes stay clear.
        if (!legend.classList.contains("is-hidden")) {
          top = Math.max(top, hudBottom + 12 + legend.offsetHeight + 22);
        }
        const bottom = panel.offsetHeight + 62;
        return fitCam(boundsForIndices(a, b), top, bottom, 44, maxZ);
      };
    });

    // Animation state (camera, autonomous turtle swim with screen speed cap, heading slerp)
    let curStep = 0;
    let camStart = chapters[0].cam();
    let camCur = { ...camStart };
    let camTarget = { ...camStart };
    let camT = 1.0;
    const CAM_DUR = 2.6; // smooth 2.6s camera transition

    let swimHead = 0.0;       // continuous day index [0..N-1]
    let swimFrom = 0.0;
    let swimTo = 0.0;
    let swimElapsed = 0.0;
    let swimDur = 0.1;
    let curHeading = 0.0;     // degrees clockwise from North
    let wakeAccum = 0.0;
    let virtualClockMs = 0.0;

    function cubicInOut(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }
    function lerpAngle(a, b, f) {
      let d = ((b - a + 540) % 360) - 180;
      return a + d * f;
    }
    function interpLatLng(idxFloat) {
      const i0 = Math.max(0, Math.min(N - 1, Math.floor(idxFloat)));
      const i1 = Math.min(N - 1, i0 + 1);
      const frac = idxFloat - i0;
      const p0 = days[Math.max(0, i0 - 1)], a = days[i0], b = days[i1], p3 = days[Math.min(N - 1, i0 + 2)];
      const t = frac, t2 = t * t, t3 = t2 * t;
      const curve = k => 0.5 * ((2 * a[k]) + (-p0[k] + b[k]) * t +
        (2 * p0[k] - 5 * a[k] + 4 * b[k] - p3[k]) * t2 +
        (-p0[k] + 3 * a[k] - 3 * b[k] + p3[k]) * t3);
      return {
        lat: curve(1),
        lon: curve(2),
        date: days[Math.round(idxFloat)][0]
      };
    }

    const smoothStorySegments = Array.from({length: Math.max(0, N - 1)}, (_, i) => {
      const points = [];
      for (let j = 0; j < 4; j++) {
        const p = interpLatLng(i + j / 4);
        points.push([p.lat, p.lon]);
      }
      return points;
    });
    let lastStoryRoute = null;
    let lastStoryHigh = null;

    turtleMarker.update = function () {
      if (this._icon && this._map) this._setPos(this._map.latLngToLayerPoint(this._latlng));
    };

    function bearingDeg(lat1, lon1, lat2, lon2) {
      const dLon = (lon2 - lon1) * Math.cos(((lat1 + lat2) * 0.5 * Math.PI) / 180);
      const dLat = lat2 - lat1;
      if (Math.hypot(dLon, dLat) < 1e-5) return curHeading;
      return (Math.atan2(dLon, dLat) * 180) / Math.PI;
    }

    function updateRouteDraw(headFloat, step) {
      const routeKey = headFloat + "|" + step;
      if (routeKey === lastStoryRoute) return;
      lastStoryRoute = routeKey;
      const maxI = Math.max(0, Math.min(N - 1, Math.floor(headFloat)));
      const pts = [];
      for (let i = 0; i < maxI; i++) {
        for (const point of smoothStorySegments[i]) pts.push(point);
      }
      if (headFloat > maxI && maxI < N - 1) {
        pts.push([days[maxI][1], days[maxI][2]]);
        for (let j = 1; j < 4; j++) {
          if (j / 4 < headFloat - maxI) pts.push(smoothStorySegments[maxI][j]);
        }
        const tip = interpLatLng(headFloat);
        pts.push([tip.lat, tip.lon]);
      } else {
        pts.push([days[maxI][1], days[maxI][2]]);
      }
      routeBase.setLatLngs(pts);
      routeGlow.setLatLngs(pts);

      // High-overlap route: white core with a dark casing, distinct from the muted heat cells
      const addHighSegment = (seg) => {
        L.polyline(seg, { color: "#02101a", weight: 6.4, opacity: 0.92, lineJoin: "round", lineCap: "round", interactive: false }).addTo(highGroup);
        L.polyline(seg, { color: "#f7fdff", weight: 3.0, opacity: 1, lineJoin: "round", lineCap: "round", interactive: false }).addTo(highGroup);
      };
      const highCurve = (from, to) => {
        const out = [];
        for (let j = from; j < to; j++) {
          for (const point of smoothStorySegments[j]) out.push(point);
        }
        out.push([days[to][1], days[to][2]]);
        return out;
      };
      // Draw high-overlap segments for >=P75 aligned days up to current head
      const highKey = maxI + "|" + (step >= 2);
      if (highKey === lastStoryHigh) return;
      lastStoryHigh = highKey;
      highGroup.clearLayers();
      if (step >= 2) {
        let start = -1, end = -1;
        for (let i = 0; i <= maxI; i++) {
          const m = rec.dayMetrics.get(days[i][0]);
          if (m && m.mode === "aligned" && m.high) {
            if (start < 0) start = i > 0 ? i - 1 : i;
            end = i;
          } else {
            if (start >= 0 && end > start) addHighSegment(highCurve(start, end));
            start = end = -1;
          }
        }
        if (start >= 0 && end > start) addHighSegment(highCurve(start, end));
      }
    }

    function enterChapter(step, instant = false) {
      curStep = Math.max(0, Math.min(chapters.length - 1, step));
      const ch = chapters[curStep];
      document.body.dataset.step = String(curStep);
      document.body.dataset.mood = ch.mood;
      hudStep.textContent = `0${curStep + 1} / 07`;
      hudStep.setAttribute("aria-label", `第 ${curStep + 1} 段，共 7 段`);

      // Hero photo vs Map turtle visibility
      const isHero = curStep === 0;
      heroStage.style.opacity = isHero ? "1" : "0";
      heroStage.setAttribute("aria-hidden", isHero ? "false" : "true");
      heroStage.style.pointerEvents = "none";
      turtleMarker.setOpacity(isHero ? 0 : 1);
      cartoTools.classList.toggle("is-hidden", isHero || curStep === 5);

      // Legend visibility & numeric colorbar title
      const showLegend = curStep >= 1 && curStep <= 4;
      legend.classList.toggle("is-hidden", !showLegend);
      legHigh.classList.toggle("is-hidden", curStep < 2);
      legCbar.classList.toggle("is-hidden", ch.fishMode !== "month");
      legCells.classList.toggle("is-hidden", ch.fishMode !== "overlap17");
      if (ch.fishMonth === "2018-07") cbarTitle.textContent = "7 月每格作業時數（小時/月）";
      if (ch.fishMonth === "2018-09") cbarTitle.textContent = "9 月每格作業時數（小時/月）";

      // Fishing grid data
      if (ch.fishMode === "month") {
        gridLayer.setData("month", fishing.months[ch.fishMonth] || [], 0.92);
      } else if (ch.fishMode === "overlap17") {
        gridLayer.setData("overlap17", overlap17Cells, 0.95);
      } else {
        gridLayer.setData("none", [], 0);
      }

      queuePlaces();
      setTimeout(updatePlacesAndScale, 700);

      // Other 11 turtles visibility
      const showOthers = curStep === 6;
      otherPolylines.forEach((pl) => pl.setStyle({ opacity: showOthers ? 0.68 : 0 }));

      // Start smooth camera transition (2.6s)
      camStart = { ...camCur };
      camTarget = ch.cam();
      camT = instant || reducedMotion ? 1.0 : 0.0;

      // Start autonomous segment swim (5-7.2s)
      swimFrom = ch.fromIdx;
      swimTo = ch.toIdx;
      swimDur = Math.max(0.1, ch.swimSec);
      if (instant || reducedMotion) {
        swimElapsed = swimDur;
        swimHead = swimTo;
      } else {
        swimElapsed = 0.0;
        swimHead = swimFrom;
      }

      // Ocean FX mood + gentle rack-focus transition
      if (window.OceanFX) {
        window.OceanFX.setMood(ch.fx);
        window.OceanFX.setFocus(0.5, isHero ? 0.34 : 0.44, !instant);
      }

      if (instant) {
        camCur = { ...camTarget };
        map.setView([camCur.lat, camCur.lng], camCur.zoom, { animate: false });
        updateVisuals(0.016);
      }
    }

    function updateVisuals(dt) {
      // 1) Camera interpolation
      if (camT < 1.0) {
        camT = Math.min(1.0, camT + dt / CAM_DUR);
        const e = cubicInOut(camT);
        camCur.lat = camStart.lat + (camTarget.lat - camStart.lat) * e;
        camCur.lng = camStart.lng + (camTarget.lng - camStart.lng) * e;
        camCur.zoom = camStart.zoom + (camTarget.zoom - camStart.zoom) * e;
        map.setView([camCur.lat, camCur.lng], camCur.zoom, { animate: false });
      }

      // 2) Autonomous turtle swim with screen-space speed cap (<= 85 px/s)
      if (swimElapsed < swimDur && swimTo !== swimFrom) {
        swimElapsed = Math.min(swimDur, swimElapsed + dt);
        const frac = cubicInOut(swimElapsed / swimDur);
        const desiredHead = swimFrom + (swimTo - swimFrom) * frac;

        // Enforce screen-space speed cap so turtle never rockets across viewport
        const curLL = interpLatLng(swimHead);
        const desLL = interpLatLng(desiredHead);
        const pCur = map.latLngToContainerPoint([curLL.lat, curLL.lon]);
        const pDes = map.latLngToContainerPoint([desLL.lat, desLL.lon]);
        const distPx = Math.hypot(pDes.x - pCur.x, pDes.y - pCur.y);
        const maxPx = 85 * dt;
        if (distPx > maxPx && distPx > 0.01) {
          const clampFrac = maxPx / distPx;
          swimHead = swimHead + (desiredHead - swimHead) * clampFrac;
        } else {
          swimHead = desiredHead;
        }
        // Ensure exact arrival at swimTo once segment duration finishes
        if (swimElapsed >= swimDur) swimHead = swimTo;
      } else {
        swimHead = swimTo;
      }

      // 3) Update turtle marker position, smooth heading, and wake
      const pos = interpLatLng(swimHead);
      const lookAhead = interpLatLng(Math.min(N - 1, swimHead + 0.6));
      const targetBearing = bearingDeg(pos.lat, pos.lon, lookAhead.lat, lookAhead.lon);
      curHeading = lerpAngle(curHeading, targetBearing, 1 - Math.exp(-4.0 * dt));

      turtleMarker.setLatLng([pos.lat, pos.lon]);
      const markerEl = document.getElementById("caretta-map-el");
      if (markerEl) {
        const rotation = "rotate(" + curHeading.toFixed(2) + "deg)";
        if (markerEl.style.transform !== rotation) markerEl.style.transform = rotation;
      }

      // Update route & crimson segments
      updateRouteDraw(swimHead, curStep);

      // Update HUD exact date & progress bar
      const displayDate = pos.date.replace(/-/g, ".");
      if (hudDate.textContent !== displayDate) { hudDate.textContent = displayDate; hudDate.setAttribute("aria-label", "故事日期 " + displayDate); }
      const pct = (swimHead / Math.max(1, N - 1)) * 100;
      const percent = pct.toFixed(2) + "%";
      if (hudFill.style.width !== percent) hudFill.style.width = percent;
      if (hudKnob.style.left !== percent) hudKnob.style.left = percent;

      // Update 19 streak ticks in Ch 04 synchronously with turtle position
      if (curStep === 3) {
        const lit = Math.max(0, Math.min(19, Math.round(swimHead - idxSep12 + 1)));
        for (let i = 0; i < tickEls.length; i++) {
          tickEls[i].classList.toggle("is-on", i < lit);
        }
      }

      // Update OceanFX focus & subtle trailing wake while moving
      if (window.OceanFX && curStep >= 1 && curStep <= 4) {
        const pt = map.latLngToContainerPoint([pos.lat, pos.lon]);
        const nx = pt.x / Math.max(1, window.innerWidth);
        const ny = pt.y / Math.max(1, window.innerHeight);
        window.OceanFX.setFocus(nx, ny, false);
        if (swimElapsed < swimDur) {
          wakeAccum += dt;
          if (wakeAccum >= 0.24) {
            wakeAccum = 0;
            window.OceanFX.addWake(nx, ny);
          }
        }
      }

      window.__storyState = {
        step: curStep,
        date: displayDate,
        head: Number(swimHead.toFixed(2)),
        zoom: Number(map.getZoom().toFixed(2)),
        oceanMode: window.__oceanMode || "unknown"
      };
    }

    // Scroll observer to detect active chapter cleanly
    const chapterEls = [...document.querySelectorAll(".chapter")];
    function detectScrollStep() {
      const mid = window.scrollY + window.innerHeight * 0.45;
      let best = 0;
      for (let i = 0; i < chapterEls.length; i++) {
        if (mid >= chapterEls[i].offsetTop) best = i;
      }
      if (best !== curStep) enterChapter(best, false);
    }
    let presenterTarget = null;
    let presenterUntil = 0;
    window.addEventListener("scroll", () => {
      if (recordMode) return;
      if (presenterTarget !== null && performance.now() < presenterUntil) {
        if (detectScrollStepForPresenter() !== presenterTarget) return;
        presenterTarget = null;
      }
      detectScrollStep();
    }, { passive: true });
    function detectScrollStepForPresenter() {
      const mid = window.scrollY + window.innerHeight * 0.45;
      let best = 0;
      for (let i = 0; i < chapterEls.length; i++) {
        if (mid >= chapterEls[i].offsetTop) best = i;
      }
      return best;
    }

    // Auto-Play Forum Presentation Mode
    let autoPlaying = false;
    let autoTimer = null;
    function setAutoPlay(on) {
      autoPlaying = on;
      btnAutoplay.setAttribute("aria-pressed", String(on));
      autoplayIco.textContent = on ? "⏸" : "▶";
      autoplayLabel.textContent = on ? "暫停" : "自動播放";
      if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
      if (!on) return;

      const advance = () => {
        if (!autoPlaying) return;
        const next = curStep < chapters.length - 1 ? curStep + 1 : 0;
        const el = chapterEls[next];
        const y = Math.round(el.offsetTop + Math.max(0, el.offsetHeight - window.innerHeight) * 0.55);
        presenterTarget = next;
        presenterUntil = performance.now() + 3000;
        window.scrollTo({ top: next === 0 ? 0 : y, behavior: reducedMotion ? "auto" : "smooth" });
        enterChapter(next, false);
        const dwellMs = Math.round(chapters[next].dwellSec * 1000);
        autoTimer = setTimeout(advance, dwellMs);
        autoDeadline = performance.now() + dwellMs;
      };
      autoAdvance = advance;
      const firstWaitMs = Math.round(chapters[curStep].dwellSec * 1000);
      autoTimer = setTimeout(advance, firstWaitMs);
      autoDeadline = performance.now() + firstWaitMs;
      if (typeof wakeCursor === "function") wakeCursor();
    }
    btnAutoplay.addEventListener("click", () => {
      if (presentationPaused) {
        presentationPaused = false;
        setAutoPlay(true);
        updatePresenterPause();
      } else setAutoPlay(!autoPlaying);
    });
    // Presenter keyboard controls
    let presentationPaused = false;
    let resumeAutoplay = false;
    let pauseRemaining = 0;
    let autoDeadline = 0;
    let autoAdvance = null;
    function updatePresenterPause() {
      if (window.OceanFX && window.OceanFX.pause) window.OceanFX.pause(presentationPaused);
    }
    function syncPauseLabel() {
      const show = autoPlaying;
      btnAutoplay.setAttribute("aria-pressed", String(show));
      autoplayIco.textContent = show ? "⏸" : "▶";
      autoplayLabel.textContent = show ? "暫停" : presentationPaused ? "繼續播放" : "自動播放";
    }
    function goToPresenterChapter(next) {
      next = Math.max(0, Math.min(chapters.length - 1, next));
      if (next === curStep) return;
      if (presentationPaused) {
        presentationPaused = false;
        if (resumeAutoplay) autoPlaying = true;
      }
      if (autoPlaying) resumeAutoplay = false;
      const el = chapterEls[next];
      const y = next === 0 ? 0 : Math.round(el.offsetTop + Math.max(0, el.offsetHeight - window.innerHeight) * 0.55);
      presenterTarget = next;
      presenterUntil = performance.now() + 3000;
      window.scrollTo({ top: y, behavior: "instant" });
      enterChapter(next, false);
      if (autoPlaying) setAutoPlay(true);
      syncPauseLabel();
      updatePresenterPause();
    }
    const editable = (t) => t && t.closest && t.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]');
    document.addEventListener("keydown", (e) => {
      if (!methodsModal.classList.contains("is-hidden")) return;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || editable(e.target)) return;
      const key = e.key;
      const next = key === "ArrowRight" || key === " " || key === "Spacebar" || key === "PageDown";
      const prev = key === "ArrowLeft" || key === "PageUp";
      const pause = key === "p" || key === "P" || (e.code === "KeyP" && !/^[a-z]$/i.test(key));
      if (!next && !prev && !pause) return;
      if (e.shiftKey && next) {
        e.preventDefault();
        if (!e.repeat) goToPresenterChapter(curStep - 1);
        return;
      }
      e.preventDefault();
      if (e.repeat) return;
      if (next) goToPresenterChapter(curStep + 1);
      else if (prev) goToPresenterChapter(curStep - 1);
      else if (pause) {
        if (presentationPaused) {
          presentationPaused = false;
          if (resumeAutoplay) {
            setAutoPlay(true);
            clearTimeout(autoTimer);
            const wait = Math.max(500, pauseRemaining);
            autoTimer = setTimeout(autoAdvance, wait);
            autoDeadline = performance.now() + wait;
          }
        } else {
          resumeAutoplay = autoPlaying;
          if (autoPlaying) setAutoPlay(false);
          presentationPaused = true;
          pauseRemaining = Math.max(0, autoDeadline - performance.now());
        }
        syncPauseLabel();
        updatePresenterPause();
      }
    });
    document.addEventListener("keyup", (e) => {
      if ((e.key === " " || e.key === "Spacebar") && methodsModal.classList.contains("is-hidden") &&
          !e.altKey && !e.ctrlKey && !e.metaKey && !editable(e.target)) e.preventDefault();
    });
    btnAutoplay.title = "自動播放／暫停（P）；空白鍵或 →：下一章；←：上一章";
    btnAutoplay.setAttribute("aria-keyshortcuts", "P Space ArrowRight ArrowLeft");

    // Hide the pointer during hands-free playback until the mouse moves again.
    let cursorTimer = null;
    function wakeCursor() {
      document.documentElement.classList.remove("presenter-hide-cursor");
      clearTimeout(cursorTimer);
      cursorTimer = setTimeout(() => {
        if (autoPlaying) document.documentElement.classList.add("presenter-hide-cursor");
      }, 3000);
    }
    window.addEventListener("pointermove", wakeCursor, { passive: true });
    window.addEventListener("pointerdown", wakeCursor, { passive: true });
    document.addEventListener("keydown", wakeCursor);

    window.addEventListener("wheel", () => { presenterTarget = null; if (autoPlaying) setAutoPlay(false); }, { passive: true });
    window.addEventListener("touchstart", () => { presenterTarget = null; if (autoPlaying) setAutoPlay(false); }, { passive: true });

    // Back-to-top button
    document.getElementById("btn-top").addEventListener("click", () => {
      presentationPaused = false;
      resumeAutoplay = false;
      presenterTarget = null;
      updatePresenterPause();
      setAutoPlay(false);
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
      enterChapter(0, false);
    });

    // Expandable Methods & Data Sources modal
    let methodsReturnFocus = null;
    function openMethods(show) {
      const wasOpen = !methodsModal.classList.contains("is-hidden");
      if (show && !wasOpen) methodsReturnFocus = document.activeElement;
      methodsModal.classList.toggle("is-hidden", !show);
      // 開啟時讓讀屏略過背景內容（aria-modal 的輔助）
      [document.querySelector("header.hud"), document.getElementById("legend"), document.getElementById("story")].forEach((el) => {
        if (!el) return;
        if (show) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
      });
      if (show && autoPlaying) setAutoPlay(false);
      if (show && !wasOpen) document.getElementById("btn-close-methods").focus({ preventScroll: true });
      if (!show && wasOpen && methodsReturnFocus && methodsReturnFocus.focus) methodsReturnFocus.focus({ preventScroll: true });
    }
    document.addEventListener("keydown", (e) => {
      if (methodsModal.classList.contains("is-hidden")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        openMethods(false);
      } else if (e.key === "Tab") {
        const items = [...methodsModal.querySelectorAll('a[href],button,summary,[tabindex="0"]')].filter(el => el.getClientRects().length);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || !methodsModal.contains(document.activeElement))) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !methodsModal.contains(document.activeElement))) {
          e.preventDefault(); first.focus();
        }
      }
    });
    document.getElementById("btn-open-methods").addEventListener("click", () => openMethods(true));
    document.getElementById("btn-open-methods-2").addEventListener("click", () => openMethods(true));
    document.getElementById("btn-close-methods").addEventListener("click", () => openMethods(false));
    methodsModal.addEventListener("click", (e) => { if (e.target === methodsModal) openMethods(false); });
    window.__openMethods = openMethods;

    // Deterministic recording hooks (?record=1)
    window.__setChapter = (step, instant = false) => enterChapter(step, instant);
    window.__advanceFrame = (dtMs) => {
      const dt = dtMs / 1000;
      virtualClockMs += dtMs;
      // Lock all CSS animations to deterministic virtualClockMs so video speed === real time!
      if (document.getAnimations) {
        for (const anim of document.getAnimations()) {
          if (anim.playState !== "paused") anim.pause();
          anim.currentTime = virtualClockMs;
        }
      }
      updateVisuals(dt);
      if (window.OceanFX) window.OceanFX.stepRender(dt);
    };

    // Main real-time rAF loop (disabled in ?record=1 where __advanceFrame drives it)
    let lastNow = performance.now();
    function tick(now) {
      if (recordMode) return;
      const dt = Math.min(0.1, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      updateVisuals(presentationPaused ? 0 : dt);
      requestAnimationFrame(tick);
    }

    const layoutVars = ["--pj-hud", "--pj-climax", "--pj-hero-height"];
    function syncProjectorLayout() {
      const root = document.documentElement;
      if (!projectorQuery.matches) {
        for (const v of layoutVars) root.style.removeProperty(v);
        return;
      }
      const hudBottom = document.querySelector(".hud").getBoundingClientRect().bottom;
      root.style.setProperty("--pj-hud", Math.ceil(hudBottom) + "px");
      const climax = document.querySelector(".climax-top").getBoundingClientRect();
      root.style.setProperty("--pj-climax", Math.ceil(hudBottom + 16 + climax.height) + "px");
      const heroEl = document.querySelector(".hero-inner");
      const hero = heroEl.getBoundingClientRect();
      const bottom = parseFloat(getComputedStyle(heroEl.closest(".chapter")).paddingBottom) || 24;
      const heroTop = window.innerHeight - bottom - hero.height;
      // Keep the opening photo above the opening text on the first screen.
      const h = Math.max(window.innerHeight * .45, Math.min(window.innerHeight * .74, heroTop + 4));
      root.style.setProperty("--pj-hero-height", Math.floor(h) + "px");
    }
    let lastW = window.innerWidth, lastH = window.innerHeight;
    window.addEventListener("resize", () => {
      syncProjectorLayout();
      const changed = lastW !== window.innerWidth || lastH !== window.innerHeight;
      lastW = window.innerWidth; lastH = window.innerHeight;
      if (!changed || !projectorQuery.matches) return;
      map.invalidateSize({ animate: false, pan: false });
      camCur = chapters[curStep].cam();
      camTarget = { ...camCur };
      camT = 1;
      map.setView([camCur.lat, camCur.lng], camCur.zoom, { animate: false });
      queuePlaces();
    });
    syncProjectorLayout();
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => { syncProjectorLayout(); queuePlaces(); });
      ro.observe(document.querySelector(".hud"));
      ro.observe(document.querySelector(".hero-inner"));
      ro.observe(document.querySelector(".climax-top"));
    }

    enterChapter(0, true);
    syncProjectorLayout();
    updatePlacesAndScale();
    if (!recordMode) requestAnimationFrame(tick);
    window.__storyReady = true;
    if (!recordMode && new URLSearchParams(window.location.search).get("autoplay") === "1") setAutoPlay(true);
  } catch (err) {
    window.__storyError = String(err && err.stack ? err.stack : err);
    console.error(err);
  }
})();
