export const recordPrefix='zhiwei-learning-v1:';
export function recordPart(storage,id,at=Date.now()){
  if(typeof id==='string' && id)storage.setItem(recordPrefix+'part:'+id,String(at));
}
export function recordStep(storage,index,at=Date.now()){
  storage.setItem(recordPrefix+'step',JSON.stringify({index,at}));
}
export function readRecord(storage,parts,steps){
  const visited=[];
  for(const id of parts.keys()){
    const at=Number(storage.getItem(recordPrefix+'part:'+id));
    if(at>0 && Number.isFinite(at))visited.push({id,at});
  }
  visited.sort((a,b)=>b.at-a.at);
  let step;
  try{step=JSON.parse(storage.getItem(recordPrefix+'step'))}catch{}
  if(!Number.isInteger(step?.index)||!steps[step.index]||!Number.isFinite(step.at))step=null;
  const demo=storage.getItem(recordPrefix+'sample')==='yes';
  const sample=demo&&!visited.length&&!step;
  if(sample){
    const id=steps[1].partId;
    if(parts.has(id)){visited.push({id,at:1});step={index:1,at:2}}
  }
  const latest=visited[0];
  const resume=step && (!latest||step.at>=latest.at)?{query:'step='+step.index,label:steps[step.index].label}:latest?{query:'part='+encodeURIComponent(latest.id),label:parts.get(latest.id).title}:null;
  return {visited,step,resume,demo,sample};
}
export function clearFootprints(storage){
  const keys=Array.from({length:storage.length},(_,i)=>storage.key(i));
  for(const key of keys)if(key?.startsWith(recordPrefix))storage.removeItem(key);
}
