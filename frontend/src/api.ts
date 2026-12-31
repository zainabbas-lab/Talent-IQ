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
  application_count?: number;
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
  auto_shortlisted?: boolean;
  local_review?: boolean;
  evidence?: Record<string,string>;
  question?: string;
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
  if (response.status === 401 && !path.startsWith("/auth/"))
    window.dispatchEvent(new Event("expired"));
  if (response.status === 204) return undefined as T;
  if (!response.ok) {
    const detail=(await response.json().catch(()=>null))?.detail;
    throw Object.assign(new Error(typeof detail==="string"?detail:detail?.[0]?.msg || "Check your entries and try again."), {status:response.status});
  }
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
  streamResumes: async (jobId:string, files:File[], signal:AbortSignal) => {
    const body = new FormData();
    files.forEach(file => body.append("resumes",file));
    const response = await fetch(`${API_URL}/matching/jobs/${jobId}/resume-batches?live=true`, {
      credentials:"include", headers:{"X-TalentIQ":"1"}, method:"POST",body,signal
    });
    if(response.status===401) window.dispatchEvent(new Event("expired"));
    if(!response.ok || !response.body) throw new Error((await response.json().catch(()=>null))?.detail || "Upload failed");
    return response.body;
  },
  resumeBatchStatus: (jobId: string, ids: string[]) =>
    request<{items:{id:string;filename:string;status:"queued"|"processing"|"completed"|"failed";result?:Match;error?:string;agent_steps?:string[]}[]}>(
      `/matching/resume-batches/${jobId}?${ids.map(id=>`ids=${encodeURIComponent(id)}`).join("&")}`,
    ),
  updateCandidateStage: (id: string, stage: CandidateStage) =>
    request<Candidate>(`/candidates/${id}/stage?stage=${stage}`, {
      method: "PATCH",
    }),
};
