import {createRoot} from "react-dom/client";
export function confirmAction(message:string, action:()=>Promise<void>):Promise<boolean>{
 return new Promise(resolve=>{
  const previous=document.activeElement as HTMLElement|null;
  const host=document.createElement("div");document.body.append(host);
  const root=createRoot(host);
  const finish=(value:boolean)=>{root.unmount();host.remove();previous?.focus();resolve(value)};
  let busy=false;
  let error="";
  const destructive=/^(permanently )?delete/i.test(message);
  const label=destructive?"Delete":message.startsWith("Add ")?"Shortlist":message.startsWith("Move ")?"Move candidate":"Confirm";
  const render=()=>root.render(<dialog aria-label={label} aria-busy={busy} className="action-dialog" ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={e=>{e.preventDefault();if(!busy)finish(false)}}>
   <h2>{destructive?"Confirm deletion":label==="Shortlist"?"Shortlist candidate?":label==="Move candidate"?"Update candidate stage?":"Confirm action"}</h2><div className="dialog-body"><p>{message}</p>
   {error&&<p className="error-banner" role="alert">{error}</p>}
   </div>
   <div className="dialog-actions"><button autoFocus disabled={busy} className="preview-button" onClick={()=>{if(!busy)finish(false)}}>Cancel</button><button disabled={busy} className={destructive?"danger":"primary"} onClick={async()=>{
    if(busy)return;
    busy=true;error="";render();
    try{await action();finish(true)}catch(e){error=e instanceof Error?e.message:"Unable to complete this action. Please retry.";busy=false;render()}
   }}>{busy?<span className="action-spinner" aria-label="Processing"/>:label}</button></div>
  </dialog>);
  render();
 });
}
export function previewDetails(title:string,fields:Record<string,string>){
 const previous=document.activeElement as HTMLElement|null;
 const host=document.createElement("div");document.body.append(host);
 const root=createRoot(host);
 const close=()=>{root.unmount();host.remove();previous?.focus()};
 root.render(<dialog className="action-dialog preview-dialog" ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={e=>{e.preventDefault();close()}}>
 <button autoFocus aria-label="Close preview" className="icon-button preview-close" onClick={close}>×</button><p className="eyebrow">DETAIL PREVIEW</p><h2>{title}</h2>
 <dl>{Object.entries(fields).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||"Not available"}</dd></div>)}</dl>
 <button className="primary" onClick={close}>Done</button></dialog>);
}
