import { api } from './api.js';
import { showToast } from './toast.js';
import { getSession, saveSession, normalizeEmail } from './session.js';
import { openPanel, closePanel, onPanelChange } from './panels.js';

const CODE_LENGTH = 6;
const RATE_LIMIT_MS = 10 * 60 * 1000;

const emailInput = document.getElementById('verify-email');
const requestButton = document.getElementById('verify-request');
const emailError = document.getElementById('verify-email-error');
const requestError = document.getElementById('verify-request-error');
const codeGroup = document.getElementById('verify-code');
const enterButton = document.getElementById('verify-enter');

// Emails a code was requested for during this page load
const codeRequestedFor = new Set();
// Email -> time until which Request Code stays disabled
const rateLimitedUntil = new Map();

let requestInFlight = false;
let enterInFlight = false;
let openedFromNotifications = false;
// Whether the panel last showed the logged-in state, to notice a switch between the two
let shownLoggedIn = false;

const codeInputs = Array.from({ length: CODE_LENGTH }, (_, i) => {
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = i === 0 ? 'one-time-code' : 'off';
    input.maxLength = CODE_LENGTH; // lets a pasted or autofilled code arrive whole; trimmed on input
    input.className = 'code-input';
    input.setAttribute('aria-label', `Digit ${i + 1}`);
    codeGroup.appendChild(input);
    return input;
});

function currentEmail() {
    return normalizeEmail(emailInput.value);
}

function isRateLimited(email) {
    return (rateLimitedUntil.get(email) ?? 0) > Date.now();
}

function code() {
    return codeInputs.map(input => input.value).join('');
}

function showError(el, text) {
    el.textContent = text ?? '';
    el.hidden = !text;
}

function render() {
    const email = currentEmail();
    const session = getSession();
    const sameAsStored = session !== null && email === session.email;
    const rateLimited = isRateLimited(email);

    requestButton.disabled = requestInFlight || sameAsStored || rateLimited;
    showError(requestError, rateLimited ? 'Too many requests, try again later.' : '');

    const codeEnabled = codeRequestedFor.has(email);
    codeInputs.forEach(input => { input.disabled = !codeEnabled; });
    enterButton.disabled = !codeEnabled || enterInFlight || code().length !== CODE_LENGTH;
}

function clearCode() {
    codeInputs.forEach(input => { input.value = ''; });
}

// Fills fields from `index` onward with the digits in `text`
function fillFrom(index, text) {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH - index);
    [...digits].forEach((digit, offset) => { codeInputs[index + offset].value = digit; });
    return index + digits.length;
}

codeInputs.forEach((input, i) => {
    input.addEventListener('input', e => {
        const typed = e.inputType === 'insertText' ? (e.data ?? '').replace(/\D/g, '') : null;
        const digits = input.value.replace(/\D/g, '');
        if (typed !== null && typed.length <= 1) {
            // One key press: a digit replaces the field, anything else is dropped
            input.value = typed || digits.slice(0, 1);
            if (typed && i < CODE_LENGTH - 1) codeInputs[i + 1].focus();
        } else if (digits.length > 1) {
            // Autofill or a multi-character insert: spread it over the following fields
            const next = fillFrom(i, digits);
            codeInputs[Math.min(next, CODE_LENGTH - 1)].focus();
        } else {
            input.value = digits;
            if (digits && i < CODE_LENGTH - 1) codeInputs[i + 1].focus();
        }
        render();
    });

    input.addEventListener('keydown', e => {
        if (e.key === 'Backspace' && input.value === '' && i > 0) {
            e.preventDefault();
            codeInputs[i - 1].value = '';
            codeInputs[i - 1].focus();
            render();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (!enterButton.disabled) submitCode();
        } else if (e.key === 'ArrowLeft' && i > 0) {
            e.preventDefault();
            codeInputs[i - 1].focus();
        } else if (e.key === 'ArrowRight' && i < CODE_LENGTH - 1) {
            e.preventDefault();
            codeInputs[i + 1].focus();
        }
    });

    input.addEventListener('paste', e => {
        e.preventDefault();
        const text = (e.clipboardData?.getData('text') ?? '').trim();
        if (/^\d{6}$/.test(text)) {
            fillFrom(0, text);
            codeInputs[CODE_LENGTH - 1].focus();
        }
        render();
    });

    input.addEventListener('focus', () => input.select());
});

emailInput.addEventListener('input', () => {
    showError(emailError, '');
    render();
});

emailInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !requestButton.disabled) requestCode();
});

async function requestCode() {
    const email = currentEmail();
    requestInFlight = true;
    showError(emailError, '');
    render();
    const result = await api('POST', '/verifications', { email });
    requestInFlight = false;

    if (!result.error) {
        codeRequestedFor.add(email);
        showToast(`Code sent to ${email}`);
        clearCode();
        render();
        if (currentEmail() === email) codeInputs[0].focus();
        return;
    }

    switch (result.error.code) {
        case 'INVALID_EMAIL':
        case 'VALIDATION_ERROR':
            showError(emailError, result.error.message);
            break;
        case 'RATE_LIMITED':
            rateLimitedUntil.set(email, Date.now() + RATE_LIMIT_MS);
            setTimeout(render, RATE_LIMIT_MS + 50);
            break;
        default: // EMAIL_SEND_FAILED, network and server errors
            showToast(result.error.message);
    }
    render();
}

async function submitCode() {
    const email = currentEmail();
    enterInFlight = true;
    render();
    const result = await api('POST', '/sessions', { email, code: code() });
    enterInFlight = false;

    if (!result.error) {
        const { token, expires_at } = result.data ?? {};
        if (typeof token !== 'string' || typeof expires_at !== 'string') {
            showToast('Unexpected response from server');
            render();
            return;
        }
        saveSession({ email, token, expires_at });
        clearCode();
        showToast(`Signed in as ${email}`);
        const thenOpenNotifications = openedFromNotifications;
        closePanel('verify');
        if (thenOpenNotifications) openPanel('notify');
        return;
    }

    showToast(result.error.message);
    if (result.error.code === 'INVALID_CODE') {
        clearCode();
        render();
        codeInputs[0].focus();
        return;
    }
    render();
}

requestButton.addEventListener('click', requestCode);
enterButton.addEventListener('click', submitCode);

// Opens the panel. `fromNotifications` means a successful sign-in continues to the
// Notification Management Panel.
export function openVerifyPanel({ fromNotifications = false } = {}) {
    openedFromNotifications = fromNotifications;
    openPanel('verify');
}

onPanelChange('verify', open => {
    if (!open) return;
    const session = getSession();
    if (session) {
        // State 2: show the signed-in email
        emailInput.value = session.email;
        showError(emailError, '');
    } else if (shownLoggedIn) {
        // Back to State 1 after the session ended
        emailInput.value = '';
        showError(emailError, '');
        clearCode();
    }
    shownLoggedIn = session !== null;
    render();
    emailInput.focus();
});
