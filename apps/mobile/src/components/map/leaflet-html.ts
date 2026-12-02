import type { MapArea, MapPoint } from './types';

/**
 * Leaflet 1.9.4 from a pinned CDN URL with Subresource Integrity, so the WebView refuses modified files.
 * Hashes were computed from the npm tarball verified against the registry integrity
 * (they match the hashes published on leafletjs.com/download.html).
 */
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_CSS_SRI = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_JS_SRI = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';

/**
 * Raster tiles. OpenStreetMap's public servers are fine for development and light use, but their tile policy
 * forbids heavy use: set EXPO_PUBLIC_MAP_TILE_URL (and attribution) to a provider such as MapTiler, Stadia or
 * Carto before release.
 */
export const tileConfig = {
  url: process.env.EXPO_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: process.env.EXPO_PUBLIC_MAP_ATTRIBUTION || '© OpenStreetMap contributors',
};

export type MapState = { area?: MapArea | null; marker?: MapPoint | null };

export type MapPageConfig = {
  state: MapState;
  /** Used when the state has neither an area nor a marker. */
  center: MapPoint;
  zoom: number;
  interactive: boolean;
  /** Tap or drag to place a single pin; the page posts { type: 'pick' } messages. */
  pickable: boolean;
  colors: { accent: string; background: string };
};

// Escape characters are built from char codes so no escape sequence can be lost when this file is edited.
const BACKSLASH = String.fromCharCode(92);
const LESS_THAN = String.fromCharCode(60);
// U+2028/U+2029 are valid in JSON but end a line in JavaScript, so they must be escaped too.
const UNSAFE_IN_SCRIPT = new RegExp(`[${LESS_THAN}${String.fromCharCode(0x2028)}${String.fromCharCode(0x2029)}]`, 'g');

/** JSON that is safe to embed inside a script element: "<" cannot close the tag. */
export const scriptJson = (value: unknown) =>
  JSON.stringify(value).replace(UNSAFE_IN_SCRIPT, char => BACKSLASH + 'u' + char.charCodeAt(0).toString(16).padStart(4, '0'));

export function leafletHtml(config: MapPageConfig) {
  const page = { ...config, tileUrl: tileConfig.url, attribution: tileConfig.attribution };
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${LEAFLET_CSS}" integrity="${LEAFLET_CSS_SRI}" crossorigin="">
<style>
  html, body, #map { height: 100%; margin: 0; padding: 0; background: ${config.colors.background}; }
  .leaflet-control-attribution { font-size: 10px; }
  .agro-pin { width: 22px; height: 22px; margin: 0 0 0 3px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg);
    background: var(--accent); border: 3px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,.45); }
</style>
</head>
<body>
<div id="map"></div>
<script src="${LEAFLET_JS}" integrity="${LEAFLET_JS_SRI}" crossorigin=""></script>
<script>
(function () {
  var config = ${scriptJson(page)};
  function post(message) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
    else if (window.parent && window.parent !== window) window.parent.postMessage({ source: 'agro-map', payload: message }, '*');
  }
  if (!window.L) { post({ type: 'error', reason: 'library' }); return; }
  document.documentElement.style.setProperty('--accent', config.colors.accent);

  var on = config.interactive;
  var map = L.map('map', { zoomControl: on, dragging: on, touchZoom: on, doubleClickZoom: on, scrollWheelZoom: false, boxZoom: false, keyboard: false });
  map.attributionControl.setPrefix(false);

  var failedTiles = 0;
  L.tileLayer(config.tileUrl, { maxZoom: 19, attribution: config.attribution })
    .on('tileerror', function () { failedTiles += 1; if (failedTiles === 4) post({ type: 'error', reason: 'tiles' }); })
    .addTo(map);

  var layers = L.layerGroup().addTo(map);
  var pinIcon = L.divIcon({ className: '', html: '<div class="agro-pin"></div>', iconSize: [28, 28], iconAnchor: [14, 28] });

  function render(state) {
    layers.clearLayers();
    if (state.area) {
      L.circle([state.area.lat, state.area.lng], { radius: state.area.radiusMeters, color: config.colors.accent, weight: 2, fillColor: config.colors.accent, fillOpacity: 0.18 }).addTo(layers);
    }
    if (state.marker) {
      var marker = L.marker([state.marker.lat, state.marker.lng], { icon: pinIcon, draggable: config.pickable, keyboard: false }).addTo(layers);
      if (config.pickable) marker.on('dragend', function () { var p = marker.getLatLng(); current = { marker: { lat: p.lat, lng: p.lng } }; post({ type: 'pick', lat: p.lat, lng: p.lng }); });
    }
  }

  // The WebView can start before it has its final size (sheet/modal still animating). At 0x0 Leaflet's
  // fitBounds picks zoom 0 (the whole world), so: never fit against an unknown size, start from a sensible
  // fixed zoom, and fit properly once the real size arrives.
  var AREA_FALLBACK_ZOOM = 12, AREA_MIN_ZOOM = 10, AREA_MAX_ZOOM = 16, PIN_ZOOM = 15;
  var current = config.state;
  var userMoved = false;
  document.getElementById('map').addEventListener('touchstart', function () { userMoved = true; }, { passive: true });

  function hasSize() { var size = map.getSize(); return size.x > 0 && size.y > 0; }

  function fit(state) {
    if (state.area) {
      var center = L.latLng(state.area.lat, state.area.lng);
      var zoom = AREA_FALLBACK_ZOOM;
      if (hasSize()) {
        // Show the whole circle with some margin, but never zoom out past district level or in past street level.
        zoom = Math.max(AREA_MIN_ZOOM, Math.min(AREA_MAX_ZOOM, map.getBoundsZoom(center.toBounds(state.area.radiusMeters * 2.4))));
      }
      map.setView(center, zoom, { animate: false });
    } else if (state.marker) {
      map.setView([state.marker.lat, state.marker.lng], PIN_ZOOM, { animate: false });
    } else {
      map.setView([config.center.lat, config.center.lng], config.zoom, { animate: false });
    }
  }

  function onResize() {
    map.invalidateSize({ animate: false });
    // Re-fit to the new size until the user has panned or zoomed themselves.
    if (!userMoved && hasSize()) fit(current);
  }
  if (window.ResizeObserver) new ResizeObserver(onResize).observe(document.getElementById('map'));
  window.addEventListener('resize', onResize);

  render(current);
  fit(current);

  if (config.pickable) {
    map.on('click', function (event) {
      current = { marker: { lat: event.latlng.lat, lng: event.latlng.lng } };
      render(current);
      post({ type: 'pick', lat: event.latlng.lat, lng: event.latlng.lng });
    });
  }

  window.agroMap = { setState: function (state, refit) { current = state; render(state); if (refit) fit(state); } };
  window.addEventListener('message', function (event) {
    if (event.data && event.data.source === 'agro-map-host') {
      window.agroMap.setState(event.data.state, !!event.data.refit);
    }
  });
  post({ type: 'ready' });
})();
</script>
</body>
</html>`;
}
