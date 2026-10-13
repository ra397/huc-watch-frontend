// Toggles the map's layers on and off. Hiding a layer unselects its selected feature.

import { setHucVisible } from './huc12.js';
import { setStationsVisible } from './hydrostations.js';
import { getSelected, setSelected } from './state.js';

export const LAYERS = ['hydrostations', 'huc12', 'lsr'];

// Clears the shared selection if it belongs to the given type
const unselect = type => {
    if (getSelected()?.type === type) setSelected(null);
};

const layers = {
    hydrostations: {
        visible: true,
        apply: visible => {
            if (!visible) unselect('hydrostation');
            setStationsVisible(visible);
        },
    },
    huc12: {
        visible: true,
        apply: visible => {
            if (!visible) unselect('huc12');
            setHucVisible(visible);
        },
    },
    // Created asynchronously; see setLsrLayer
    lsr: {
        visible: true,
        layer: null,
        // LSRLayer.hide() closes its tooltip, which unselects the report
        apply: visible => {
            const { layer } = layers.lsr;
            if (!layer) return;
            if (visible) layer.show();
            else layer.hide();
        },
    },
};

const listeners = [];

function get(name) {
    const layer = layers[name];
    if (!layer) throw new Error(`Unknown layer "${name}"`);
    return layer;
}

export function isLayerVisible(name) {
    return get(name).visible;
}

export function setLayerVisible(name, visible) {
    const layer = get(name);
    if (layer.visible === visible) return;
    layer.visible = visible;
    layer.apply(visible);
    listeners.forEach(cb => cb(name, visible));
}

export function toggleLayer(name) {
    setLayerVisible(name, !isLayerVisible(name));
}

// Hands over the LSRLayer once it has loaded, hiding it if it was toggled off meanwhile
export function setLsrLayer(lsrLayer) {
    layers.lsr.layer = lsrLayer;
    if (!layers.lsr.visible) lsrLayer.hide();
}

// cb receives (name, visible) after a layer is shown or hidden
export function onLayerVisibilityChange(cb) {
    listeners.push(cb);
}
