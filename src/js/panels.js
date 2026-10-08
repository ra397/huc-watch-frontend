// Panel visibility and the icons that mirror it: an icon is on exactly when its panel is open.
// Panels in group 2 are mutually exclusive.

const panels = {
    graph: { panel: 'panel-graph', icon: 'icon-graph', group: 1 },
    verify: { panel: 'panel-verify', icon: 'icon-user', group: 2 },
    notify: { panel: 'panel-notify', icon: 'icon-notify', group: 2 },
};

const listeners = { graph: [], verify: [], notify: [] };

for (const [name, p] of Object.entries(panels)) {
    p.panelEl = document.getElementById(p.panel);
    p.iconEl = document.getElementById(p.icon);
    p.panelEl.querySelector('[data-close]').addEventListener('click', () => closePanel(name));
}

function setOpen(name, open) {
    const p = panels[name];
    if (isOpen(name) === open) return;
    p.panelEl.hidden = !open;
    p.iconEl.classList.toggle('is-on', open);
    p.iconEl.setAttribute('aria-pressed', String(open));
    listeners[name].forEach(cb => cb(open));
}

export function isOpen(name) {
    return !panels[name].panelEl.hidden;
}

export function openPanel(name) {
    const { group } = panels[name];
    if (group === 2) {
        for (const [other, p] of Object.entries(panels)) {
            if (other !== name && p.group === 2) setOpen(other, false);
        }
    }
    setOpen(name, true);
}

export function closePanel(name) {
    setOpen(name, false);
}

export function togglePanel(name) {
    if (isOpen(name)) closePanel(name);
    else openPanel(name);
}

// cb(open) runs whenever the panel opens or closes
export function onPanelChange(name, cb) {
    listeners[name].push(cb);
}
