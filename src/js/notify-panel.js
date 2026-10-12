import { authApi } from './api.js';
import { showToast } from './toast.js';
import { getSession } from './session.js';
import { isOpen, onPanelChange } from './panels.js';
import { PERIODS, getPeriod, setPeriod, getSelected, onPeriodChange, onSelectedChange } from './state.js';
import { formatMmAsInches, inchesToMm } from './units.js';
import { getObjectId } from './getObjectIds.js';

const DEFAULT_THRESHOLD = '2.5';
const MIN_THRESHOLD_IN = 0.01;
const MAX_THRESHOLD_IN = 393.70;
const NO_SELECTION_HINT = 'Click an area or a station on the map to add a notification';
const TYPES = ['huc12', 'hydrostation'];

const emailEl = document.getElementById('notify-email');
const listEl = document.getElementById('notify-list');
const listMessage = document.getElementById('notify-list-message');
const selectedText = document.getElementById('notify-selected-text');
const addButton = document.getElementById('notify-add');
const form = document.getElementById('notify-form');
const thresholdInput = document.getElementById('notify-threshold');
const thresholdError = document.getElementById('notify-threshold-error');
const periodSelect = document.getElementById('notify-period');
const submitButton = document.getElementById('notify-submit');
const cancelButton = document.getElementById('notify-cancel');

let notifications = [];
let listRequest = 0;
let submitInFlight = false;
const deletesInFlight = new Set();

function hoursLabel(hours) {
    return hours === 1 ? '1 hr' : `${hours} hrs`;
}

for (const hours of PERIODS) {
    periodSelect.add(new Option(hoursLabel(hours), String(hours)));
}

// ---- Saved notifications ----

function setListMessage(text) {
    listMessage.textContent = text;
    listMessage.hidden = !text;
}

function renderList() {
    listEl.replaceChildren(...notifications.map(n => {
        const li = document.createElement('li');
        li.className = 'notify-row';

        const huc = document.createElement('span');
        huc.className = 'notify-huc';
        huc.textContent = n.name;

        const threshold = document.createElement('span');
        threshold.className = 'notify-threshold';
        threshold.textContent = `${formatMmAsInches(n.threshold)} in`;

        const period = document.createElement('span');
        period.className = 'notify-period';
        period.textContent = hoursLabel(n.accumulation_period);

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn btn-danger btn-small';
        del.textContent = 'Delete';
        del.disabled = deletesInFlight.has(n.id);
        del.setAttribute('aria-label', `Delete notification for ${n.name}`);
        del.addEventListener('click', () => deleteNotification(n.id));

        li.append(huc, threshold, period, del);
        return li;
    }));
    if (listMessage.dataset.loading !== 'true') {
        setListMessage(notifications.length ? '' : 'No notifications yet.');
    }
}

async function loadList() {
    const request = ++listRequest;
    notifications = [];
    listEl.replaceChildren();
    listMessage.dataset.loading = 'true';
    setListMessage('Loading notifications…');

    const result = await authApi('GET', '/notifications');
    if (request !== listRequest || !isOpen('notify')) return;
    listMessage.dataset.loading = 'false';

    if (result.error) {
        if (result.error.code === 'NOT_VERIFIED') return;
        showToast(result.error.message);
        setListMessage("Couldn't load notifications.");
        return;
    }
    notifications = Array.isArray(result.data) ? result.data : [];
    renderList();
}

async function deleteNotification(id) {
    deletesInFlight.add(id);
    renderList();
    const result = await authApi('DELETE', `/notifications/${id}`);
    deletesInFlight.delete(id);

    if (!result.error) {
        notifications = notifications.filter(n => n.id !== id);
        renderList();
        showToast('Notification deleted');
        return;
    }
    if (result.error.code === 'NOT_VERIFIED') return;
    showToast(result.error.message);
    if (result.error.code === 'NOTIFICATION_NOT_FOUND') loadList();
    else renderList();
}

// ---- Adding a notification ----

function thresholdProblem() {
    const raw = thresholdInput.value.trim();
    if (raw === '' || thresholdInput.validity.badInput) return 'Enter a threshold in inches.';
    const inches = Number(raw);
    if (!Number.isFinite(inches) || inches < MIN_THRESHOLD_IN || inches > MAX_THRESHOLD_IN) {
        return `Threshold must be between ${MIN_THRESHOLD_IN.toFixed(2)} and ${MAX_THRESHOLD_IN.toFixed(2)} in.`;
    }
    return '';
}

function renderForm() {
    const problem = thresholdProblem();
    thresholdError.textContent = problem;
    thresholdError.hidden = !problem;
    thresholdInput.setAttribute('aria-invalid', String(Boolean(problem)));
    submitButton.disabled = Boolean(problem) || submitInFlight || !getSelected();
}

function renderSelected() {
    const selected = getSelected();
    selectedText.textContent = selected ? selected.name : NO_SELECTION_HINT;
    selectedText.classList.toggle('is-hint', !selected);
    addButton.disabled = !selected;
    addButton.title = selected
        ? `Add a notification for this ${selected.type === 'hydrostation' ? 'station' : 'area'}`
        : NO_SELECTION_HINT;
    renderForm();
}

function hideForm() {
    form.hidden = true;
}

function isNotification(data) {
    return data !== null && typeof data === 'object'
        && typeof data.id === 'number' && Number.isFinite(data.id)
        && Number.isInteger(data.object_id) && data.object_id > 0
        && typeof data.name === 'string'
        && TYPES.includes(data.type)
        && typeof data.threshold === 'number' && Number.isFinite(data.threshold)
        && Number.isInteger(data.accumulation_period);
}

async function submit() {
    const selected = getSelected();
    if (submitInFlight || thresholdProblem() || !selected) return;
    submitInFlight = true;
    renderForm();
    const objectId = await getObjectId(selected.type, selected.name);
    if (objectId === null) {
        submitInFlight = false;
        renderForm();
        showToast("Couldn't add the notification, please try again.");
        return;
    }
    const result = await authApi('POST', '/notifications', {
        object_id: objectId,
        threshold: inchesToMm(Number(thresholdInput.value)),
        accumulation_period: Number.parseInt(periodSelect.value, 10),
    });
    submitInFlight = false;
    renderForm();

    if (result.error) {
        if (result.error.code !== 'NOT_VERIFIED') showToast(result.error.message);
        return;
    }
    if (!isNotification(result.data)) {
        showToast('Unexpected response from server');
        return;
    }
    notifications.push(result.data);
    listMessage.dataset.loading = 'false';
    renderList();
    hideForm();
    thresholdInput.value = DEFAULT_THRESHOLD;
    renderForm();
    showToast('Notification added');
}

addButton.addEventListener('click', () => {
    if (!getSelected() || !form.hidden) return;
    form.hidden = false;
    renderForm();
    thresholdInput.focus();
});

cancelButton.addEventListener('click', () => {
    hideForm();
    addButton.focus();
});

thresholdInput.addEventListener('input', renderForm);
periodSelect.addEventListener('change', () => setPeriod(Number(periodSelect.value)));
form.addEventListener('submit', e => {
    e.preventDefault();
    submit();
});

function syncPeriod() {
    periodSelect.value = String(getPeriod());
}

onPeriodChange(syncPeriod);
onSelectedChange(renderSelected);

onPanelChange('notify', open => {
    if (!open) {
        listRequest++; // drop any list response still on its way
        return;
    }
    emailEl.textContent = getSession()?.email ?? '';
    renderSelected();
    loadList();
});

syncPeriod();
renderSelected();
