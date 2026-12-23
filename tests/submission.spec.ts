import { expect, test, type Page } from '@playwright/test';
import type { CurrentSubmission, ProjectLinks, SubmissionReceipt, SubmissionView } from '../types/submission';

const links: ProjectLinks = {
    youtubeUrl: 'https://youtu.be/abcdefghijk',
    githubUrl: 'https://github.com/example/circuit-crew',
    demoUrl: 'https://example.org/circuit-crew',
    driveUrl: 'https://drive.google.com/file/d/examplePhoto/view',
};

async function openSubmission(page: Page, options: { member?: boolean; selected?: boolean; loseFirstFinal?: boolean } = {}) {
    const track = { id: 'T07', name: 'AI & Data Science' };
    const receipt: SubmissionReceipt = {
        submissionId: 'synthetic-receipt', trackId: track.id, revision: 1,
        status: 'TRACK_SELECTED', acceptedAt: '2027-01-01T04:35:00.000Z',
    };
    let submission: CurrentSubmission | null = options.selected
        ? { receipt, links: null, exportState: 'synced' } : null;
    let loseFirstFinal = options.loseFirstFinal;
    const requests: { key: string; body: string }[] = [];
    const accepted = new Map<string, SubmissionReceipt>();
    await page.route('**/test-api/**', async route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (path.endsWith('/user/me')) return route.fulfill({ json: { data: { user: {
            id: 'demo-user', fullName: 'Demo Participant', teamId: 'demo-team', registrationStatus: 'REGISTERED',
        } } } });
        if (path.endsWith('/submissions/me')) {
            const view: SubmissionView = {
                serverTime: '2027-01-01T05:00:00.000Z',
                windows: { selectionOpen: '2027-01-01T04:30:00Z', selectionClose: '2027-01-01T12:30:00Z',
                    finalOpen: '2027-01-01T04:30:00Z', finalClose: '2027-01-03T04:30:00Z' },
                paused: false, reason: null,
                team: { teamCode: '1042', name: 'Circuit Crew', leader: 'Asha', role: options.member ? 'MEMBER' : 'LEADER', memberCount: 3 },
                tracks: [track], canSelect: !options.member && !submission, canSubmit: !options.member && !!submission,
                submission,
            };
            return route.fulfill({ json: { data: view } });
        }
        if (path.endsWith('/track')) {
            submission = { receipt, links: null, exportState: 'synced' };
            return route.fulfill({ json: { data: { receipt, replay: false, exportState: 'synced' } } });
        }
        if (path.endsWith('/final')) {
            const key = request.headers()['idempotency-key'];
            const body = request.postData()!;
            requests.push({ key, body });
            const prior = accepted.get(key);
            if (prior) return route.fulfill({ json: { data: { receipt: prior, replay: true } } });
            const payload = request.postDataJSON();
            expect(payload.expectedRevision).toBe(submission?.receipt.revision);
            const next: SubmissionReceipt = { ...receipt, revision: payload.expectedRevision + 1, status: 'SUBMITTED' };
            const { youtubeUrl, githubUrl, demoUrl, driveUrl } = payload;
            submission = { receipt: next, links: { youtubeUrl, githubUrl, demoUrl, driveUrl }, exportState: 'pending' };
            accepted.set(key, next);
            if (loseFirstFinal) {
                loseFirstFinal = false;
                return route.abort('failed');
            }
            return route.fulfill({ json: { data: { receipt: next, replay: false, exportState: 'pending' } } });
        }
        return route.fulfill({ status: 404, json: { message: 'Unexpected test route' } });
    });
    await page.goto('/contact');
    await page.evaluate(() => localStorage.setItem('hackamined_2_0_token', 'synthetic-submission-session'));
    await page.goto('/dashboard/submission');
    return requests;
}

async function enterLinks(page: Page) {
    for (const [field, value] of Object.entries(links)) {
        await page.locator('#' + field).fill(value);
    }
    await page.getByRole('button', { name: 'Review submission' }).click();
    await page.getByRole('button', { name: 'Submit project', exact: true }).click();
}

test('leader selects a track, validates links, submits and corrects the current project', async ({ page }) => {
    const requests = await openSubmission(page);
    await page.getByRole('radio', { name: /AI & Data Science/ }).check();
    await page.getByRole('button', { name: 'Review selection' }).click();
    await page.getByRole('button', { name: 'Confirm track', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Submit your project' })).toBeVisible();
    await page.getByRole('button', { name: 'Review submission' }).click();
    await expect(page.getByText('This link is required.')).toHaveCount(4);
    await enterLinks(page);
    await expect(page.getByRole('heading', { name: 'Project accepted' })).toBeVisible();
    await expect(page.getByText('Delivery is awaiting confirmation.')).toBeVisible();
    await page.getByRole('button', { name: 'Edit submission' }).click();
    await page.locator('#demoUrl').fill('https://example.org/circuit-crew/v2');
    await page.getByRole('button', { name: 'Review submission' }).click();
    await page.getByRole('button', { name: 'Save correction' }).click();
    await expect(page.getByRole('link', { name: /circuit-crew\/v2/ })).toBeVisible();
    expect(requests).toHaveLength(2);
    expect(requests[0].key).not.toBe(requests[1].key);
    expect(JSON.parse(requests[1].body)).toEqual({ teamCode: '1042', expectedRevision: 2, ...links, demoUrl: 'https://example.org/circuit-crew/v2' });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Project accepted' })).toBeVisible();
});

test('a lost response is recovered after reload with the identical key and body', async ({ page }) => {
    const requests = await openSubmission(page, { selected: true, loseFirstFinal: true });
    await expect(page.getByRole('heading', { name: 'Submit your project' })).toBeVisible();
    await enterLinks(page);
    await expect(page.getByRole('button', { name: 'Retry same request' })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Retry same request' }).click();
    await expect(page.getByRole('heading', { name: 'Project accepted' })).toBeVisible();
    expect(requests).toHaveLength(2);
    expect(requests[0]).toEqual(requests[1]);
});

test('team member sees a confirmed track with no write controls', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openSubmission(page, { selected: true, member: true });
    await expect(page.getByRole('heading', { name: 'Track confirmed' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue to project links' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit submission' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
