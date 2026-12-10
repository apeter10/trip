#!/usr/bin/env python3
"""把各段組合成 fukuoka.html。地圖程式（p6_maps.js）直接取自 tokyo.html，僅改預設中心點。"""
import re, sys, pathlib
B = pathlib.Path(__file__).parent
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else B / "fukuoka.html")
theme = pathlib.Path(sys.argv[2]).read_text(encoding="utf-8") if len(sys.argv) > 2 else None
head = (B / "p1_head.html").read_text(encoding="utf-8")
body = (B / "p2_body.html").read_text(encoding="utf-8")
data = (B / "p3_data.js").read_text(encoding="utf-8")
utils = (B / "p4_utils.js").read_text(encoding="utf-8")
render = (B / "p5_render.js").read_text(encoding="utf-8")
maps = (B / "p6_maps.js").read_text(encoding="utf-8")
tail = (B / "p7_tail.html").read_text(encoding="utf-8")

m = re.search(r"<title>.*?</title>", head)
title = re.search(r"<!--TITLE:(.*?)-->", body).group(1).strip()
head = head.replace(m.group(0), "<title>" + title + "</title>")
body = re.sub(r"<!--TITLE:.*?-->\n?", "", body)
assert head.rstrip().endswith("</head>"), "head part must end with </head>"
if theme is not None:
    scoped = re.sub(r"\.T\b", "html", theme).rstrip("\n")
    scoped = "\n".join(("  " + ln) if ln.strip() else ln for ln in scoped.split("\n"))
    assert head.count("</style>") == 1
    head = head.replace("</style>", "\n  /* ============================================================\n     風格樣式（接在原樣式之後覆寫）\n     ============================================================ */\n" + scoped + "\n</style>")

old_center = "center:{lat:36.0,lng:139.8},zoom:8,"
assert maps.count(old_center) == 1
maps = maps.replace(old_center, "center:{lat:33.55,lng:130.9},zoom:8,")
old_c = "<!-- Google Maps JavaScript API（沿用 index.html 的金鑰） -->"
assert tail.count(old_c) == 1
tail = tail.replace(old_c, "<!-- Google Maps JavaScript API（沿用 tokyo.html 的金鑰；三個頁面共用每日配額） -->")

html = head.rstrip("\n") + "\n" + body.rstrip("\n") + "\n\n<script>\n" + data.rstrip("\n") + "\n\n" + utils.rstrip("\n") + "\n\n" + render.rstrip("\n") + "\n\n" + maps.rstrip("\n") + "\n\n" + tail
out.write_text(html, encoding="utf-8")
print("wrote", out, len(html.encode("utf-8")), "bytes", html.count("\n"), "lines")
