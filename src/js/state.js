// Shared UI state: the accumulation period and the selected object (a HUC12 or a hydrostation).
// Listeners are called after the value changes.

export const PERIODS = [1, 3, 6, 12, 24];

const state = {
    period: 1,
    // { type: 'huc12' | 'hydrostation', name, label }: name is the HUC_12 code or the
    // station's siteName, label is the HUC name or the station's town
    selected: null,
};

const listeners = { period: [], selected: [] };

export function getPeriod() {
    return state.period;
}

export function getSelected() {
    return state.selected;
}

export function setPeriod(period) {
    if (!PERIODS.includes(period) || period === state.period) return;
    state.period = period;
    listeners.period.forEach(cb => cb(period));
}

export function setSelected(selected) {
    state.selected = selected;
    listeners.selected.forEach(cb => cb(selected));
}

export function onPeriodChange(cb) {
    listeners.period.push(cb);
}

export function onSelectedChange(cb) {
    listeners.selected.push(cb);
}

export function periodLabel(hours) {
    return hours === 1 ? '1 hour' : `${hours} hours`;
}
