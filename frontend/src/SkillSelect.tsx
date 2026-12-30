import {useLayoutEffect,useId,useRef,useState} from "react";
import {ChevronDown, Search, Check} from "lucide-react";
import "./skills.css";

export const SKILLS = [
 "Python","JavaScript","TypeScript","Java","C#","C++","Go","PHP","Ruby","Swift",
 "Kotlin","Rust","HTML","CSS","SQL","React","Angular","Vue.js","Next.js","Node.js",
 "Express.js","Django","Flask","FastAPI","Spring Boot","ASP.NET Core","Laravel","Ruby on Rails","React Native","Flutter",
 "PostgreSQL","MySQL","MongoDB","Redis","SQLite","AWS","Microsoft Azure","Google Cloud","Docker","Kubernetes",
 "Terraform","Git","GitHub Actions","Jenkins","Linux","REST APIs","GraphQL","PyTorch","TensorFlow","Scikit-learn",
];

export function SkillSelect({value,onChange,disabled=false}:{value:string[];onChange:(value:string[])=>void;disabled?:boolean}){
 const [open,setOpen]=useState(false);
 const [query,setQuery]=useState("");
 const root=useRef<HTMLDivElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const search=useRef<HTMLInputElement>(null);
 const id=useId();
 const filtered=SKILLS.filter(skill=>skill.toLowerCase().includes(query.trim().toLowerCase()));
 const menu=useRef<HTMLDivElement>(null);
 const all=filtered.length>0 && filtered.every(skill=>value.includes(skill));
 const toggleAll=()=>onChange(all ? value.filter(skill=>!filtered.includes(skill)) : [...new Set([...value,...filtered])]);
 useLayoutEffect(()=>{
  if(!open){setQuery("");return;}
  const place=()=>{
   if(!trigger.current || !menu.current)return;
   const rect=trigger.current.getBoundingClientRect();
   const below=window.innerHeight-rect.bottom-16;
   const above=rect.top-16;
   const up=below<310 && above>below;
   Object.assign(menu.current.style,{
    left:rect.left+"px",width:rect.width+"px",
    top:up?"auto":rect.bottom+6+"px",
    bottom:up?window.innerHeight-rect.top+6+"px":"auto",
    maxHeight:Math.max(0,up?above:below)+"px"
   });
  };
  place();
  window.addEventListener("resize",place);
  window.addEventListener("scroll",place,true);
  search.current?.focus({preventScroll:true});
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false)};
  document.addEventListener("pointerdown",outside);
  return ()=>{
   window.removeEventListener("resize",place);
   window.removeEventListener("scroll",place,true);
   document.removeEventListener("pointerdown",outside);
  };
 },[open]);
 const toggle=(skill:string)=>onChange(value.includes(skill)?value.filter(s=>s!==skill):[...value,skill]);
 return <div className="skills-field" ref={root} onKeyDown={event=>{
   if(event.key==="Escape"&&open){event.preventDefault();event.stopPropagation();setOpen(false);trigger.current?.focus()}
 }} onBlur={event=>{
   const next=event.relatedTarget;
   if(next instanceof HTMLElement && !next.matches("dialog") && !event.currentTarget.contains(next))setOpen(false);
 }}>
  <span className="skills-label" id={id+"-label"}><span>Required skills<sup aria-hidden="true">*</sup></span> <small>{value.length} selected</small></span>
  <button ref={trigger} type="button" className="skills-trigger" disabled={disabled} aria-labelledby={id+"-label"} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}>
   <span className={value.length?undefined:"placeholder-text"}>{value.length ? value.join(", ") : "Select required skills"}</span><ChevronDown size={17}/>
  </button>
  {open&&!disabled&&<div ref={menu} className="skills-dropdown" id={id}>
   <div className="skills-search"><Search size={16}/><input ref={search} aria-label="Search skills" placeholder="Search 50 technical skills…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")e.preventDefault()}}/></div>
   <div className="skills-options" role="group" aria-labelledby={id+"-label"}>
    {filtered.map(skill=><label key={skill} className={value.includes(skill)?"is-selected":""}><input type="checkbox" checked={value.includes(skill)} onChange={()=>toggle(skill)}/><span>{skill}</span>{value.includes(skill)&&<Check size={15}/>}</label>)}
    {!filtered.length&&<p>No matching skills. Try another search.</p>}
   </div>
   <div className="skills-footer"><button type="button" disabled={!filtered.length} onClick={toggleAll}>{all?"Clear":"Select"} {query.trim()?"results":"all"} ({filtered.length})</button><button type="button" onClick={()=>{setOpen(false);trigger.current?.focus()}}>Done</button></div>
  </div>}
 </div>;
}
