/* 暴露計算（純函式）：門檻、命中、暴露比例、連續高暴露航段。
   瀏覽器由 app.js 使用；Node 單元測試直接 require 這個檔案。 */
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

function buildExposureModel(tracks, fishing) {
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

  return {
    monthP75,
    monthP90,
    refP75,
    refP90,
    combinedCellCount: combinedGrid.size,
    monthCellMonthCount: monthVals.length,
    byId,
  };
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

// 暴露比例＝高密度定位日 ÷ 分母定位日（同月：2017–2018 同月對齊定位日；跨年參考：該個體全部定位日）
function exposureRatio(highDays, denomDays) {
  return denomDays > 0 ? highDays / denomDays : null;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    normLon, isInFishingBbox, binKey, quantile,
    buildExposureModel, splitExposureRuns, summarizeExposureRuns, exposureRatio,
  };
}
