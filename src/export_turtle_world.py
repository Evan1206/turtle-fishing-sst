"""匯出「尋找你的海龜朋友」改版網站用的資料。

輸入：
- Movebank 公開事件 CSV（study 1417866900，CC0）：
  https://datarepository.movebank.org/server/api/core/bitstreams/7045a29d-6034-43ff-8ec8-7ce46c736691/content
- 既有的 outputs/web/weeks/*.json（2017–2018 每週 0.25° 漁船作業網格）

輸出：
- outputs/web/tracks.json：12 隻蠵龜 2015–2019 的逐日路線
- outputs/web/fishing_agg.json：既有週網格彙總成「年」與「年-月」的漁船作業小時

用法：python -m src.export_turtle_world --movebank /path/to/events.csv
"""

from __future__ import annotations

import argparse
import csv
import json
import math
from collections import defaultdict
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "outputs" / "web"


def haversine_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1 = map(math.radians, a)
    lat2, lon2 = map(math.radians, b)
    d = (
        math.sin((lat2 - lat1) / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    )
    return 2 * 6371.0 * math.asin(math.sqrt(d))


def build_tracks(csv_path: Path) -> dict:
    rows = list(csv.DictReader(csv_path.open(encoding="utf-8")))
    stats = {"raw_rows": len(rows)}

    kept = []
    dropped = defaultdict(int)
    seen = set()
    for r in rows:
        if not r["location-long"] or not r["location-lat"]:
            dropped["missing_coordinates"] += 1
            continue
        if r["visible"] != "true" or r["manually-marked-outlier"] == "true":
            dropped["marked_outlier"] += 1
            continue
        if r["argos:lc"] == "Z":
            dropped["argos_class_z"] += 1
            continue
        key = (r["individual-local-identifier"], r["timestamp"], r["location-long"], r["location-lat"])
        if key in seen:
            dropped["duplicate"] += 1
            continue
        seen.add(key)
        kept.append(r)

    by_ind: dict[str, list] = defaultdict(list)
    for r in kept:
        by_ind[r["individual-local-identifier"]].append(r)

    # 移除「跳出去又跳回來」的孤立錯誤定位：與前後兩點都相距 > 500 km，
    # 但前後兩點彼此相距 < 300 km。
    cleaned: dict[str, list] = {}
    for ind, pts in by_ind.items():
        pts.sort(key=lambda r: r["timestamp"])
        bad = set()
        for i in range(1, len(pts) - 1):
            p = (float(pts[i - 1]["location-lat"]), float(pts[i - 1]["location-long"]))
            a = (float(pts[i]["location-lat"]), float(pts[i]["location-long"]))
            b = (float(pts[i + 1]["location-lat"]), float(pts[i + 1]["location-long"]))
            if haversine_km(p, a) > 500 and haversine_km(a, b) > 500 and haversine_km(p, b) < 300:
                bad.add(i)
        dropped["isolated_spike"] += len(bad)
        cleaned[ind] = [r for i, r in enumerate(pts) if i not in bad]

    individuals = []
    for ind in sorted(cleaned):
        pts = cleaned[ind]
        # 逐日取中位數位置，讓路線比較平滑，也縮小檔案。
        by_day: dict[str, list] = defaultdict(list)
        for r in pts:
            by_day[r["timestamp"][:10]].append((float(r["location-lat"]), float(r["location-long"])))
        days = []
        prev_lon = None
        for day in sorted(by_day):
            vals = by_day[day]
            lats = sorted(v[0] for v in vals)
            # 經度先展開成連續值，避免跨越 180° 經線時中位數算錯。
            lons = []
            for _, lon in vals:
                if prev_lon is not None:
                    while lon - prev_lon > 180:
                        lon -= 360
                    while lon - prev_lon < -180:
                        lon += 360
                lons.append(lon)
            lons.sort()
            mid = len(vals) // 2
            lat = lats[mid] if len(vals) % 2 else (lats[mid - 1] + lats[mid]) / 2
            lon = lons[mid] if len(vals) % 2 else (lons[mid - 1] + lons[mid]) / 2
            prev_lon = lon
            days.append([day, round(lat, 3), round(lon, 3), len(vals)])
        individuals.append(
            {
                "id": ind,
                "name": ind.split("_")[0],
                "release_area": "沖永良部島" if ind.startswith("Oki") else "一宮（千葉）",
                "n_points": len(pts),
                "start": pts[0]["timestamp"][:10],
                "end": pts[-1]["timestamp"][:10],
                "days": days,
            }
        )

    stats["dropped"] = dict(dropped)
    stats["kept_points"] = sum(i["n_points"] for i in individuals)
    stats["daily_positions"] = sum(len(i["days"]) for i in individuals)
    all_days = [d[0] for i in individuals for d in i["days"]]
    return {
        "source": "Movebank study 1417866900, Post-nesting migrations of loggerhead sea turtles nesting in Japan (CC0)",
        "species": "Caretta caretta",
        "date_start": min(all_days),
        "date_end": max(all_days),
        "processing": [
            "移除沒有座標的紀錄",
            "移除 Movebank 標記為 outlier 或 visible=false 的紀錄",
            "移除 Argos 定位等級 Z（無效定位）",
            "移除完全重複的紀錄",
            "移除孤立錯誤定位（與前後點皆 >500 km、前後點彼此 <300 km）",
            "同一隻海龜同一天的定位取中位數，成為一個逐日位置",
            "跨越 180° 經線的路線，經度展開成連續值（例如 -175° 記為 185°）",
        ],
        "stats": stats,
        "individuals": individuals,
    }


def build_fishing() -> dict:
    manifest = json.loads((WEB / "weeks.json").read_text())
    year_acc: dict[str, dict] = defaultdict(lambda: defaultdict(float))
    month_acc: dict[str, dict] = defaultdict(lambda: defaultdict(float))
    weeks_by_period: dict[str, list] = defaultdict(list)
    for w in manifest["weeks"]:
        start = w["time_bin"]
        # 以該週的週四所在年月歸屬（ISO 週慣例）。
        d = datetime.fromisoformat(start)
        thursday = d.fromordinal(d.toordinal() + 3)
        year = str(thursday.year)
        month = f"{thursday.year}-{thursday.month:02d}"
        # 頭尾兩個不完整的跨年週併入 2017–2018：
        # 2016-12-26 那週併入 2017-01；2018-12-31 那週（漁船作業 0 小時）併入 2018-12。
        if start == "2016-12-26":
            year, month = "2017", "2017-01"
        elif start == "2018-12-31":
            year, month = "2018", "2018-12"
        rows = json.loads((WEB / w["path"]).read_text())
        weeks_by_period[year].append(start)
        weeks_by_period[month].append(start)
        for r in rows:
            if r["fishing_hours"] > 0:
                cell = (r["lon_bin"], r["lat_bin"])
                year_acc[year][cell] += r["fishing_hours"]
                month_acc[month][cell] += r["fishing_hours"]

    def pack(acc):
        return {
            k: [[lon, lat, round(h, 1)] for (lon, lat), h in sorted(v.items())]
            for k, v in sorted(acc.items())
        }

    years = pack(year_acc)
    months = pack(month_acc)
    return {
        "source": "Global Fishing Watch，經本專案 outputs/web/weeks/*.json 彙總",
        "grid_deg": manifest["grid_deg"],
        "unit": "該期間累計漁船作業小時／格",
        "coverage_note": "漁船作業資料只有 2017–2018（週起始日 2016-12-26 至 2018-12-31）。2015、2016、2019 沒有漁船資料。",
        "years_available": sorted(years),
        "week_count_by_period": {k: len(v) for k, v in sorted(weeks_by_period.items())},
        "max_year_hours": max(c[2] for v in years.values() for c in v),
        "max_month_hours": max(c[2] for v in months.values() for c in v),
        "years": years,
        "months": months,
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--movebank", required=True, type=Path)
    args = ap.parse_args()
    tracks = build_tracks(args.movebank)
    (WEB / "tracks.json").write_text(json.dumps(tracks, ensure_ascii=False, separators=(",", ":")))
    fishing = build_fishing()
    (WEB / "fishing_agg.json").write_text(json.dumps(fishing, ensure_ascii=False, separators=(",", ":")))
    print(json.dumps(tracks["stats"], ensure_ascii=False))
    print("fishing years:", fishing["years_available"], "months:", len(fishing["months"]))
    for i in tracks["individuals"]:
        print(i["id"], i["n_points"], len(i["days"]), i["start"], i["end"])


if __name__ == "__main__":
    main()
