"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/stores/authStore";
import { ensureCurrentSession, getToken } from "@/lib/auth/token";
import { getSubmissionView } from "@/lib/api/submissions";
import { getUserProfile } from "@/lib/api/user";
import { getErrorMessage } from "@/lib/utils/errors";
import type { SubmissionView } from "@/types/submission";
import type { User } from "@/types";
import Starfield from "@/components/ui/Starfield/Starfield";
import SubmissionWorkspace from "@/components/submission/SubmissionWorkspace";
import styles from "./submission.module.scss";

function profileMatchesView(profile: User, view: SubmissionView): boolean {
  if (Boolean(profile.teamId) !== Boolean(view.team)) return false;
  if (profile.teamId && typeof profile.teamId !== "string" && view.team) {
    return (profile.teamId.teamCode ?? null) === (view.team.teamCode ?? null);
  }
  return true;
}

export default function SubmissionPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [loaded, setLoaded] = useState<{ view: SubmissionView; scope: string | null; sessionToken: string } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const reloadWorkspace = useCallback(() => {
    setLoaded(null);
    setError("");
    setAttempt(previous => previous + 1);
  }, []);

  useEffect(() => { checkAuth(); }, [checkAuth]);
  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }
    const sessionToken = getToken();
    if (!sessionToken) { router.replace("/login"); return; }
    let active = true;
    const controller = new AbortController();
    const loadContext = async () => {
      let [view, profile] = await Promise.all([
        getSubmissionView(sessionToken, controller.signal), getUserProfile(),
      ]);
      if (!profileMatchesView(profile, view)) {
        // Membership can change between the two reads. Retry the pair once.
        [view, profile] = await Promise.all([
          getSubmissionView(sessionToken, controller.signal), getUserProfile(),
        ]);
        if (!profileMatchesView(profile, view)) throw new Error("Your team changed while loading. Try again.");
      }
      return { view, profile };
    };
    loadContext()
      .then(({ view, profile }) => {
        if (!active || !ensureCurrentSession(sessionToken)) return;
        const teamId = typeof profile.teamId === "string" ? profile.teamId : profile.teamId?.id || profile.teamId?._id;
        const userId = profile.id || profile._id;
        const teamCode = view.team?.teamCode ?? null;
        const scope = teamId && userId && teamCode ? `hackamined-submission:${userId}:${teamId}:${teamCode}` : null;
        setLoaded({ view, scope, sessionToken });
      })
      .catch(err => {
        if (!active || !ensureCurrentSession(sessionToken)) return;
        setError(err?.response?.status === 404 ? "Project submissions are currently unavailable. Check back later." : getErrorMessage(err));
      });
    return () => { active = false; controller.abort(); };
  }, [isAuthenticated, isLoading, router, attempt]);

  return (
    <main className={styles.page} data-native-cursor>
      <Starfield dimmed />
      <div className={styles.shell}>
        <Link className={styles.backLink} href="/dashboard">← Back to dashboard</Link>
        <header className={styles.pageHeader}>
          <div><h1>Project submission</h1><p>Choose your track, submit your project, and keep your receipt.</p></div>
          <span className={styles.eventMark}>HACKaMINeD 2.0 <span>2027</span></span>
        </header>
        {loaded && isAuthenticated ? <SubmissionWorkspace key={loaded.scope || "submission"} initialView={loaded.view} scope={loaded.scope} sessionToken={loaded.sessionToken} onTeamChanged={reloadWorkspace} /> : (
          <section className={styles.emptyPanel} aria-live="polite">
            <h2>{error ? "Submission unavailable" : "Loading submission…"}</h2>
            {error && <><p>{error}</p><button className={styles.primary} onClick={reloadWorkspace}>Try again</button></>}
          </section>
        )}
      </div>
    </main>
  );
}
