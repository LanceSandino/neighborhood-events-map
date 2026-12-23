// Unit tests for the DOM-free browser libraries (filters, time, route order, store).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matches, DEFAULT_FILTERS, isLowSensory, activeFilterCount, normalizeFilters, choiceCounts } from '../../public/assets/js/lib/filters.js';
import { statusOf, time12, nowInZone } from '../../public/assets/js/lib/time.js';
import { planStops, orderGroup, haversine, applyOrder, moveStop, suggestNearby } from '../../public/assets/js/lib/route.js';
import { createStore } from '../../public/assets/js/lib/store.js';
import { maskRings, panLimit, WORLD } from '../../public/assets/js/lib/map-focus.js';
import { moveMap } from '../../public/assets/js/lib/map-move.js';
import { zoneStyle, symbolOf, pinHtml, cardHtml, selectedHtml } from '../../public/assets/js/lib/render.js';
import { houseNumberOf } from '../../public/assets/js/lib/address.js';
import { labelPoint, resolveOverlaps } from '../../public/assets/js/lib/zone-labels.js';
import { outsideRect, nativeClosedBy, lightDismiss } from '../../public/assets/js/lib/light-dismiss.js';

const home = (o) => ({ id: 1, address: '1 Pumpkin Ln', zone: 'oak', lat: 40.03, lon: -74.99, start: '17:00', end: '21:00', candy: true, nonfood: false,
  adult_drinks: false, low_noise: true, jump_scares: false, flashing_lights: false, loud_audio: false, scare_level: 'gentle', stroller_friendly: false, note: '', status: 'active', ...o });
const ctx = { today: '2026-10-31', eventDate: '2026-10-31', nowMinutes: 18 * 60, saved: [2], zoneLabels: { oak: 'Oak' } };

test('filters are conjunctive across categories', () => {
  const f = { ...DEFAULT_FILTERS, candy: true, lowSensory: true };
  assert.equal(matches(home(), f, ctx), true);
  assert.equal(matches(home({ flashing_lights: true }), f, ctx), false);
  assert.equal(matches(home({ candy: false, nonfood: true }), f, ctx), false);
  assert.equal(matches(home(), { ...DEFAULT_FILTERS, zone: 'elm' }, ctx), false);
  assert.equal(matches(home(), { ...DEFAULT_FILTERS, saved: true }, ctx), false);
  assert.equal(matches(home({ id: 2 }), { ...DEFAULT_FILTERS, saved: true }, ctx), true);
  assert.equal(matches(home({ scare_level: 'intense' }), { ...DEFAULT_FILTERS, noScares: true }, ctx), false);
  assert.equal(matches(home({ jump_scares: true }), { ...DEFAULT_FILTERS, noScares: true }, ctx), false, 'jump scares and intense setups are one "big scares" filter');
  assert.equal(matches(home({ scare_level: 'mild' }), { ...DEFAULT_FILTERS, noScares: true }, ctx), true);
  assert.equal(isLowSensory(home({ loud_audio: true })), false);
  assert.equal(activeFilterCount({ ...DEFAULT_FILTERS, candy: true, zone: 'x', q: ' ' }), 2);
});

test('search matches address, note, zone label and offering words', () => {
  assert.equal(matches(home({ note: 'Allergy friendly' }), { ...DEFAULT_FILTERS, q: 'allergy oak' }, ctx), true);
  assert.equal(matches(home(), { ...DEFAULT_FILTERS, q: 'pumpkin candy' }, ctx), true);
  assert.equal(matches(home(), { ...DEFAULT_FILTERS, q: 'haunted' }, ctx), false);
});

test('time filters: open now uses event-day clock; visit-at uses the hours', () => {
  assert.equal(matches(home(), { ...DEFAULT_FILTERS, time: 'now' }, ctx), true);
  assert.equal(matches(home({ start: '19:00' }), { ...DEFAULT_FILTERS, time: 'now' }, ctx), false);
  assert.equal(matches(home(), { ...DEFAULT_FILTERS, time: 'now' }, { ...ctx, today: '2026-10-30' }), false, 'not event day');
  assert.equal(matches(home({ status: 'paused' }), { ...DEFAULT_FILTERS, time: 'now' }, ctx), false);
  assert.equal(matches(home(), { ...DEFAULT_FILTERS, time: '21:00' }, ctx), false, 'end is exclusive');
  assert.equal(matches(home(), { ...DEFAULT_FILTERS, time: '20:00' }, ctx), true);
});

test('status labels', () => {
  assert.deepEqual(statusOf(home(), ctx), { key: 'open', label: 'Handing out' });
  assert.equal(statusOf(home({ start: '18:30' }), ctx).label, 'Starts 6:30 PM');
  assert.equal(statusOf(home({ end: '18:00' }), ctx).key, 'done');
  assert.equal(statusOf(home({ status: 'out_of_candy' }), ctx).label, 'Out of candy');
  assert.equal(statusOf(home(), { ...ctx, today: '2026-10-20' }).label, '5 PM–9 PM');
  assert.equal(time12('00:30'), '12:30 AM');
  const n = nowInZone('America/New_York', new Date('2026-10-31T22:15:00Z'));
  assert.deepEqual(n, { date: '2026-10-31', minutes: 18 * 60 + 15 });
});

test('stop planner never mixes separate groups and keeps every stop', () => {
  const stops = [
    { id: 1, zone: 'oak', lat: 40.040, lon: -75.000 }, { id: 2, zone: 'elm', lat: 40.041, lon: -74.992 },
    { id: 3, zone: 'lake', lat: 40.030, lon: -74.995 }, { id: 4, zone: 'ridge-c', lat: 40.027, lon: -74.982 },
    { id: 5, zone: 'ridge-a', lat: 40.030, lon: -74.988 }, { id: 6, zone: 'oak', lat: 40.036, lon: -75.001 },
  ];
  const groups = [['oak', 'elm', 'ash'], ['lake'], ['ridge-a', 'ridge-b', 'ridge-c']];
  const plan = planStops(stops, { groups, zonesEnabled: true });
  assert.equal(plan.length, 3);
  for (const g of plan) {
    const gi = groups.findIndex((gr) => gr.includes(g.stops[0].zone));
    assert.ok(g.stops.every((s) => groups[gi].includes(s.zone)), 'no cross-group stop');
  }
  assert.deepEqual(plan.flatMap((g) => g.stops.map((s) => s.id)).sort(), [1, 2, 3, 4, 5, 6]);
  const withStart = planStops(stops, { groups, zonesEnabled: true, start: stops[3] });
  assert.equal(withStart[0].stops[0].id, 4, 'start group first, start stop first');
  // Unlisted zones form their own excursion; no zones => single group.
  assert.equal(planStops([{ id: 9, zone: 'other', lat: 0, lon: 0 }], { groups, zonesEnabled: true })[0].key, 'zone-other');
  assert.equal(planStops(stops, { zonesEnabled: false }).length, 1);
});

test('2-opt produces a path no longer than nearest-neighbour on a zig-zag', () => {
  const pts = [[0, 0], [0, 2], [0, 1], [0, 3], [0, 0.5]].map(([lat, lon], i) => ({ id: i, lat: 40 + lat / 1000, lon: -75 + lon / 1000 }));
  const route = orderGroup(pts);
  const len = route.slice(1).reduce((s, p, i) => s + haversine(route[i], p), 0);
  assert.ok(len <= haversine(pts[0], pts[3]) + 1e-6, `monotone path expected, got ${route.map((r) => r.id)}`);
  const truncated = planStops(Array.from({ length: 25 }, (_, i) => ({ id: i, lat: 28 + i / 1e4, lon: -81 })), { maxPerGroup: 20 });
  assert.equal(truncated[0].stops.length, 20);
  assert.equal(truncated[0].truncated, true);
});

test('store is namespaced by community and year and survives storage failures', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = createStore('maple-hollow-demo', '2026', storage);
  s.toggleSaved(5); s.toggleSaved(7); s.toggleSaved(5);
  assert.deepEqual(createStore('maple-hollow-demo', '2026', storage).get().saved, [7]);
  assert.deepEqual(createStore('maple-hollow-demo', '2027', storage).get().saved, []);
  const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
  const b = createStore('x', '2026', broken);
  b.toggleSaved(1);
  assert.deepEqual(b.get().saved, [1]);
});

test('saved routes keep their own stops, filters, start and order; edits follow the active route', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = createStore('maple-hollow-demo', '2026', storage);
  s.toggleSaved(1); s.toggleSaved(2); s.set({ filters: { candy: true }, start: '2', order: [2, 1] });
  const little = s.saveRoute('  Little kids  ');
  assert.equal(s.get().activeRoute, little);
  assert.deepEqual(s.get().routes.map((r) => r.name), ['Little kids']);
  // A second route starts from a copy and changes on its own.
  const big = s.saveRoute('Big kids');
  s.toggleSaved(3); s.set({ filters: { noScares: false, adult: true } });
  s.switchRoute(little);
  assert.deepEqual([s.get().saved, s.get().filters, s.get().start, s.get().order], [[1, 2], { candy: true }, '2', [2, 1]]);
  s.switchRoute(big);
  assert.deepEqual([s.get().saved, s.get().filters], [[1, 2, 3], { noScares: false, adult: true }]);
  // The unsaved draft comes back as it was; saved routes survive a reload.
  s.switchRoute(null);
  assert.deepEqual(s.get().saved, [1, 2]);
  s.toggleSaved(9);
  const again = createStore('maple-hollow-demo', '2026', storage);
  assert.deepEqual(again.get().routes.map((r) => r.name), ['Little kids', 'Big kids']);
  assert.equal(again.get().activeRoute, null);
  assert.deepEqual(again.get().saved, [1, 2, 9]);
  // Deleting the active route returns to the draft; names are trimmed, capped and never empty.
  again.switchRoute(big);
  again.deleteRoute(big);
  assert.equal(again.get().activeRoute, null);
  assert.deepEqual(again.get().saved, [1, 2, 9]);
  assert.equal(again.get().routes.length, 1);
  assert.equal(again.saveRoute(''), null);
  const long = again.saveRoute('x'.repeat(90));
  assert.equal(again.get().routes.find((r) => r.id === long).name.length, 40);
  // A route someone shared is saved as given, and the visitor's own unsaved route stays as it was.
  again.switchRoute(null);
  const shared = again.saveRoute('From Sam', { saved: [5, 6], order: [6, 5], filters: { candy: true } });
  assert.deepEqual([again.get().saved, again.get().order, again.get().activeRoute], [[5, 6], [6, 5], shared]);
  again.switchRoute(null);
  assert.deepEqual(again.get().saved, [1, 2, 9]);
  // A damaged entry is dropped instead of breaking the page.
  mem.set(again.key, JSON.stringify({ routes: [{ id: 'a' }, 'junk', { id: 'b', name: 'Ok', saved: [4] }], activeRoute: 'zzz' }));
  const fixed = createStore('maple-hollow-demo', '2026', storage);
  assert.deepEqual(fixed.get().routes.map((r) => r.id), ['b']);
  assert.equal(fixed.get().activeRoute, null);
});

test('selecting a zone makes it stand out and the others recede', () => {
  const z = (key, residential = true) => ({ key, residential });
  assert.equal(zoneStyle(z('a'), null).weight, 1);
  assert.equal(zoneStyle(z('a'), 'a').weight, 3);
  assert.equal(zoneStyle(z('a'), 'a').fillOpacity > zoneStyle(z('b'), 'a').fillOpacity, true);
  assert.equal(zoneStyle(z('b'), 'a').opacity, 0.5);
  assert.equal(zoneStyle(z('club', false), null).fill, true, 'non-residential areas are shaded');
});

test('a "coming soon" zone is drawn faintly dotted and never looks selected', () => {
  const soon = { key: 'p7', residential: true, status: 'coming_soon' };
  assert.equal(zoneStyle(soon, null).dashArray, '2 6');
  assert.equal(zoneStyle(soon, 'p7').weight, 1, 'it cannot be highlighted like an active zone');
  assert.equal(zoneStyle(soon, 'p1').opacity < zoneStyle(soon, null).opacity, true);
});

test('starting from the visitor\'s location: nearest trip first, nearest stop first, no stop invented', () => {
  const stops = [
    { id: 1, zone: 'north', lat: 40.050, lon: -75.000 }, { id: 2, zone: 'north', lat: 40.052, lon: -75.000 },
    { id: 3, zone: 'south', lat: 40.010, lon: -75.000 }, { id: 4, zone: 'south', lat: 40.012, lon: -75.000 },
  ];
  const groups = [['north'], ['south']];
  const here = { id: null, lat: 40.013, lon: -75.000 };
  const plan = planStops(stops, { groups, zonesEnabled: true, start: here });
  assert.deepEqual(plan.map((g) => g.stops.map((s) => s.id)), [[4, 3], [1, 2]], 'south trip first (nearest), each trip starts at its stop nearest the location');
  assert.equal(plan.flatMap((g) => g.stops).length, 4, 'the location is a start point, never a stop');
  assert.ok(plan.every((g) => !('near' in g)));
});

test('a visitor can reorder stops within a trip; new stops keep their suggested place', () => {
  const plan = [{ key: 'a', zones: [], stops: [{ id: 1 }, { id: 2 }, { id: 3 }] }, { key: 'b', zones: [], stops: [{ id: 7 }, { id: 8 }] }];
  const order = moveStop(plan, 3, -1);
  assert.deepEqual(order, [1, 3, 2, 7, 8]);
  assert.deepEqual(moveStop(plan, 1, -1), [1, 2, 3, 7, 8], 'cannot move above the first stop');
  assert.deepEqual(moveStop(plan, 3, 1), [1, 2, 3, 7, 8], 'cannot move below the last stop of its trip');
  const replanned = [{ key: 'a', zones: [], stops: [{ id: 2 }, { id: 9 }, { id: 1 }, { id: 3 }] }, { key: 'b', zones: [], stops: [{ id: 8 }, { id: 7 }] }];
  assert.deepEqual(applyOrder(replanned, order).map((g) => g.stops.map((s) => s.id)), [[1, 3, 2, 9], [7, 8]]);
  assert.equal(applyOrder(replanned, null), replanned);
});

test('a chosen Dark appearance uses exactly the same tokens as the system dark appearance', () => {
  const css = readFileSync(new URL('../../public/assets/css/app.css', import.meta.url), 'utf8');
  const system = css.match(/@media \(prefers-color-scheme: dark\) \{\n {2}:root:not\(\[data-theme="light"\]\) \{\n([\s\S]*?)\n {2}\}\n\}/);
  const chosen = css.match(/\n:root\[data-theme="dark"\] \{\n([\s\S]*?)\n\}/);
  assert.ok(system && chosen, 'both dark blocks exist');
  const norm = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
  assert.equal(norm(chosen[1]), norm(system[1]));
  assert.match(system[1], /color-scheme: dark/);
});

test('the dark map also works in Safari and its overrides beat leaflet.css', () => {
  const css = readFileSync(new URL('../../public/assets/css/app.css', import.meta.url), 'utf8');
  // WebKit draws Leaflet's positioned tiles as separate layers and ignores a filter set on their pane.
  assert.doesNotMatch(css, /\.leaflet-tile-pane \{[^}]*filter/, 'no dark filter on the tile pane');
  assert.match(css, /\n\.leaflet-container img\.leaflet-tile \{[^}]*filter: var\(--tile-filter\)/, 'each tile image is filtered');
  // home.js adds leaflet.css after app.css, so a plain .leaflet-container or .boundary-label rule loses to Leaflet's defaults.
  assert.match(css, /\nhtml \.leaflet-container \{[^}]*background: var\(--map-bg\)/, 'map background beats leaflet.css');
  assert.match(css, /\n\.leaflet-container \.boundary-label \{[^}]*background: var\(--glass\)/, 'zone labels use theme tokens');
  assert.doesNotMatch(css, /\n\.boundary-label \{/, 'no unscoped zone-label rule left behind');
});

test('the map dims everything outside the boundary and stays near the neighborhood', () => {
  const square = [[-75, 40], [-74.99, 40], [-74.99, 40.01], [-75, 40.01], [-75, 40]];
  const one = maskRings({ type: 'Polygon', coordinates: [square, [[-74.996, 40.004], [-74.995, 40.004], [-74.995, 40.005], [-74.996, 40.004]]] });
  assert.deepEqual(one[0], WORLD, 'the world comes first');
  assert.equal(one.length, 2, 'only the outline is cut out; holes inside the boundary stay clear');
  assert.deepEqual(one[1][0], [40, -75], 'GeoJSON [lon, lat] becomes Leaflet [lat, lon]');
  const two = maskRings({ type: 'MultiPolygon', coordinates: [[square], [square.map(([x, y]) => [x + 0.02, y])]] });
  assert.equal(two.length, 3);
  assert.equal(maskRings(null), null);
  assert.equal(maskRings({ type: 'Polygon', coordinates: [[[0, 0], [1, 1]]] }), null, 'a broken outline dims nothing');
  const [[s, w], [n, e]] = panLimit({ minLat: 40, maxLat: 40.01, minLon: -75, maxLon: -74.98 });
  assert.ok(Math.abs(s - 39.994) < 1e-9 && Math.abs(n - 40.016) < 1e-9);
  assert.ok(Math.abs(w + 75.012) < 1e-9 && Math.abs(e + 74.968) < 1e-9);
  const [[s2], [n2]] = panLimit({ minLat: 40, maxLat: 40, minLon: -75, maxLon: -75 });
  assert.ok(n2 - s2 >= 0.006 - 1e-9, 'a single point still gets a few hundred metres');
});

test('selects are drawn by the page in token colours, not by iOS', () => {
  const css = readFileSync(new URL('../../public/assets/css/app.css', import.meta.url), 'utf8');
  // iOS Safari paints native selects with its own grey and ignores background-color, so dark mode showed grey boxes.
  const rule = css.match(/\nselect:not\(\[multiple\]\):not\(\[size\]\) \{([^}]*)\}/);
  assert.ok(rule, 'one rule styles every single-choice select');
  assert.match(rule[1], /-webkit-appearance: none; appearance: none;/);
  assert.match(rule[1], /var\(--muted\)/, 'the chevron uses a theme token');
});

test('nearby suggestions stay in the route\'s walkable trips, nearest first, within the distance', () => {
  const groups = [['north'], ['south']];
  const route = [{ id: 1, zone: 'north', lat: 40.0500, lon: -75.0 }];
  const candidates = [
    { id: 2, zone: 'north', lat: 40.0510, lon: -75.0 }, // ~111 m
    { id: 3, zone: 'north', lat: 40.0503, lon: -75.0 }, // ~33 m
    { id: 4, zone: 'south', lat: 40.0501, lon: -75.0 }, // close but another trip (across a road)
    { id: 5, zone: 'north', lat: 40.0600, lon: -75.0 }, // ~1.1 km
    { id: 1, zone: 'north', lat: 40.0500, lon: -75.0 }, // already on the route
  ];
  const s = suggestNearby(route, candidates, { groups, zonesEnabled: true });
  assert.deepEqual(s.map((x) => x.home.id), [3, 2]);
  assert.ok(s[0].meters > 30 && s[0].meters < 36);
  assert.deepEqual(suggestNearby(route, candidates, { zonesEnabled: false, limit: 1 }).map((x) => x.home.id), [4], 'without zones everything is one trip');
});

test('walking areas filter several zones; old jump/intense filters become "no big scares"; counts per choice', () => {
  const c = { ...ctx, areas: [['oak', 'elm'], ['lake']] };
  assert.equal(matches(home({ zone: 'elm' }), { ...DEFAULT_FILTERS, zone: 'area:0' }, c), true);
  assert.equal(matches(home({ zone: 'lake' }), { ...DEFAULT_FILTERS, zone: 'area:0' }, c), false);
  assert.equal(matches(home({ zone: 'lake' }), { ...DEFAULT_FILTERS, zone: 'area:9' }, c), false, 'an unknown area matches nothing');
  assert.deepEqual(normalizeFilters({ noJumps: true, candy: true, bogus: 1 }), { candy: true, noScares: true });
  assert.deepEqual(normalizeFilters({ noIntense: false, zone: 'oak' }), { zone: 'oak' });
  const homes = [home({ id: 1, zone: 'oak' }), home({ id: 3, zone: 'elm', candy: false, nonfood: true }), home({ id: 4, zone: 'lake', adult_drinks: true })];
  const counts = choiceCounts(homes, { ...DEFAULT_FILTERS, candy: true }, c, { toggles: ['candy', 'adult', 'nonfood'], zones: ['all', 'area:0', 'lake'] });
  assert.deepEqual(counts.toggles, { candy: 2, adult: 1, nonfood: 0 });
  assert.deepEqual(counts.zones, { all: 2, 'area:0': 1, lake: 1 });
  assert.equal(choiceCounts(homes, DEFAULT_FILTERS, c, { toggles: ['candy'], keep: (h) => h.id !== 1 }).toggles.candy, 1, 'keep() limits what is counted');
});

test('large neighborhoods: every stop is kept and ordering stays fast (no 20-stop cap)', () => {
  const stops = Array.from({ length: 180 }, (_, i) => ({ id: i + 1, zone: 'main', lat: 40.03 + ((i * 37) % 97) / 1e4, lon: -75.01 + ((i * 53) % 89) / 1e4 }));
  const t0 = performance.now();
  const plan = planStops(stops, { groups: [['main']], zonesEnabled: true, start: { id: null, lat: 40.03, lon: -75.01 } });
  const ms = performance.now() - t0;
  assert.equal(plan[0].stops.length, 180);
  assert.equal(plan[0].truncated, false);
  assert.equal(new Set(plan[0].stops.map((s) => s.id)).size, 180);
  assert.ok(ms < 1500, `ordering 180 stops took ${Math.round(ms)} ms`);
  const length = (p) => p.slice(1).reduce((sum, s, i) => sum + haversine(p[i], s), 0);
  const nn = planStops(stops, { groups: [['main']], zonesEnabled: true }); // still a sensible, untangled walk
  assert.ok(length(nn[0].stops) < length(stops) * 0.5, 'much shorter than the unordered list');
});

test('a claim or review by registry id names the house number from the display address', () => {
  assert.equal(houseNumberOf('12 Pumpkin Ln'), '12');
  assert.equal(houseNumberOf('  12A Lantern Way Unit 3 '), '12A');
  assert.equal(houseNumberOf(''), '');
  assert.equal(houseNumberOf(undefined), '');
});

test('shared or stored filters of the wrong type are dropped, so a crafted link cannot break the map', () => {
  // Audit run-1 lead 17: {"q":5} or {"zone":7} from a share link threw in matches() and was then saved.
  const bad = JSON.parse('{"q":5,"zone":7,"time":["now"],"candy":"yes","saved":1,"constructor":"x","toString":"y","__proto__":{"candy":true},"noFlashing":true}');
  assert.deepEqual(normalizeFilters(bad), { noFlashing: true });
  assert.deepEqual(normalizeFilters({ q: 'x'.repeat(500), zone: 'area:1', time: '18:30' }), { q: 'x'.repeat(80), zone: 'area:1', time: '18:30' });
  assert.deepEqual(normalizeFilters(null), {});
  assert.deepEqual(normalizeFilters([true]), {});
  const f = { ...DEFAULT_FILTERS, ...normalizeFilters(bad) };
  assert.equal(matches(home(), f, ctx), true, 'filtering still works');
});

test('zone names sit inside their zone, at its widest point, not at the middle of its bounding box', () => {
  // An L-shaped zone: the middle of its bounding box (0.5, 0.5) is outside it.
  const L = [[0, 0], [1, 0], [1, 0.3], [0.3, 0.3], [0.3, 1], [0, 1], [0, 0]];
  const [lat, lon] = labelPoint({ type: 'Polygon', coordinates: [L] });
  const inside = (lon < 1 && lat < 0.3) || (lon < 0.3 && lat < 1);
  assert.ok(inside, `label point (${lon}, ${lat}) lies inside the L`);
  assert.ok(lon < 0.3 && lat < 0.3, 'it sits in the corner where the L is widest');
  // A MultiPolygon is labelled in its largest part; a hole is avoided.
  const big = [[10, 10], [12, 10], [12, 12], [10, 12], [10, 10]];
  const small = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1], [0, 0]];
  const [mlat, mlon] = labelPoint({ type: 'MultiPolygon', coordinates: [[small], [big]] });
  assert.ok(mlon > 10 && mlon < 12 && mlat > 10 && mlat < 12);
  const hole = [[10.6, 10.6], [11.4, 10.6], [11.4, 11.4], [10.6, 11.4], [10.6, 10.6]];
  const [hlat, hlon] = labelPoint({ type: 'Polygon', coordinates: [big, hole] });
  assert.ok(!(hlon > 10.6 && hlon < 11.4 && hlat > 10.6 && hlat < 11.4), 'not inside the hole');
  assert.equal(labelPoint(null), null);
});

test('overlapping zone names are moved apart; the more important name keeps its place', () => {
  const boxes = [
    { x: 100, y: 100, w: 60, h: 22, priority: 1 }, // e.g. a common area
    { x: 110, y: 90, w: 55, h: 22, priority: 3 },  // a phase that takes listings
    { x: 400, y: 100, w: 60, h: 22, priority: 2 }, // far away
  ];
  const dy = resolveOverlaps(boxes, { gap: 2 });
  assert.equal(dy[1], 0, 'the phase stays');
  assert.equal(dy[2], 0, 'labels that do not touch stay');
  assert.ok(boxes[0].y + dy[0] >= 90 + 22 + 2, 'the common-area name moves below the phase name');
  // A chain: moving one label must not push it onto another.
  const chain = [
    { x: 0, y: 0, w: 50, h: 20, priority: 3 },
    { x: 0, y: 22, w: 50, h: 20, priority: 2 },
    { x: 0, y: 10, w: 50, h: 20, priority: 1 },
  ];
  const d = resolveOverlaps(chain, { gap: 2 });
  const placed = chain.map((b, i) => ({ ...b, y: b.y + d[i] }));
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
    const a = placed[i]; const b = placed[j];
    assert.ok(a.y + a.h <= b.y || b.y + b.h <= a.y || a.x + a.w <= b.x || b.x + b.w <= a.x, `labels ${i} and ${j} no longer overlap`);
  }
  // A name that only clips the bottom of a more important one moves up, the shorter way, staying near its zone.
  const up = resolveOverlaps([{ x: 0, y: 100, w: 50, h: 20, priority: 3 }, { x: 10, y: 92, w: 50, h: 20, priority: 1 }], { gap: 2 });
  assert.ok(up[1] < 0 && 92 + up[1] + 20 + 2 <= 100, 'moved above, not below');
  assert.deepEqual(resolveOverlaps([]), []);
});

test('pins show the kind you filter by; without a filter: spooky, then sensory-friendly, then 21+, then treats', () => {
  const both = home({ adult_drinks: true, low_noise: true, candy: true });
  assert.equal(symbolOf(home({ adult_drinks: true, low_noise: false })), 'i-adult', 'a 21+ home is marked as such');
  assert.equal(symbolOf(both), 'i-sensory', 'sensory-friendly comes before 21+');
  assert.equal(symbolOf(home({ jump_scares: true, adult_drinks: true })), 'i-ghost');
  assert.equal(symbolOf(home({ low_noise: false })), 'i-candy');
  // With a quick filter on, the homes that match show its symbol.
  assert.equal(symbolOf(both, { adult: true }), 'i-adult');
  assert.equal(symbolOf(both, { lowSensory: true }), 'i-sensory');
  assert.equal(symbolOf(both, { candy: true }), 'i-candy');
  assert.equal(symbolOf(home({ low_noise: false, adult_drinks: false }), { adult: true }), 'i-candy', 'a home without 21+ keeps its own symbol');
  assert.match(pinHtml(both, { focus: { adult: true } }), /class="pin adult"[^>]*><span><svg class="icon"[^>]*><use href="[^"]*#i-adult"/);
  const css = readFileSync(new URL('../../public/assets/css/app.css', import.meta.url), 'utf8');
  assert.match(css, /\.pin\.adult \{ background: var\(--pin-adult\); \}/);
  assert.match(css, /\.legend-bullet\.adult \{ background: var\(--pin-adult\); \}/);
});

test('map tiles overlap by half a pixel so no seam shows between them at in-between zoom levels', () => {
  const css = readFileSync(new URL('../../public/assets/css/app.css', import.meta.url), 'utf8');
  // Fractional zoom leaves tile edges on sub-pixel rows; Leaflet's additive blend then paints a bright line there.
  assert.match(css, /\nhtml \.leaflet-container img\.leaflet-tile \{[^}]*mix-blend-mode: normal;[^}]*width: 256\.5px !important; height: 256\.5px !important;/);
});

test('shared filters keep only a real time choice and a zone key of sensible length', () => {
  // Hardening on top of the type check: "visit at" must be any, now or HH:MM, and an oversized zone is dropped.
  assert.deepEqual(normalizeFilters({ time: 'soon', zone: 'x'.repeat(200) }), {});
  assert.deepEqual(normalizeFilters({ time: '24:00' }), {});
  assert.deepEqual(normalizeFilters({ time: 'now', zone: 'area:0' }), { time: 'now', zone: 'area:0' });
  assert.deepEqual(normalizeFilters({ time: '07:45' }), { time: '07:45' });
});

test('cards and the selected-home panel escape every value taken from the page data, ids included', () => {
  // The homes come from JSON in the page (DOM text); a tampered or broken id must never become markup.
  const hostile = '1" onmouseover="alert(1)"><img src=x onerror=alert(1)>';
  for (const html of [cardHtml(home({ id: hostile, address: '<b>x</b>' }), ctx, { saved: false, active: false, focus: {} }),
    selectedHtml(home({ id: hostile, note: '<script>x</script>' }), ctx, false)]) {
    assert.doesNotMatch(html, /<img|<script|<b>x|" onmouseover=/i); // any case: browsers parse <SCRIPT> too
    assert.match(html, /&quot; onmouseover=&quot;alert\(1\)&quot;&gt;&lt;img/);
  }
  assert.match(cardHtml(home({ id: 7 }), ctx, { saved: true, active: false, focus: {} }), /data-id="7"[\s\S]*data-save="7"/);
});

test('a backdrop click is a point outside the dialog box; its edges and padding are inside', () => {
  const box = { left: 380, right: 900, top: 288, bottom: 512 };
  assert.equal(outsideRect(box, 10, 10), true, 'the backdrop above and left of the dialog');
  assert.equal(outsideRect(box, 640, 600), true, 'below the dialog');
  assert.equal(outsideRect(box, 901, 400), true, 'just right of it');
  assert.equal(outsideRect(box, 385, 505), false, 'its own padding (where the click target is also the dialog)');
  assert.equal(outsideRect(box, 380, 288), false, 'its corner');
  assert.equal(outsideRect(box, 900, 512), false, 'the opposite corner');
  // Outside a browser there is no <dialog>: nothing is detected and nothing is bound.
  assert.equal(nativeClosedBy, false);
  assert.doesNotThrow(() => lightDismiss(null));
});

/** The part of a Leaflet map moveMap relies on: `_animatingZoom` while a zoom runs, then one 'moveend'. */
function fakeMap() {
  let waiting = [];
  return {
    _animatingZoom: false,
    view: null,
    once(type, fn) { assert.equal(type, 'moveend'); waiting.push(fn); },
    zoomTo(view) { if (this._animatingZoom) return; this.view = view; this._animatingZoom = true; }, // Leaflet drops it, silently
    moveend({ still = false } = {}) { this._animatingZoom = still; const now = waiting; waiting = []; now.forEach((fn) => fn()); },
    get listeners() { return waiting.length; },
  };
}

test('a map move runs at once when no zoom is running', () => {
  const map = fakeMap();
  moveMap(map, () => map.zoomTo('one home'));
  assert.equal(map.view, 'one home');
  assert.equal(map.listeners, 0);
});

test('a map move asked for during a zoom runs when the zoom ends, and only the newest one does', () => {
  const map = fakeMap();
  const ran = [];
  const go = (view) => moveMap(map, () => { ran.push(view); map.zoomTo(view); });
  go('one home');
  go('a zone');
  go('everything');
  assert.deepEqual(ran, ['one home'], 'the map is still zooming');
  assert.equal(map.listeners, 1);
  map.moveend({ still: true }); // a pan ended, the zoom has not
  assert.deepEqual(ran, ['one home']);
  map.moveend();
  assert.deepEqual(ran, ['one home', 'everything']);
  assert.equal(map.view, 'everything');
  map.moveend();
  assert.deepEqual(ran, ['one home', 'everything'], 'nothing is left to run');
  go('one home');
  assert.equal(map.view, 'one home', 'the next request runs at once again');
});
