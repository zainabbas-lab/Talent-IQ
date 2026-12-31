import {useEffect,useRef,useState,useId} from "react"
import {Search,FolderOpen,Users,CheckCircle2,Clock,ChartColumnIncreasing,Zap,Rocket,Settings,Bot,ChevronRight,ChevronDown,FileSearch,LogOut} from "lucide-react"
import {Candidate,Job,request} from "./api"
import {Skeleton} from "./Skeleton"
import {previewDetails} from "./dialogs"
import "./dashboard.css"

function Plot({values,mini=false}:{values:number[],mini?:boolean}){
 const id=useId(), max=Math.max(1,...values)
 const points=values.map((v,i)=>[100*i/(values.length-1),100-100*v/max])
 const line=points.map(([x,y],i)=>i?"C"+(x+points[i-1][0])/2+" "+points[i-1][1]+" "+(x+points[i-1][0])/2+" "+y+" "+x+" "+y:"M0 "+y).join(" ")
 return <svg className="plot" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".28"/><stop offset="1" stopColor="currentColor" stopOpacity=".01"/></linearGradient></defs>
 <path d={line+" L100 100 H0 Z"} fill={"url(#"+id+")"}/>
 <path d={line} fill="none" stroke="currentColor" strokeWidth={mini?2:3} vectorEffect="non-scaling-stroke"/></svg>
}
type Page="Jobs"|"Candidates"|"Settings"|"History"|"Matching"
type EventRow={id:string,action:string,created:number}
const ACTIVITY_CACHE_TTL=30_000
let activityCache:{rows:EventRow[],fetchedAt:number}|undefined
export function WorkspaceTools({jobs,candidates,email,name:fullName="",onNavigate:go}:{jobs:Job[],candidates:Candidate[],email:string,name?:string,onNavigate:(v:Page)=>void}){
 const [query,setQuery]=useState(""),[profileOpen,setProfileOpen]=useState(false),[signingOut,setSigningOut]=useState(false)
 const rawName=(fullName||email.split("@")[0].replace(/[._+-]+/g," ")).trim(),name=rawName.replace(/\b\w/g,c=>c.toUpperCase()),initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase(),q=query.trim().toLowerCase()
 const input=useRef<HTMLInputElement>(null)
 const signing=useRef(false)
 useEffect(()=>{
 const shortcut=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();input.current?.focus()}}
 window.addEventListener("keydown",shortcut)
 return ()=>window.removeEventListener("keydown",shortcut)
 },[])
 const items=[...jobs.map(j=>({title:j.title,kind:"Job",fields:{"Status":j.status,"Skills":j.required_skills.join(", "),"Description":j.description}})),...candidates.map(c=>({title:c.name,kind:"Candidate",fields:{"Stage":c.stage,"Email":c.email||"","Skills":c.skills.join(", ")}}))]
 const signOut=async()=>{if(signing.current)return;signing.current=true;setSigningOut(true);try{await request("/auth/sessions/current",{method:"DELETE"});window.dispatchEvent(new Event("expired"))}catch{signing.current=false;setSigningOut(false)}}
 return <div className="desk workspace-tools" onBlur={e=>{if(signing.current||e.currentTarget.contains(e.relatedTarget as Node))return;setQuery("");setProfileOpen(false)}}>
 <div className="tools"><div className="lookup"><Search/><input ref={input} placeholder="Search candidates, jobs..." value={query} onKeyDown={e=>{if(e.key==="Escape")setQuery("")}} onChange={e=>setQuery(e.target.value)}/><kbd>Ctrl + K</kbd>
 {q&&<div className="hits">{items.filter(i=>[i.title,...Object.values(i.fields)].join(" ").toLowerCase().includes(q)).map((i,k)=><button key={k} onClick={()=>{setQuery("");previewDetails(i.title,i.fields)}}>{i.kind} · {i.title}</button>)}<small>No results</small></div>}</div>
 <div className="account-trigger-wrap"><button className="account-trigger" aria-expanded={profileOpen} aria-busy={signingOut} onClick={()=>{if(!signing.current)setProfileOpen(v=>!v)}}><span className="portrait">{initials}</span><span><strong>{name}</strong><small>Admin</small></span><ChevronDown className="chevron" size={16} aria-hidden="true"/></button>
 {profileOpen&&<div className="top-profile-menu" onMouseDown={e=>e.preventDefault()}>
  <div className="menu-identity"><span className="portrait">{initials}</span><div><strong>{name}</strong><small>{email}</small><em>Admin</em></div></div>
  <button type="button" disabled={signingOut} onClick={()=>{setProfileOpen(false);go("Settings")}}><Settings size={16}/>Account settings</button>
  <button type="button" className="menu-signout" disabled={signingOut} onClick={()=>void signOut()}>{signingOut?<span className="action-spinner" aria-hidden="true"/>:<LogOut size={16}/>}{signingOut?"Signing out":"Sign out"}</button>
 </div>}</div></div>
</div>
}
export default function Dashboard({jobs,candidates,email,name:fullName="",onNavigate:go}:{jobs:Job[],candidates:Candidate[],email:string,name?:string,onNavigate:(v:Page)=>void}){
 const [days,setDays]=useState(7),[feed,setFeed]=useState<EventRow[]|undefined>(activityCache?.rows),[failed,fail]=useState(false),[now,setNow]=useState(new Date())
 useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),1000);return()=>window.clearInterval(timer)},[])
 useEffect(()=>{
 let active=true
  const refresh=async()=>{
   try{
    const rows=await request<EventRow[]>("/auth/history")
    activityCache={rows:rows.slice(0,4),fetchedAt:Date.now()}
    if(active){setFeed(activityCache.rows);fail(false)}
   }catch{if(active&&!activityCache?.rows)fail(true)}
  }
  if(!activityCache||Date.now()-activityCache.fetchedAt>ACTIVITY_CACHE_TTL)void refresh()
 return ()=>{active=false}
 },[])
 const name=(fullName||email.split(/[.@_+-]/)[0]).split(/\s+/)[0]

 const dates=Array.from({length:days},(_,i)=>{const d=new Date();d.setDate(d.getDate()-days+1+i);return d})
 const stamp=(d:Date)=>d.toLocaleDateString("en-US",{month:"short",day:"numeric"})
 const metrics=[
 {title:"Total jobs",Icon:FolderOpen,rows:jobs},
 {title:"Candidates",Icon:Users,rows:candidates},
 {title:"Hired",Icon:CheckCircle2,rows:candidates.filter(c=>c.stage==="hired")},
 {title:"In interview",Icon:Clock,rows:candidates.filter(c=>c.stage==="interview")}
 ].map(m=>({...m,values:dates.map(d=>m.rows.filter(r=>new Date(r.created_at).toDateString()===d.toDateString()).length)}))
 const values=metrics[1].values,max=Math.max(1,...values)
 const shortcuts=[["Jobs","Jobs",FolderOpen],["Matching","Match CVs",Bot],["Candidates","Pipeline",ChartColumnIncreasing],["Settings","Settings",Settings]] as const
 return <div className="desk">
 <div className="hello"><div><h1>Welcome back, {name.charAt(0).toUpperCase()+name.slice(1)}! 👋</h1><p>Here’s what’s happening with your workspace today.</p></div><div className="live-clock"><span><i/>Live workspace</span><strong>{now.toLocaleTimeString([], {hour:"2-digit", minute:"2-digit", second:"2-digit"})}</strong><small>{now.toLocaleDateString([], {weekday:"short", month:"short", day:"numeric"})}</small><ChartColumnIncreasing className="live-signal" size={16} aria-hidden="true"/></div></div>
 <div className="totals">{metrics.map(({title,Icon,rows,values})=><article key={title} title={"Current total · daily profile or job creation over "+days+" days"}><i><Icon size={32}/></i><div>{title}<b>{rows.length}</b></div><Plot mini values={values}/></article>)}</div>
 <div className="middle"><article><h2><ChartColumnIncreasing/>Candidate additions <span>{[7,30,90].map(d=><button key={d} aria-pressed={days===d} onClick={()=>setDays(d)}>{d}D</button>)}</span></h2>
 <div className="graph">{Array.from({length:Math.min(max,4)+1},(_,i)=>Math.round(i*max/Math.min(max,4))).map(v=><div key={v} style={{bottom:v/max*100+"%"}}><small>{v}</small></div>)}
 {[0,1,2,3,4].map(i=><label key={i} style={{left:i*25+"%"}}>{stamp(dates[Math.round(i*(days-1)/4)])}</label>)}
 <Plot values={values}/>{values.map((v,i)=><button key={i} title={stamp(dates[i])+" · "+v+" added"} aria-label={stamp(dates[i])+" · "+v+" added"} style={{left:i*100/(days-1)+"%",bottom:v/max*100+"%"}}/>)}</div></article>
 <article><h2><Zap/>Recent Activity<button onClick={()=>go("History")}>View All →</button></h2>
 {failed?"Activity unavailable":!feed?<Skeleton page="Activity"/>:feed.length?feed.map(r=><div className="event" key={r.id}><i/><div>{r.action.split(" • ")[0]}<small>{r.action.split(" • ").slice(1).join(" • ")||stamp(new Date(r.created*1000))}</small></div><time>{new Date(r.created*1000).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</time></div>):"No activity yet"}</article></div>
 <div className="bottom"><article><h2><FolderOpen/>Your Jobs<button onClick={()=>go("Jobs")}>View All →</button></h2>
 {jobs.slice(0,3).map((j,k)=><button className="roleRow" key={j.id} onClick={()=>previewDetails(j.title,{Status:j.status,Skills:j.required_skills.join(", "),Description:j.description})}><i><FileSearch/></i><div>{j.title}<small>{j.department} · {j.required_skills.length} skills</small></div><span className={"status "+j.status}>{j.status}</span><ChevronRight size={16}/></button>)}{!jobs.length&&"No jobs yet"}</article>
 <article><h2><Rocket/>Quick Actions</h2><div className="shortcuts">{shortcuts.map(([page,title,Icon])=><button key={page} onClick={()=>go(page)}><Icon size={27}/>{title}</button>)}</div></article>
 <article className="promo"><h3>Hire smarter<br/>with TalentIQ</h3><p>Compare resumes and spot missing skills for each role.</p><button onClick={()=>go("Matching")}>Explore matching →</button><div className="robot"><div><b>⌒ ⌒</b></div></div></article></div>
 </div>
}
