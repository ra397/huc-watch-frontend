const STORAGE_KEY = 'hucwatch.session';

export function normalizeEmail(email) {
    return email.trim().toLowerCase();
}

function read() {
    try {
        const session = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (session && session.email && session.token && session.expires_at) return session;
    } catch {
        // Fall through: treat unreadable storage as no session
    }
    return null;
}

export function clearSession() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Nothing stored that we can reach
    }
}

export function saveSession({ email, token, expires_at }) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ email, token, expires_at }));
    } catch (err) {
        console.warn('Could not store session', err);
    }
}

// The stored session if it hasn't expired. An expired one is deleted.
export function getSession() {
    const session = read();
    if (!session) return null;
    if (!(new Date(session.expires_at) > new Date())) {
        clearSession();
        return null;
    }
    return session;
}

export function isLoggedIn() {
    return getSession() !== null;
}

// Drop an expired session left over from an earlier visit
getSession();
