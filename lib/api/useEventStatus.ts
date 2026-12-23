'use client';

import { useEffect, useState } from 'react';
import { publicApiClient } from './client';

type EventStatus = { registrationsOpen: boolean; teamsOpen: boolean };

// The API uses these same switches to authorize writes. Never guess "open" on a failed load.
export function useEventStatus() {
    const [status, setStatus] = useState<EventStatus | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let controller: AbortController;
        async function refresh() {
            controller?.abort();
            controller = new AbortController();
            const { signal } = controller;
            try {
                const { data } = await publicApiClient.get<EventStatus>('/event', { signal, timeout: 8000 });
                if (signal.aborted) return;
                if (typeof data?.registrationsOpen !== 'boolean' || typeof data.teamsOpen !== 'boolean') {
                    throw new Error('Invalid event status');
                }
                setStatus(data);
                setFailed(false);
            } catch {
                if (!signal.aborted) setFailed(true);
            }
        }
        refresh();
        window.addEventListener('focus', refresh);
        return () => {
            controller.abort();
            window.removeEventListener('focus', refresh);
        };
    }, []);
    return { status, failed };
}
