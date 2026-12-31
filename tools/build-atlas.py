"""Rebuild the static place pages and dotted globe from index.html (Python 3.10+).

Run after changing the .place-marker elements, .atlas-flights, shared navigation
or a gallery photo's data-place-id. No build step is needed to serve the site.
"""
import argparse
from collections import defaultdict
from html import escape
from html.parser import HTMLParser
import json
import math
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
HOME = (ROOT / "index.html").read_text(encoding="utf-8")


class Atlas(HTMLParser):
    def __init__(self):
        super().__init__()
        self.places = {}
        self.land = ""
        self.feed(HOME)

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if tag == "path" and data.get("id") == "globe-land":
            self.land = data["d"]
        if tag == "a" and "data-city" in data:
            slug = data["data-city"]
            if not re.fullmatch("[a-z-]+", slug) or slug in self.places:
                raise ValueError(f"Invalid or duplicate place: {slug}")
            self.places[slug] = data


def globe_rows(land):
    """Intersect the Equal Earth outlines with evenly spaced parallels.

    Each row contains the even/odd pairs of starting and ending point indices.
    This way the interactive globe needs no second map download or tile server.
    """
    rings = re.findall(r"M([0-9.,L]+)Z", land)
    if not rings or "".join("M" + ring + "Z" for ring in rings) != land:
        raise ValueError("Expected closed M/L/Z paths for the Natural Earth land")
    edges = []
    for ring in rings:
        pts = [tuple(map(float, point.split(","))) for point in ring.split("L")]
        edges.extend(zip(pts, pts[1:] + pts[:1]))
    rows = []
    for row in range(144):
        phi = math.pi * ((row + 0.5) / 144 - 0.5)
        m = math.sqrt(3) / 2
        t = math.asin(m * math.sin(phi))
        a, b, c, d = 1.340264, -0.081106, 0.000893, 0.003796
        y = 348 - 216 * t * (a + b*t**2 + c*t**6 + d*t**8)
        half = math.pi * 216 * math.cos(t) / (m*(a+3*b*t**2+7*c*t**6+9*d*t**8))
        count = round(288 * math.cos(phi))
        indices = []
        for (x1,y1), (x2,y2) in edges:
            if (y1 > y) != (y2 > y):
                x = x1 + (x2-x1)*(y-y1)/(y2-y1)
                indices.append(round(((x-620)/half + 1)*count/2))
        cuts = sorted(indices)
        if len(cuts) % 2:
            raise ValueError(f"Open coastline in row {row}")
        rows.append([count] + [v for i,v in enumerate(cuts) if v != cuts[i ^ 1]])
    return rows


def icon(name, extra=""):
    return (f'<svg class="icon{extra}" aria-hidden="true">'
            f'<use href="../../assets/icons.svg#{name}"/></svg>')


def label(en, cn):
    return f'<span data-zh="{escape(cn)}">{escape(en)}</span>'


def name(place):
    return label(place["data-place"], place["data-place-zh"])


def coordinate(place):
    lat, lon = float(place["data-lat"]), float(place["data-lon"])
    return f"{abs(lat):.2f}° {'N' if lat>=0 else 'S'} / {abs(lon):.2f}° {'E' if lon>=0 else 'W'}"


def vector(place):
    lat, lon = (math.radians(float(place[k])) for k in ["data-lat", "data-lon"])
    return math.cos(lat)*math.cos(lon), math.cos(lat)*math.sin(lon), math.sin(lat)


def from_root(fragment):
    return fragment.replace('href="assets/', 'href="../../assets/').replace('src="photos/', 'src="../../photos/').replace('href="photos/', 'href="../../photos/')


def shared_section(tag):
    fragment = re.search(rf'<{tag} class="site-{tag}">.*?</{tag}>', HOME, re.S)
    if not fragment:
        fragment = re.search(rf'<{tag} class="site-{tag} wide">.*?</{tag}>', HOME, re.S)
    result = from_root(fragment.group()).replace(' aria-current="page"', '')
    return re.sub(r'href="(#home|#about|#photography|#world|academic/)"', r'href="../../\1"', result)


def build_page(slug, places, flights, photos):
    place = places[slug]
    title, chinese = escape(place["data-place"]), escape(place["data-place-zh"])
    region = label(place["data-region"], place["data-region-zh"])
    out = [f["to"] for f in flights if f["from"] == slug]
    arrivals = [f["from"] for f in flights if f["to"] == slug]
    context = {
        "chengdu": ("My hometown", "我的故乡"),
        "seattle": ("University of Washington · 2020 – 2024", "华盛顿大学 · 2020 – 2024"),
        "new-york": ("Columbia University · 2024 – 2026", "哥伦比亚大学 · 2024 – 2026"),
    }
    note = f'<p class="place-note">{label(*context[slug])}</p>' if slug in context else ""
    album = ""
    viewer_css = '\n  <link rel="stylesheet" href="../../assets/viewer.css">' if photos else ''
    if photos:
        album = ('<section class="place-gallery" aria-labelledby="gallery-title">\n'
                 '      <h2 id="gallery-title" data-zh="影像">Photographs</h2>\n      '
                 + "\n      ".join(photos) + "\n    </section>")

    def connections(ids, en, cn, kind):
        if not ids:
            return ""
        items = []
        for key in sorted(ids):
            stop = places[key]
            items.append(f'''        <a class="place-stop" href="../{key}/" data-kind="{kind}"
           data-lat="{stop['data-lat']}" data-lon="{stop['data-lon']}">{name(stop)}{icon('external')}</a>''')
        return f'''      <div>
        <h3>{label(en,cn)}</h3>
{chr(10).join(items)}
      </div>'''

    if out or arrivals:
        heading = label("Flight connections", "航线")
        links = "\n".join(filter(bool, (
            connections(out, "Departures", "从这里出发", "out"),
            connections(arrivals, "Arrivals", "飞抵这里", "in")
        )))
    else:
        # Geographic proximity is not evidence of a flight.
        heading = label("Nearby on my map", "地图上的附近地点")
        nearest = sorted((k for k in places if k != slug),
                         key=lambda k: math.dist(vector(places[k]),vector(place)))[:3]
        links = connections(nearest,"Other places I’ve visited","我到过的其他地方","near")
    return f'''<!doctype html>
<!-- Generated by tools/build-atlas.py from index.html. -->
<html lang="en" data-zh-title="{chinese} · 张子涛的旅行足迹">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#060f1b">
  <meta name="description" content="{title} in Zitao Zhang’s personal travel atlas.">
  <title>{title} — Zitao Zhang</title>
  <link rel="icon" href="../../assets/north-star.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../../assets/site.css">
  <link rel="stylesheet" href="../../assets/place.css">{viewer_css}
  <script src="../../assets/site.js" defer></script>
  <script src="../../assets/land.js" defer></script>
  <script src="../../assets/globe.js" defer></script>
  {('<script src="../../assets/gallery.js" defer></script>' if photos else '')}
</head>
<body id="top" class="place-page">
  <a class="skip-link" href="#main" data-zh="跳至正文">Skip to content</a>
  {shared_section('header')}
  <main id="main" class="place-archive wrap" data-zh-heading="{chinese}">
    <section class="place-opening" aria-label="{title}" data-zh-label="{chinese}">
      <div class="place-copy">
        <p class="kicker"><span>{icon("pin")}</span>{region}</p>
        <h1>{title}</h1>
        <p class="place-coordinate">{coordinate(place)}</p>
        {note}
        <a class="text-link" href="../../#world">{icon("arrow"," left")}{label("Back to the atlas","返回地图")}</a>
      </div>
      <div class="orbit" aria-hidden="true">
        <canvas class="earth" data-lon="{place["data-lon"]}" data-lat="{place["data-lat"]}"></canvas>
      </div>
    </section>
    {album}
    <section class="connections" aria-labelledby="routes-title">
      <h2 id="routes-title">{heading}</h2>
{links}
    </section>
    <a class="text-link" href="../../#photography">{label("All photographs","全部摄影作品")}{icon("arrow")}</a>
  </main>
  {shared_section("footer")}
</body>
</html>
'''


def save(path, content, check):
    clean = "\n".join(s.rstrip() for s in content.splitlines()) + "\n"
    if not path.exists() or path.read_text(encoding="utf-8") != clean:
        if check:
            raise SystemExit(f"Outdated file {path.relative_to(ROOT)}. Run python3 tools/build-atlas.py")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(clean, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check generated files without writing them")
    args = parser.parse_args()
    source = Atlas()
    rows = globe_rows(source.land)
    places = source.places
    flights = json.loads(re.search(r'<script type="application/json" class="atlas-flights">(.*?)</script>', HOME, re.S)[1])
    albums = defaultdict(list)
    for figure in re.findall(r'<figure class="travel-photo".*?</figure>', HOME, re.S):
        key = re.search(r'data-place-id="([^"]+)"',figure)
        if key:
            if key[1] not in places:
                raise ValueError(f"Unknown album: {key[1]}")
            albums[key[1]].append(from_root(figure))
    if not places or not flights:
        raise ValueError("Missing places or flights")
    for slug, place in places.items():
        if place['href'] != f'places/{slug}/':
            raise ValueError(f"Unexpected link for {slug}")
        if not (-90 <= float(place['data-lat']) <= 90 and -180 <= float(place['data-lon']) <= 180):
            raise ValueError(f"Invalid coordinates for {slug}")
    seen = set()
    for flight in flights:
        start, end = flight["from"], flight["to"]
        if start not in places or end not in places or start == end or not flight['d']:
            raise ValueError(f"Invalid route {start} to {end}")
        if (start, end) in seen:
            raise ValueError(f"Duplicate route {start} to {end}")
        seen.add((start, end))
    pages = {slug:build_page(slug, places, flights, albums[slug]) for slug in places}
    save(ROOT / "assets/land.js", "// Natural Earth 1:110m. Generated by tools/build-atlas.py.\n"
         + "const landRows = [\n  " + ",\n  ".join(json.dumps(r, separators=(',',':')) for r in rows) + "\n];", args.check)
    for key, page in pages.items():
        save(ROOT / "places" / key / "index.html", page, args.check)
    print(f"{len(pages)} place pages, {len(flights)} routes, {sum(map(len,albums.values()))} located photographs")
