import re, urllib.request, pathlib

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36"
OUT = pathlib.Path("src/fonts")
OUT.mkdir(parents=True, exist_ok=True)

WANT = [
    ("Zilla Slab", 600, "zilla-slab", 600),
    ("Zilla Slab", 700, "zilla-slab", 700),
    ("IBM Plex Sans", 400, "plex-sans", 400),
    ("IBM Plex Sans", 500, "plex-sans", 500),
    ("IBM Plex Sans", 600, "plex-sans", 600),
]

faces = []
for family, weight, slug, w in WANT:
    url = f"https://fonts.googleapis.com/css2?family={family.replace(' ', '+')}:wght@{w}&display=swap"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    css = urllib.request.urlopen(req, timeout=30).read().decode()
    blocks = re.findall(r"@font-face\s*\{(.*?)\}", css, re.S)
    for b in blocks:
        ur = re.search(r"unicode-range:\s*([^;]+);", b)
        src = re.search(r"url\((https://[^)]+\.woff2)\)", b)
        if not ur or not src:
            continue
        rng = ur.group(1)
        if "U+0100-02BA" in rng:
            sub = "latinext"
        elif "U+0000-00FF" in rng:
            sub = "latin"
        else:
            continue
        name = f"{slug}-{w}-{sub}.woff2"
        dest = OUT / name
        if not dest.exists():
            r = urllib.request.Request(src.group(1), headers={"User-Agent": UA})
            dest.write_bytes(urllib.request.urlopen(r, timeout=30).read())
        faces.append((family, w, name, rng))
        print(name, dest.stat().st_size)

# build css
lines = []
for family, w, name, rng in faces:
    lines.append(
        "@font-face{font-family:'%s';font-style:normal;font-weight:%d;font-display:swap;"
        "src:url('./%s') format('woff2');unicode-range:%s;}" % (family, w, name, rng.strip())
    )
pathlib.Path("src/fonts.css").write_text("\n".join(lines) + "\n", encoding="utf-8")
print("faces:", len(faces))
