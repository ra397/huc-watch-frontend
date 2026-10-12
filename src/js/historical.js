import { getPeriod, getSelected, onPeriodChange, onSelectedChange, periodLabel } from './state.js';
import { isOpen, onPanelChange } from './panels.js';

// Historical return-period values, keyed by HUC12 then accumulation period. Already in inches.
// There are none for hydrostations.
export const HISTORICAL_URL = '/historical.json';

const TOGGLE_KEY = 'hucwatch.showHistoricalLegend';

const LABELS = [
    'Typical',
    'Uncommon',
    'Very Rare',
    'Extremely Rare',
    'Exceptional',
    'Extraordinary',
];

const legend = document.getElementById('historical-legend');
const toggle = document.getElementById('historical-toggle');

let status = 'loading'; // 'loading' | 'loaded' | 'failed'
let historical = null;

function readToggle() {
    try {
        return localStorage.getItem(TOGGLE_KEY) !== 'false';
    } catch {
        return true;
    }
}

function writeToggle(on) {
    try {
        localStorage.setItem(TOGGLE_KEY, String(on));
    } catch {
        // Toggle just won't be remembered
    }
}

function row(label, value) {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = label;
    const td = document.createElement('td');
    td.textContent = value;
    tr.append(th, td);
    return tr;
}

function message(text) {
    const p = document.createElement('p');
    p.className = 'legend-message';
    p.textContent = text;
    return p;
}

function render() {
    const selected = getSelected();
    legend.hidden = !(isOpen('notify') && selected && toggle.checked);
    if (legend.hidden) return;

    const period = getPeriod();
    const header = document.createElement('h2');
    header.className = 'legend-title';
    header.textContent = `${selected.type === 'hydrostation' ? 'Station' : 'HUC12'}: ${selected.name}`;

    let body;
    if (selected.type !== 'huc12') {
        body = message('No historical data for this station.');
    } else if (status === 'loading') {
        body = message('Loading historical data…');
    } else if (status === 'failed') {
        body = message('Historical data unavailable.');
    } else {
        const values = historical[selected.name]?.[String(period)];
        if (!Array.isArray(values) || values.length < LABELS.length) {
            body = message('No historical data for this area.');
        } else {
            body = document.createElement('table');
            body.className = 'historical-table';
            body.innerHTML = '<thead><tr><th scope="col">Severity</th><th scope="col">Accumulation (inches)</th></tr></thead>';
            const tbody = document.createElement('tbody');
            LABELS.forEach((label, i) => {
                const value = Number(values[i]);
                tbody.appendChild(row(label, Number.isFinite(value) && values[i] !== null ? value.toFixed(2) : '—'));
            });
            body.appendChild(tbody);
        }
    }
    legend.replaceChildren(header, body);
}

async function load() {
    try {
        const res = await fetch(HISTORICAL_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${HISTORICAL_URL}`);
        const json = await res.json();
        if (!json || typeof json !== 'object') throw new Error(`Unexpected historical data in ${HISTORICAL_URL}`);
        historical = json;
        status = 'loaded';
    } catch (err) {
        console.error('Historical data failed to load', err);
        status = 'failed';
    }
    render();
}

toggle.checked = readToggle();
toggle.addEventListener('change', () => {
    writeToggle(toggle.checked);
    render();
});

onPeriodChange(render);
onSelectedChange(render);
onPanelChange('notify', render);
load();
