"use client";

import { downloadTeams } from "./exportTeams";
import Starfield from "@/components/ui/Starfield/Starfield";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Team, Overview, Field } from "./FacultyAccess";
import s from "./admin.module.scss";

function Illustration({ index }: { index: number }) {
  return (
    <svg
      className={s.art}
      viewBox="0 0 120 96"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M18 21h8m-4-4v8m74 42h10m-5-5v10M82 11h4m-2-2v4M26 76h4m-2-2v4" />
      <circle cx="11" cy="52" r="1" />
      <circle cx="101" cy="35" r="1" />
      <circle cx="69" cy="85" r="1" />
      {index === 0 ? (
        <g transform="rotate(-24 58 48)">
          <circle
            cx="58"
            cy="48"
            r="29"
            fill="currentColor"
            fillOpacity=".14"
          />
          <path d="M36 39q6-14 22-14M30 43c-31 2-31 14 28 14s59-12 28-14M33 61q26 6 50 0M45 70h26" />
        </g>
      ) : index === 1 ? (
        <g>
          <path
            d="M45 57Q53 21 90 16Q87 52 54 66Z"
            fill="currentColor"
            fillOpacity=".14"
          />
          <path d="m49 44-14 2-10 13 19-2m24 3-2 14-13 9 2-17M72 21l13 13M37 66l-9 9m17-7L32 81" />
          <circle cx="68" cy="38" r="6" />
        </g>
      ) : (
        <g transform="rotate(15 60 48)">
          <path d="M37 17h46M37 79h46M41 17q0 20 15 31-15 12-15 31M79 17q0 20-15 31 15 12 15 31" />
          <path
            d="M48 33h24L60 45Zm0 39 12-11 12 11Z"
            fill="currentColor"
            fillOpacity=".3"
          />
          <path strokeDasharray="1 5" d="M60 49v10" />
        </g>
      )}
    </svg>
  );
}

function Switch({
  label,
  open,
  disabled,
  change,
}: {
  label: string;
  open: boolean;
  disabled: boolean;
  change: () => void;
}) {
  return (
    <button
      disabled={disabled}
      className={s.switch}
      role="switch"
      aria-label={label}
      aria-checked={open}
      onClick={change}
    >
      <span>
        {label}
        <small>{open ? "Open" : "Closed"}</small>
      </span>
      <i />
    </button>
  );
}

function Status({ team }: { team: Team }) {
  return (
    <span className={team.links ? s.done : s.pending}>
      {team.links ? "Submitted" : "Pending"}
    </span>
  );
}

function Details({ team, close }: { team: Team; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const [copied, setCopied] = useState("");
  return (
    <dialog
      className={s.dialog}
      ref={dialog}
      aria-labelledby="team-title"
      onClose={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div>
        <button className={s.close} aria-label="Close details" onClick={close}>
          ×
        </button>
        <small>TEAM #{team.code}</small>
        <h2 id="team-title">{team.name}</h2>
        <p>{team.track || "No track selected"}</p>
        <h3>Members ({team.members.length})</h3>
        {team.members.map((member) => (
          <div className={s.line} key={member.email}>
            <strong>
              {member.name} {member.leader && <em>Leader</em>}
            </strong>
            <span>{member.email}</span>
          </div>
        ))}
        <h3>
          Submission <Status team={team} />
        </h3>
        {team.links ? (
          <>
            {team.links.map(({ label, url }) => (
              <div key={label} className={s.line}>
                <div>
                  <strong>{label}</strong>
                  <p>{url}</p>
                </div>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url);
                      setCopied(label);
                    } catch {
                      setCopied("manual");
                    }
                  }}
                >
                  {copied === label ? "Copied" : "Copy"}
                </button>
              </div>
            ))}
            {copied === "manual" && <p>Select the URL to copy it manually.</p>}
          </>
        ) : (
          <p>
            {team.track
              ? "This team has selected a track but has not submitted project links."
              : "This team has not selected a track or submitted a project."}
          </p>
        )}
      </div>
    </dialog>
  );
}

const size = 10;
export default function Dashboard({
  overview,
  logout,
  error,
  busy,
  toggle,
  refresh,
}: {
  overview: Overview;
  logout: () => void;
  error: string;
  busy: boolean;
  toggle: (field: Field, open: boolean) => void;
  refresh: () => void;
}) {
  const { teams, registrations, controls, faculty } = overview;
  const submitted = teams.filter((t) => t.links).length;
  const counts = overview.tracks
    .map((track) => ({
      ...track,
      count: teams.filter((t) => t.trackId === track.id && t.links).length,
    }))
    .sort((a, b) => b.count - a.count);
  const [query, setQuery] = useState("");
  const [track, setTrack] = useState("");
  const [status, setStatus] = useState("");
  const [requestedPage, setPage] = useState(0);
  const [teamCode, setTeamCode] = useState("");
  const team = teams.find((t) => t.code === teamCode);
  const filtered = teams.filter(
    (t) =>
      (!track || (t.trackId ?? "Unselected") === track) &&
      (!status || (t.links ? "Submitted" : "Pending") === status) &&
      [
        t.name,
        "#" + t.code,
        ...t.members.flatMap((m) => [m.name, m.email]),
      ].some((v) => v.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const page = Math.min(
    requestedPage,
    Math.max(0, Math.ceil(filtered.length / size) - 1),
  );
  function reset() {
    setQuery("");
    setTrack("");
    setStatus("");
    setPage(0);
  }
  return (
    <main className={s.page} data-native-cursor>
      <Starfield dimmed />
      <nav className={s.bar}>
        <div>
          <Link href="/">
            <Image
              width={40}
              height={40}
              unoptimized
              src="/Hackamined Logo White.svg"
              alt=""
            />
            HACKaMINeD 2.0
          </Link>
          <div className={s.actions}>
            <button onClick={refresh} disabled={busy}>
              {busy ? "Updating…" : "Refresh"}
            </button>
            <button onClick={logout}>Sign out</button>
          </div>
        </div>
      </nav>
      <div className={s.shell}>
        <header className={s.head}>
          <div>
            <h1>Admin dashboard</h1>
            <p>{faculty}</p>
          </div>
          <div className={s.controls}>
            <Switch
              label="Registration"
              open={controls.registration}
              disabled={busy || !!error}
              change={() => toggle("registration", !controls.registration)}
            />
            <Switch
              label="Submissions"
              open={controls.submissions && !controls.submissionBlock}
              disabled={busy || !!error || !!controls.submissionBlock}
              change={() => toggle("submissions", !controls.submissions)}
            />
          </div>
        </header>
        {error && (
          <p className={s.notice} role="alert">
            {error}
          </p>
        )}
        <p className={s.notice}>
          {controls.submissionBlock ||
            "The submissions switch controls both stages within their scheduled windows."}
        </p>
        <section className={s.metrics} aria-label="Overview">
          {[
            [
              "Total registrations",
              registrations,
              `${teams.length} registered teams`,
            ],
            [
              "Total submissions",
              submitted,
              `${Math.round((submitted / (teams.length || 1)) * 100)}% of teams submitted`,
            ],
            [
              "Pending submissions",
              teams.length - submitted,
              `${teams.filter((t) => !t.track).length} awaiting track selection`,
            ],
          ].map(([label, value, note], i) => (
            <div key={label} className={s.metric}>
              <h2>{label}</h2>
              <strong>{value}</strong>
              <p>{note}</p>
              <Illustration index={i} />
            </div>
          ))}
        </section>
        <div className={s.grid}>
          <section className={s.directory}>
            <div className={s.title}>
              <h2>Registered teams</h2>
              <span>{filtered.length}</span>
              {(query || track || status) && (
                <button onClick={reset}>Clear filters</button>
              )}
              <button
                type="button"
                className={s.download}
                disabled={busy || !!error || !teams.length}
                title="Export every team, including teams outside the current filters"
                onClick={() => downloadTeams(teams)}
              >
                <svg
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
                </svg>
                Download all CSV
              </button>
            </div>
            <div className={s.filters}>
              <label>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="10" cy="10" r="7" />
                  <path d="m15 15 6 6" />
                </svg>
                <input
                  type="search"
                  aria-label="Search teams, codes or members"
                  placeholder="Search team, ID or member"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                />
              </label>
              <select
                aria-label="Track"
                value={track}
                onChange={(e) => {
                  setTrack(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All tracks</option>
                {counts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option>Unselected</option>
              </select>
              <select
                aria-label="Submission status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All statuses</option>
                <option>Submitted</option>
                <option>Pending</option>
              </select>
            </div>
            <div className={s.columns}>
              <span>Team</span>
              <span>Members</span>
              <span>Selected track</span>
              <span>Submission</span>
            </div>
            {filtered.slice(page * size, page * size + size).map((t) => (
              <button
                className={s.row}
                key={t.code}
                onClick={() => setTeamCode(t.code)}
              >
                <strong>
                  {t.name}
                  <small>#{t.code}</small>
                </strong>
                <span className={s.members}>
                  {t.members.length}
                  <span> members</span>
                </span>
                <span>{t.track ?? "Unselected"}</span>
                <Status team={t} />
                <span aria-hidden="true">›</span>
              </button>
            ))}
            {!filtered.length ? (
              <div className={s.empty}>
                {teams.length
                  ? "No matching teams."
                  : "No registered teams yet."}{" "}
                <button onClick={reset}>Clear filters</button>
              </div>
            ) : (
              <footer>
                <span>
                  {page * size + 1}–
                  {Math.min((page + 1) * size, filtered.length)} of{" "}
                  {filtered.length} teams
                </span>
                <button disabled={!page} onClick={() => setPage(page - 1)}>
                  Previous
                </button>
                <button
                  disabled={(page + 1) * size >= filtered.length}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </footer>
            )}
          </section>
          <aside className={s.chart}>
            <h2>Submissions by track</h2>
            <p>
              {counts.length
                ? "Choose a track to filter teams"
                : "No tracks configured yet."}
            </p>
            {counts.map((c) => (
              <button
                key={c.id}
                aria-pressed={track === c.id}
                onClick={() => {
                  setPage(0);
                  setTrack(c.id === track ? "" : c.id);
                }}
              >
                {c.name}
                <b>{c.count}</b>
                <i>
                  <span
                    style={{
                      width: (c.count / (counts[0].count || 1)) * 100 + "%",
                    }}
                  />
                </i>
              </button>
            ))}
          </aside>
        </div>
      </div>
      {team && <Details team={team} close={() => setTeamCode("")} />}
    </main>
  );
}
