import type { FinalSubmissionBody, ProjectLinks, TrackSelectionBody } from "@/types/submission";

export type PendingOperation =
  | { stage: "track"; key: string; body: TrackSelectionBody }
  | { stage: "final"; key: string; body: FinalSubmissionBody };

export interface SavedSubmissionDraft {
  links?: ProjectLinks;
  selectedTrackId?: string;
  expectedRevision?: number;
  operation?: PendingOperation;
}

export function readDraft(scope: string): SavedSubmissionDraft {
  try {
    const draft = JSON.parse(sessionStorage.getItem(scope) || "{}");
    return draft && typeof draft === "object" ? draft : {};
  } catch {
    return {};
  }
}

export function saveDraft(scope: string, draft: SavedSubmissionDraft) {
  try {
    if (draft.links || draft.operation || draft.selectedTrackId) sessionStorage.setItem(scope, JSON.stringify(draft));
    else sessionStorage.removeItem(scope);
  } catch {
    // The in-memory draft remains available if browser storage is unavailable.
  }
}
