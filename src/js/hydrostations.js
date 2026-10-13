import { map } from './map.js';
import { Markers } from './markers.js';
import { showToast } from './toast.js';

// Proxied to https://hydroiowa.org, which doesn't send CORS headers
const STATIONS_URL = '/hydroiowa/api/network/hydrostation';

const STYLE = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="#ffcd00" stroke="black" stroke-width="3" viewBox="0 0 24 24"><path d="M1 1h22v22H1z"/></svg>';
const SELECTED_STYLE = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="#ff6a00" stroke="black" stroke-width="3" viewBox="0 0 24 24"><path d="M1 1h22v22H1z"/></svg>';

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
