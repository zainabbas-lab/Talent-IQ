import {Check, FileSearch, Clock, AlertCircle} from "lucide-react";
import type {Entry} from "./live";
import "./progress.css";

const steps=[
  ["duplicate","Duplicate check","Checking for a saved copy"],
  ["read","Read CV","Reading resume text"],
  ["skills","Skills","Comparing skills with job requirements"],
  ["profile","Profile","Extracting contact details"],
  ["decision","Review","Checking the shortlist threshold"],
  ["save","Save","Saving the match report"]
];

export function BatchProgress({items}:{items:Entry[]}){
  const count=(status:Entry["status"])=>items.filter(x=>x.status===status).length;
  const ready=count("completed"), failed=count("failed"), finished=ready+failed;
  return <div className="batch-meter" role="status">
    <div><strong>{finished} of {items.length} processed</strong>
    <span>{ready} ready{items.some(x=>x.result?.local_review) && " ("+items.filter(x=>x.result?.local_review).length+" local)"} · {count("processing")} processing · {count("queued")} queued
    {count("uploading")>0 && " · Uploading"}{failed>0 && " · "+failed+" failed"}
    {count("interrupted")>0 && " · Connection interrupted"}</span></div>
    <progress max={items.length} value={finished}/>
  </div>
}

export function StepHistory({item}:{item:Entry}){
  const history=steps.filter(([key])=>item.agent_steps?.includes(key));
  if(!history.length)return null;
  return <details className="cv-history">
    <summary>View matching steps · {history.length} completed</summary>
    <ol>{history.map(([key,title])=><li key={key}><Check size={14}/>{title}</li>)}</ol>
  </details>
}

export function ProgressCard({item,retry}:{item:Entry;retry?:()=>void}){
  const active=item.status==="processing", failed=item.status==="failed"||item.status==="interrupted";
  const current=steps.findIndex(([key])=>key===item.agent_steps?.slice(-1)[0]);
  const Icon=failed?AlertCircle:active?FileSearch:Clock;
  const step=item.agent_steps?.slice(-1)[0];
  const label=failed?"Needs attention":item.status==="uploading"?"Uploading resume":active?step==="reason"?"Groq is reviewing skill evidence":step==="search"?"Searching the CV for alternate skill names":steps[current]?.[2]||"Processing resume":"Waiting for a worker";
  return <div className={"match-result cv-progress "+item.status} aria-busy={!failed}>
    <div className="cv-orbit"><Icon size={30}/></div>
    <div className="match-body">
      <p className="eyebrow">RESUME MATCHING</p>
      <h3>{item.file.name}</h3>
      {failed?<p className="error-banner" role="alert">{item.error || label}</p>:<>
        <div className="cv-action">{step==="local"?"Checking keyword mentions locally":step==="json_retry"?"Requesting a corrected AI report":step==="rate_wait"?"Groq usage limit reached · Retrying automatically":step==="retry"?"Reconnecting to Groq…":label}</div>
        <ol>{steps.map(([key,title],i)=><li key={key} className={i<current?"past":i===current?"now":""} aria-current={i===current?"step":undefined}>
          <b>{i<current?<Check size={14}/>:i+1}</b>{title}
        </li>)}</ol>
      </>}
      {retry && <button className="preview-button" onClick={retry}>Retry this CV</button>}
    </div>
  </div>
}
