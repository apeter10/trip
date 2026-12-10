#!/usr/bin/env python3
"""座標查證工具：GSI 地址查詢 + Nominatim 地名查詢 + OSRM 最近道路。
用法:
  python3 geo.py addr "福岡県太宰府市宰府4-7-1"
  python3 geo.py poi "太宰府天満宮" [--box W,S,E,N]
  python3 geo.py near LAT LNG
  python3 geo.py route "lat,lng;lat,lng;..."
  python3 geo.py batch places.json   # [{id,name,addr,poi?}] -> 逐筆查
"""
import json, subprocess, sys, time, urllib.parse, math

UA = "trip-itinerary-check/1.0 (personal itinerary coordinate verification)"

def curl(url, params=None, timeout=30):
    cmd = ["curl", "-s", "-m", str(timeout), "-A", UA, "--get", url]
    for k, v in (params or {}).items():
        cmd += ["--data-urlencode", f"{k}={v}"]
    for attempt in range(3):
        r = subprocess.run(cmd, capture_output=True, text=True)
        out = r.stdout.strip()
        if out:
            try:
                return json.loads(out)
            except Exception:
                pass
        time.sleep(1.5 * (attempt + 1))
    return None

def gsi(addr, n=3):
    js = curl("https://msearch.gsi.go.jp/address-search/AddressSearch", {"q": addr}) or []
    res = []
    for f in js[:n]:
        lng, lat = f["geometry"]["coordinates"]
        res.append({"lat": round(lat, 6), "lng": round(lng, 6), "title": f["properties"].get("title", "")})
    return res

def nominatim(q, box=None, n=3):
    p = {"q": q, "format": "jsonv2", "limit": str(n), "accept-language": "ja", "countrycodes": "jp", "addressdetails": "0"}
    if box:
        p["viewbox"] = box
        p["bounded"] = "1"
    js = curl("https://nominatim.openstreetmap.org/search", p) or []
    time.sleep(1.1)
    return [{"lat": round(float(x["lat"]), 6), "lng": round(float(x["lon"]), 6), "name": x.get("name", ""),
             "cat": x.get("category", "") + "/" + x.get("type", ""), "disp": x.get("display_name", "")[:90]} for x in js]

def nearest(lat, lng):
    js = curl(f"https://router.project-osrm.org/nearest/v1/driving/{lng},{lat}", {"number": "1"})
    if not js or js.get("code") != "Ok":
        return None
    w = js["waypoints"][0]
    return {"snap_m": round(w["distance"], 1), "road": w.get("name", ""), "lat": round(w["location"][1], 6), "lng": round(w["location"][0], 6)}

def route(points):
    """points: [(lat,lng),...] -> legs [{min,km}]"""
    coords = ";".join(f"{lng},{lat}" for lat, lng in points)
    js = curl(f"https://router.project-osrm.org/route/v1/driving/{coords}", {"overview": "false", "steps": "false"})
    if not js or js.get("code") != "Ok":
        return None
    return [{"min": round(l["duration"] / 60, 1), "km": round(l["distance"] / 1000, 1)} for l in js["routes"][0]["legs"]]

def hav(a, b):
    R = 6371000
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp, dl = p2 - p1, math.radians(b[1] - a[1])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))

def main():
    a = sys.argv[1:]
    if not a:
        print(__doc__); return
    if a[0] == "addr":
        for r in gsi(a[1], 5): print(r)
    elif a[0] == "poi":
        box = a[3] if len(a) > 3 and a[2] == "--box" else None
        for r in nominatim(a[1], box, 5): print(r)
    elif a[0] == "near":
        print(nearest(float(a[1]), float(a[2])))
    elif a[0] == "route":
        pts = [tuple(map(float, p.split(","))) for p in a[1].split(";")]
        legs = route(pts)
        print(legs)
        if legs: print("total", round(sum(l["min"] for l in legs), 1), "min", round(sum(l["km"] for l in legs), 1), "km")
    elif a[0] == "batch":
        items = json.load(open(a[1]))
        out = []
        for it in items:
            rec = {"id": it["id"], "name": it.get("name", "")}
            if it.get("addr"):
                rec["gsi"] = gsi(it["addr"], 2)
                time.sleep(0.3)
            if it.get("poi"):
                rec["osm"] = nominatim(it["poi"], it.get("box"), 3)
            out.append(rec)
            print(json.dumps(rec, ensure_ascii=False))
        json.dump(out, open(a[1].replace(".json", ".out.json"), "w"), ensure_ascii=False, indent=1)

if __name__ == "__main__":
    main()
