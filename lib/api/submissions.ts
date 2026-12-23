import apiClient from "./client";
import type {
  FinalSubmissionBody, SubmissionView, SubmissionWriteResult, TrackSelectionBody,
} from "@/types/submission";

type Success<T> = { status: "success"; data: T };

export async function getSubmissionView(signal?: AbortSignal) {
  const response = await apiClient.get<Success<SubmissionView>>("/submissions/me", { signal });
  return response.data.data;
}

export async function confirmTrack(body: TrackSelectionBody, key: string) {
  const response = await apiClient.put<Success<SubmissionWriteResult>>(
    "/submissions/me/track", body, { headers: { "Idempotency-Key": key } }
  );
  return response.data.data;
}

export async function submitProject(body: FinalSubmissionBody, key: string) {
  const response = await apiClient.put<Success<SubmissionWriteResult>>(
    "/submissions/me/final", body, { headers: { "Idempotency-Key": key } }
  );
  return response.data.data;
}
