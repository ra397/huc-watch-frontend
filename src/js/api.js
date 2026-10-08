import { showToast } from './toast.js';
import { getSession, clearSession } from './session.js';

const BASE_URL = '/huc-watch';
const NETWORK_ERROR = { code: 'NETWORK_ERROR', message: 'Network error, please try again.' };

// Every JSON call goes through here. Resolves to { data } or { error: { code, message } }.
// A body is an error when it contains `error`, whatever the status code.
export async function api(method, path, body, token) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers['Authorization'] = `Bearer ${token}`;

    let json;
    try {
        const res = await fetch(BASE_URL + path, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        json = await res.json();
    } catch {
        return { error: NETWORK_ERROR };
    }

    if (json && typeof json === 'object' && 'error' in json) {
        const { code = 'UNKNOWN', message = 'Something went wrong, try again later' } = json.error ?? {};
        return { error: { code, message } };
    }
    return json && typeof json === 'object' ? json : { error: NETWORK_ERROR };
}

let notVerifiedHandler = () => {};

// Called when a /notifications call finds the session missing, expired or rejected
export function onNotVerified(cb) {
    notVerifiedHandler = cb;
}

function endSession() {
    clearSession();
    notVerifiedHandler();
    showToast('Your session ended. Please verify your email again.');
}

// For /notifications: sends the stored token, and handles NOT_VERIFIED (or a session that
// has expired locally, without sending the request) before returning. Callers should not
// toast a NOT_VERIFIED error themselves.
export async function authApi(method, path, body) {
    const session = getSession();
    if (!session) {
        endSession();
        return { error: { code: 'NOT_VERIFIED', message: 'You are not verified' } };
    }
    const result = await api(method, path, body, session.token);
    if (result.error?.code === 'NOT_VERIFIED') {
        // A newer sign-in during the request means this token was already replaced
        if (getSession()?.token === session.token || !getSession()) endSession();
    }
    return result;
}
