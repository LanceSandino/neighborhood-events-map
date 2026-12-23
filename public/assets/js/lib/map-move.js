/**
 * @module assets/js/lib/map-move
 * @description Moves the Leaflet map without losing the move. While Leaflet animates a zoom (a quarter of a second) it
 *     ignores a new view with another zoom, also with `animate: false`, and undoes a pan when the zoom ends; a Reset or
 *     filter chosen in that moment left the map where it was. Here such a move waits for the zoom to end. Of several
 *     waiting moves only the newest runs. DOM-free for tests.
 * @dependencies Leaflet's map (passed in): `once('moveend')`, and `_animatingZoom`, the flag Leaflet itself checks
 */
const waiting = new WeakMap(); // map -> the newest move that waits for its zoom to end

/**
 * @param {object} map the Leaflet map
 * @param {() => void} move calls the map's fitBounds, setView, panTo, zoomIn...; reads what it needs when it runs
 */
export function moveMap(map, move) {
  if (!map._animatingZoom) { waiting.delete(map); move(); return; }
  const listening = waiting.has(map);
  waiting.set(map, move);
  if (!listening) map.once('moveend', () => runWaiting(map));
}

/** 'moveend' also ends a pan, so a zoom may still be running: moveMap then waits again. */
function runWaiting(map) {
  const move = waiting.get(map);
  waiting.delete(map);
  if (move) moveMap(map, move);
}
