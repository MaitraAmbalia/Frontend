import type { Team } from "./FacultyAccess";

const linkLabels = [
  "YouTube video",
  "GitHub repository",
  "Live demo",
  "Google Drive",
];

function cell(value: string) {
  // Quoting handles delimiters but does not stop spreadsheet formula evaluation.
  const text = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(value)
    ? "'" + value
    : value;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function teamsCsv(teams: Team[]) {
  const memberSlots = teams.reduce(
    (max, team) => Math.max(max, team.members.filter((m) => !m.leader).length),
    0,
  );
  const slots = Array.from({ length: memberSlots }, (_, i) => i);
  const header = [
    "Team ID",
    "Team name",
    "Member count",
    "Leader name",
    "Leader email",
    ...slots.flatMap((i) => [`Member ${i + 1} name`, `Member ${i + 1} email`]),
    "Track ID",
    "Selected track",
    "Submission status",
    ...linkLabels,
  ];
  const rows = teams.map((team) => {
    const leader = team.members.find((m) => m.leader);
    const others = team.members.filter((m) => !m.leader);
    return [
      team.code,
      team.name,
      String(team.members.length),
      leader?.name ?? "",
      leader?.email ?? "",
      ...slots.flatMap((i) => [others[i]?.name ?? "", others[i]?.email ?? ""]),
      team.trackId ?? "",
      team.track ?? "Unselected",
      team.links ? "Submitted" : "Pending",
      ...linkLabels.map(
        (label) => team.links?.find((link) => link.label === label)?.url ?? "",
      ),
    ];
  });
  return (
    "\uFEFF" +
    [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") +
    "\r\n"
  );
}

export function downloadTeams(teams: Team[]) {
  const blob = new Blob([teamsCsv(teams)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `HACKaMINeD-teams-and-submissions-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
