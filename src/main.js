import { onHucClick, setSelectedHuc } from './js/huc12.js';
import { setSelected } from './js/state.js';
import { onNotVerified } from './js/api.js';
import { isLoggedIn } from './js/session.js';
import { isOpen, openPanel, closePanel, togglePanel } from './js/panels.js';
import { openVerifyPanel } from './js/verify-panel.js';
import './js/period-selector.js';
import './js/main-legend.js';
import './js/choropleth.js';
import './js/graph-panel.js';
import './js/notify-panel.js';
import './js/historical.js';

onHucClick(selected => {
    setSelectedHuc(selected.huc12);
    setSelected(selected);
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
