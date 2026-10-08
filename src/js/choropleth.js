import { api } from './api.js';
import { showToast } from './toast.js';
import { setFillColors } from './huc12.js';
import { getPeriod, onPeriodChange } from './state.js';
import { colorIndexFor, millimetersDefaultColors } from './units.js';

const FILL_ALPHA = Math.round(0.7 * 255);

let latestRequest = 0;

// Colors every HUC by its total over the current period. A failed request keeps the
// previous coloring; a response for a period that's no longer current is dropped.
async function refresh() {
    const period = getPeriod();
    const request = ++latestRequest;
    const result = await api('GET', `/hucs/rainfall?hours=${period}`);
    if (request !== latestRequest || period !== getPeriod()) return;

    if (result.error) {
        showToast(result.error.message);
        return;
    }

    const colors = new Map();
    const { latest_timestamp, hucs } = result.data ?? {};
    if (latest_timestamp !== null && Array.isArray(hucs)) {
        for (const { huc12, accumulation_mm } of hucs) {
            const index = typeof accumulation_mm === 'number' ? colorIndexFor(accumulation_mm) : -1;
            if (index < 0) continue;
            const [r, g, b] = millimetersDefaultColors[index];
            colors.set(huc12, [r, g, b, FILL_ALPHA]);
        }
    }
    setFillColors(colors);
}

onPeriodChange(refresh);
refresh();
