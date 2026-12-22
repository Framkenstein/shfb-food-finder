/** Projection and pin grouping for the offline map. Pure functions, no React. */
export interface Pt { x: number; y: number }
export interface View2D { cx: number; cy: number; scale: number } // centre in world units, pixels per world unit

export const MIN_SCALE = 450, MAX_SCALE = 40_000;
const K = Math.cos((37 * Math.PI) / 180);

/** World units: degrees, with longitude squeezed so shapes look right at 37° N. y grows downward. */
export const project = (lat: number, lon: number): Pt => ({ x: lon * K, y: -lat });

export const toScreen = (p: Pt, v: View2D, w: number, h: number): Pt =>
  ({ x: (p.x - v.cx) * v.scale + w / 2, y: (p.y - v.cy) * v.scale + h / 2 });

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Keep the view inside the drawn area and within the zoom limits. */
export function clampView(v: View2D, bounds: readonly number[]): View2D {
  const a = project(bounds[3], bounds[0]), b = project(bounds[1], bounds[2]);
  return { cx: clamp(v.cx, a.x, b.x), cy: clamp(v.cy, a.y, b.y), scale: clamp(v.scale, MIN_SCALE, MAX_SCALE) };
}

/** Zoom while keeping the screen point `at` fixed. */
export function zoomAt(v: View2D, factor: number, at: Pt, w: number, h: number): View2D {
  const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE);
  const dx = at.x - w / 2, dy = at.y - h / 2;
  return { cx: v.cx + dx / v.scale - dx / scale, cy: v.cy + dy / v.scale - dy / scale, scale };
}

export interface Group<T> { x: number; y: number; items: T[] }

/** Merge pins closer than `gap` pixels, so every one stays easy to tap. */
export function groupPins<T>(pins: Array<Pt & { item: T }>, gap: number): Group<T>[] {
  const out: Group<T>[] = [];
  for (const p of pins) {
    const g = out.find(q => Math.hypot(q.x - p.x, q.y - p.y) < gap);
    if (!g) { out.push({ x: p.x, y: p.y, items: [p.item] }); continue; }
    const n = g.items.length;
    g.x = (g.x * n + p.x) / (n + 1); g.y = (g.y * n + p.y) / (n + 1);
    g.items.push(p.item);
  }
  return out;
}

/** At full zoom, sites at the same address are spread in a ring instead of staying merged. */
export function spread<T>(g: Group<T>, radius: number): Array<Pt & { item: T }> {
  if (g.items.length === 1) return [{ x: g.x, y: g.y, item: g.items[0] }];
  const r = Math.max(radius, (g.items.length * radius) / 4);
  return g.items.map((item, i) => {
    const a = (2 * Math.PI * i) / g.items.length;
    return { x: g.x + r * Math.cos(a), y: g.y + r * Math.sin(a), item };
  });
}
