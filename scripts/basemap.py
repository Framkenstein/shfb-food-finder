"""Builds src/core/data/basemap.json, the offline map background (coast and main roads).

Only needed again if the map area changes. Source: Natural Earth 1:10m, public domain
(ne_10m_land, ne_10m_roads_north_america from https://www.naturalearthdata.com/).
  pip install pyshp shapely
  python3 -I scripts/basemap.py <dir with physical/ and cultural/> src/core/data/basemap.json
"""
import json, sys
import shapefile
from shapely.geometry import LineString, box, shape
from shapely.ops import linemerge, unary_union

src, out = sys.argv[1:3]
W, S, E, N = AREA = (-122.5, 36.55, -121.3, 37.4)  # Santa Cruz County plus a margin
area = box(*AREA)

def near(b):
    return b[0] < E and b[2] > W and b[1] < N and b[3] > S

def coords(line):
    return [[round(x, 4), round(y, 4)] for x, y in line.coords]

land = []
for s in shapefile.Reader(f'{src}/physical/ne_10m_land').iterShapes():
    if near(s.bbox):
        g = shape(s.__geo_interface__).buffer(0).intersection(area)
        land += [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and not p.is_empty]

roads = {}
with shapefile.Reader(f'{src}/cultural/ne_10m_roads_north_america') as r:
    for sr in r.iterShapeRecords(bbox=AREA):
        rec = sr.record.as_dict()
        g = shape(sr.shape.__geo_interface__).intersection(area)
        if not g.is_empty:
            major = rec['type'] in ('Freeway', 'Primary')
            roads.setdefault((rec['number'] or '', major), []).append(g)

lines = []
for (number, major), gs in sorted(roads.items()):
    u = unary_union(gs)
    m = linemerge(u) if u.geom_type == 'MultiLineString' else u
    for l in getattr(m, 'geoms', [m]):
        if isinstance(l, LineString):
            lines.append({'number': number, 'major': major, 'line': coords(l.simplify(0.0002))})

json.dump({'source': 'Natural Earth 1:10m, public domain', 'bounds': AREA,
           'land': [coords(p.exterior) for p in land], 'roads': lines}, open(out, 'w'), separators=(',', ':'))
print(len(land), 'land shapes,', len(lines), 'road lines:', sorted({n for n, _ in roads}))
