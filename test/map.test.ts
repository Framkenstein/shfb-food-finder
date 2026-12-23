import { describe, it, expect } from 'vitest';
import { MAX_SCALE, MIN_SCALE, clampView, groupPins, project, spread, toScreen, zoomAt } from '../src/ui/mapMath';
import basemap from '../src/core/data/basemap.json';
import bundled from '../src/core/data/bundled.json';

const v = { cx: project(37, -122).x, cy: project(37, -122).y, scale: 1000 };

describe('offline map', () => {
  it('puts north up and east right', () => {
    const mid = toScreen(project(37, -122), v, 400, 600);
    expect(mid).toEqual({ x: 200, y: 300 });
    const ne = toScreen(project(37.1, -121.9), v, 400, 600);
    expect(ne.x).toBeGreaterThan(200); expect(ne.y).toBeLessThan(300);
  });
  it('zooms around the finger, not the middle', () => {
    const at = { x: 50, y: 80 }, p = project(37.05, -122.1);
    const before = toScreen(p, v, 400, 600);
    const z = zoomAt(v, 2, at, 400, 600), after = toScreen(p, z, 400, 600);
    expect(after.x - at.x).toBeCloseTo(2 * (before.x - at.x)); expect(after.y - at.y).toBeCloseTo(2 * (before.y - at.y));
  });
  it('stays inside the drawn area and zoom limits', () => {
    const far = clampView({ cx: 0, cy: 0, scale: 1 }, basemap.bounds);
    expect(far.scale).toBe(MIN_SCALE); expect(far.cx).toBeCloseTo(project(0, basemap.bounds[2]).x);
    expect(zoomAt(v, 1e6, { x: 0, y: 0 }, 1, 1).scale).toBe(MAX_SCALE);
  });
  it('groups close pins without losing any, and spreads same-address sites', () => {
    const pins = [{ x: 0, y: 0, item: 'a' }, { x: 5, y: 0, item: 'b' }, { x: 100, y: 0, item: 'c' }];
    const g = groupPins(pins, 30);
    expect(g.map(x => x.items)).toEqual([['a', 'b'], ['c']]);
    const s = spread(g[0], 26);
    expect(Math.hypot(s[0].x - s[1].x, s[0].y - s[1].y)).toBeGreaterThan(30);
  });
  it('the built-in site list is real, in the county and on the map', () => {
    expect(bundled.sites.length).toBeGreaterThan(20);
    expect(bundled.sites.some(s => s.name === 'Watsonville Community Pantry')).toBe(false); // from the old sample data
    const [w, s, e, n] = basemap.bounds;
    for (const x of bundled.sites) { expect(x.lon > w && x.lon < e && x.lat > s && x.lat < n).toBe(true); }
  });
});
