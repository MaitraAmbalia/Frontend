export type SubmissionReason = "NO_TEAM" | "NO_TEAM_CODE" | "TEAM_SIZE" | "INCOMPLETE_ROSTER";
export type ExportState = "pending" | "synced" | "review";

export interface ProjectLinks {
  youtubeUrl: string;
  githubUrl: string;
  demoUrl: string;
  driveUrl: string;
}

export interface SubmissionReceipt {
  submissionId: string;
  trackId: string;
  revision: number;
  status: "TRACK_SELECTED" | "SUBMITTED";
  acceptedAt: string;
}

export interface SubmissionWindows {
  selectionOpen: string;
  selectionClose: string;
  finalOpen: string;
  finalClose: string;
}

export interface AvailableTrack {
  id: string;
  name: string;
}

export interface SubmissionTeam {
  teamCode: string | null;
  name: string;
  leader: string;
  role: "LEADER" | "MEMBER";
  memberCount: number;
}

export interface CurrentSubmission {
  receipt: SubmissionReceipt;
  links: ProjectLinks | null;
  exportState: ExportState;
}

export interface SubmissionView {
  serverTime: string;
  windows: SubmissionWindows;
  paused: boolean;
  reason: SubmissionReason | null;
  team: SubmissionTeam | null;
  tracks: AvailableTrack[];
  canSelect: boolean;
  canSubmit: boolean;
  submission: CurrentSubmission | null;
}

export interface TrackSelectionBody {
  teamCode: string;
  trackId: string;
}

export interface FinalSubmissionBody extends ProjectLinks {
  teamCode: string;
  expectedRevision: number;
}

export interface SubmissionWriteResult {
  receipt: SubmissionReceipt;
  replay: boolean;
  exportState?: "pending" | "synced";
}
