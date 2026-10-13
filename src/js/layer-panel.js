import { LAYERS, isLayerVisible, setLayerVisible, onLayerVisibilityChange } from './layerManager.js';

const STORAGE_KEY = 'hucwatch.layersFolded';
const container = document.getElementById('layer-panel');

function readFolded() {
    try {
        return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
}

function writeFolded(folded) {
    try {
        localStorage.setItem(STORAGE_KEY, String(folded));
    } catch {
        // Folded state just won't be remembered
    }
}

const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>';

// Icons match how each layer is drawn on the map
const LABELS = {
    hydrostations: {
        text: 'Hydrostations',
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v14H5z" fill="#ffcd00" stroke="black" stroke-width="2.5"/></svg>',
    },
    huc12: {
        text: 'HUC12 boundaries',
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7l7-3 9 4-2 9-8 3-6-5z" fill="none" stroke="#6e6e6e" stroke-width="2" stroke-linejoin="round"/></svg>',
    },
    lsr: {
        text: 'Local storm reports',
        icon: '<svg viewBox="-5 -5 100 110" aria-hidden="true"><path d="M 45,100 L 90,0 L 45,10 L 0,0 Z" fill="#000"/></svg>',
    },
};

const rows = LAYERS.map(name => `
    <label class="layer-row">
        <span class="layer-icon">${LABELS[name].icon}</span>
        <span class="layer-name">${LABELS[name].text}</span>
        <input type="checkbox" class="switch" role="switch" data-layer="${name}" />
    </label>
`).join('');

container.innerHTML = `
    <div class="legend-card layer-card">
        <header class="legend-header">
            <h2 class="legend-title">Layers</h2>
            <button type="button" class="legend-fold" aria-expanded="true" aria-controls="layer-list"
                    aria-label="Hide layers" title="Hide layers">${chevron}</button>
        </header>
        <div class="layer-list" id="layer-list">${rows}</div>
    </div>
    <button type="button" class="legend-tab" aria-expanded="false" aria-label="Show layers" title="Show layers">
        Layers <span class="legend-tab-chevron">${chevron}</span>
    </button>
`;

const card = container.querySelector('.layer-card');
const tab = container.querySelector('.legend-tab');
const switches = new Map(
    [...container.querySelectorAll('[data-layer]')].map(input => [input.dataset.layer, input])
);

function setFolded(folded, { focus = false } = {}) {
    card.hidden = folded;
    tab.hidden = !folded;
    writeFolded(folded);
    if (focus) (folded ? tab : card.querySelector('.legend-fold')).focus();
}

container.querySelector('.legend-fold').addEventListener('click', () => setFolded(true, { focus: true }));
tab.addEventListener('click', () => setFolded(false, { focus: true }));

for (const [name, input] of switches) {
    input.checked = isLayerVisible(name);
    input.addEventListener('change', () => setLayerVisible(name, input.checked));
}

onLayerVisibilityChange((name, visible) => {
    switches.get(name).checked = visible;
});

setFolded(readFolded());
