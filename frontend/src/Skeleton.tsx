import "./skeleton.css";
import {BrandMark} from "./BrandMark";

type Page = "Overview"|"Jobs"|"Candidates"|"Matching"|"History"|"Settings"|"Activity"|"Access";

function Bar({width="100%",height=13}:{width?:string;height?:number}){
  return <div className="sk-bar" style={{width,height}}/>;
}
function Lines(){
  return <div className="sk-lines"><Bar width="56%" height={17}/><Bar width="80%"/></div>;
}
function Rows({count,action=false}:{count:number;action?:boolean}){
  return <>{Array.from({length:count},(_,i)=><div key={i} className="sk-row">
    <Bar width="38px" height={38}/><Lines/><Bar width="20%" height={action?34:12}/>
  </div>)}</>;
}
function Preview({page}:{page:Page}){
  switch(page){
    case "Access":return <div className="sk-card sk-login"><Bar width="45%" height={30}/><Lines/><Bar height={46}/><Bar height={46}/><Bar height={48}/></div>;
    case "Overview":return <>
      <div className="sk-row"><Lines/><Bar width="18%" height={40}/></div>
      <div className="sk-stats">{[1,2,3,4].map(i=><div className="sk-card sk-row" key={i}><Bar width="46px" height={46}/><Lines/></div>)}</div>
      <div className="sk-middle">
        <div className="sk-card"><Bar width="42%" height={22}/><div className="sk-chart"><Bar height={185}/></div></div>
        <div className="sk-card"><Bar width="45%" height={22}/><Rows count={4}/></div>
      </div>
      <div className="sk-bottom">{[1,2,3].map(i=><div className="sk-card" key={i}><Bar width="46%" height={20}/><Bar height={118}/></div>)}</div>
    </>;
    case "Matching":return <div className="sk-card">
      <div className="sk-row"><Lines/><Bar width="34%" height={46}/></div>
      <div className="sk-drop"><Bar width="54px" height={54}/><Bar width="35%"/><Bar width="24%"/></div>
      <div className="sk-row"><Lines/><Bar width="27%" height={46}/></div>
    </div>;
    case "Settings":return <Rows count={2} action/>;
    case "History":return <Rows count={5}/>;
    case "Activity":return <Rows count={4}/>;
    default:return <div className="sk-card">
      <div className="sk-row"><Lines/><Bar width="18%" height={38}/></div>
      {page==="Candidates"&&<div className="sk-stats">{[1,2,3,4].map(i=><Bar key={i} height={30}/>)}</div>}
      <Rows count={4} action/>
    </div>;
  }
}
export function Skeleton({page}:{page:Page}){
  return <div className={"tiq-skeleton sk-"+page} role="status" aria-label={"Loading "+page} aria-busy="true">
    <Preview page={page}/>
  </div>;
}

export function WorkspaceSkeleton(){
  const routes: Record<string,Page> = {
    dashboard:"Overview",jobs:"Jobs",candidates:"Candidates",matching:"Matching",
    history:"History",settings:"Settings",
  };
  const page=routes[location.hash.slice(2)] ?? "Overview";
  return <div className="app-shell home sk-workspace">
    <aside className="sidebar" aria-hidden="true">
      <div className="brand"><BrandMark/><span>PureLogics<em className="brand-product">TalentIQ</em></span></div>
      <nav className="reload-nav">{Object.values(routes).map(label=><div key={label}><span aria-hidden="true">{({Overview:"▦",Jobs:"▣",Candidates:"♙",Matching:"⌕",History:"▥",Settings:"⚙"} as Record<string,string>)[label]}</span>{label==="Overview"?"Dashboard":label}</div>)}</nav>
      <div className="sidebar-bottom reload-account"><span className="reload-avatar">{(localStorage.getItem("talentiq_email")||"T")[0].toUpperCase()}</span><div><strong>{localStorage.getItem("talentiq_email")||"TalentIQ user"}</strong><small>Recruiting team</small></div></div>
    </aside>
    <main className="main-content">
      {page!=="Overview"&&<header className="hello section-title"><h1>{page}</h1></header>}
      {page==="Settings"||page==="History"?<section className="panel account"><Lines/><Skeleton page={page}/></section>:<Skeleton page={page}/>}
    </main>
  </div>;
}
