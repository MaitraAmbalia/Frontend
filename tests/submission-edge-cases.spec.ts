import { expect, test, type Page } from '@playwright/test';
import type { CurrentSubmission, ProjectLinks, SubmissionReceipt, SubmissionView } from '../types/submission';

const links: ProjectLinks = {
    youtubeUrl: 'https://youtu.be/abcdefghijk',
    githubUrl: 'https://github.com/example/repo',
    demoUrl: 'https://demo.example.org',
    driveUrl: 'https://drive.google.com/file/d/example/view',
};
const track = { id: 'T07', name: 'AI & Data Science' };
const receipt: SubmissionReceipt = {
    submissionId: 'edge-receipt', trackId: track.id, revision: 1,
    status: 'TRACK_SELECTED', acceptedAt: '2027-01-01T04:35:00.000Z',
};
const scope = 'hackamined-submission:edge-user:edge-team:1042';

async function setup(page: Page, selected = true) {
    let submission: CurrentSubmission | null = selected ? { receipt, links: null, exportState: 'synced' } : null;
    let role: 'LEADER' | 'MEMBER' = 'LEADER';
    let responseMode: 'success' | 'lost' | 'denied' | 'disabled' | 'rate-limit' | 'rate-limit-no-header' | 'key-conflict' = 'success';
    let limitReads = false;
    let readCount = 0;
    const writes: { key: string; body: string }[] = [];
    const accepted = new Map<string, SubmissionReceipt>();

    await page.route('**/test-api/**', async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/user/me')) return route.fulfill({ json: { data: { user: {
            id: 'edge-user', teamId: { id: 'edge-team', teamCode: '1042' }, fullName: 'Edge User', registrationStatus: 'REGISTERED',
        } } } });
        if (path.endsWith('/submissions/me')) {
            readCount++;
            if (limitReads) return route.fulfill({ status: 429, headers: { 'Retry-After': '6' }, json: { message: 'Rate limited' } });
            const view: SubmissionView = {
                serverTime: '2027-01-01T05:00:00.000Z',
                windows: { selectionOpen: '2027-01-01T04:30:00Z', selectionClose: '2027-01-01T12:30:00Z',
                    finalOpen: '2027-01-01T04:30:00Z', finalClose: '2027-01-03T04:30:00Z' },
                paused: false, reason: null,
                team: { teamCode: '1042', name: 'Circuit Crew', leader: 'Asha', memberCount: 3, role },
                tracks: [track], canSelect: role === 'LEADER' && !submission, canSubmit: role === 'LEADER' && !!submission, submission,
            };
            return route.fulfill({ json: { data: view } });
        }
        if (path.endsWith('/final')) {
            const request = route.request();
            const key = request.headers()['idempotency-key'];
            writes.push({ key, body: request.postData()! });
            if (responseMode === 'denied' || role === 'MEMBER') return route.fulfill({ status: 403, json: { code: 'TEAM_ACCESS', message: 'Team access changed.' } });
            if (responseMode === 'disabled') return route.fulfill({ status: 404, json: { code: 'SUBMISSIONS_DISABLED', message: 'Unavailable' } });
            if (responseMode === 'key-conflict') return route.fulfill({ status: 409, json: { code: 'KEY_REUSED', message: 'Key already used' } });
            if (responseMode === 'rate-limit-no-header') {
                responseMode = 'success';
                return route.fulfill({ status: 429, json: { code: 'WRITE_LIMIT', message: 'Rate limited' } });
            }
            if (responseMode === 'rate-limit') {
                responseMode = 'success';
                return route.fulfill({ status: 429, headers: { 'Retry-After': '6' }, json: { code: 'WRITE_LIMIT', message: 'Rate limited' } });
            }
            const previous = accepted.get(key);
            if (previous) return route.fulfill({ json: { data: { receipt: previous, replay: true } } });
            const payload = request.postDataJSON();
            expect(payload.expectedRevision).toBe(submission?.receipt.revision);
            const result: SubmissionReceipt = { ...receipt, revision: payload.expectedRevision + 1, status: 'SUBMITTED' };
            submission = { receipt: result, links, exportState: 'pending' };
            accepted.set(key, result);
            if (responseMode === 'lost') {
                responseMode = 'success';
                return route.abort('failed');
            }
            return route.fulfill({ json: { data: { receipt: result, replay: false, exportState: 'pending' } } });
        }
        return route.fulfill({ status: 404, json: { message: 'Unexpected test route' } });
    });
    await page.goto('/contact');
    await page.evaluate(() => localStorage.setItem('hackamined_2_0_token', 'edge-session'));
    await page.goto('/dashboard/submission');

    return {
        writes,
        setMode: (mode: typeof responseMode) => { responseMode = mode; },
        setRole: (value: typeof role) => { role = value; },
        setRateLimitedReads: (value: boolean) => { limitReads = value; },
        countReads: () => readCount,
        selectElsewhere: () => { submission = { receipt, links: null, exportState: 'synced' }; },
    };
}

async function submit(page: Page) {
    for (const [field, value] of Object.entries(links)) await page.locator('#' + field).fill(value);
    await page.getByRole('button', { name: 'Review submission' }).click();
    await page.getByRole('button', { name: 'Submit project', exact: true }).click();
}

test('another tab confirms the track and resuming visibility initializes the final revision', async ({ page }) => {
    const scenario = await setup(page, false);
    await expect(page.getByRole('heading', { name: 'Select your track' })).toBeVisible();
    scenario.selectElsewhere();
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByRole('heading', { name: 'Submit your project' })).toBeVisible();
    await submit(page);
    await expect(page.getByRole('heading', { name: 'Project accepted' })).toBeVisible();
    expect(JSON.parse(scenario.writes[0].body).expectedRevision).toBe(1);
});

test('write cooldown remains enforced after reloading and replay keeps the same key', async ({ page }) => {
    const scenario = await setup(page);
    scenario.setMode('rate-limit');
    await submit(page);
    await expect(page.getByRole('button', { name: 'Waiting for retry limit…' })).toBeDisabled();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Waiting for retry limit…' })).toBeDisabled();
    expect(scenario.writes).toHaveLength(1);
    await page.getByRole('button', { name: 'Retry same request' }).click({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Project accepted' })).toBeVisible();
    expect(scenario.writes[0]).toEqual(scenario.writes[1]);
});

test('a rate-limited status refresh blocks further reads and persists the cooldown', async ({ page }) => {
    const scenario = await setup(page, false);
    await expect(page.getByRole('heading', { name: 'Select your track' })).toBeVisible();
    scenario.setRateLimitedReads(true);
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await expect(page.locator('main').getByRole('alert')).toContainText('Too many requests');
    await expect(page.getByRole('button', { name: 'Please wait…' })).toBeDisabled();
    const reads = scenario.countReads();
    await page.evaluate(() => { window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); });
    expect(scenario.countReads()).toBe(reads);
    scenario.setRateLimitedReads(false);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Please wait…' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Refresh status' })).toBeEnabled({ timeout: 15_000 });
});

test('malformed local draft is discarded safely instead of crashing the form', async ({ page }) => {
    await setup(page);
    await expect(page.getByRole('heading', { name: 'Submit your project' })).toBeVisible();
    await page.evaluate(key => sessionStorage.setItem(key, JSON.stringify({ operation: {}, links: { demoUrl: null }, expectedRevision: "1" })), scope);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Submit your project' })).toBeVisible();
    await expect(page.locator('#demoUrl')).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Retry same request' })).toHaveCount(0);
});

test('leadership loss hides recovery but retains the exact operation until authority returns', async ({ page }) => {
    const scenario = await setup(page);
    scenario.setMode('lost');
    await submit(page);
    await expect(page.getByRole('button', { name: 'Retry same request' })).toBeVisible();
    scenario.setRole('MEMBER');
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await expect(page.getByText('Recovery is available to the current team leader.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry same request' })).toHaveCount(0);
    expect(scenario.writes).toHaveLength(1);
    await page.reload();
    await expect(page.getByText('Your original request is preserved.')).toBeVisible();
    scenario.setRole('LEADER');
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await page.getByRole('button', { name: 'Retry same request' }).click();
    await expect(page.getByRole('button', { name: 'Retry same request' })).toHaveCount(0);
    expect(scenario.writes).toHaveLength(2);
    expect(scenario.writes[0]).toEqual(scenario.writes[1]);
});

test('a denied replay retains the original key for a later authorized recovery', async ({ page }) => {
    const scenario = await setup(page);
    scenario.setMode('lost');
    await submit(page);
    await expect(page.getByRole('button', { name: 'Retry same request' })).toBeVisible();
    scenario.setMode('denied');
    await page.getByRole('button', { name: 'Retry same request' }).click();
    await expect(page.locator('main').getByRole('alert')).toContainText('The original recovery request has been kept.');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Retry same request' })).toBeVisible();
    scenario.setMode('success');
    await page.getByRole('button', { name: 'Retry same request' }).click();
    await expect(page.getByRole('button', { name: 'Retry same request' })).toHaveCount(0);
    expect(scenario.writes).toHaveLength(3);
    expect(scenario.writes[0]).toEqual(scenario.writes[1]);
    expect(scenario.writes[0]).toEqual(scenario.writes[2]);
});

test('feature disabled during replay keeps the original recovery request', async ({ page }) => {
    const scenario = await setup(page);
    scenario.setMode('lost');
    await submit(page);
    await expect(page.getByRole('button', { name: 'Retry same request' })).toBeVisible();
    scenario.setMode('disabled');
    await page.getByRole('button', { name: 'Retry same request' }).click();
    await expect(page.locator('main').getByRole('alert')).toContainText('The original recovery request has been kept.');
    scenario.setMode('success');
    await page.getByRole('button', { name: 'Retry same request' }).click();
    await expect(page.getByRole('button', { name: 'Retry same request' })).toHaveCount(0);
    expect(scenario.writes).toHaveLength(3);
    expect(scenario.writes[0]).toEqual(scenario.writes[2]);
});

test('key conflict can be deliberately dismissed without another server write', async ({ page }) => {
    const scenario = await setup(page);
    scenario.setMode('lost');
    await submit(page);
    await expect(page.getByRole('button', { name: 'Retry same request' })).toBeVisible();
    scenario.setMode('key-conflict');
    await page.getByRole('button', { name: 'Retry same request' }).click();
    await page.getByRole('button', { name: 'Dismiss saved request' }).click();
    await expect(page.getByRole('dialog', { name: 'Dismiss saved recovery?' })).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss recovery', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Retry same request' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Project accepted' })).toBeVisible();
    expect(scenario.writes).toHaveLength(2);
});

test('a cross-origin 429 without an exposed retry header uses a retained conservative cooldown', async ({ page }) => {
    const scenario = await setup(page);
    scenario.setMode('rate-limit-no-header');
    await submit(page);
    await expect(page.getByRole('button', { name: 'Waiting for retry limit…' })).toBeDisabled();
    const deadline = await page.evaluate(key => JSON.parse(sessionStorage.getItem(key) || '{}').retryUntil - Date.now(), scope);
    expect(deadline).toBeGreaterThan(50_000);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Waiting for retry limit…' })).toBeDisabled();
    expect(scenario.writes).toHaveLength(1);
});

test('the final-window boundary refresh is not postponed by editing inputs', async ({ page }) => {
    await setup(page);
    const close = Date.now() + 4000;
    let reads = 0;
    await page.route('**/test-api/submissions/me', route => {
        reads++;
        const now = Date.now();
        const view: SubmissionView = {
            serverTime: new Date(now).toISOString(),
            windows: {
                selectionOpen: new Date(close - 3_600_000).toISOString(),
                selectionClose: new Date(close + 3_600_000).toISOString(),
                finalOpen: new Date(close - 3_600_000).toISOString(),
                finalClose: new Date(close).toISOString(),
            },
            paused: false, reason: null,
            team: { teamCode: '1042', name: 'Circuit Crew', leader: 'Asha', role: 'LEADER', memberCount: 3 },
            tracks: [track], canSelect: false, canSubmit: now < close,
            submission: { receipt, links: null, exportState: 'synced' },
        };
        return route.fulfill({ json: { data: view } });
    });
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await expect(page.getByRole('heading', { name: 'Submit your project' })).toBeVisible();
    for (let i = 0; i < 4; i++) {
        await page.locator('#demoUrl').fill('https://demo.example.org/' + i);
        await page.waitForTimeout(650);
    }
    await expect(page.getByText('The project submission window has closed.')).toBeVisible({ timeout: 2500 });
    expect(reads).toBeGreaterThanOrEqual(2);
});
