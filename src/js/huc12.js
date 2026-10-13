import { map } from "./map.js";
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import { MVTLayer } from '@deck.gl/geo-layers';

const NO_FILL = [0, 0, 0, 0];
const OUTLINE = [110, 110, 110, 255];
const SELECTED_OUTLINE = [20, 20, 20, 255];

// HUC_12 -> [r, g, b, a]; features not in the map get no fill
let fillColors = new Map();
let fillVersion = 0;
let selectedHuc = null;
let visible = true;
const clickCallbacks = [];

const tileProps = {
    data: "/huc-watch/tiles/{z}/{x}/{y}.pbf",
    minZoom: 0,
    maxZoom: 15,
    // Google Maps zoom N is deck.gl zoom N - 1; 256px tiles make it load tile zoom N,
    // so the map's minimum zoom of 8 gets z8 tiles
    tileSize: 256,
    uniqueIdProperty: "HUC_12",
};

function buildLayers() {
    const fill = new MVTLayer({
        ...tileProps,
        id: "iowa-huc12",
        visible,
        pickable: true,                          // required for tooltips
        getFillColor: f => fillColors.get(f.properties.HUC_12) ?? NO_FILL,
        getLineColor: OUTLINE,
        lineWidthMinPixels: 1,
        updateTriggers: { getFillColor: fillVersion },
        // onHover: info => {
        //     map.setOptions({ draggableCursor: info.object ? "pointer" : "grab" });
        //     if (info.object) console.log("hover", info.object.properties);
        // },
        onClick: info => {
            if (!info.object) return;
            const { HUC_12, HU_12_NAME } = info.object.properties;
            clickCallbacks.forEach(cb => cb({ type: 'huc12', name: HUC_12, label: HU_12_NAME }));
        },
    });

    // Drawn on top so the selected outline isn't covered by its neighbours' outlines
    const selection = new MVTLayer({
        ...tileProps,
        id: "iowa-huc12-selection",
        visible,
        filled: false,
        getLineColor: f => f.properties.HUC_12 === selectedHuc ? SELECTED_OUTLINE : NO_FILL,
        getLineWidth: f => f.properties.HUC_12 === selectedHuc ? 3 : 0,
        lineWidthUnits: "pixels",
        updateTriggers: { getLineColor: selectedHuc, getLineWidth: selectedHuc },
    });

    return [fill, selection];
}

const overlay = new GoogleMapsOverlay({
    layers: buildLayers(),
    // getTooltip: ({ object }) =>
    //     object && `${object.properties['HUC_12']}: ${object.properties['HU_12_NAME']}`,
});

overlay.setMap(map);

// colors: Map of HUC_12 -> [r, g, b, a]; HUCs left out are drawn without fill
export function setFillColors(colors) {
    fillColors = colors;
    fillVersion++;
    overlay.setProps({ layers: buildLayers() });
}

// HUC_12 code to outline, or null for none
export function setSelectedHuc(huc12) {
    selectedHuc = huc12;
    overlay.setProps({ layers: buildLayers() });
}

export function setHucVisible(isVisible) {
    visible = isVisible;
    overlay.setProps({ layers: buildLayers() });
}

// cb receives { type: 'huc12', name: HUC_12, label: HU_12_NAME } for the clicked feature
export function onHucClick(cb) {
    clickCallbacks.push(cb);
}
