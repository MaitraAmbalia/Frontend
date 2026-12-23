"use client";

import Link from 'next/link';
import { useEventStatus } from '@/lib/api/useEventStatus';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/stores/authStore';
import { ensureCurrentSession, getToken } from '@/lib/auth/token';
import { RegistrationStatus, RegistrationData } from '@/types';
import { registerIndividual, getUserProfile } from '@/lib/api/user';
import { loginWithGoogle } from '@/lib/api/auth';
import { getErrorMessage } from '@/lib/utils/errors';
import GoogleSignIn from '@/components/auth/GoogleSignIn';
import RegistrationForm from '@/components/forms/RegistrationForm';
import Starfield from '@/components/ui/Starfield/Starfield';
import styles from './register.module.scss';

export default function RegisterPage() {
    const router = useRouter();
    const { status, failed } = useEventStatus();
    const { user, isAuthenticated, checkAuth, login, updateUser, setUser, logout } = useAuthStore();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        checkAuth();
    }, [checkAuth]);

    useEffect(() => {
        if (!isAuthenticated) return;
        if (user?.registrationStatus === RegistrationStatus.REGISTERED) {
            router.replace('/dashboard');
        } else if (!user) {
            // A refresh keeps the event token but clears the in-memory profile.
            let active = true;
            const sessionToken = getToken();
            getUserProfile().then(profile => {
                if (active && ensureCurrentSession(sessionToken)) setUser(profile);
            }).catch(err => {
                if (active && ensureCurrentSession(sessionToken)) setError(getErrorMessage(err));
            });
            return () => { active = false; };
        }
    }, [isAuthenticated, user, setUser, router]);

    const handleGoogleSuccess = async (credential: string) => {
        const sessionToken = getToken();
        setIsSubmitting(true);
        setError(null);

        try {
            const authResponse = await loginWithGoogle(credential);
            if (ensureCurrentSession(sessionToken)) login(authResponse.data.token, authResponse.data.user);
        } catch (err) {
            if (ensureCurrentSession(sessionToken)) setError(getErrorMessage(err));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRegistrationSubmit = async (data: RegistrationData) => {
        const sessionToken = getToken();
        if (!sessionToken) {
            router.replace('/login');
            return;
        }
        setIsSubmitting(true);
        setError(null);

        try {
            // Complete registration with full form data (user is already authenticated)
            const registrationResponse = await registerIndividual(data);

            // Update user with complete registration data
            if (ensureCurrentSession(sessionToken)) updateUser(registrationResponse.user);
        } catch (err) {
            if (ensureCurrentSession(sessionToken)) setError(getErrorMessage(err));
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!status?.registrationsOpen) {
        return (
            <main className={styles.pageContainer}>
                <Starfield />
                <div className={styles.loginWrapper}>
                    <div className={styles.tempSignInCard}>
                        <div className={styles.panelContent}>
                            <div className={styles.formRegion} role="status">
                                <h2>{failed ? 'Registration status unavailable' : status ? 'Registrations are closed' : 'Checking registration…'}</h2>
                                {failed && <button className={styles.backButton} onClick={() => window.location.reload()}>Try again</button>}
                                {isAuthenticated
                                    ? <button className={styles.backButton} onClick={logout}>Sign out</button>
                                    : <Link className={styles.disclaimer} href="/login">Already registered? Sign in</Link>}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        );
    }

    if (isAuthenticated && user?.registrationStatus === RegistrationStatus.PENDING) {
        return (
            <main className={`${styles.pageContainer} ${styles.centerContent}`}>
                <Starfield />

                <div className={styles.loginWrapper}>
                    <div className={styles.tempSignInCard}>
                        <div className={styles.panelContent}>
                            <RegistrationForm
                                onSubmit={handleRegistrationSubmit}
                                loading={isSubmitting}
                                error={error}
                            />
                        </div>
                    </div>
                </div>
            </main>
        );
    }

    // Show Google Sign-In by default
    return (
        <main className={`${styles.pageContainer} ${styles.centerContent}`}>
            <Starfield />

            <div className={styles.loginWrapper}>
                <div className={styles.tempSignInCard}>
                    <div className={styles.panelContent}>
                        <p className={styles.year}>HACKaMINeD 2.0 — 2027</p>

                        <p className={styles.tagline}>
                            CODE • COMPETE • CONQUER
                        </p>

                        <div className={styles.formRegion}>
                            <h2>Register for the Hackathon</h2>

                            {error && <p role="alert" className={styles.errorMessage}>{error}</p>}
                            <GoogleSignIn onGoogleSuccess={handleGoogleSuccess} />

                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
