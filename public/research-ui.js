export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function safeSourceURL(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
export function sourceLabel(item){return ({'zhihu-search':'知乎讨论','global-search':'全网资料','zhihu-hot':'知乎热榜','user-added':'你添加的帖子','selected-global':'选读的全网摘要'})[item.origin]||'参考摘要'}
export function sourceMeta(item){
  const pieces=[sourceLabel(item)];if(item.author)pieces.push(item.author);
  if(Number.isFinite(item.votes))pieces.push(item.votes+' 赞同');
  if(Number.isFinite(item.comments))pieces.push(item.comments+' 评论');
  if(item.updatedAt){const date=new Date(item.updatedAt*1000);if(!Number.isNaN(date.valueOf()))pieces.push(date.toLocaleDateString('zh-CN'))}
  return pieces.join(' · ');
}
export function citedText(text,sources=[]){
  return esc(text).replace(/\[(\d+)\]/g,(match,n)=>{const s=sources.find(s=>s.number===Number(n)),url=safeSourceURL(s?.url);return url?`<a class="inline-citation" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.title)}">[${n}]</a>`:match});
}
export function evidenceHTML(items=[]){return items.filter(s=>safeSourceURL(s.url)).map(s=>`<article class="evidence-item"><a href="${esc(safeSourceURL(s.url))}" target="_blank" rel="noopener noreferrer">${s.number?'['+esc(s.number)+'] ':''}${esc(s.title)}</a><small>${esc(sourceMeta(s))}</small>${s.summary?`<p>${esc(s.summary)}</p>`:''}</article>`).join('')}
export async function callAPI(url,options={}){
  const response=await fetch(url,{...options,signal:options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(90000)]):AbortSignal.timeout(90000)});
  let data;try{data=await response.json()}catch{throw Error('未连接新版后端，请重启项目启动器后再试。')}
  if(!response.ok)throw Error(data.error?.message||'服务暂时不可用。');return data;
}
export function boundedChatBody(body){
  const next={...body,messages:body.messages.map(m=>({...m})),references:[...(body.references||[])]};
  const size=()=>new TextEncoder().encode(JSON.stringify(next)).length;
  while(size()>22000&&next.messages.length>1)next.messages.shift();
  while(size()>22000&&next.references.length)next.references.pop();
  return next;
}
export function ensureResearchStyles(){
  if(document.querySelector('link[data-research-styles]'))return;
  const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./research.css',import.meta.url).href;link.dataset.researchStyles='';document.head.append(link);
}
