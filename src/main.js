import { onHucClick, setSelectedHuc } from './js/huc12.js';
import { onStationClick, setSelectedStation } from './js/hydrostations.js';
import { setSelected, onSelectedChange } from './js/state.js';
import { onNotVerified } from './js/api.js';
import { isLoggedIn } from './js/session.js';
import { isOpen, openPanel, closePanel, togglePanel } from './js/panels.js';
import { openVerifyPanel } from './js/verify-panel.js';
import { setLsrLayer } from './js/layerManager.js';
import './js/period-selector.js';
import './js/main-legend.js';
import './js/layer-panel.js';
import './js/choropleth.js';
import './js/graph-panel.js';
import './js/notify-panel.js';
import './js/historical.js';

// HUC12s and hydrostations share one selection: highlighting either clears the other
onHucClick(setSelected);
onStationClick(setSelected);
onSelectedChange(selected => {
    setSelectedHuc(selected?.type === 'huc12' ? selected.name : null);
    setSelectedStation(selected?.type === 'hydrostation' ? selected.name : null);
});

document.getElementById('icon-graph').addEventListener('click', () => togglePanel('graph'));

document.getElementById('icon-user').addEventListener('click', () => {
    if (isOpen('verify')) closePanel('verify');
    else openVerifyPanel();
});

document.getElementById('icon-notify').addEventListener('click', () => {
    if (!isLoggedIn()) {
        // Logged out: sign in first, then continue to notifications
        openVerifyPanel({ fromNotifications: true });
    } else {
        togglePanel('notify');
    }
});

// A /notifications call found the session gone: back to the email step
onNotVerified(() => {
    closePanel('notify');
    openVerifyPanel({ fromNotifications: true });
});

const { createLSRLayer } = await import('./js/localStormReport.js');
const lsr = await createLSRLayer(map);
const today = new Date().toISOString().split('T')[0]; // yyyy-mm-dd format
lsr.showDate(today);
setLsrLayer(lsr);