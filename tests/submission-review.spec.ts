import { expect, test, type Page } from '@playwright/test';
import { validateLink } from '../lib/submissions/validation';
import type { ProjectLinks, SubmissionView } from '../types/submission';

const tracks = [{ id: 'T07', name: 'AI & Data Science' }];
const windows = { selectionOpen: '2027-01-01T04:30:00Z', selectionClose: '2027-01-01T12:30:00Z',
    finalOpen: '2027-01-01T04:30:00Z', finalClose: '2027-01-03T04:30:00Z' };
const links: ProjectLinks = {
    youtubeUrl: 'https://youtu.be/abcdefghijk',
    githubUrl: 'https://github.com/example/repo',
    demoUrl: 'https://demo.example.org',
    driveUrl: 'https://drive.google.com/file/d/example/view?usp=sharing',
};

async function seed(page: Page, route: string) {
    await page.goto('/contact');
    await page.evaluate(() => localStorage.setItem('hackamined_2_0_token', 'synthetic-review-session'));
    await page.goto(route);
}

function makeView(code: string, selected: boolean, phase: 'open' | 'paused' | 'closed' = 'open'): SubmissionView {
    return {
        serverTime: phase === 'closed' ? '2027-01-04T05:00:00Z' : '2027-01-01T05:00:00Z',
        windows, paused: phase === 'paused', reason: null,
        team: { teamCode: code, name: 'Team ' + code, leader: 'Asha', role: 'LEADER', memberCount: 3 },
        tracks, canSelect: phase === 'open' && !selected, canSubmit: phase === 'open' && selected,
        submission: selected ? {
            receipt: { submissionId: 'receipt-' + code, trackId: 'T07', revision: 1, status: 'TRACK_SELECTED',
                acceptedAt: '2027-01-01T04:35:00Z' },
            links: null, exportState: 'synced',
        } : null,
    };
}

async function setupTeamSwitch(page: Page, selected: boolean) {
    let teamCode = '1042';
    const writes: unknown[] = [];
    await page.route('**/test-api/**', async route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (path.endsWith('/user/me')) return route.fulfill({ json: { data: { user: {
            id: 'same-account', fullName: 'Asha', teamId: { id: 'team-' + teamCode, teamCode },
            registrationStatus: 'REGISTERED',
        } } } });
        if (path.endsWith('/submissions/me')) return route.fulfill({ json: { data: makeView(teamCode, selected) } });
        if (request.method() === 'PUT') {
            writes.push(request.postDataJSON());
            return route.fulfill({ status: 500, json: { message: 'Unexpected mutation' } });
        }
        return route.fulfill({ status: 404, json: { message: 'Not found' } });
    });
    await seed(page, '/dashboard/submission');
    return { changeTeam: (code: string) => { teamCode = code; }, writes };
}

test('switching teams at the same revision closes final review and isolates drafts', async ({ page }) => {
    const { changeTeam, writes } = await setupTeamSwitch(page, true);
    await expect(page.getByRole('heading', { name: 'Submit your project' })).toBeVisible();
    for (const [field, value] of Object.entries(links)) await page.locator('#' + field).fill(value);
    await page.getByRole('button', { name: 'Review submission' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    changeTeam('9999');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByRole('heading', { name: 'Team 9999' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#youtubeUrl')).toHaveValue('');
    expect(writes).toHaveLength(0);
    changeTeam('1042');
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await expect(page.getByRole('heading', { name: 'Team 1042' })).toBeVisible();
    await expect(page.locator('#youtubeUrl')).toHaveValue(links.youtubeUrl);
});

test('changed team is checked again before dispatch even without a focus refresh', async ({ page }) => {
    const { changeTeam, writes } = await setupTeamSwitch(page, true);
    await expect(page.getByRole('heading', { name: 'Submit your project' })).toBeVisible();
    for (const [field, value] of Object.entries(links)) await page.locator('#' + field).fill(value);
    await page.getByRole('button', { name: 'Review submission' }).click();
    changeTeam('9999');
    await page.getByRole('button', { name: 'Submit project', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Team 9999' })).toBeVisible();
    await expect(page.locator('#youtubeUrl')).toHaveValue('');
    expect(writes).toHaveLength(0);
});

test('unconfirmed track is isolated between teams and restored for the original team', async ({ page }) => {
    const { changeTeam, writes } = await setupTeamSwitch(page, false);
    await page.getByRole('radio', { name: /AI & Data Science/ }).check();
    await page.getByRole('button', { name: 'Review selection' }).click();
    changeTeam('9999');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByRole('heading', { name: 'Team 9999' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('radio', { name: /AI & Data Science/ })).not.toBeChecked();
    expect(writes).toHaveLength(0);
    changeTeam('1042');
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await expect(page.getByRole('heading', { name: 'Team 1042' })).toBeVisible();
    await expect(page.getByRole('radio', { name: /AI & Data Science/ })).toBeChecked();
});

test('provider URL patterns match the documented backend validator', () => {
    const examples: { field: keyof ProjectLinks; value: string; valid: boolean }[] = [
        { field: 'githubUrl', value: 'https://github.com/example/repo%20test', valid: false },
        { field: 'githubUrl', value: 'https://github.com/example/repo.git/', valid: true },
        { field: 'githubUrl', value: 'https://github.com/example/repo/tree/main', valid: false },
        { field: 'githubUrl', value: 'https://github.com:998/example/repo', valid: false },
        { field: 'githubUrl', value: 'https://github.com/example_/repo', valid: false },
        { field: 'driveUrl', value: 'https://drive.google.com/file/d/demo/edit', valid: false },
        { field: 'driveUrl', value: 'https://drive.google.com/file/d/demo/preview', valid: true },
        { field: 'driveUrl', value: 'https://drive.google.com/drive/u/1/folders/example_123', valid: true },
        { field: 'driveUrl', value: 'https://drive.google.com/drive/u/a/folders/example', valid: false },
        { field: 'driveUrl', value: 'https://drive.google.com/open?id=example-123', valid: true },
        { field: 'driveUrl', value: 'https://drive.google.com/open?id=example%20bad', valid: false },
        { field: 'youtubeUrl', value: 'https://youtu.be/aBcDeFgHiJ_', valid: true },
        { field: 'youtubeUrl', value: 'https://www.youtube.com/watch?v=abcdefghijk', valid: true },
        { field: 'youtubeUrl', value: 'https://youtube.com.example.org/watch?v=abcdefghijk', valid: false },
        { field: 'youtubeUrl', value: 'https://youtube.com/shorts/abcdefghijk/extra', valid: false },
        { field: 'demoUrl', value: 'https:demo.example.org', valid: false },
        { field: 'demoUrl', value: 'https://demo.example.org:8443', valid: true },
        { field: 'demoUrl', value: 'https://x:y@demo.example.org', valid: false },
        { field: 'demoUrl', value: 'https://demo.example.org/' + 'x'.repeat(2048), valid: false },
    ];
    for (const { field, value, valid } of examples) {
        expect(validateLink(field, value) === undefined, value).toBe(valid);
    }
});

test('invalid GitHub and Drive links show inline errors before review opens', async ({ page }) => {
    const { writes } = await setupTeamSwitch(page, true);
    for (const [field, value] of Object.entries(links)) await page.locator('#' + field).fill(value);
    await page.locator('#githubUrl').fill('https://github.com/example/repo%20test');
    await page.locator('#driveUrl').fill('https://drive.google.com/file/d/demo/edit');
    await page.getByRole('button', { name: 'Review submission' }).click();
    await expect(page.locator('#githubUrl-error')).toBeVisible();
    await expect(page.locator('#driveUrl-error')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(writes).toHaveLength(0);
});

for (const phase of ['disabled', 'paused', 'closed', 'open'] as const) {
    test(`dashboard submission entry handles ${phase} feature state`, async ({ page }) => {
        await page.route('**/test-api/**', route => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith('/event')) return route.fulfill({ json: { registrationsOpen: true, teamsOpen: false } });
            if (path.endsWith('/user/me')) return route.fulfill({ json: { data: { user: {
                id: 'demo-user', fullName: 'Asha', email: 'test@example.test', college: 'Demo University',
                registrationStatus: 'REGISTERED', teamId: { id: 'team-1042', teamCode: '1042' }, isTeamLeader: true,
            } } } });
            if (path.endsWith('/team/team-1042')) return route.fulfill({ json: { data: {
                team: { id: 'team-1042', name: 'Circuit Crew', teamCode: '1042', leaderId: 'demo-user',
                    members: ['demo-user', 'member-2'], status: 'LOCKED' }, invitations: [],
            } } });
            if (path.endsWith('/submissions/me')) {
                return phase === 'disabled'
                    ? route.fulfill({ status: 404, json: { status: 'fail', code: 'SUBMISSIONS_DISABLED', message: 'Route not found' } })
                    : route.fulfill({ json: { data: makeView('1042', true, phase) } });
            }
            return route.fulfill({ status: 404, json: { message: 'Not found' } });
        });
        await seed(page, '/dashboard');
        const status = page.waitForResponse(response => response.url().endsWith('/submissions/me'));
        await page.getByRole('button', { name: 'Team Dashboard →' }).click();
        await status;
        const entry = page.getByRole('button', { name: 'Project Submission →' });
        if (phase === 'disabled') {
            await expect(entry).toHaveCount(0);
            await page.goto('/dashboard/submission');
            await expect(page.getByText('Project submissions are currently unavailable. Check back later.')).toBeVisible();
        } else {
            await expect(entry).toBeVisible();
            await entry.click();
            if (phase === 'open') await expect(page.getByRole('heading', { name: 'Submit your project' })).toBeVisible();
            else await expect(page.getByRole('heading', { name: 'Track confirmed' })).toBeVisible();
        }
    });
}
