import type { FinalSubmissionBody, ProjectLinks, TrackSelectionBody } from "@/types/submission";

export type PendingOperation =
  | { stage: "track"; key: string; body: TrackSelectionBody }
  | { stage: "final"; key: string; body: FinalSubmissionBody };

export interface SavedSubmissionDraft {
  links?: ProjectLinks;
  selectedTrackId?: string;
  expectedRevision?: number;
  operation?: PendingOperation;
  retryUntil?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isRevision(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isLinks(value: unknown): value is ProjectLinks {
  if (!isRecord(value)) return false;
  return ["youtubeUrl", "githubUrl", "demoUrl", "driveUrl"].every(field =>
    typeof value[field] === "string" && value[field].length <= 2048
  );
}

function isOperation(value: unknown): value is PendingOperation {
  if (!isRecord(value) || typeof value.key !== "string" ||
    !/^[A-Za-z0-9_-]{8,128}$/.test(value.key) || !isRecord(value.body)) return false;
  const body = value.body;
  if (typeof body.teamCode !== "string" || !/^\d{1,24}$/.test(body.teamCode)) return false;
  if (value.stage === "track") {
    return typeof body.trackId === "string" && !!body.trackId &&
      Object.keys(body).every(field => ["teamCode", "trackId"].includes(field));
  }
  return value.stage === "final" && isRevision(body.expectedRevision) && isLinks(body) &&
    Object.keys(body).every(field => ["teamCode", "expectedRevision", "youtubeUrl", "githubUrl", "demoUrl", "driveUrl"].includes(field));
}

export function readDraft(scope: string): SavedSubmissionDraft {
  try {
    const draft: unknown = JSON.parse(sessionStorage.getItem(scope) || "{}");
    if (!isRecord(draft)) return {};
    return {
      links: isLinks(draft.links) ? draft.links : undefined,
      selectedTrackId: typeof draft.selectedTrackId === "string" ? draft.selectedTrackId : undefined,
      expectedRevision: isRevision(draft.expectedRevision) ? draft.expectedRevision : undefined,
      operation: isOperation(draft.operation) ? draft.operation : undefined,
      retryUntil: typeof draft.retryUntil === "number" && Number.isFinite(draft.retryUntil) &&
        draft.retryUntil > Date.now() ? draft.retryUntil : undefined,
    };
  } catch {
    return {};
  }
}

export function saveDraft(scope: string, draft: SavedSubmissionDraft) {
  try {
    if (draft.links || draft.operation || draft.selectedTrackId || (draft.retryUntil && draft.retryUntil > Date.now())) {
      sessionStorage.setItem(scope, JSON.stringify(draft));
    } else {
      sessionStorage.removeItem(scope);
    }
  } catch {
    // The in-memory draft remains available if browser storage is unavailable.
  }
}
