"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/lib/stores/authStore";
import { ensureCurrentSession, getToken } from "@/lib/auth/token";
import GoogleSignIn from "@/components/auth/GoogleSignIn";
import Starfield from "@/components/ui/Starfield/Starfield";
import Link from "next/link";
import styles from "./login.module.scss";

import { loginWithGoogle } from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/utils/errors";
import { RegistrationStatus } from "@/types";

function SessionExpiredMessage() {
  const searchParams = useSearchParams();
  if (searchParams.get("reason") !== "session-expired") return null;
  return <p role="status" className={styles.disclaimer}>Your session has expired. Please sign in again.</p>;
}

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading, user, checkAuth, login } = useAuthStore();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkAuth();
    if (isAuthenticated) {
      router.replace(user?.registrationStatus === RegistrationStatus.PENDING ? "/register" : "/dashboard");
    }
  }, [isAuthenticated, user, router, checkAuth]);

  const handleGoogleSuccess = async (credential: string) => {
    const sessionToken = getToken();
    setError(null);

    try {
      const authResponse = await loginWithGoogle(credential);
      if (ensureCurrentSession(sessionToken)) login(authResponse.data.token, authResponse.data.user);
    } catch (err) {
      if (!ensureCurrentSession(sessionToken)) return;
      console.error("Login error:", err);
      setError(getErrorMessage(err));
    }
  };

  if (isLoading || isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-white">
        Loading...
      </div>
    );
  }

  return (
    <main className={`${styles.pageContainer} ${styles.centerContent}`}>
      <Starfield />

      <div className={styles.loginWrapper}>
        <div className={styles.tempSignInCard}>
          <div className={styles.panelContent}>
            <p className={styles.year}>HackaMined 2.0 — 2027</p>

            <p className={styles.tagline}>CODE • COMPETE • CONQUER</p>

            <div className={styles.formRegion}>
              <h2>Sign In to HackaMined</h2>
              <Suspense fallback={null}>
                <SessionExpiredMessage />
              </Suspense>

              {error && (
                <div className="mb-4 text-red-500 bg-red-500/10 p-2 rounded text-sm text-center">
                  {error}
                </div>
              )}

              <GoogleSignIn onGoogleSuccess={handleGoogleSuccess} />

              <Link href="/" className={styles.disclaimer}>
                ← Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
