export type JobStatus = "draft" | "open" | "paused" | "closed";
export type CandidateStage =
  "new" | "screening" | "shortlisted" | "interview" | "hired" | "withdrawn";
export type Job = {
  id: string;
  title: string;
  department: string;
  description: string;
  required_skills: string[];
  status: JobStatus;
  created_at: string;
  candidate_count: number;
};
export type Candidate = {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  location?: string | null;
  resume_filename?: string | null;
  headline: string;
  skills: string[];
  years_experience: number;
  job_title?: string | null;
  stage: CandidateStage;
  created_at: string;
};
export type Match = {
  candidate: Candidate;
  score: number;
  matched_skills: string[];
  missing_skills: string[];
  explanation: string;
};
const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1";
export async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers: { "X-TalentIQ": "1", "Content-Type": "application/json" },
    ...options,
  });
  if (response.status === 401 && !path.startsWith("/auth/login"))
    window.dispatchEvent(new Event("expired"));
  if (response.status === 204) return undefined as T;
  if (!response.ok)
    throw new Error(
      (await response.json().catch(() => null))?.detail ?? "Request failed",
    );
  return response.json();
}
export const api = {
  jobs: () => request<Job[]>("/jobs"),
  createJob: (payload: {
    title: string;
    department: string;
    description: string;
    required_skills: string[];
  }) =>
    request<Job>("/jobs", { method: "POST", body: JSON.stringify(payload) }),
  candidates: () => request<Candidate[]>("/candidates"),
  matches: (jobId: string) => request<Match[]>(`/matching/jobs/${jobId}`),
  matchResume: async (jobId: string, file: File, shortlist = false) => {
    const data = new FormData();
    data.append("resume", file);
    const response = await fetch(`${API_URL}/matching/jobs/${jobId}/resume?shortlist=${shortlist}`, {
      credentials: "include",
      headers: { "X-TalentIQ": "1" },
      method: "POST",
      body: data,
    });
    if (!response.ok)
      throw new Error(
        (await response.json().catch(() => null))?.detail ??
          "Resume analysis failed",
      );
    return response.json() as Promise<Match>;
  },
  matchResumes: async (jobId: string, files: File[]) => {
    const data = new FormData();
    files.forEach((file) => data.append("resumes", file));
    const response = await fetch(`${API_URL}/matching/jobs/${jobId}/resumes`, {
      credentials: "include",
      headers: { "X-TalentIQ": "1" },
      method: "POST",
      body: data,
    });
    if (!response.ok)
      throw new Error(
        (await response.json().catch(() => null))?.detail ??
          "Resume analysis failed",
      );
    return response.json() as Promise<Match[]>;
  },
  updateCandidateStage: (id: string, stage: CandidateStage) =>
    request<Candidate>(`/candidates/${id}/stage?stage=${stage}`, {
      method: "PATCH",
    }),
};
