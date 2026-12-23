export const TOKEN_KEY = 'hackamined_2_0_token';

export const getToken = (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
};

export const setToken = (token: string): void => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(TOKEN_KEY, token);
};

export const removeToken = (): void => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(TOKEN_KEY);
};

export const isAuthenticated = (): boolean => {
    return !!getToken();
};

// Concurrent responses must not override the first session navigation.
let sessionNavigationStarted = false;

export const reloadSession = (): void => {
    if (typeof window === 'undefined' || sessionNavigationStarted) return;
    sessionNavigationStarted = true;
    window.location.reload();
};

export const clearSessionAndRedirect = (destination: string): void => {
    if (typeof window === 'undefined' || sessionNavigationStarted) return;
    sessionNavigationStarted = true;
    removeToken();
    window.location.replace(destination);
};

export const ensureCurrentSession = (requestToken: string | null): boolean => {
    if (getToken() === requestToken) return true;
    reloadSession();
    return false;
};
