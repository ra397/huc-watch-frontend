import { getPeriod, getSelected, onPeriodChange, onSelectedChange, periodLabel } from './state.js';
import { isOpen, onPanelChange } from './panels.js';

// Historical return-period values, keyed by HUC12 then accumulation period. Already in inches.
export const HISTORICAL_URL = '/historical.json';

const TOGGLE_KEY = 'hucwatch.showHistoricalLegend';

const LABELS = [
    'Typical (1-year)',
    'Uncommon (10-year)',
    'Very Rare (50-year)',
    'Extremely Rare (100-year)',
    'Exceptional (500-year)',
    'Extraordinary (1,000-year)',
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
    header.textContent = `HUC12: ${selected.huc12}`;
    const subheader = document.createElement('p');
    subheader.className = 'legend-subtitle';
    subheader.textContent = `Accumulation interval: ${periodLabel(period)}`;

    let body;
    if (status === 'loading') {
        body = message('Loading historical data…');
    } else if (status === 'failed') {
        body = message('Historical data unavailable.');
    } else {
        const values = historical[selected.huc12]?.[String(period)];
        if (!Array.isArray(values) || values.length < LABELS.length) {
            body = message('No historical data for this area.');
        } else {
            body = document.createElement('table');
            body.className = 'historical-table';
            body.innerHTML = '<thead><tr><th scope="col">Legend label</th><th scope="col">Value (inches)</th></tr></thead>';
            const tbody = document.createElement('tbody');
            LABELS.forEach((label, i) => {
                const value = Number(values[i]);
                tbody.appendChild(row(label, Number.isFinite(value) && values[i] !== null ? value.toFixed(2) : '—'));
            });
            body.appendChild(tbody);
        }
    }
    legend.replaceChildren(header, subheader, body);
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
