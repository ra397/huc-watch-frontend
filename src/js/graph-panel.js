import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { api } from './api.js';
import { showToast } from './toast.js';
import { isOpen, onPanelChange } from './panels.js';
import { getSelected, onSelectedChange } from './state.js';
import { mmToInches, formatInches } from './units.js';
import { getObjectId } from './getObjectIds.js';

const CHART_WIDTH = 488;
const CHART_HEIGHT = 230;
const BAR_COLOR = '#000';

const title = document.getElementById('graph-title');
const description = document.getElementById('graph-description');
const messageEl = document.getElementById('graph-message');
const chartEl = document.getElementById('graph-chart');

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', hour12: true });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
});

let latestRequest = 0;
let chart = null;
let tooltip = null;

function showMessage(text) {
    messageEl.textContent = text;
    messageEl.hidden = false;
    chartEl.hidden = true;
}

function destroyChart() {
    chart?.destroy();
    chart = null;
}

// Labels every 3rd point counted back from the newest, so the last point is always labelled
function labelIndices(count) {
    const indices = [];
    for (let i = count - 1; i >= 0; i -= 3) indices.unshift(i);
    return indices;
}

function tooltipPlugin(points) {
    return {
        hooks: {
            init: u => {
                tooltip = document.createElement('div');
                tooltip.className = 'graph-tooltip';
                tooltip.hidden = true;
                u.over.appendChild(tooltip);
                u.over.addEventListener('mouseleave', () => { tooltip.hidden = true; });
            },
            setCursor: u => {
                const i = u.cursor.idx;
                if (i == null || u.cursor.left < 0) {
                    tooltip.hidden = true;
                    return;
                }
                const { date, inches } = points[i];
                const time = document.createElement('div');
                time.className = 'graph-tooltip-time';
                time.textContent = dateTimeFormat.format(date);
                const value = document.createElement('div');
                value.textContent = `Rainfall: ${inches === null ? 'No data' : `${formatInches(inches)} in`}`;
                tooltip.replaceChildren(time, value);
                tooltip.hidden = false;

                const x = u.valToPos(i, 'x');
                const flip = x > u.over.clientWidth / 2;
                tooltip.style.left = `${x}px`;
                tooltip.style.transform = flip ? 'translateX(calc(-100% - 10px))' : 'translateX(10px)';
            },
        },
    };
}

function drawChart(apiPoints) {
    // The API sends newest first; the chart reads left to right from the oldest
    const points = [...apiPoints].reverse().map(p => ({
        date: new Date(p.timestamp),
        inches: typeof p.mean_rain_mm === 'number' ? mmToInches(p.mean_rain_mm) : null,
    }));
    const xs = points.map((_, i) => i);
    const ys = points.map(p => p.inches);
    const labels = points.map(p => timeFormat.format(p.date));
    const max = Math.max(0, ...ys.filter(v => v !== null));

    destroyChart();
    messageEl.hidden = true;
    chartEl.hidden = false;

    chart = new uPlot({
        width: CHART_WIDTH,
        height: CHART_HEIGHT,
        legend: { show: false },
        cursor: { y: false, points: { show: false }, drag: { x: false, y: false } },
        scales: {
            x: { time: false, range: [-0.5, points.length - 0.5] },
            y: { range: (u, dataMin, dataMax) => [0, max > 0 ? uPlot.rangeNum(0, dataMax, 0.1, true)[1] : 0.1] },
        },
        axes: [
            {
                splits: () => labelIndices(points.length),
                values: (u, splits) => splits.map(i => labels[i] ?? ''),
                grid: { show: false },
                size: 34,
                font: '10px system-ui, sans-serif',
            },
            {
                label: 'Rainfall accumulation (inches)',
                labelSize: 18,
                labelFont: '12px system-ui, sans-serif',
                font: '11px system-ui, sans-serif',
                values: (u, splits) => splits.map(v => v.toFixed(2)),
                grid: { stroke: '#e6ebef', width: 1 },
                size: 48,
            },
        ],
        series: [
            {},
            {
                label: 'Rainfall',
                fill: BAR_COLOR,
                stroke: BAR_COLOR,
                width: 0,
                points: { show: false },
                // Null hours draw no bar
                paths: uPlot.paths.bars({ size: [0.7, 40], gap: 1 }),
            },
        ],
        plugins: [tooltipPlugin(points)],
    }, [xs, ys], chartEl);
}

async function load() {
    const selected = getSelected();
    destroyChart();
    if (!selected) {
        title.textContent = 'Rainfall';
        description.hidden = true;
        showMessage('Click an area or a station on the map to see its rainfall.');
        return;
    }

    title.textContent = `${selected.name} — ${selected.label}`;
    description.hidden = false;
    showMessage('Loading rainfall…');

    const request = ++latestRequest;
    // Drop responses for an object that's no longer selected, or a panel that has closed
    const isStale = () => request !== latestRequest || getSelected() !== selected || !isOpen('graph');

    const id = await getObjectId(selected.type, selected.name);
    if (isStale()) return;
    if (id === null) {
        showMessage("Couldn't load rainfall data.");
        return;
    }

    const result = await api('GET', `/objects/${encodeURIComponent(id)}/rainfall`);
    if (isStale()) return;

    if (result.error) {
        showToast(result.error.message);
        showMessage("Couldn't load rainfall data.");
        return;
    }
    if (!Array.isArray(result.data) || result.data.length === 0) {
        showMessage(`No rainfall data available for this ${selected.type === 'hydrostation' ? 'station' : 'area'}.`);
        return;
    }
    drawChart(result.data);
}

onPanelChange('graph', open => {
    if (open) load();
    else latestRequest++;
});

onSelectedChange(() => {
    if (isOpen('graph')) load();
});
