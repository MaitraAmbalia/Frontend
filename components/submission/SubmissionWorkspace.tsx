"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AxiosError } from "axios";
import { confirmTrack, getSubmissionView, submitProject } from "@/lib/api/submissions";
import { ensureCurrentSession } from "@/lib/auth/token";
import { readDraft, saveDraft, type PendingOperation } from "@/lib/submissions/operation";
import { emptyLinks, linkFields, normalizeLinks, validateLink, validateLinks, type LinkErrors } from "@/lib/submissions/validation";
import type { ProjectLinks, SubmissionReceipt, SubmissionView } from "@/types/submission";
import styles from "@/app/dashboard/submission/submission.module.scss";

const eligibilityMessages = {
  NO_TEAM: "Join or create a team before selecting a track.",
  NO_TEAM_CODE: "Your team needs a team code. Check the Team Dashboard or contact the organizers.",
  TEAM_SIZE: "Your team needs 2–5 confirmed, registered members.",
  INCOMPLETE_ROSTER: "Every confirmed team member must complete their individual registration.",
};

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short",
  }).format(date) + " IST";
}

function getFailure(error: unknown) {
  const response = (error as AxiosError<{ code?: string; message?: string }> | null)?.response;
  return {
    status: response?.status,
    code: response?.data?.code,
    message: response?.data?.message,
  };
}

function retryDeadline(error: unknown): number | null {
  const { status } = getFailure(error);
  if (status !== 429 && status !== 503) return null;
  const header = (error as AxiosError).response?.headers["retry-after"];
  if (header !== undefined && header !== null) {
    const seconds = Number(header);
    const date = typeof header === "string" ? Date.parse(header) : NaN;
    const until = Number.isFinite(seconds) ? Date.now() + seconds * 1000 : date;
    if (Number.isFinite(until)) return Math.max(Date.now() + 1000, until);
  }
  // The live cross-origin API may not expose Retry-After. Avoid rapid retries.
  return status === 429 ? Date.now() + 60_000 : null;
}

// These backend refusals occur after the original idempotency key is checked.
const conclusiveReplayRefusals = new Set(["WINDOW_CLOSED", "STALE_REVISION", "TRACK_LOCKED", "NO_SELECTION", "TEAM_SIZE", "INCOMPLETE_ROSTER", "INVALID_TRACK"]);

function errorMessage(error: unknown) {
  const { status, code, message } = getFailure(error);
  if (code === "STALE_REVISION") return "Another version was accepted. Review the latest submission before saving your draft again.";
  if (code === "TRACK_LOCKED") return "Your team already has a confirmed track. The latest selection has been loaded.";
  if (code === "KEY_REUSED") return "That request key belongs to a different operation. Refresh the current submission and review your draft.";
  if (status === 404) return "Project submissions are currently unavailable.";
  if (status === 429) return "Too many requests. Wait a moment before trying again.";
  if (status === 503 || !status) return "The submission service is temporarily unavailable. Please try again.";
  if (status === 401) return "Your session has expired. Please sign in again.";
  return message || "The request could not be completed. Please try again.";
}

function phaseNotice(view: SubmissionView) {
  if (view.reason) return eligibilityMessages[view.reason] || "Check your team eligibility.";
  if (view.team?.role === "MEMBER") return "Your team leader handles track selection and project submission. You can view the current submission here.";
  if (view.paused) return "Submissions are temporarily paused. Previously accepted receipts remain available.";
  const now = Date.parse(view.serverTime);
  if (!view.submission) {
    if (now < Date.parse(view.windows.selectionOpen)) return "Track selection opens " + formatTime(view.windows.selectionOpen) + ".";
    if (now >= Date.parse(view.windows.selectionClose)) return "The track selection window has closed.";
    return "Track selection is currently unavailable. Refresh to check available tracks.";
  }
  if (now < Date.parse(view.windows.finalOpen)) return "Project submissions open " + formatTime(view.windows.finalOpen) + ".";
  if (now >= Date.parse(view.windows.finalClose)) return "The project submission window has closed.";
  return "New submissions or corrections are currently unavailable.";
}

function Deadline({ view }: { view: SubmissionView }) {
  const selected = !!view.submission;
  const deadline = selected ? view.windows.finalClose : view.windows.selectionClose;
  return (
    <div className={styles.deadline}>
      <span className={styles.metaLabel}>{selected ? "Final submission closes" : "Track selection closes"}</span>
      <strong>{formatTime(deadline)}</strong>
      <span className={styles.deadlineNote}>One event-wide deadline</span>
    </div>
  );
}

function TeamSummary({ view, refresh, busy }: { view: SubmissionView; refresh: () => void; busy: boolean }) {
  const { team, submission } = view;
  const trackName = submission && (view.tracks.find(track => track.id === submission.receipt.trackId)?.name || submission.receipt.trackId);
  return (
    <aside className={styles.summary}>
      <div className={styles.summaryTop}>
        <span className={styles.metaLabel}>Team overview</span>
        <h2>{team?.name || "Your team"}</h2>
        {team && <span className={styles.role}>{team.role === "LEADER" ? "Team leader" : "Team member"}</span>}
      </div>
      {team ? (
        <dl className={styles.teamDetails}>
          <div><dt>Team code</dt><dd className={styles.teamCode}>{team.teamCode || "—"}</dd></div>
          <div><dt>Confirmed members</dt><dd>{team.memberCount} / 5</dd></div>
          <div><dt>Team leader</dt><dd>{team.leader || "—"}</dd></div>
          {trackName && <div><dt>Confirmed track</dt><dd>{trackName}</dd></div>}
        </dl>
      ) : <p className={styles.muted}>No team details available.</p>}
      <Deadline view={view} />
      <button className={styles.refresh} type="button" onClick={refresh} disabled={busy}>
        ↻ {busy ? "Please wait…" : "Refresh status"}
      </button>
    </aside>
  );
}

function Progress({ receipt, editing }: { receipt?: SubmissionReceipt; editing: boolean }) {
  const current = !receipt ? 0 : receipt.status === "SUBMITTED" && !editing ? 2 : 1;
  return (
    <ol className={styles.progress} aria-label="Submission progress">
      {["Track selection", "Project links", "Receipt"].map((label, index) => (
        <li key={label} className={index === current ? styles.progressCurrent : index < current ? styles.progressDone : ""}
          aria-current={index === current ? "step" : undefined}>
          <span className={styles.stepNumber}>{index < current ? "✓" : index + 1}</span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}

function PanelHeading({ title, description }: { title: string; description?: string }) {
  return <header className={styles.panelHeading}><h2>{title}</h2>{description && <p>{description}</p>}</header>;
}

function ProjectLinkDisplay({ value, valid }: { value: string; valid: boolean }) {
  const long = value.length > 120;
  return <>
    <a href={valid ? value : undefined} target="_blank" rel="noopener noreferrer" title={value}>
      {long ? value.slice(0, 100) + "…" : value} ↗
    </a>
    {long && <details className={styles.longLinkDetails}><summary>Show full URL</summary><p>{value}</p></details>}
  </>;
}

function Receipt({ view, onEdit, actionDisabled }: { view: SubmissionView; onEdit: () => void; actionDisabled: boolean }) {
  const submission = view.submission!;
  const { receipt, links, exportState } = submission;
  const accepted = receipt.status === "SUBMITTED";
  return (
    <>
      <div className={styles.acceptedHeader}>
        <span className={styles.checkIcon} aria-hidden="true">✓</span>
        <div><h2>{accepted ? "Project accepted" : "Track confirmed"}</h2><p>Your receipt has been recorded.</p></div>
      </div>
      <dl className={styles.receiptDetails}>
        <div><dt>Submission ID</dt><dd>{receipt.submissionId}</dd></div>
        <div><dt>Confirmed track</dt><dd>{view.tracks.find(track => track.id === receipt.trackId)?.name || receipt.trackId}</dd></div>
        <div><dt>Accepted at</dt><dd>{formatTime(receipt.acceptedAt)}</dd></div>
        <div><dt>Revision</dt><dd>{receipt.revision}</dd></div>
      </dl>
      <div className={styles.delivery} role="status">
        <span className={styles.deliveryDot} data-state={exportState} />
        {exportState === "synced" ? "Delivery confirmed" : exportState === "review" ? "Organizers are reviewing delivery." : "Delivery is awaiting confirmation."}
      </div>
      {links && <div className={styles.receiptLinks}>
        <h3>Accepted project links</h3>
        {linkFields.map(field => (
          <div key={field.key}><span>{field.label}</span>
            <ProjectLinkDisplay value={links[field.key]} valid={!validateLink(field.key, links[field.key])} />
          </div>
        ))}
      </div>}
      <div className={styles.actions}>
        {view.canSubmit && <button className={styles.primary} onClick={onEdit} disabled={actionDisabled}>{accepted ? "Edit submission" : "Continue to project links"} <span aria-hidden="true">→</span></button>}
        {!view.canSubmit && <p className={styles.muted}>{phaseNotice(view)}</p>}
      </div>
    </>
  );
}

export default function SubmissionWorkspace({ initialView, scope, sessionToken, onTeamChanged }: {
  initialView: SubmissionView;
  scope: string | null;
  sessionToken: string;
  onTeamChanged: () => void;
}) {
  const originalTeamCode = initialView.team?.teamCode ?? null;
  const originalHasTeam = !!initialView.team;
  const [view, setView] = useState(initialView);
  const [viewFresh, setViewFresh] = useState(true);
  const [restored] = useState(() => scope ? readDraft(scope) : {});
  const [trackId, setTrackId] = useState(() =>
    !initialView.submission && initialView.tracks.some(track => track.id === restored.selectedTrackId)
      ? restored.selectedTrackId || "" : ""
  );
  const [search, setSearch] = useState("");
  const [links, setLinks] = useState<ProjectLinks>(() => restored.links || initialView.submission?.links || emptyLinks);
  const [errors, setErrors] = useState<LinkErrors>({});
  const [pending, setPending] = useState<PendingOperation | undefined>(() =>
    restored.operation?.body.teamCode === initialView.team?.teamCode ? restored.operation : undefined);
  const [editing, setEditing] = useState(false);
  const [expectedRevision, setExpectedRevision] = useState<number | null>(
    restored.expectedRevision ?? initialView.submission?.receipt.revision ?? null
  );
  const [review, setReview] = useState<"track" | "final" | "discard" | null>(null);
  const [busy, setBusy] = useState(false);
  const [retryUntil, setRetryUntil] = useState<number | null>(restored.retryUntil ?? null);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [recoveryConflict, setRecoveryConflict] = useState(false);
  const [dirty, setDirty] = useState(!!restored.links);
  const lock = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastAutoRefresh = useRef(0);
  const viewReceivedAt = useRef(performance.now());

  useEffect(() => {
    if (scope) saveDraft(scope, { links: dirty ? links : undefined, expectedRevision: dirty ? expectedRevision ?? undefined : undefined, selectedTrackId: trackId || undefined, operation: pending, retryUntil: retryUntil ?? undefined });
  }, [scope, links, pending, dirty, expectedRevision, trackId, retryUntil]);

  const refresh = useCallback(async () => {
    try {
      if (!ensureCurrentSession(sessionToken)) throw new Error("Session changed");
      const updated = await getSubmissionView(sessionToken);
      if (!ensureCurrentSession(sessionToken)) throw new Error("Session changed");
      if ((updated.team?.teamCode ?? null) !== originalTeamCode || !!updated.team !== originalHasTeam) {
        // Never replace the identity of a mounted workspace. Its draft and confirmation belong to the original team.
        setReview(null);
        dialogRef.current?.close();
        setViewFresh(false);
        onTeamChanged();
        throw new Error("Your team changed. Loading the new team.");
      }
      viewReceivedAt.current = performance.now();
      setView(updated);
      if (!dirty && !pending && !editing && !review) {
        setLinks(updated.submission?.links || emptyLinks);
        setExpectedRevision(updated.submission?.receipt.revision ?? null);
        if (updated.submission) setTrackId("");
      }
      setViewFresh(true);
      return updated;
    } catch (err) {
      setViewFresh(false);
      const deadline = retryDeadline(err);
      if (deadline) setRetryUntil(deadline);
      throw err;
    }
  }, [sessionToken, originalTeamCode, originalHasTeam, onTeamChanged, dirty, pending, editing, review]);

  const refreshStatus = useCallback(async () => {
    if (lock.current || (retryUntil !== null && Date.now() < retryUntil)) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [refresh, retryUntil]);

  useEffect(() => {
    const revalidate = () => {
      const now = Date.now();
      if (document.hidden || lock.current || now - lastAutoRefresh.current < 1000) return;
      lastAutoRefresh.current = now;
      void refreshStatus();
    };
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) revalidate(); };
    window.addEventListener("focus", revalidate);
    document.addEventListener("visibilitychange", revalidate);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("focus", revalidate);
      document.removeEventListener("visibilitychange", revalidate);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [refreshStatus]);

  useEffect(() => {
    const serverNow = Date.parse(view.serverTime);
    const nextBoundary = Object.values(view.windows)
      .map(Date.parse)
      .filter(time => time > serverNow)
      .sort((a, b) => a - b)[0];
    if (!nextBoundary) return;
    const remaining = nextBoundary - serverNow - (performance.now() - viewReceivedAt.current) + 500;
    const timeout = window.setTimeout(() => { void refreshStatus(); }, Math.max(0, Math.min(remaining, 2147483647)));
    return () => window.clearTimeout(timeout);
  }, [view.serverTime, view.windows, refreshStatus]);

  useEffect(() => {
    if (retryUntil === null) return;
    const timeout = window.setTimeout(() => setRetryUntil(null), Math.max(0, retryUntil - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [retryUntil]);

  useEffect(() => {
    if (review) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [review]);

  const runOperation = async (operation: PendingOperation, recovering = false) => {
    if (lock.current || (retryUntil !== null && Date.now() < retryUntil)) return;
    if (!ensureCurrentSession(sessionToken) || operation.body.teamCode !== originalTeamCode) return;
    lock.current = true;
    setBusy(true);
    setReview(null);
    setError("");
    let sent = false;
    try {
      const latest = await refresh();
      if (recovering && latest.team?.role !== "LEADER") {
        setError("The current team leader must recover the saved request. Its original key has been kept.");
        return;
      }
      if (!recovering) {
        if (operation.stage === "track") {
          const { trackId } = operation.body;
          if (!latest.canSelect || !latest.tracks.some(track => track.id === trackId)) {
            setError("Track selection changed. Review the current availability and try again.");
            return;
          }
        } else if (!latest.canSubmit || latest.submission?.receipt.revision !== operation.body.expectedRevision) {
          if (latest.submission?.receipt.revision !== operation.body.expectedRevision) setStale(true);
          setError("The submission state changed. Review the latest details before confirming.");
          return;
        }
      }
      if (!ensureCurrentSession(sessionToken)) return;
      setPending(operation);
      if (scope) saveDraft(scope, {
        links: dirty ? links : undefined,
        expectedRevision: dirty ? expectedRevision ?? undefined : undefined,
        selectedTrackId: trackId || undefined,
        operation,
      });
      sent = true;
      const result = operation.stage === "track"
        ? await confirmTrack(operation.body, operation.key, sessionToken)
        : await submitProject(operation.body, operation.key, sessionToken);
      if (!ensureCurrentSession(sessionToken)) return;
      const resultLinks = operation.stage === "final" ? normalizeLinks(operation.body) : null;
      setView(previous => {
        if ((previous.submission?.receipt.revision || 0) > result.receipt.revision) return previous;
        return {
          ...previous,
          canSelect: false,
          canSubmit: false,
          submission: { receipt: result.receipt, links: resultLinks, exportState: result.exportState || "pending" },
        };
      });
      setViewFresh(false);
      setPending(undefined);
      setDirty(false);
      setTrackId("");
      setEditing(false);
      setStale(false);
      if (scope) saveDraft(scope, {});
      try {
        const latest = await refresh();
        setLinks(latest.submission?.links || emptyLinks);
        setExpectedRevision(latest.submission?.receipt.revision ?? null);
      } catch {
        setError("Your request was accepted. Refresh to load the latest submission details.");
      }
    } catch (err) {
      if (!ensureCurrentSession(sessionToken)) return;
      if (!sent) {
        setError(getFailure(err).status === 429
          ? "The backend is rate limiting status checks. Wait before refreshing or retrying."
          : "Could not verify the current team and submission state. Refresh and try again.");
        return;
      }
      const failure = getFailure(err);
      const deadline = retryDeadline(err);
      if (deadline) setRetryUntil(deadline);
      if (failure.status === 429) {
        setError("The backend is rate limiting requests. Wait before retrying the same operation.");
      } else if (!failure.status || failure.status >= 500 || failure.status === 401) {
        setError("The result has not been confirmed. Retry the same request to recover its receipt.");
      } else if (recovering && !conclusiveReplayRefusals.has(failure.code || "")) {
        // The server may reject access or validation before looking up the original key.
        // Keep the unresolved operation until it can be recovered.
        setRecoveryConflict(failure.code === "KEY_REUSED");
        setError(errorMessage(err) + " The original recovery request has been kept.");
        try { await refresh(); } catch { /* Keep the unresolved operation and last view. */ }
      } else {
        setPending(undefined);
        setError(errorMessage(err));
        if (failure.code === "STALE_REVISION") setStale(true);
        if ([403, 409].includes(failure.status)) {
          try { await refresh(); } catch { /* The current view remains available. */ }
        }
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const dismissRecovery = async () => {
    if (!pending || lock.current || !ensureCurrentSession(sessionToken)) return;
    lock.current = true;
    setBusy(true);
    try {
      const latest = await refresh();
      setPending(undefined);
      setRecoveryConflict(false);
      setReview(null);
      if (!dirty) {
        setLinks(latest.submission?.links || emptyLinks);
        setExpectedRevision(latest.submission?.receipt.revision ?? null);
      }
      setError("Saved recovery request dismissed. Review the current submission before starting a new request.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const confirm = () => {
    if (review === "discard") {
      void dismissRecovery();
      return;
    }
    if (busy || pending || !viewFresh || !originalTeamCode || view.team?.teamCode !== originalTeamCode || !ensureCurrentSession(sessionToken)) return;
    if (review === "track" && view.canSelect && trackId && view.tracks.some(track => track.id === trackId)) {
      void runOperation({ stage: "track", key: crypto.randomUUID(), body: { teamCode: originalTeamCode, trackId } });
    } else if (review === "final" && view.canSubmit && expectedRevision !== null && !stale &&
      view.submission?.receipt.revision === expectedRevision) {
      void runOperation({ stage: "final", key: crypto.randomUUID(), body: {
        teamCode: originalTeamCode, expectedRevision, ...normalizeLinks(links),
      } });
    }
  };

  const startEdit = async () => {
    if (lock.current || pending || !viewFresh || !ensureCurrentSession(sessionToken)) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const latest = await refresh();
      if (!latest.canSubmit || !latest.submission) return;
      if (!dirty) {
        setLinks(latest.submission.links || emptyLinks);
        setExpectedRevision(latest.submission.receipt.revision);
      }
      setErrors({});
      setEditing(true);
      setStale(dirty && expectedRevision !== latest.submission.receipt.revision);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const accepted = view.submission?.receipt.status === "SUBMITTED";
  const formVisible = !!view.submission && view.canSubmit && (!accepted || editing);
  const currentRevision = view.submission?.receipt.revision ?? null;
  const revisionChanged = (editing || dirty) && currentRevision !== expectedRevision;
  const visibleTracks = view.tracks.filter(track => (track.name + " " + track.id).toLowerCase().includes(search.toLowerCase()));
  const selectedTrack = view.tracks.find(track => track.id === trackId);

  return (
    <>
      <Progress receipt={view.submission?.receipt} editing={editing} />
      <div className={styles.layout}>
        <TeamSummary view={view} refresh={refreshStatus} busy={busy || retryUntil !== null} />
        <section className={styles.panel} aria-busy={busy}>
          {error && <div role="alert" className={styles.alert}>{error}{!viewFresh && " Refresh status before starting a new submission."}</div>}
          {pending && (
            <div className={styles.recovery} role="status">
              <h3>Recover your last request</h3>
              <p>Keep the original request to avoid duplicating an accepted operation.</p>
              {view.team?.role === "LEADER"
                ? <button className={styles.secondary} disabled={busy || retryUntil !== null} onClick={() => runOperation(pending, true)}>{retryUntil !== null ? "Waiting for retry limit…" : "Retry same request"}</button>
                : <p>Recovery is available to the current team leader. Your original request is preserved.</p>}
              {recoveryConflict && view.team?.role === "LEADER" && (
                <button className={styles.textButton} disabled={busy || retryUntil !== null} onClick={() => setReview("discard")}>Dismiss saved request</button>
              )}
            </div>
          )}
          {!view.submission ? (
            <>
              <PanelHeading title="Select your track" description="Choose the track your team will compete in. Your selection is permanent once confirmed." />
              {view.canSelect ? (
                <>
                  {view.tracks.length > 6 && <label className={styles.searchLabel}>Find a track<input className={styles.input} type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tracks" /></label>}
                  <fieldset className={`${styles.tracks} ${view.tracks.length > 6 ? styles.scrollTracks : ""}`} disabled={busy || !!pending}>
                    <legend className={styles.srOnly}>Available tracks</legend>
                    {visibleTracks.map(track => (
                      <label key={track.id} className={trackId === track.id ? styles.trackSelected : styles.track}>
                        <input type="radio" name="track" value={track.id} checked={trackId === track.id} onChange={() => setTrackId(track.id)} />
                        <span className={styles.trackText}><span>{track.name}</span><small>{track.id}</small></span>
                        <span className={styles.radioMark} aria-hidden="true" />
                      </label>
                    ))}
                    {visibleTracks.length === 0 && <p className={styles.muted}>No matching tracks.</p>}
                  </fieldset>
                  <div className={styles.actions}><button className={styles.primary} disabled={!selectedTrack || !viewFresh || busy || !!pending || retryUntil !== null} onClick={() => setReview("track")}>Review selection <span aria-hidden="true">→</span></button></div>
                </>
              ) : (
                <div className={styles.notice}><h3>Track selection unavailable</h3><p>{phaseNotice(view)}</p>
                  {view.reason && <Link className={styles.secondary} href="/dashboard">Return to dashboard</Link>}
                </div>
              )}
            </>
          ) : formVisible ? (
            <>
              <PanelHeading title={accepted ? "Edit project links" : "Submit your project"} description="Provide the four project links below. All four are required." />
              {(stale || revisionChanged) && <div className={styles.alert} role="alert">
                The accepted revision changed to {currentRevision}. Your draft is preserved.
                <details className={styles.latestLinks}><summary>Review current accepted links</summary>{linkFields.map(field => <p key={field.key}>{field.label} — {view.submission?.links?.[field.key] || "Not submitted"}</p>)}</details>
                <button className={styles.secondary} onClick={() => { setExpectedRevision(currentRevision); setStale(false); }}>Keep draft and use latest revision</button>
              </div>}
              <form onSubmit={e => {
                e.preventDefault();
                if (busy || pending || stale || revisionChanged || !view.canSubmit || !viewFresh || retryUntil !== null) return;
                const cleaned = normalizeLinks(links);
                const validation = validateLinks(cleaned);
                setLinks(cleaned);
                setErrors(validation);
                const firstError = linkFields.find(field => validation[field.key]);
                if (firstError) document.getElementById(firstError.key)?.focus();
                else setReview("final");
              }} noValidate>
                <div className={styles.linkFields}>
                  {linkFields.map(field => (
                    <label className={styles.field} key={field.key} htmlFor={field.key}>
                      <span>{field.label} <span className={styles.required}>*</span></span>
                      <input id={field.key} name={field.key} type="url" inputMode="url" className={styles.input}
                        value={links[field.key]} placeholder={field.placeholder} maxLength={2048} required
                        disabled={busy || !!pending} aria-invalid={!!errors[field.key]}
                        aria-describedby={errors[field.key] ? field.key + "-error" : field.key + "-help"}
                        onChange={e => {
                          setLinks(previous => ({ ...previous, [field.key]: e.target.value }));
                          setDirty(true);
                          setErrors(previous => ({ ...previous, [field.key]: undefined }));
                        }}
                        onBlur={() => { if (links[field.key].trim()) setErrors(previous => ({ ...previous, [field.key]: validateLink(field.key, links[field.key]) })); }}
                      />
                      {errors[field.key] ? <small className={styles.fieldError} id={field.key + "-error"}>{errors[field.key]}</small> : <small id={field.key + "-help"}>{field.help}</small>}
                    </label>
                  ))}
                </div>
                <div className={styles.tip}><span aria-hidden="true">↗</span><p>Open each link in a signed-out browser to make sure the judges can access it.</p></div>
                <div className={styles.actions}>
                  {editing && <button className={styles.textButton} type="button" onClick={() => { setEditing(false); setDirty(false); setLinks(view.submission?.links || emptyLinks); }}>Cancel edit</button>}
                  <button className={styles.primary} type="submit" disabled={busy || !!pending || stale || revisionChanged || !viewFresh || retryUntil !== null}>Review submission <span aria-hidden="true">→</span></button>
                </div>
              </form>
            </>
          ) : <Receipt view={view} onEdit={startEdit} actionDisabled={busy || !!pending || !viewFresh || retryUntil !== null} />}
        </section>
      </div>
      <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="submission-confirmation-title" onCancel={() => setReview(null)}>
        <div className={styles.dialogContent}>
          <h2 id="submission-confirmation-title">{review === "discard" ? "Dismiss saved recovery?" : review === "track" ? "Confirm your track" : accepted ? "Confirm correction" : "Review your submission"}</h2>
          {review === "discard" ? (
            <p>The original request may have been accepted. Dismissing only clears this browser&apos;s saved recovery. Your current server receipt will be refreshed first.</p>
          ) : review === "track" ? (
            <><p>Once confirmed, your team cannot switch tracks.</p><div className={styles.reviewTrack}><span>{view.team?.name}</span><strong>{selectedTrack?.name}</strong><small>{selectedTrack?.id}</small></div></>
          ) : (
            <><p>Check the four links before confirming. You can edit them while submissions remain open.</p>
              <div className={styles.reviewContext}>{view.team?.name} · {view.tracks.find(track => track.id === view.submission?.receipt.trackId)?.name || view.submission?.receipt.trackId}</div>
              <div className={styles.reviewLinks}>{linkFields.map(field => <div key={field.key}><span>{field.label}</span><ProjectLinkDisplay value={links[field.key]} valid={!validateLink(field.key, links[field.key])} /></div>)}</div></>
          )}
          {!viewFresh && review !== "discard" && <p role="alert" className={styles.alert}>Submission status must be refreshed before confirming. Close this dialog and refresh status.</p>}
          <div className={styles.dialogActions}>
            <button type="button" className={styles.secondary} onClick={() => setReview(null)}>{review === "discard" ? "Keep recovery" : review === "track" ? "Go back" : "Edit links"}</button>
            <button type="button" className={styles.primary} disabled={busy || retryUntil !== null || (review !== "discard" && (!viewFresh || (review === "track" ? !view.canSelect || !selectedTrack : !view.canSubmit || stale || revisionChanged)))} onClick={confirm}>{review === "discard" ? "Dismiss recovery" : review === "track" ? "Confirm track" : accepted ? "Save correction" : "Submit project"}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
