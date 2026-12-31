import {
  ArrowLeft,
  ArrowRight,
  Copy,
  ExternalLink,
  Users,
  FileText,
  Columns3,
  Search,
  ChevronDown,
  UploadCloud,
  BriefcaseBusiness,
  Inbox,
  Trash2,
  Mail,
  Phone,
  MapPin,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import DOMPurify from "dompurify";
import { Job, Match, request } from "../api";
import { confirmAction } from "../dialogs";
import "./applications.css";
import "./workspace-refinement.css";

const base = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1";
const schema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(160),
  email: z.string().trim().email("Enter a valid email."),
  phone: z.string().trim().min(7, "Enter your phone number.").max(40),
  location: z.string().trim().max(160),
  consent: z.boolean().refine(Boolean, "Please confirm your consent."),
});
type Fields = z.infer<typeof schema>;
type Application = {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  filename: string;
  status: string;
  created_at: string;
  stage?: string;
  candidate_id?: string;
  report?: Match;
};
const rich = (text: string) =>
  DOMPurify.sanitize(
    /<[a-z][\s\S]*>/i.test(text)
      ? text
      : text
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/\n/g, "<br>"),
  );
export const applicationLink = (id: string) =>
  `${window.location.origin}/careers/${id}`;

export function PublicApplication({ jobId }: { jobId: string }) {
  const [job, setJob] = useState<Job>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [reference, setReference] = useState(""),
    [file, setFile] = useState<File>();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Fields>({
    resolver: zodResolver(schema),
    defaultValues: { consent: false },
  });
  useEffect(() => {
    let active = true;
    request<Job>(`/careers/${jobId}`)
      .then((j) => {
        if (active) setJob(j);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [jobId]);
  return (
    <main className="career-page">
      <header>
        <strong>
          <b>PL</b> PureLogics
        </strong>
        <span>Careers · TalentIQ</span>
      </header>
      {!job ? (
        <section role="status">{error || "Loading job opening…"}</section>
      ) : (
        <div className="career-layout">
          <section>
            <p className="eyebrow">
              <BriefcaseBusiness size={16} /> {job.department}
            </p>
            <h1>{job.title}</h1>
            {job.status === "open" && (
              <a className="jump" href="#apply">
                Apply now <ArrowRight size={16} />
              </a>
            )}
            <h3>Required skills</h3>
            <div className="chips">
              {job.required_skills.map((s) => (
                <span className="chip" key={s}>
                  {s}
                </span>
              ))}
            </div>
            <div
              className="rich-content"
              dangerouslySetInnerHTML={{ __html: rich(job.description) }}
            />
          </section>
          <section id="apply">
            <h2>Apply for this role</h2>
            {!reference && job.status === "open" && (
              <p>Fields marked * are required.</p>
            )}
            {reference ? (
              <div role="status">
                <h3>Application received</h3>
                <p>
                  Thank you. The recruitment team can now review your
                  application.
                </p>
                <p>
                  Reference: <code>{reference}</code>
                </p>
              </div>
            ) : job.status !== "open" ? (
              <p>Applications are currently closed for this role.</p>
            ) : (
              <form
                noValidate
                onSubmit={handleSubmit(async (fields) => {
                  if (!file) {
                    setError("Select your PDF or DOCX resume.");
                    return;
                  }
                  if (
                    file.size > 10 * 1024 * 1024 ||
                    !file.size ||
                    !/\.(pdf|docx)$/i.test(file.name)
                  ) {
                    setError("Select a PDF or DOCX up to 10 MB.");
                    return;
                  }
                  setBusy(true);
                  setError("");
                  try {
                    const body = new FormData();
                    Object.entries(fields).forEach(([key, value]) =>
                      body.append(key, String(value)),
                    );
                    body.append("resume", file);
                    const result = await request<{ reference: string }>(
                      `/careers/${jobId}/applications`,
                      { method: "POST", headers: { "X-TalentIQ": "1" }, body },
                    );
                    setReference(result.reference);
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                })}
              >
                <fieldset disabled={busy}>
                  {(
                    [
                      ["name", "Full name"],
                      ["email", "Email address"],
                      ["phone", "Phone number"],
                      ["location", "Current city"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key}>
                      <span>
                        {label}
                        {key !== "location" && <sup> *</sup>}
                      </span>
                      <input
                        {...register(key)}
                        placeholder={
                          {
                            name: "Your full name",
                            email: "you@example.com",
                            phone: "+92 300 1234567",
                            location: "City (optional)",
                          }[key]
                        }
                        type={
                          key === "email"
                            ? "email"
                            : key === "phone"
                              ? "tel"
                              : "text"
                        }
                        autoComplete={
                          key === "name"
                            ? "name"
                            : key === "email"
                              ? "email"
                              : key === "phone"
                                ? "tel"
                                : "address-level2"
                        }
                        aria-invalid={!!errors[key]}
                      />
                      {errors[key] && (
                        <small className="field-error">
                          {errors[key]?.message}
                        </small>
                      )}
                    </label>
                  ))}
                  <label className="cv-picker">
                    <UploadCloud />
                    <span>
                      {file?.name || "Choose your resume"} <sup>*</sup>
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.docx"
                      onChange={(e) => setFile(e.target.files?.[0])}
                    />
                    <small>PDF or DOCX · Maximum 10 MB</small>
                  </label>
                  <label className="consent">
                    <input type="checkbox" {...register("consent")} />
                    <span>
                      I agree to PureLogics storing my application and using
                      AI-assisted review, including sending filtered resume
                      content to Groq, for this recruitment process. Recruiters
                      retain hiring decisions. *
                    </span>
                  </label>
                  {errors.consent && (
                    <small className="field-error">
                      {errors.consent.message}
                    </small>
                  )}
                  {error && (
                    <p role="alert" className="field-error">
                      {error}
                    </p>
                  )}
                  <button
                    className="primary"
                    aria-label="Submit application"
                    aria-busy={busy}
                  >
                    {busy ? (
                      <span className="action-spinner" />
                    ) : (
                      "Submit application"
                    )}
                  </button>
                </fieldset>
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export function JobApplications({
  job: initial,
  onBack,
}: {
  job: Job;
  onBack: () => void;
}) {
  const [job, setJob] = useState(initial),
    [rows, setRows] = useState<Application[]>(),
    [tab, setTab] = useState("applications"),
    [filter, setFilter] = useState("all"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [copied, setCopied] = useState(false),
    [busy, setBusy] = useState(""),
    [current, setSelected] = useState<Application>(),
    [query, setQuery] = useState(""),
    [selectedIds, setSelectedIds] = useState<Set<string>>(new Set()),
    [selecting, setSelecting] = useState(false);
  const selected = rows?.find((r) => r.id === current?.id) ?? current;
  const stages = ["shortlisted", "interview", "hired", "withdrawn"];
  const load = () =>
    request<Application[]>(`/jobs/${job.id}/applications`).then(setRows);
  useEffect(() => {
    let active = true;
    const refresh = () =>
      request<Application[]>(`/jobs/${job.id}/applications`)
        .then((data) => {
          if (active) setRows(data);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    void refresh();
    const timer = setInterval(refresh, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [job.id]);
  const action = async (key: string, work: () => Promise<unknown>) => {
    setBusy(key);
    setError("");
    try {
      await work();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const visible = (rows || [])
    .filter((r) =>
      [r.name, r.email, r.location]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .filter((r) => tab !== "pipeline" || r.candidate_id)
    .filter((r) => filter === "all" || (r.stage || r.status) === filter);
  const allVisibleSelected = visible.length > 0 && visible.every((row) => selectedIds.has(row.id));
  const toggleSelected = (id: string) => setSelectedIds((currentIds) => {
    const next = new Set(currentIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const deleteApplications = async (ids: string[]) => {
    if (busy || !ids.length) return;
    const label = ids.length === 1 ? `the application from “${rows?.find(r=>r.id===ids[0])?.name ?? "this applicant"}”` : `${ids.length} selected applications`;
    await confirmAction(`Permanently delete ${label}? The application record and uploaded resume will be removed. Candidate pipeline profiles will remain available.`, async () => {
      setBusy("delete");
      try {
        await request(ids.length === 1 ? `/jobs/${job.id}/applications/${ids[0]}` : `/jobs/${job.id}/applications/bulk-delete`, {
          method: ids.length === 1 ? "DELETE" : "POST",
          ...(ids.length === 1 ? {} : { body: JSON.stringify({ ids }) }),
        });
        setSelectedIds((currentIds) => {
          const next = new Set(currentIds);
          ids.forEach((id) => next.delete(id));
          return next;
        });
        if (selected && ids.includes(selected.id)) setSelected(undefined);
        setRows(currentRows=>currentRows?.filter(row=>!ids.includes(row.id)));
        setNotice(`${ids.length} application${ids.length===1?"":"s"} deleted.`);
        window.dispatchEvent(new Event("applications-updated"));
      } finally {
        setBusy("");
      }
    });
  };
  return (
    <section className={`panel job-workspace ${selecting?"is-selecting":""}`}>
      <button className="all-jobs-back" onClick={onBack}>
        <ArrowLeft size={16} /> All jobs
      </button>
      <div className="application-heading">
        <div>
          <p className="eyebrow">
            {job.department}{" "}
            <span className="stage" data-stage={job.status}>
              {job.status}
            </span>
          </p>
          <h1>{job.title}</h1>
          <p>
            {rows?.length ?? "—"}{" "}
            {rows?.length === 1 ? "application" : "applications"} ·{" "}
            {rows?.filter((r) => r.status === "ready" && !r.stage).length ??
              "—"}{" "}
            ready for review
          </p>
        </div>
        <div className="application-actions">
          <button
            disabled={!!busy}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(applicationLink(job.id));
                setCopied(true);
                setNotice("");
                window.setTimeout(() => setCopied(false), 2000);
              } catch {
                setCopied(true);
                setNotice("");
                window.setTimeout(() => setCopied(false), 2000);
              }
            }}
          >
            <Copy size={16} /> {copied ? "Copied" : "Copy link"}
          </button>
          {job.status !== "draft" && (
            <a
              className="button"
              href={applicationLink(job.id)}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={16} /> Public page
            </a>
          )}
          <button
            className="primary"
            disabled={!!busy}
            onClick={() =>
              action("publish", async () => {
                const next = await request<Job>(
                  `/jobs/${job.id}/status?status_value=${job.status === "open" ? "closed" : "open"}`,
                  { method: "PATCH" },
                );
                setJob(next);
                window.dispatchEvent(new Event("applications-updated"));
              })
            }
          >
            {busy === "publish" ? (
              <span className="action-spinner" />
            ) : job.status === "open" ? (
              "Close applications"
            ) : (
              "Publish job"
            )}
          </button>
        </div>
      </div>
      {job.status === "draft" && (
        <p>Publish this job to activate its application link.</p>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      <nav className="application-tabs">
        {["applications", "pipeline", "details"].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t);
              setSelecting(false);
              setSelectedIds(new Set());
              setQuery("");
              setFilter("all");
            }}
          >
            {t === "pipeline" ? (
              <Columns3 size={18} />
            ) : t === "details" ? (
              <FileText size={18} />
            ) : (
              <Users size={18} />
            )}
            {t === "pipeline"
              ? "Hiring pipeline"
              : t === "details"
                ? "Job details"
                : "Applications"}
          </button>
        ))}
      </nav>
      {tab === "details" ? (
        <div
          className="rich-content"
          dangerouslySetInnerHTML={{ __html: rich(job.description) }}
        />
      ) : (
        <>
          {tab === "pipeline" && (
            <div className="stage-grid">
              {stages.map((stage, i) => (
                <button
                  key={stage}
                  aria-pressed={filter === stage}
                  onClick={() => setFilter(filter === stage ? "all" : stage)}
                >
                  <span>{stage}</span>
                  <strong>
                    {rows?.filter((r) => r.stage === stage).length ?? "—"}
                  </strong>
                  {i < 2 && <ArrowRight size={16} />}
                </button>
              ))}
            </div>
          )}
          <div className="application-section-heading"><div><h2>{tab==="pipeline"?"Your hiring pipeline":"Applicant inbox"} <span>{visible.length}</span></h2><p>{tab==="pipeline"?"Track shortlisted applicants through each hiring stage.":"Review resumes, compare job matches and manage your applicants."}</p></div></div>
          <div className="review-tools">
            {!selecting&&<button className="preview-button selection-trigger" disabled={!!busy||!visible.length} onClick={()=>setSelecting(true)}><Users size={16}/> Select applications</button>}
            {selecting&&
            <div className="selection-tools">
              <label className="select-all">
                <input type="checkbox" disabled={!!busy||!visible.length} ref={el=>{if(el)el.indeterminate=!allVisibleSelected&&visible.some(row=>selectedIds.has(row.id))}} checked={allVisibleSelected} onChange={() => setSelectedIds((currentIds) => {
                  const next = new Set(currentIds);
                  if (allVisibleSelected) visible.forEach((row) => next.delete(row.id));
                  else visible.forEach((row) => next.add(row.id));
                  return next;
                })} aria-label="Select all visible applications" />
                Select all
              </label>
              <span role="status">{selectedIds.size} selected</span><button className="preview-button" disabled={!!busy} onClick={()=>{setSelecting(false);setSelectedIds(new Set())}}>Cancel selection</button><button className="danger compact-action" disabled={!!busy||!selectedIds.size} onClick={() => void deleteApplications([...selectedIds])}><Trash2 size={16} /> Delete selected</button>
            </div>}
            <label>
              <Search size={18} />
              <input
                type="search"
                aria-label="Search applicants"
                placeholder="Search name, email or city"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label>
                <select className="status-filter"
                aria-label="Filter by status"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {[
                  "all",
                  ...(tab === "pipeline"
                    ? []
                    : ["received", "processing", "ready", "needs_attention"]),
                  ...stages,
                ].map((s) => (
                  <option key={s} value={s}>
                    {s === "all"
                      ? "All statuses"
                      : s === "ready"
                        ? "Ready for review"
                        : s[0].toUpperCase() + s.slice(1).replace("_", " ")}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </label>
          </div>
          {!rows ? (
            <div className="application-loading-skeleton" role="status" aria-label="Loading applications">
              {[1,2,3].map(item=><div className="application-skeleton-row" key={item}><i/><div><b/><span/><small/></div><em/><strong/><button/></div>)}
            </div>
          ) : !visible.length ? (
            <div className="application-empty">
              <Inbox />
              <h3>No applications in this view</h3>
              <p>
                {query || filter !== "all"
                  ? "Try another search or status."
                  : tab === "pipeline"
                    ? "Shortlist someone in Applications to see them here."
                    : "Share the published job link to receive resumes here."}
              </p>
            </div>
          ) : (
            <div className="application-list">
              <div className="row-labels">
                <span>Applicant</span>
                <span>Status</span>
                <span>Match score</span>
                <span>Action</span>
              </div>
              {visible.map((row) => (
                <article key={row.id}>
                  {selecting&&<input className="application-check" type="checkbox" disabled={!!busy} checked={selectedIds.has(row.id)} onChange={() => toggleSelected(row.id)} aria-label={`Select ${row.name}`} />}
                  <div className="applicant-identity">
                    <b className="initials">
                      {row.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")
                        .toUpperCase()}
                    </b>
                    <strong>{row.name}</strong>
                    <p>{row.email}</p>
                    <small>{new Date(row.created_at).toLocaleString()}</small>
                  </div>
                  <span className="stage" data-stage={row.stage || row.status}>
                    {row.stage ||
                      (row.status === "ready"
                        ? "Ready for review"
                        : row.status === "shortlisted"
                          ? "Auto-shortlisted"
                          : row.status.replace(/_/g, " "))}
                  </span>
                  <div className="application-score">{row.report?<><strong>{row.report.score}%</strong><small>{row.report.local_review?"Skills coverage":"Job match"}</small><progress max={100} value={row.report.score} aria-label={`${row.report.score}% job match`}/></>:<small>Awaiting review</small>}</div>
                  <div className="application-row-actions"><button className="preview-button" disabled={!!busy} onClick={() => setSelected(row)}>
                    Review <ArrowRight size={16} />
                  </button><button className="danger application-delete" disabled={!!busy} aria-label={`Delete application from ${row.name}`} onClick={()=>void deleteApplications([row.id])}><Trash2 size={16}/> Delete</button></div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {selected && (
        <div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)setSelected(undefined)}}>
          <section
            className="application-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="application-title"
          >
            <header>
              <div className="review-profile-heading">
                <div className="review-avatar">{selected.name.split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase()}</div>
                <div><p className="eyebrow">APPLICATION PROFILE</p><h2 id="application-title">{selected.name}</h2><span className="review-subtitle">{selected.stage||selected.status.replace(/_/g," ")} · Applied {new Date(selected.created_at).toLocaleDateString()}</span></div>
              </div>
            </header>
            <div className="application-dialog-body">
              {error && <p role="alert">{error}</p>}
              <div className="review-contact-grid"><div><Mail size={16}/><span><small>Email</small><strong>{selected.email}</strong></span></div><div><Phone size={16}/><span><small>Phone</small><strong>{selected.phone}</strong></span></div><div><MapPin size={16}/><span><small>Location</small><strong>{selected.location || "Not provided"}</strong></span></div></div>
              <a className="resume-download"
                href={`${base}/jobs/${job.id}/applications/${selected.id}/resume`}
              >
                Download resume · {selected.filename}
              </a>
              {selected.report ? (
                <>
                  <div className="review-score-card"><div className="review-score-ring"><strong>{selected.report.score}%</strong><small>match</small></div><div><p className="eyebrow">AI MATCH SUMMARY</p><h3>{selected.report.local_review?"Criteria coverage":"Candidate fit"}</h3><p>{selected.report.explanation}</p></div></div>
                  <div className="review-evidence-grid"><section><h4><CheckCircle2 size={17}/> Matched skills</h4><div className="review-chips">{selected.report.matched_skills.length?selected.report.matched_skills.map(skill=><span key={skill}>{skill}</span>):<small>None verified</small>}</div></section><section><h4><AlertCircle size={17}/> Missing or unverified</h4><div className="review-chips missing">{selected.report.missing_skills.length?selected.report.missing_skills.map(skill=><span key={skill}>{skill}</span>):<small>None identified</small>}</div></section></div>
                </>
              ) : (
                <p>
                  {selected.status === "needs_attention"
                    ? "Automated review needs attention. You can still review the original resume and shortlist manually."
                    : "Resume review is pending."}
                </p>
              )}
            </div>
            <footer>
              <button className="danger" disabled={!!busy} onClick={() => void deleteApplications([selected.id])}>
                <Trash2 size={16} /> Delete application
              </button>
              {["received", "needs_attention"].includes(selected.status) && (
                <button
                  disabled={!!busy}
                  onClick={() =>
                    action("retry", () =>
                      request(
                        `/jobs/${job.id}/applications/${selected.id}/retry`,
                        { method: "POST" },
                      ),
                    )
                  }
                >
                  {busy === "retry" ? (
                    <span className="action-spinner" />
                  ) : (
                    "Retry review"
                  )}
                </button>
              )}
              {!selected.candidate_id ? (
                <button
                  className="primary"
                  disabled={!!busy}
                  onClick={() =>
                    action("shortlist", async () => {
                      const result = await request<{ candidate_id: string }>(
                        `/jobs/${job.id}/applications/${selected.id}/shortlist`,
                        { method: "POST" },
                      );
                      setSelected({
                        ...selected,
                        candidate_id: result.candidate_id,
                        stage: "shortlisted",
                      });
                      window.dispatchEvent(new Event("applications-updated"));
                    })
                  }
                >
                  {busy === "shortlist" ? (
                    <span className="action-spinner" />
                  ) : (
                    "Shortlist candidate"
                  )}
                </button>
              ) : (
                <span>
                  {selected.stage} ·{" "}
                  <a href="#/candidates">Manage in Candidates →</a>
                </span>
              )}
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
