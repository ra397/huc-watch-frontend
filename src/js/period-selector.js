import { PERIODS, getPeriod, setPeriod, onPeriodChange } from './state.js';

const container = document.getElementById('period-selector');

const buttons = PERIODS.map(hours => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'period-option';
    button.setAttribute('role', 'radio');
    button.dataset.hours = String(hours);
    button.textContent = `${hours} h`;
    button.addEventListener('click', () => setPeriod(hours));
    container.appendChild(button);
    return button;
});

function render() {
    const period = getPeriod();
    for (const button of buttons) {
        const active = Number(button.dataset.hours) === period;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-checked', String(active));
        button.tabIndex = active ? 0 : -1;
    }
}

container.addEventListener('keydown', e => {
    const index = PERIODS.indexOf(getPeriod());
    let next;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % PERIODS.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + PERIODS.length) % PERIODS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = PERIODS.length - 1;
    else return;
    e.preventDefault();
    setPeriod(PERIODS[next]);
    buttons[next].focus();
});

onPeriodChange(render);
render();
