import { map } from './map.js';
import { Markers } from './markers.js';
import { showToast } from './toast.js';

// Proxied to https://hydroiowa.org, which doesn't send CORS headers
const STATIONS_URL = '/hydroiowa/api/network/hydrostation';

const SIZE = 40;

const STYLE = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 40 40">
    <rect x="14.5" y="14.5" width="11" height="11" fill="#ffcd00" stroke="black" stroke-width="1.5"/>
</svg>`;

const SELECTED_STYLE = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 40 40">
    <circle cx="20" cy="20" r="7" fill="#fdb32d" stroke="#fff" stroke-width="1.5"/>
    <circle cx="20" cy="20" r="8" fill="none" stroke="#383a36" stroke-width="1.5">
        <animate attributeName="r" from="8" to="19" dur="2s" begin="0s" repeatCount="indefinite"/>
        <animate attributeName="opacity" from="0.8" to="0" dur="2s" begin="0s" repeatCount="indefinite"/>
    </circle>
    <circle cx="20" cy="20" r="8" fill="none" stroke="#383a36" stroke-width="1.5">
        <animate attributeName="r" from="8" to="19" dur="2s" begin="1s" repeatCount="indefinite"/>
        <animate attributeName="opacity" from="0.8" to="0" dur="2s" begin="1s" repeatCount="indefinite"/>
    </circle>
</svg>`;

const clickCallbacks = [];
const towns = new Map(); // siteName -> town
let visible = true;

// Marker ids are the station's siteName, which is also its object name in the API
const markers = new Markers(map, {
    style: STYLE,
    selectedStyle: SELECTED_STYLE,
    onClick: ({ id }) => clickCallbacks.forEach(cb => cb({ type: 'hydrostation', name: id, label: towns.get(id) ?? '' })),
});

async function load() {
    let stations;
    try {
        const res = await fetch(STATIONS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${STATIONS_URL}`);
        stations = await res.json();
        if (!Array.isArray(stations)) throw new Error(`Unexpected station list from ${STATIONS_URL}`);
    } catch (err) {
        console.error('Hydrostations failed to load', err);
        showToast("Couldn't load hydrostations.");
        return;
    }

    const list = [];
    for (const { siteName, town, loc } of stations) {
        if (typeof siteName !== 'string' || typeof loc?.lat !== 'number' || typeof loc?.lng !== 'number') continue;
        if (towns.has(siteName)) continue;
        towns.set(siteName, typeof town === 'string' ? town : '');
        list.push({ id: siteName, lat: loc.lat, lng: loc.lng });
    }
    markers.add(list);
    // Hidden before the stations arrived
    if (!visible) markers.hideAll();
}

// siteName of the station to highlight, or null for none
export function setSelectedStation(siteName) {
    if (siteName === null) markers.reset();
    else markers.select(siteName);
}

export function setStationsVisible(isVisible) {
    visible = isVisible;
    if (visible) markers.showAll();
    else markers.hideAll();
}

// cb receives { type: 'hydrostation', name: siteName, label: town } for the clicked station
export function onStationClick(cb) {
    clickCallbacks.push(cb);
}

load();
