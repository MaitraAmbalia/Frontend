"use client";

import { useEventStatus } from '@/lib/api/useEventStatus';
import { useState, FormEvent, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/stores/authStore';
import { ensureCurrentSession, getToken } from '@/lib/auth/token';
import { createTeam } from '@/lib/api/team';
import { validateTeamName } from '@/lib/utils/validation';
import { getErrorMessage, isDeadlineError } from '@/lib/utils/errors';
import Starfield from '@/components/ui/Starfield/Starfield';
import styles from '@/styles/shared-page.module.scss';

export default function CreateTeamPage() {
    const router = useRouter();
    const { status, failed } = useEventStatus();
    const { isAuthenticated, isLoading, checkAuth } = useAuthStore();
    const [teamName, setTeamName] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isLoading) { checkAuth(); return; }

        if (!isAuthenticated) {
            router.replace('/login');
        }
    }, [isAuthenticated, isLoading, router, checkAuth]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        const sessionToken = getToken();
        if (!sessionToken) {
            router.replace('/login');
            return;
        }
        setError(null);

        // Validate team name
        const validationError = validateTeamName(teamName);
        if (validationError) {
            setError(validationError);
            return;
        }

        setLoading(true);

        try {
            const team = await createTeam(teamName);
            if (!ensureCurrentSession(sessionToken)) return;

            // Redirect to team page
            router.push(`/team/${team.id}`);
        } catch (err) {
            if (!ensureCurrentSession(sessionToken)) return;
            console.error('Create Team Error:', err);

            if (isDeadlineError(err)) {
                setError('Cannot create team. The team creation deadline has passed.');
            } else {
                setError(getErrorMessage(err));
            }
        } finally {
            setLoading(false);
        }
    };

    if (!isAuthenticated) return null;
    if (!status?.teamsOpen) {
        return <main className={styles.pageContainer}>
            <p role="status">{failed ? 'Team status unavailable. Please refresh.' : status ? 'Team editing is locked.' : 'Checking team status…'}</p>
        </main>;
    }

    return (
        <main className={styles.pageContainer}>
            <Starfield />

            <div className={styles.contentWrapper}>
                <div className={styles.pageHeader}>
                    <h1>Create Your Team</h1>
                    <p className={styles.subtitle}>
                        Choose a unique name for your hackathon team
                    </p>
                </div>

                <div className={styles.billboardCard} style={{ maxWidth: '600px', margin: '0 auto' }}>
                    <div className={styles.border}></div>
                    <div className={styles.content}>
                        {error && (
                            <div className={styles.errorBanner}>
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit}>
                            <div className={styles.formGroup}>
                                <label
                                    htmlFor="teamName"
                                >
                                    Team Name *
                                </label>
                                <input
                                    type="text"
                                    id="teamName"
                                    value={teamName}
                                    onChange={(e) => setTeamName(e.target.value)}
                                    className={styles.inputField}
                                    placeholder="Enter team name (min 3 characters)"
                                    disabled={loading}
                                />
                                <p className={styles.helperText}>
                                    Team name must be at least 3 characters long
                                </p>
                            </div>

                            <div className={styles.buttonsContainer}>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className={styles.primaryButton}
                                >
                                    {loading ? 'Creating Team...' : 'Create Team'}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => router.push('/dashboard')}
                                    className={styles.secondaryButton}
                                    disabled={loading}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </main>
    );
}
