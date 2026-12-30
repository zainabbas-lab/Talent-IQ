import {api, Match} from "../api";

type Update = Awaited<ReturnType<typeof api.resumeBatchStatus>>["items"][number];
export type Entry = {
  file: File;
  status: Update["status"] | "uploading" | "interrupted";
  result?: Match;
  agent_steps?: string[];
  error?: string;
};

export async function followBatch(job:string,files:File[],signal:AbortSignal,update:(index:number,item:Update)=>void){
  const body = await api.streamResumes(job, files, signal);
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  const pending = new Map<string,number>();
  let buffer = "", accepted = false;
  function apply(item:Update){
    const index = pending.get(item.id);
    if(index===undefined)return;
    if(item.status==="completed" || item.status==="failed")pending.delete(item.id);
    update(index,item);
  }
  try {
    while(!signal.aborted){
      const {done,value}=await reader.read();
      if(done)break;
      buffer+=value;
      const lines=buffer.split("\n");
      buffer=lines.pop()!;
      for(const line of lines){
        if(!line.trim())continue;
        const event:Update | {ids:string[]}=JSON.parse(line);
        if("ids" in event){
          accepted=true;
          event.ids.forEach((id,i)=>{
            pending.set(id,i);
            apply({id,filename:files[i].name,status:"queued"});
          });
        }else apply(event);
      }
    }
  }catch(error){
    if(!accepted || signal.aborted)throw error;
  }finally{reader.releaseLock()}
  if(!accepted)throw new Error("Could not confirm the upload.");
  // Recover only unfinished tasks if a proxy closes the stream.
  const deadline=Date.now()+120000;
  while(pending.size && !signal.aborted){
    if(Date.now()>deadline)throw new Error("Live updates stopped. Check Candidates before retrying.");
    const snapshot=await api.resumeBatchStatus(job,Array.from(pending.keys()));
    snapshot.items.forEach(apply);
    if(pending.size)await new Promise(resolve=>setTimeout(resolve,1000));
  }
}
