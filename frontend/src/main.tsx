import { confirmAction, previewDetails } from "./dialogs";
import { followBatch, Entry } from "./matching/live";
import { BatchProgress, ProgressCard, StepHistory } from "./matching/Progress";
import { Gate, Account } from "./account";
import {Skeleton} from "./Skeleton";
import { request } from "./api";
import {BrandMark} from "./BrandMark";
import "./account.css";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BarChart3,
  BriefcaseBusiness,
  CircleUserRound,
  FileSearch,
  LayoutDashboard,
  Plus,
  Settings,
  Users,
  X,
  CheckCircle2,
  CalendarDays,
  UserMinus,
  Trash2,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  RemoveFormatting,
} from "lucide-react";
import { api, Candidate, Job, Match } from "./api";
import "./styles.css";
import "./polish.css";
import "./upload.css";
import "./buttons.css";
import {SkillSelect} from "./SkillSelect";
import "./theme.css";
import "./workspace.css";
import "./forms.css";
import "./auth-layout.css";
import "./responsive.css";
import {useForm,Controller} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {jobSchema,resumeSchema,sanitize} from "./validation";
import Dashboard, {WorkspaceTools} from "./Dashboard";

type View =
  "Overview" | "Jobs" | "Candidates" | "Matching" | "History" | "Settings";
const nav: [View, typeof LayoutDashboard][] = [
  ["Overview", LayoutDashboard],
  ["Jobs", BriefcaseBusiness],
  ["Candidates", Users],
  ["Matching", FileSearch],
  ["History", BarChart3],
  ["Settings", Settings],
];

function sectionHash(view: View) {
  return "#/" + (view === "Overview" ? "dashboard" : view.toLowerCase());
}

function readSection(): View {
  return nav.find(([label]) => sectionHash(label) === location.hash)?.[0] ?? "Overview";
}

function App({ email,name }: { email: string,name:string }) {
  const [view, selectView] = useState<View>(readSection);
  const setView = (next: View) => {
    if (location.hash !== sectionHash(next)) location.hash = sectionHash(next);
    selectView(next);
  };
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [batchLabel,setBatchLabel]=useState("");
  const candidateVersion=useRef(0);
  const refreshCandidates=async()=>{
    const version=++candidateVersion.current;
    const rows=await api.candidates();
    if(version===candidateVersion.current)setCandidates(rows);
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  useEffect(() => {
    const syncSection = () => {
      if (location.hash.startsWith("#reset=")) {
        location.reload();
        return;
      }
      const next = readSection();
      if (location.hash !== sectionHash(next)) {
        history.replaceState(history.state, "", sectionHash(next));
      }
      selectView(next);
      setShowCreate(false);
      setShowAccountMenu(false);
    };
    syncSection();
    window.addEventListener("hashchange", syncSection);
    return () => window.removeEventListener("hashchange", syncSection);
  }, []);
  const refresh = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [j] = await Promise.all([api.jobs(), refreshCandidates()]);
      setJobs(j);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to connect to API");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    refresh();
    const timer=window.setInterval(()=>{if(!document.hidden)void refresh(true)},30000);
    const focus=()=>void refresh(true);
    window.addEventListener("focus",focus);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",focus)};
  }, []);
  useEffect(()=>{
    if(!showAccountMenu)return;
    const close=(e:MouseEvent)=>{if(!(e.target as HTMLElement).closest(".sidebar-bottom"))setShowAccountMenu(false)};
    const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")setShowAccountMenu(false)};
    document.addEventListener("click",close);document.addEventListener("keydown",escape);
    return ()=>{document.removeEventListener("click",close);document.removeEventListener("keydown",escape)};
  },[showAccountMenu]);
  return (
    <div className="app-shell home">
      <aside className="sidebar">
        <div className="brand">
          <BrandMark />
          <span>
            PureLogics <em className="brand-product">TalentIQ</em>
          </span>
        </div>
        <div className="workspace">
          PURELOGICS <span>RECRUITMENT TEAM</span>
        </div>
        <nav>
          {nav.map(([label, Icon]) => (
            <button
              className={view === label ? "active" : ""}
              onClick={() => setView(label)}
              key={label==="Overview"?"Dashboard":label}
            >
              <Icon size={18} />
              {label==="Overview"?"Dashboard":label}
              {label==="Matching" && batchLabel && <small className="batch-label" role="status">{batchLabel}</small>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            type="button"
            className="user account-user"
            aria-expanded={showAccountMenu}
            onClick={() => setShowAccountMenu((v) => !v)}
          >
            <CircleUserRound size={34} />
            <div>
              <strong>{name || email}</strong>
              <small>{name ? email : "Recruiting team"}</small>
            </div>
            <span aria-hidden="true">⌄</span>
          </button>
          {showAccountMenu && (<div className="profile-popover"><div className="profile-popover-heading"><strong>My account</strong><span>{email}</span></div><button className="profile-settings" onClick={()=>{setView("Settings");setShowAccountMenu(false)}}>Account & sessions</button>
            <button
              className="sidebar-signout"
              disabled={signingOut}
              onClick={async () => {
                if (signingOut) return;
                setSigningOut(true);
                try {
                  await request("/auth/sessions/current", { method: "DELETE" });
                  window.dispatchEvent(new Event("expired"));
                } catch (error) {
                  if((error as {status?:number}).status===401)window.dispatchEvent(new Event("expired"));
                  else setError("Sign out could not be completed. Please try again.");
                } finally {setSigningOut(false)}
              }}
            >
              {signingOut ? <span className="action-spinner" aria-label="Signing out" /> : "Sign out"}
            </button></div>
          )}
        </div>
      </aside>
      <main className="main-content">
        {view!=="Overview" && <header className="hello section-title">
          <div><h1>{view}</h1><p>{{
            Jobs:"Manage your openings and review role requirements.",
            Candidates:"Track your shortlist, interviews and hiring decisions.",
            Matching:"Compare resumes against a job and shortlist candidates.",
            History:"Review recent activity in your workspace.",
            Settings:"Manage your account and signed-in devices."
          }[view]}</p></div>
          {view==="Candidates" && <button className="primary" onClick={()=>setView("Matching")}><FileSearch size={18}/>Match resumes</button>}
        </header>}
        {error && (
          <div className="error-banner">
            {error} <button onClick={() => refresh()}>Retry</button>
          </div>
        )}
        {loading && view !== "History" && view !== "Settings" ? <Skeleton page={view}/> : view === "Overview" ? (
          error ? null : <Dashboard email={email} jobs={jobs} candidates={candidates} onNavigate={setView} />
        ) : view === "Jobs" ? (
          <Jobs
            remove={(id) => setJobs((list) => list.filter((j) => j.id !== id))}
            jobs={jobs}
            onCreate={() => setShowCreate(true)}
          />
        ) : view === "Candidates" ? (
          <Candidates
            candidates={candidates}
            onChanged={refreshCandidates}
          />
        ) : view === "Matching" ? null : (
          <Account key={view} history={view === "History"} email={email} />
        )}
        {/* Keep the stream and original files alive across workspace navigation. */}
        <div hidden={view!=="Matching" || loading}>
          <Matching jobs={jobs} onCandidatesChanged={refreshCandidates}
            onProgress={setBatchLabel} visible={view==="Matching"}
            onSaved={candidate=>{
              candidateVersion.current++;
              setCandidates(rows=>rows.some(row=>row.id===candidate.id)?rows:[candidate,...rows]);
            }}/>
        </div>
        {showCreate && (
          <CreateJob
            onClose={() => setShowCreate(false)}
            onCreated={(job) => {
              setJobs((current) => [job, ...current]);
              setShowCreate(false);
              setView("Jobs");
            }}
          />
        )}
      </main>
    </div>
  );
}
function PanelTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="eyebrow">{eyebrow}</p>
      <h3>{title}</h3>
    </div>
  );
}
function JobRow({
  job,
  remove,
  onOpen,
}: {
  job: Job;
  remove?: (id: string) => void;
  onOpen?: (job: Job) => void;
}) {
  return (
    <div
      className={`job ${onOpen ? "clickable-job" : ""}`}
      onClick={() => onOpen?.(job)}
    >
      <div className="job-icon">✦</div>
      <div>
        <strong>{job.title}</strong>
        <small>
          {job.department} · {job.required_skills.length} required skills
        </small>
      </div>
      <span className={`status ${job.status}`}>{job.status}</span>
      <button
        className="preview-button"
        onClick={(e) => {
          e.stopPropagation();
          previewDetails(job.title, {
            Department: job.department,
            Status: job.status,
            "Required skills": job.required_skills.join(", "),
            "Full description": job.description,
          });
        }}
      >
        Preview
      </button>
      {remove && (
        <button
          className="danger"
          onClick={async (event) => {
            event.stopPropagation();
            await confirmAction(
              "Delete “" + job.title + "” from your jobs and matching list?",
              async () => {
                await request("/jobs/" + job.id, { method: "DELETE" });
                remove(job.id);
              },
            );
          }}
        >
          Delete
        </button>
      )}
    </div>
  );
}
function Jobs({
  jobs,
  onCreate,
  remove,
}: {
  jobs: Job[];
  remove: (id: string) => void;
  onCreate: () => void;
}) {
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  return (
    <section className="panel page-panel">
      <div className="panel-heading">
        <PanelTitle eyebrow="JOB OPENINGS" title="Your recruitment pipeline" />
        <button className="primary small" onClick={onCreate}>
          <Plus size={15} /> New job
        </button>
      </div>
      {jobs.length === 0 ? (
        <EmptyState
          text="No job openings yet. Create your first role to start matching candidates."
          onClick={onCreate}
        />
      ) : (
        jobs.map((job) => (
          <JobRow
            remove={remove}
            onOpen={setSelectedJob}
            job={job}
            key={job.id}
          />
        ))
      )}
      {selectedJob && (
        <div className="modal-backdrop">
          <div className="job-detail">
            <div className="modal-head">
              <div>
                <p className="eyebrow">JOB DESCRIPTION</p>
                <h2>{selectedJob.title}</h2>
                <p>
                  {selectedJob.department} · {selectedJob.status}
                </p>
              </div>
              <button
                className="icon-button"
                onClick={() => setSelectedJob(null)}
              >
                ×
              </button>
            </div>
            <div className="dialog-body">
            <h4>Required skills</h4>
            <div className="chips">
              {selectedJob.required_skills.length ? (
                selectedJob.required_skills.map((skill) => (
                  <span className="chip good" key={skill}>
                    {skill}
                  </span>
                ))
              ) : (
                <small>No structured skills added</small>
              )}
            </div>
            <h4>Description</h4>
            {selectedJob.description ? (
              <div className="job-description rich-content" dangerouslySetInnerHTML={{ __html: safeRichText(selectedJob.description) }} />
            ) : <p className="job-description">No description was provided for this job.</p>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
function safeRichText(value: string) {
  const escaped = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br />");
  if (!/<[a-z][\s\S]*>/i.test(value)) return `<p>${escaped(value)}</p>`;
  return sanitize(value);
}
function RichDescriptionEditor({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled: boolean }) {
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editor.current && editor.current.innerHTML !== value) editor.current.innerHTML = value;
  }, [value]);
  const command = (name: string, arg?: string) => {
    editor.current?.focus();
    document.execCommand(name, false, arg);
    onChange(editor.current?.innerHTML || "");
  };
  const tools = [[Bold, "bold", "Bold"], [Italic, "italic", "Italic"], [Underline, "underline", "Underline"], [List, "insertUnorderedList", "Bulleted list"], [ListOrdered, "insertOrderedList", "Numbered list"], [RemoveFormatting, "removeFormat", "Clear formatting"]] as const;
  return <div className="rich-editor" aria-disabled={disabled}>
    <div className="rich-toolbar" role="toolbar" aria-label="Description formatting">
      {tools.map(([Icon, commandName, label]) => <button key={commandName} type="button" disabled={disabled} aria-label={label} title={label} onMouseDown={e=>e.preventDefault()} onClick={()=>command(commandName)}><Icon size={16}/></button>)}
    </div>
    <div ref={editor} className="rich-input" contentEditable={!disabled} role="textbox" aria-required="true" aria-label="Job description" aria-multiline="true" data-placeholder="Describe the role, responsibilities and requirements..." onPaste={e=>{e.preventDefault();document.execCommand("insertText",false,e.clipboardData.getData("text/plain"))}} onDrop={e=>e.preventDefault()} onInput={()=>onChange(editor.current?.innerHTML || "")} />
    <div className="rich-footer"><span>Use the toolbar to format responsibilities and requirements.</span><span>{value.replace(/<[^>]*>/g, "").trim().length} characters</span></div>
  </div>;
}
function Candidates({
  candidates,
  onChanged,
}: {
  candidates: Candidate[];
  onChanged: () => Promise<void>;
}) {
  const [stage, setStage] = useState<Candidate["stage"]>("shortlisted");
  const [selected, setSelected] = useState<Candidate | null>(null);
  const visible = candidates.filter((candidate) => candidate.stage === stage);
  return (
    <section className="panel page-panel">
      <div className="panel-heading candidate-heading">
        <PanelTitle
          eyebrow="CANDIDATE PIPELINE"
          title={
            stage === "shortlisted"
              ? "Shortlisted candidates"
              : stage === "interview"
                ? "Interview candidates"
                : stage === "withdrawn" ? "Withdrawn candidates" : "Hired candidates"
          }
        />
        <span className="count-pill">{visible.length} candidates</span>
      </div>
      <div className="stage-tabs">
        {(["shortlisted", "interview", "hired", "withdrawn"] as const).map((value) => (
          <button
            className={stage === value ? "selected" : ""}
            onClick={() => setStage(value)}
            key={value}
          >
            {value === "shortlisted"
              ? "Shortlisted"
              : value === "interview"
                ? "Interview"
                : value === "withdrawn" ? "Withdrawn" : "Hired"}{" "}
            <span>
              {
                candidates.filter((candidate) => candidate.stage === value)
                  .length
              }
            </span>
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <EmptyState
          text={`No ${stage} candidates yet. Move candidates here from their profile when ready.`}
        />
      ) : (
        visible.map((c) => (
          <button
            className="candidate-row"
            key={c.id}
            onClick={() => setSelected(c)}
          >
            <div className="avatar">{c.name[0]}</div>
            <div>
              <strong>{c.name}</strong>
              <small>
                {c.headline || "Candidate profile"} · {c.years_experience} years
                experience
              </small>
            </div>
            {c.job_title && <span className="candidate-role-tag">{c.job_title}</span>}
            <span className="skill-list">
              {c.location || "Location not found"} ·{" "}
              {c.skills.slice(0, 3).join(" · ") || "Skills pending"}
            </span>
            <span className={`status ${c.stage}`}>{c.stage}</span>
            <span className="preview-button">Preview</span>
          </button>
        ))
      )}
      {selected && (
        <CandidateProfile
          candidate={selected}
          onClose={() => setSelected(null)}
          onChanged={async () => {
            await onChanged();
            setSelected(null);
          }}
        />
      )}
    </section>
  );
}
function CandidateProfile({
  candidate,
  onClose,
  onChanged,
}: {
  candidate: Candidate;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const move = async (stage: Candidate["stage"]) => {
    await confirmAction("Move " + candidate.name + " to " + stage + "?", async () => {
      await api.updateCandidateStage(candidate.id, stage);
      await onChanged();
    });
  };
  return (
    <div className="modal-backdrop">
      <div className="candidate-profile">
        <div className="profile-header">
          <div className="avatar large">{candidate.name[0]}</div>
          <div>
            <div className="profile-caption"><span>Candidate profile</span><span className={"status "+candidate.stage}>{candidate.stage}</span></div>
            <h2>{candidate.name}</h2>
            {candidate.headline && candidate.headline !== "Resume uploaded for analysis" && <p>{candidate.headline}</p>}
            {candidate.job_title && <span className="candidate-role-tag profile-role-tag">{candidate.job_title}</span>}
          </div>
          <button className="icon-button" aria-label="Close candidate profile" onClick={onClose}>
            <X size={18}/>
          </button>
        </div>
        <div className="dialog-body">
        <div className="profile-grid">
          <div>
            <span>Email</span>
            <strong>{candidate.email || "Not found in resume"}</strong>
          </div>
          <div>
            <span>Phone</span>
            <strong>{candidate.phone || "Not found in resume"}</strong>
          </div>
          <div>
            <span>Location</span>
            <strong>{candidate.location || "Not found in resume"}</strong>
          </div>
          <div>
            <span>Resume</span>
            <strong>{candidate.resume_filename || "Uploaded resume"}</strong>
          </div>
        </div>
        <div className="profile-section">
          <p className="eyebrow">SKILLS FOUND</p>
          <div className="chips">
            {candidate.skills.length ? (
              candidate.skills.map((skill) => (
                <span className="chip good" key={skill}>
                  ✓ {skill}
                </span>
              ))
            ) : (
              <div className="empty-skills">
                <span className="empty-skills-mark">—</span>
                <div><strong>No skills extracted</strong><small>Skills will appear here after resume analysis.</small></div>
              </div>
            )}
          </div>
        </div>
        </div>
        <footer className="profile-footer">
          <div className="stage-actions">
            {(candidate.stage === "hired" || candidate.stage === "withdrawn"
              ? []
              : candidate.stage === "interview"
                ? ["withdrawn", "hired"]
                : ["withdrawn", "interview"]
            ).map((value) => (
              <button
                className={value === "withdrawn" ? "action-secondary" : "action-primary"}
                onClick={() => move(value as Candidate["stage"])}
                key={value}
              >
                {value === "hired" ? <CheckCircle2 size={17}/> : value === "withdrawn" ? <UserMinus size={17}/> : <CalendarDays size={17}/>}
                {value === "hired" ? "Confirm hire" : value === "withdrawn" ? "Mark as withdrawn" : "Move to interview"}
              </button>
            ))}
            {(candidate.stage === "hired" || candidate.stage === "withdrawn") &&
              <button className="action-secondary" onClick={onClose}>Done</button>}
          </div>
          <button
            className="danger"
            onClick={async () => {
              await confirmAction(
                "Permanently delete this candidate from your database? This cannot be undone.",
                async () => {
                  await request("/candidates/" + candidate.id, { method: "DELETE" });
                  await onChanged();
                },
              );
            }}
          >
            <Trash2 size={16}/> Delete candidate
          </button>
        </footer>
      </div>
    </div>
  );
}
function JobPicker({jobs,value,disabled,choose}:{jobs:Job[],value:string,disabled:boolean,choose:(id:string)=>void}){
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState("");
  const trigger=React.useRef<HTMLButtonElement>(null);
  const options=jobs.filter(j=>j.title.toLowerCase().includes(query.trim().toLowerCase()));
  const close=()=>{setOpen(false);setQuery("")};
  return <div className="role-picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))close()}}
    onKeyDown={e=>{if(e.key==="Escape"){close();trigger.current?.focus()}}}>
    <div className="role-label">Job opening<sup aria-hidden="true">*</sup></div>
    <button ref={trigger} disabled={disabled} className="primary" aria-expanded={open}
      onClick={()=>open?close():setOpen(true)}>
      <BriefcaseBusiness size={17}/><span className={!value?"placeholder-text":undefined}>{jobs.find(j=>j.id===value)?.title || "Choose a job opening"}</span>
      <span aria-hidden="true">{open?"▴":"▾"}</span>
    </button>
    {open && <div className="role-options">
      <input autoFocus type="search" aria-label="Search jobs" placeholder="Search jobs…" value={query} onChange={e=>setQuery(e.target.value)}/>
      {options.map(j=><button key={j.id} aria-pressed={value===j.id} onClick={()=>{choose(j.id);close();trigger.current?.focus()}}>
        <span>{j.title}<small>{j.department} · {j.required_skills.length} skills</small></span>
        {value===j.id && <CheckCircle2 size={18}/>}
      </button>)}
      {!options.length && <p>{jobs.length?"No matching jobs":"Create a job in Jobs first."}</p>}
    </div>}
  </div>
}
function Matching({
  jobs,
  onCandidatesChanged,
  onSaved, onProgress, visible,
}: {
  jobs: Job[];
  onSaved: (candidate:Candidate)=>void;
  onProgress: (label:string)=>void;
  visible:boolean;
  onCandidatesChanged: () => Promise<void>;
}) {
  const [selected, setSelected] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [queue,setQueue]=useState<Entry[]>([]);
  const connection=useRef<AbortController|null>(null);
  useEffect(()=>()=>connection.current?.abort(),[]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging,setDragging]=useState(false);
  const finished=queue.filter(item=>item.status==="completed"||item.status==="failed").length;
  const pendingNotice=useRef(false);
  useEffect(()=>{
    if(busy) pendingNotice.current=true;
    else if(visible) pendingNotice.current=false;
    onProgress(busy ? finished+"/"+queue.length : pendingNotice.current && queue.length
      ? (finished===queue.length?"Done":"Check") : "");
  },[visible,busy,finished,queue.length,onProgress]);
  const addFiles=(incoming:File[])=>{
    if(busy)return;
    const next=[...files], issues=new Set<string>();
    for(const file of incoming){
      const check=resumeSchema.safeParse(file);
      if(!check.success){issues.add(check.error.issues[0].message);continue}
      if(next.length>=100){issues.add("Maximum 100 files per batch.");break}
      if(next.some(c=>c.name===file.name&&c.size===file.size&&c.lastModified===file.lastModified)){issues.add("Duplicate files skipped.");continue}
      next.push(file);
    }
    setFiles(next);setError([...issues].join(" "));
  };
  const analyze = async (retryIndex?:number) => {
    const batch=retryIndex===undefined?files:[queue[retryIndex].file];
    if(!selected || !batch.length || connection.current)return;
    const controller=new AbortController();
    connection.current=controller;
    setBusy(true);
    setError("");
    setQueue(current=>retryIndex===undefined
      ? batch.map(file=>({file,status:"uploading"}))
      : current.map((item,i)=>i===retryIndex?{file:item.file,status:"uploading"}:item));
    try {
      await followBatch(selected,batch,controller.signal,(index,event)=>{
        if(controller.signal.aborted)return;
        if(event.status==="completed" && event.result?.candidate.stage==="shortlisted"){
          onSaved(event.result.candidate);
        }
        setQueue(current=>current.map((item,i)=>i===(retryIndex??index)?{...item,...event}:item));
      });
      setFiles([]);
    } catch (e) {
      if(controller.signal.aborted)return;
      const message=e instanceof Error?e.message:"Lost connection to the server.";
      setError(message);
      setQueue(current=>current.map(item=>item.status==="completed"||item.status==="failed"?item:{...item,status:"interrupted",error:message}));
    } finally {
      connection.current=null;
      if(!controller.signal.aborted){
        setBusy(false);
        void onCandidatesChanged().catch(()=>setError("Refresh Candidates to see the latest shortlist."));
      }
    }
  };
  return (
    <section className="panel page-panel">
      <div className="panel-heading">
        <PanelTitle
          eyebrow="RESUME INTELLIGENCE"
          title="Match a resume to a job"
        />
        <JobPicker jobs={jobs} value={selected} disabled={busy} choose={id=>{
          if(id!==selected){setSelected(id);setQueue([])}
        }}/>
      </div>
      {!busy && queue.length>0 && <button className="preview-button" onClick={()=>{setQueue([]);setError("")}}>Match another batch</button>}
      {!busy && !queue.length && <div className="resume-intake">
        <div className="intake-heading"><span className="step-badge">01</span><div><h4>Add candidate resumes<sup aria-hidden="true">*</sup></h4><p>Upload a batch, review each match, then build your shortlist.</p></div><span className="intake-limit">Up to 100 files</span></div>
        <label className={"resume-dropzone"+(dragging?" is-dragging":"")+(busy?" is-busy":"")}
          onDragOver={e=>{e.preventDefault();if(!busy)setDragging(true)}}
          onDragLeave={()=>setDragging(false)}
          onDrop={e=>{e.preventDefault();setDragging(false);addFiles(Array.from(e.dataTransfer.files))}}>
          <input required aria-label="Choose resumes" type="file" accept=".pdf,.docx" multiple disabled={busy} onChange={e=>{addFiles(Array.from(e.target.files||[]));e.target.value=""}}/>
          <span className="upload-icon"><FileSearch size={28}/></span>
          <strong>Drop resumes here</strong>
          <span className="drop-hint">or <b>browse files</b> on your computer</span>
          <span className="format-labels"><span>PDF</span><span>DOCX</span><small>10 MB per file</small></span>
        </label>
        {files.length>0&&<div className="selected-resumes"><div className="selected-heading"><strong>{files.length} resumes ready</strong><button disabled={busy} onClick={()=>setFiles([])}>Clear all</button></div><ul>{files.map((file,index)=><li key={index}><FileSearch size={17}/><span title={file.name}>{file.name}</span><small>{(file.size/1024/1024).toFixed(2)} MB</small><button disabled={busy} aria-label={"Remove "+file.name} onClick={()=>setFiles(current=>current.filter((_,i)=>i!==index))}><X size={16}/></button></li>)}</ul></div>}
        <div className="intake-footer"><div><strong>{!selected?"Choose a role to continue":!files.length?"Add resumes to get started":"Ready to match"}</strong><p>Each resume will update as it is processed.</p></div><button className="analyze-button" disabled={!files.length||!selected} onClick={()=>analyze()}>Start matching →</button></div>
      </div>}
      {error && (
        <div role="alert" className="error-banner">
          {error}
        </div>
      )}
      {queue.length>0 && <BatchProgress items={queue}/>}
      <div className="match-results">
        {queue.map((item,index)=>{
          const result=item.result;
          return <div key={index} className="resume-slot">
            {result?<MatchCard result={result} onShortlisted={async()=>{
              const saved=await api.matchResume(selected,item.file,true);
              setQueue(current=>current.map(entry=>entry.result===result?{...entry,result:{...result,candidate:saved.candidate}}:entry));
              await onCandidatesChanged();
            }}/>:<ProgressCard item={item} retry={!busy && item.status==="failed"?()=>analyze(index):undefined}/>}
            {result && <StepHistory item={item}/>}
          </div>
        })}
      </div>
      {!queue.length && !error && (
        <EmptyState text="Select a job and upload one or more resumes to receive evidence-based match reports." />
      )}
    </section>
  );
}
function MatchCard({
  result,
  onShortlisted,
}: {
  result: Match;
  onShortlisted: () => Promise<void>;
}) {
  return (
    <div className="match-result">
      <div className="result-score">
        {result.local_review && !result.matched_skills.length && !result.missing_skills.length ? "—" : result.score+"%"}<small>{result.local_review?"keywords":"match"}</small>
      </div>
      <div className="match-body">
        <div className="match-card-head">
          <div>
            <p className="eyebrow">{result.local_review?"Local keyword review":"AI evidence review"}</p>
            <h3>{result.candidate.name}</h3>
          </div>
          <button
            className={
              result.candidate.stage === "shortlisted"
                ? "shortlisted-button done"
                : "shortlisted-button"
            }
            disabled={result.candidate.stage === "shortlisted"}
            onClick={async () => {
              await confirmAction(
                "Add " + result.candidate.name + " to your shortlist?",
                onShortlisted,
              );
            }}
          >
            {result.candidate.stage === "shortlisted"
              ? (result.auto_shortlisted ? "Auto-shortlisted" : "Shortlisted")
              : "Shortlist candidate"}
          </button>
        </div>
        <button
          className="preview-button"
          onClick={() =>
            previewDetails(result.candidate.name, {
              Email: result.candidate.email || "",
              Phone: result.candidate.phone || "",
              Location: result.candidate.location || "",
              Stage: result.candidate.stage,
              "Skill coverage": result.score + "%",
              "Matched skills": result.matched_skills.join(", "),
              "Missing skills": result.missing_skills.join(", "),
              Explanation: result.explanation,
            })
          }
        >
          Preview candidate
        </button>
        <p className="result-copy">{result.explanation}</p>
        {(result.question || Object.keys(result.evidence || {}).length>0) && <details className="cv-history">
          <summary>{result.local_review?"View keyword mentions":"CV evidence and AI interview question"}</summary>
          {Object.entries(result.evidence || {}).map(([skill,quote])=><p key={skill}><strong>{skill}</strong> · “{quote}”</p>)}
          {result.question && <p><strong>Suggested question</strong> · {result.question}</p>}
        </details>}
        <div className="result-columns">
          <div>
            <b>{result.local_review?"Keyword mentions":"Matched skills"}</b>
            <div className="chips">
              {result.matched_skills.length ? (
                result.matched_skills.map((s) => (
                  <span className="chip good" key={s}>
                    ✓ {s}
                  </span>
                ))
              ) : (
                <small>None found</small>
              )}
            </div>
          </div>
          <div>
            <b>Missing or unverified</b>
            <div className="chips">
              {result.missing_skills.length ? (
                result.missing_skills.map((s) => (
                  <span className="chip missing" key={s}>
                    ○ {s}
                  </span>
                ))
              ) : (
                <small>None found</small>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
function CreateJob({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (job: Job) => void;
}) {
  const {register,control,handleSubmit,setError,formState:{errors,isSubmitting:busy}}=useForm({
    resolver:zodResolver(jobSchema),mode:"onTouched",defaultValues:{title:"",description:"",required_skills:[]}
  });
  const submit=handleSubmit(async data=>{
    try{onCreated(await api.createJob({...data,department:"Engineering"}))}
    catch(error){setError("root",{message:error instanceof Error?error.message:"Could not create opening."})}
  });
  return (
    <dialog className="opening-dialog" aria-label="Create a job" ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={e=>{e.preventDefault();if(!busy)onClose()}}>
      <form noValidate className="modal" aria-busy={busy} onSubmit={submit}>
        <div className="modal-head">
          <div>
            <p className="eyebrow">NEW OPENING</p>
            <h3>Create a job</h3>
          </div>
          <button type="button" className="icon-button" aria-label="Close job form" disabled={busy} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="dialog-body">
        <label>Job title<sup aria-hidden="true">*</sup>
          <input required {...register("title")} autoFocus disabled={busy} aria-invalid={!!errors.title} placeholder="Senior Backend Engineer"/>
          {errors.title&&<span role="alert" className="field-error">{errors.title.message}</span>}
        </label>
        <Controller name="required_skills" control={control} render={({field})=><SkillSelect value={field.value} onChange={field.onChange} disabled={busy}/>}/>
        {errors.required_skills&&<span role="alert" className="field-error">{errors.required_skills.message}</span>}
        <div className="description-field">Job description<sup aria-hidden="true">*</sup>
          <Controller name="description" control={control} render={({field})=><RichDescriptionEditor value={field.value} onChange={field.onChange} disabled={busy}/>}/>
        </div>
        {errors.description&&<span role="alert" className="field-error">{errors.description.message}</span>}
        {errors.root&&<p className="error-banner" role="alert">{errors.root.message}</p>}
        </div>
        <div className="modal-actions">
          <button type="button" className="quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>{busy ? <span className="action-spinner" aria-label="Creating opening" /> : "Create opening"}</button>
        </div>
      </form>
    </dialog>
  );
}
function EmptyState({ text, onClick }: { text: string; onClick?: () => void }) {
  return (
    <div className="empty-state">
      <p>{text}</p>
      {onClick && (
        <button className="primary small" onClick={onClick}>
          Create opening
        </button>
      )}
    </div>
  );
}
function EmptyView({ title }: { title: string }) {
  return (
    <section className="panel page-panel">
      <PanelTitle eyebrow="TALENTIQ" title={title} />
      <EmptyState
        text={`${title} intelligence is coming next. Your workspace foundation is ready.`}
      />
    </section>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Gate render={(email,name) => <App key={email} email={email} name={name} />} />
  </React.StrictMode>,
);
