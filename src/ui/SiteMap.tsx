import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '../state/AppData';
import { statusText } from '../core/i18n';
import { TOWNS } from '../core/geo';
import basemap from '../core/data/basemap.json';
import { MAX_SCALE, clampView, groupPins, project, spread, toScreen, zoomAt, type Pt, type View2D } from './mapMath';
import type { Row } from './sites';

export interface SiteMapProps { list: Row[]; selected: string | null; onSelect(id: string | null): void }

/**
 * Offline map for Android and the web version. The coast and main roads ship inside
 * the app, so it needs no signal, no Google key, and tells no map company where
 * someone is looking. "Directions" opens the phone's real map app for the last mile.
 */
const START = { ...project(37.0, -121.93), scale: 0 };
const world = (line: number[][]) => line.map(([lon, lat]) => project(lat, lon));
const LAND = basemap.land.map(world);
const ROADS = basemap.roads.map(r => ({ ...r, pts: world(r.line) }));
const TOWN_PTS = TOWNS.map(x => ({ ...x, p: project(x.lat, x.lon) }));
const BAY = project(36.86, -121.99);
/** Shown first when zoomed out; the rest appear once there is room for their names. */
const MAIN_TOWNS = ['watsonville', 'santa-cruz', 'aptos', 'scotts-valley', 'boulder-creek', 'davenport'];

export function SiteMap({ list, selected, onSelect }: SiteMapProps) {
  const { colors: c, t, lang, origin } = useApp();
  const dark = c.bg !== '#ffffff';
  const sea = dark ? '#16252e' : '#d5e8f1', land = dark ? '#1c221e' : '#f6f5ee', road = dark ? '#3c4640' : '#ffffff', edge = dark ? '#2b332e' : '#d3d0c0';

  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View2D>({ cx: START.x, cy: START.y, scale: START.scale });
  const { w, h } = size;
  const live = useRef({ view, w, h }); live.current = { view, w, h };
  const move = (v: View2D) => { live.current.view = clampView(v, basemap.bounds); setView(live.current.view); };

  // Drag with one finger, pinch with two. Taps fall through to the pins.
  const last = useRef<{ mid: Pt; dist: number; n: number } | null>(null);
  const box = useRef<React.ComponentRef<typeof View>>(null), corner = useRef<Pt>({ x: 0, y: 0 });
  const touch = (e: GestureResponderEvent) => {
    const ts = e.nativeEvent.touches?.length ? e.nativeEvent.touches : [e.nativeEvent];
    const p = ts.slice(0, 2).map(q => ({ x: q.pageX - corner.current.x, y: q.pageY - corner.current.y }));
    const q = p[1] ?? p[0];
    return { mid: { x: (p[0].x + q.x) / 2, y: (p[0].y + q.y) / 2 }, dist: Math.hypot(p[0].x - q.x, p[0].y - q.y), n: p.length };
  };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (e, g) => (e.nativeEvent.touches?.length ?? 1) > 1 || Math.hypot(g.dx, g.dy) > 5,
    onPanResponderGrant: e => { last.current = touch(e); },
    onPanResponderMove: e => {
      const now = touch(e), was = last.current; last.current = now;
      if (!was || was.n !== now.n) return; // a finger was added or lifted: start again from here
      const { view: v, w, h } = live.current;
      const moved = { ...v, cx: v.cx - (now.mid.x - was.mid.x) / v.scale, cy: v.cy - (now.mid.y - was.mid.y) / v.scale };
      move(now.n > 1 && was.dist > 0 ? zoomAt(moved, now.dist / was.dist, now.mid, w, h) : moved);
    },
    onPanResponderTerminationRequest: () => false,
  })).current;

  const path = (pts: Pt[], close = false) => 'M' + pts.map(p => { const s = toScreen(p, view, w, h); return `${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join('L') + (close ? 'Z' : '');
  const shapes = useMemo(() => ({
    land: LAND.map(p => path(p, true)).join(''),
    minor: ROADS.filter(r => !r.major).map(r => path(r.pts)).join(''),
    major: ROADS.filter(r => r.major).map(r => path(r.pts)).join(''),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [view, w, h]);

  const inside = (p: Pt, m = 30) => p.x > -m && p.y > -m && p.x < w + m && p.y < h + m;
  const pins = useMemo(() => list.map(item => ({ ...toScreen(project(item.site.lat, item.site.lon), view, w, h), item })).filter(p => inside(p)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
    [list, view, w, h]);
  const maxed = view.scale >= MAX_SCALE * 0.99;
  const groups = groupPins(pins, 30);
  const singles = groups.flatMap(g => (g.items.length === 1 || maxed ? spread(g, 26) : []));
  const merged = maxed ? [] : groups.filter(g => g.items.length > 1);
  const label = { position: 'absolute' as const, width: 120, textAlign: 'center' as const, fontSize: 12, pointerEvents: 'none' as const };
  const me = origin?.kind === 'device' ? toScreen(project(origin.lat, origin.lon), view, w, h) : null;
  const zoom = (f: number) => move(zoomAt(live.current.view, f, { x: w / 2, y: h / 2 }, w, h));

  return (
    <View ref={box} accessibilityLabel={t('map.label')} {...pan.panHandlers}
      style={[{ flex: 1, backgroundColor: sea, overflow: 'hidden' }, Platform.OS === 'web' && ({ touchAction: 'none', userSelect: 'none' } as object)]}
      onLayout={e => {
        const { width, height } = e.nativeEvent.layout;
        box.current?.measureInWindow((x, y) => { corner.current = { x, y }; });
        setSize({ w: width, h: height });
        if (!live.current.view.scale) move({ ...live.current.view, scale: width / (0.5 * Math.cos(0.6458)) }); // half a degree wide: the whole county
      }}>
      {w > 0 && view.scale > 0 && <>
        <View style={{ position: 'absolute', pointerEvents: 'none' }}>
          <Svg width={w} height={h}>
            <Path d={shapes.land} fill={land} stroke={edge} strokeWidth={1} />
            <Path d={shapes.minor} fill="none" stroke={edge} strokeWidth={1.2} />
            <Path d={shapes.major} fill="none" stroke={edge} strokeWidth={5} strokeLinejoin="round" />
            <Path d={shapes.major} fill="none" stroke={road} strokeWidth={3} strokeLinejoin="round" />
          </Svg>
        </View>
        {(() => { const s = toScreen(BAY, view, w, h); return inside(s) && <Text style={[label, { left: s.x - 60, top: s.y - 8, color: dark ? '#7fa6b8' : '#4f7f95', fontStyle: 'italic' }]}>{t('map.bay')}</Text>; })()}
        {TOWN_PTS.filter(x => view.scale > 1600 || MAIN_TOWNS.includes(x.id)).map(x => {
          const s = toScreen(x.p, view, w, h);
          return inside(s) && <Text key={x.id} style={[label, { left: s.x - 60, top: s.y + 12, color: c.ink, fontWeight: '600' }]}>{x.name}</Text>;
        })}
        {me && inside(me) && <View style={{ position: 'absolute', left: me.x - 8, top: me.y - 8, width: 16, height: 16, borderRadius: 8, backgroundColor: '#2469a5', borderWidth: 3, borderColor: '#fff', pointerEvents: 'none' }} />}
        {merged.map(g => {
          const open = g.items.some(r => r.status.state === 'open');
          return (
            <Pressable key={g.items[0].site.id} accessibilityRole="button" accessibilityLabel={t('map.group', { n: g.items.length })}
              onPress={() => move(zoomAt(live.current.view, 2.5, g, w, h))} hitSlop={6}
              style={{ position: 'absolute', left: g.x - 17, top: g.y - 17, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: open ? c.green : c.mute, borderWidth: 2, borderColor: c.bg }}>
              <Text style={{ color: open ? c.onGreen : c.bg, fontWeight: '800', fontSize: 13 }}>{g.items.length}</Text>
            </Pressable>
          );
        })}
        {singles.map(p => {
          const on = p.item.site.id === selected, open = p.item.status.state === 'open', d = on ? 28 : 20;
          return (
            <Pressable key={p.item.site.id} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={10}
              accessibilityLabel={t('a11y.pin', { name: p.item.site.name, status: statusText(lang, p.item.status) })}
              onPress={() => onSelect(on ? null : p.item.site.id)}
              style={{ position: 'absolute', left: p.x - d / 2, top: p.y - d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: open ? c.green : c.closedPin, borderWidth: on ? 4 : 2, borderColor: on ? c.ink : c.bg }} />
          );
        })}
        <View style={{ position: 'absolute', right: 12, top: 12, gap: 8 }}>
          {([['+', 'map.zoomIn', 2], ['−', 'map.zoomOut', 0.5]] as const).map(([sign, key, f]) => (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={t(key)} onPress={() => zoom(f)}
              style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg, borderWidth: 1, borderColor: c.line }}>
              <Text style={{ fontSize: 24, fontWeight: '600', color: c.ink }}>{sign}</Text>
            </Pressable>
          ))}
        </View>
      </>}
    </View>
  );
}
