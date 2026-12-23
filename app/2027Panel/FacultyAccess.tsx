"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Starfield from "@/components/ui/Starfield/Starfield";
import login from "../login/login.module.scss";
import type { FormEvent } from "react";
import Dashboard from "./Dashboard";
import s from "./admin.module.scss";

export type Team = {
  code: string;
  name: string;
  track: string | null;
  trackId: string | null;
  members: { name: string; email: string; leader: boolean }[];
  links: { label: string; url: string }[] | null;
};
export type Field = "registration" | "submissions";
export type Overview = {
  faculty: string;
  teams: Team[];
  registrations: number;
  tracks: { id: string; name: string }[];
  controls: Record<Field, boolean> & {
    revision: number;
    submissionBlock: string | null;
  };
};

const api = process.env.NEXT_PUBLIC_API_BASE_URL + "/admin";

export default function FacultyAccess() {
  // Keep the faculty credential in memory, separate from the participant session.
  const credential = useRef("");
  const current = useRef<AbortController | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(api + "/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(fields)),
      });
      if (!response.ok) throw response;
      credential.current = (await response.json()).token;
      await refresh();
    } catch (e) {
      const status = e instanceof Response ? e.status : 0;
      setError(status === 401 ? "Incorrect email or password." :
        status === 429 ? "Too many attempts. Try again in 15 minutes." :
        "Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function logout() {
    current.current?.abort();
    current.current = null;
    void fetch(api + "/logout", {
      method: "POST",
      headers: { Authorization: "Bearer " + credential.current },
      keepalive: true,
    }).catch(() => setError("Signed out locally. Server session will expire within an hour."));
    credential.current = "";
    setOverview(null);
    setBusy(false);
    setError("");
  }
  async function refresh(change?: {
    field: Field;
    open: boolean;
    revision: number;
  }) {
    if (!credential.current || current.current) return;
    const request = new AbortController();
    current.current = request;
    const options = {
      signal: request.signal,
      cache: "no-store" as const,
      headers: {
        Authorization: "Bearer " + credential.current,
        "Content-Type": "application/json",
      },
    };
    setBusy(true);
    setError("");
    try {
      let conflict = "";
      if (change) {
        const result = await fetch(api + "/controls", {
          ...options,
          method: "PATCH",
          body: JSON.stringify(change),
        });
        if (result.status === 409) conflict = (await result.json()).message;
        else if (!result.ok) throw result;
      }
      const result = await fetch(api + "/dashboard", options);
      if (!result.ok) throw result;
      const data = await result.json();
      if (!request.signal.aborted) {
        setOverview(data);
        setError(conflict);
      }
    } catch (e) {
      if (request.signal.aborted) return;
      const status = e instanceof Response ? e.status : 0;
      const denied = status === 401 || status === 403;
      if (denied || !overview) {
        credential.current = "";
        setOverview(null);
      }
      setError(
        status === 403
          ? "This account does not have faculty access."
          : status === 401
            ? "Session expired. Please sign in again."
            : status === 503
              ? "Faculty access or the event database is unavailable."
              : "Unable to verify the latest event state. Refresh before making changes.",
      );
    } finally {
      if (current.current === request) {
        current.current = null;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60000);
    const focus = () => void refresh();
    window.addEventListener("focus", focus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  });
  useEffect(() => () => current.current?.abort(), []);
  if (!overview)
    return (
      <main
        className={`${login.pageContainer} ${login.centerContent} ${s.login}`}
        data-native-cursor
      >
        <Starfield />
        <div className={login.tempSignInCard}>
          <div className={login.panelContent}>
            <p className={login.year}>HACKaMINeD 2.0 — 2027</p>
            <p className={login.tagline}>CODE • COMPETE • CONQUER</p>
            <div className={login.formRegion}>
              <h2>Faculty dashboard</h2>
              <form className={s.signIn} onSubmit={signIn} method="post">
                <label>Email address
                  <input name="email" type="email" autoComplete="username" required />
                </label>
                <label>Password
                  <input name="password" type="password" autoComplete="current-password" maxLength={256} required />
                </label>
                <button disabled={busy} type="submit">{busy ? "Signing in…" : "Sign in"}</button>
              </form>
              {error && <p role="alert">{error}</p>}
              <Link className={login.disclaimer} href="/">
                ← Back to Home
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  return (
    <Dashboard
      overview={overview}
      logout={logout}
      busy={busy}
      error={error}
      refresh={() => refresh()}
      toggle={(field, open) => {
        const subject =
          field === "registration"
            ? "registration"
            : "track selection and final submissions within scheduled windows";
        if (
          window.confirm(
            `${open ? "Enable" : "Pause"} ${subject} for all participants?`,
          )
        )
          void refresh({ field, open, revision: overview.controls.revision });
      }}
    />
  );
}
