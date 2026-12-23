import { isAxiosError } from "axios";
import apiClient from "./client";
import type {
  FinalSubmissionBody, SubmissionView, SubmissionWriteResult, TrackSelectionBody,
} from "@/types/submission";

type Success<T> = { status: "success"; data: T };

export async function getSubmissionView(sessionToken: string, signal?: AbortSignal) {
  const response = await apiClient.get<Success<SubmissionView>>("/submissions/me", {
    signal, headers: { Authorization: `Bearer ${sessionToken}` },
  });
  return response.data.data;
}

export async function confirmTrack(body: TrackSelectionBody, key: string, sessionToken: string) {
  const response = await apiClient.put<Success<SubmissionWriteResult>>(
    "/submissions/me/track", body, { headers: { "Idempotency-Key": key, Authorization: `Bearer ${sessionToken}` } }
  );
  return response.data.data;
}

export async function submitProject(body: FinalSubmissionBody, key: string, sessionToken: string) {
  const response = await apiClient.put<Success<SubmissionWriteResult>>(
    "/submissions/me/final", body, { headers: { "Idempotency-Key": key, Authorization: `Bearer ${sessionToken}` } }
  );
  return response.data.data;
}

export function isSubmissionsDisabled(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 404 &&
    error.response?.data?.code === "SUBMISSIONS_DISABLED";
}
