import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests',
    timeout: 30_000,
    use: {
        baseURL: 'http://127.0.0.1:3002',
        browserName: 'chromium',
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
            ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
            : {},
    },
    webServer: {
        command: 'npm run dev -- --hostname 127.0.0.1 --port 3002',
        url: 'http://127.0.0.1:3002',
        env: {
            NEXT_PUBLIC_API_BASE_URL: 'http://127.0.0.1:3002/test-api',
            NEXT_PUBLIC_GOOGLE_CLIENT_ID: 'test-client',
        },
        reuseExistingServer: false,
    },
});
