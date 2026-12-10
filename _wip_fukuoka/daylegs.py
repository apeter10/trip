import sys, json, time
sys.path.insert(0, '.')
import geo
C = {
 'fuk':(33.584822,130.444295),'dazaifu_shrine':(33.521308,130.535256),'dazaifu_sando':(33.519539,130.533487),'dazaifu_eki':(33.51849,130.53116),
 'randor':(33.577095,130.409866),'ands':(33.581032,130.400894),'sunny':(33.574607,130.41001),
 'kinrinko':(33.26672,131.369039),'safari':(33.353998,131.411436),'amanek':(33.280094,131.502518),
 'umijigoku':(33.315888,131.469683),'mushi':(33.315457,131.476203),'chinoike':(33.327547,131.478449),'umitamago':(33.258969,131.53564),'takasaki':(33.258385,131.530798),
 'kyutetsu':(33.943267,130.961775),'mojikoi':(33.945595,130.963608),'inochi':(33.869276,130.808686),'pondy':(33.55283,130.399323),
 'futami':(33.639157,130.197557),'yadokari':(33.575863,130.399338),'tower':(33.593274,130.351486),'ezo':(33.595037,130.363773),'lotus':(33.589909,130.39473),
 'marine':(33.661407,130.36335),'lalaport':(33.564772,130.44032),'sonu':(33.593494,130.395874),
}
DAYS = {
 1:['fuk','dazaifu_shrine','randor'],
 '1b':['fuk','dazaifu_eki','randor'],
 2:['randor','kinrinko','safari','amanek'],
 3:['amanek','umijigoku','chinoike','umitamago','amanek'],
 4:['amanek','kyutetsu','inochi','pondy','randor'],
 5:['randor','futami','yadokari','tower','ezo','lotus','randor'],
 6:['randor','marine','lalaport','sonu','randor'],
 7:['randor','fuk'],
}
out = {}
for d, seq in DAYS.items():
    coords = ";".join(f"{C[k][1]},{C[k][0]}" for k in seq)
    js = geo.curl("https://router.project-osrm.org/route/v1/driving/" + coords, {"overview": "false", "steps": "true"})
    r = js["routes"][0]
    print(f"== Day {d}: total {r['duration']/60:.0f} min {r['distance']/1000:.1f} km")
    wps = js["waypoints"]
    for i, lg in enumerate(r["legs"]):
        names = []
        for s in lg["steps"]:
            n = s.get("name") or s.get("ref") or ""
            if n and (not names or names[-1] != n) and s["distance"] > 800: names.append(n + (f"[{s.get('ref')}]" if s.get('ref') and s.get('ref') != n else ""))
        last = [(round(s["distance"]), s.get("name") or "-") for s in lg["steps"][-4:]]
        print(f"  {seq[i]}→{seq[i+1]}: {lg['duration']/60:.1f} min {lg['distance']/1000:.1f} km | via {' > '.join(names[:9])}")
        print(f"      last steps: {last} | snap dest {wps[i+1]['distance']:.0f} m on '{wps[i+1].get('name')}'")
    out[str(d)] = [(seq[i], seq[i+1], round(lg['duration']/60,1), round(lg['distance']/1000,1)) for i, lg in enumerate(r['legs'])]
    time.sleep(1.2)
json.dump(out, open('daylegs.out.json','w'), ensure_ascii=False, indent=1)
