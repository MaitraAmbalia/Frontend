import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const tokenKey = 'hackamined_2_0_token';
const oldToken = 'synthetic-account-a';
const newToken = 'synthetic-account-b';

function profile(name: string, status: 'PENDING' | 'REGISTERED' = 'REGISTERED') {
    return {
        id: name, fullName: name, email: 'demo@example.test', college: 'Demo College',
        graduationYear: 2027, registrationStatus: status, isTeamLeader: false,
    };
}

async function seedSession(page: Page) {
    await page.goto('/contact');
    await page.evaluate(({ key, token }) => localStorage.setItem(key, token), { key: tokenKey, token: oldToken });
}

async function delayOldProfile(context: BrowserContext) {
    let release!: () => void;
    let started!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const requestStarted = new Promise<void>(resolve => { started = resolve; });
    await context.route('**/test-api/**', async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/event')) return route.fulfill({ json: { registrationsOpen: true, teamsOpen: true } });
        if (path.endsWith('/user/me')) {
            const authorization = route.request().headers().authorization;
            if (authorization === 'Bearer ' + oldToken) {
                started();
                await pending;
                // A hard refresh can cancel the request before its response arrives.
                try { await route.fulfill({ json: { data: { user: profile('Account A', 'PENDING') } } }); } catch { /* cancelled */ }
                return;
            }
            return route.fulfill({ json: { data: { user: profile('Account B') } } });
        }
        return route.fulfill({ status: 404, json: { message: 'Unexpected test route' } });
    });
    return { release, requestStarted };
}

test('a delayed pending-profile response cannot open registration for a new account in another tab', async ({ page, context }) => {
    const { release, requestStarted } = await delayOldProfile(context);
    await seedSession(page);
    await page.goto('/dashboard');
    await requestStarted;
    const secondPage = await context.newPage();
    await secondPage.goto('/contact');
    await secondPage.evaluate(({ key, token }) => localStorage.setItem(key, token), { key: tokenKey, token: newToken });
    release();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText('Welcome back, Account B!')).toBeVisible();
    await expect(page.getByText('Personal Information')).toHaveCount(0);
    await expect(page.getByText('Account A', { exact: true })).toHaveCount(0);
});

test('a delayed registration profile response is discarded even without a cross-tab storage event', async ({ page, context }) => {
    const { release, requestStarted } = await delayOldProfile(context);
    await seedSession(page);
    await page.goto('/register');
    await requestStarted;
    await page.evaluate(({ key, token }) => localStorage.setItem(key, token), { key: tokenKey, token: newToken });
    release();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText('Welcome back, Account B!')).toBeVisible();
    await expect(page.getByText('Personal Information')).toHaveCount(0);
});

test('signing out in another tab clears the protected dashboard', async ({ page, context }) => {
    await context.route('**/test-api/**', route => route.fulfill({
        json: new URL(route.request().url()).pathname.endsWith('/event')
            ? { registrationsOpen: true, teamsOpen: true }
            : { data: { user: profile('Account A') } },
    }));
    await seedSession(page);
    await page.goto('/dashboard');
    await expect(page.getByText('Welcome back, Account A!')).toBeVisible();
    const secondPage = await context.newPage();
    await secondPage.goto('/contact');
    await secondPage.evaluate(key => localStorage.removeItem(key), tokenKey);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText('Welcome back, Account A!')).toHaveCount(0);
});

test('a public API 401 does not invalidate a valid dashboard session', async ({ page, context }) => {
    await context.route('**/test-api/**', route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/event')) return route.fulfill({ status: 401, json: { message: 'Unavailable' } });
        return route.fulfill({ json: { data: { user: profile('Account A') } } });
    });
    await seedSession(page);
    await page.goto('/dashboard');
    await expect(page.getByText('Welcome back, Account A!')).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard$/);
    expect(await page.evaluate(key => localStorage.getItem(key), tokenKey)).toBe(oldToken);
});

test('a current session 401 redirects to sign-in and removes its own token', async ({ page, context }) => {
    await context.route('**/test-api/**', route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/event')) return route.fulfill({ json: { registrationsOpen: true, teamsOpen: true } });
        return route.fulfill({ status: 401, json: { message: 'Expired' } });
    });
    await seedSession(page);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?reason=session-expired$/);
    await expect(page.getByText('Your session has expired. Please sign in again.')).toBeVisible();
    expect(await page.evaluate(key => localStorage.getItem(key), tokenKey)).toBeNull();
});

test('a delayed 401 for account A cannot sign out account B', async ({ page, context }) => {
    let started!: () => void;
    let release!: () => void;
    const requestStarted = new Promise<void>(resolve => { started = resolve; });
    const wait = new Promise<void>(resolve => { release = resolve; });
    await context.route('**/test-api/**', async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/event')) return route.fulfill({ json: { registrationsOpen: true, teamsOpen: true } });
        if (route.request().headers().authorization === 'Bearer ' + oldToken) {
            started();
            await wait;
            return route.fulfill({ status: 401, json: { message: 'Old session expired' } });
        }
        return route.fulfill({ json: { data: { user: profile('Account B') } } });
    });
    await seedSession(page);
    await page.goto('/dashboard');
    await requestStarted;
    await page.evaluate(({ key, token }) => localStorage.setItem(key, token), { key: tokenKey, token: newToken });
    release();
    await expect(page.getByText('Welcome back, Account B!')).toBeVisible();
    expect(await page.evaluate(key => localStorage.getItem(key), tokenKey)).toBe(newToken);
});

test('stale team data is discarded when the authenticated account changes', async ({ page, context }) => {
    let started!: () => void;
    let release!: () => void;
    const requestStarted = new Promise<void>(resolve => { started = resolve; });
    const wait = new Promise<void>(resolve => { release = resolve; });
    await context.route('**/test-api/**', async route => {
        const path = new URL(route.request().url()).pathname;
        const oldAccount = route.request().headers().authorization === 'Bearer ' + oldToken;
        if (path.endsWith('/event')) return route.fulfill({ json: { registrationsOpen: true, teamsOpen: true } });
        if (path.endsWith('/user/me')) return route.fulfill({ json: { data: { user: profile(oldAccount ? 'Account A' : 'Account B') } } });
        if (oldAccount) {
            started();
            await wait;
            return route.fulfill({ json: { data: { team: {
                id: 'team-a', name: 'Private team A', leaderId: 'Account A', members: [], status: 'OPEN',
            }, invitations: [] } } });
        }
        return route.fulfill({ status: 403, json: { message: 'You do not belong to this team' } });
    });
    await seedSession(page);
    await page.goto('/team/team-a');
    await requestStarted;
    await page.evaluate(({ key, token }) => localStorage.setItem(key, token), { key: tokenKey, token: newToken });
    release();
    await expect(page.getByText('You do not belong to this team')).toBeVisible();
    await expect(page.getByText('Private team A')).toHaveCount(0);
});
