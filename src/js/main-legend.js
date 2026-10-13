import { getPeriod, onPeriodChange, periodLabel } from './state.js';
import { millimetersThresholds, millimetersDefaultColors, mmToInches } from './units.js';

const STORAGE_KEY = 'hucwatch.legendFolded';
const container = document.getElementById('main-legend');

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

// 0.254 mm -> "0.01", 25.4 mm -> "1", 31.75 mm -> "1.25"
function inchLabel(mm) {
    return String(Number(mmToInches(mm).toFixed(2)));
}

const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>';

const LEGEND_STEPS = 7;

function legendIndices(count, steps) {
    if (count <= steps) return [...Array(count).keys()];
    return Array.from({ length: steps }, (_, k) => Math.round(k * (count - 1) / (steps - 1)));
}

const lastIndex = millimetersThresholds.length - 1;

// Highest values on top
const swatches = legendIndices(millimetersThresholds.length, LEGEND_STEPS).map(i => {
    const mm = millimetersThresholds[i];
    const [r, g, b] = millimetersDefaultColors[i];
    const label = i === lastIndex ? `${inchLabel(mm)}+` : inchLabel(mm);
    return `<li><span class="legend-swatch" style="background: rgba(${r}, ${g}, ${b}, 0.7)"></span><span>${label}</span></li>`;
}).reverse().join('');

container.innerHTML = `
    <div class="legend-card main-legend-card">
        <header class="legend-header">
            <div>
                <h2 class="legend-title">Rainfall (in)</h2>
                <p class="legend-subtitle" id="main-legend-subtitle"></p>
            </div>
            <button type="button" class="legend-fold" aria-expanded="true" aria-controls="main-legend-scale"
                    aria-label="Hide legend" title="Hide legend">${chevron}</button>
        </header>
        <ul class="legend-scale" id="main-legend-scale">${swatches}</ul>
    </div>
    <button type="button" class="legend-tab" aria-expanded="false" aria-label="Show legend" title="Show legend">
        Legend <span class="legend-tab-chevron">${chevron}</span>
    </button>
`;

const card = container.querySelector('.main-legend-card');
const tab = container.querySelector('.legend-tab');
const subtitle = container.querySelector('#main-legend-subtitle');

function setFolded(folded, { focus = false } = {}) {
    card.hidden = folded;
    tab.hidden = !folded;
    writeFolded(folded);
    if (focus) (folded ? tab : card.querySelector('.legend-fold')).focus();
}

container.querySelector('.legend-fold').addEventListener('click', () => setFolded(true, { focus: true }));
tab.addEventListener('click', () => setFolded(false, { focus: true }));

function renderSubtitle() {
    subtitle.textContent = `Past ${periodLabel(getPeriod())}`;
}

onPeriodChange(renderSubtitle);
renderSubtitle();
setFolded(readFolded());
