export function queryKnowledge(cards,{current=null,scope='all',category='all',savedOnly=false,bookmarks=[]}={}){
  const saved=new Set(bookmarks),related=c=>!!current&&c.partIds.includes(current);
  const pool=cards.filter(c=>(scope!=='part'||related(c))&&(!savedOnly||saved.has(c.id)));
  const counts={all:pool.length};for(const c of pool)counts[c.type]=(counts[c.type]||0)+1;
  const visible=pool.filter(c=>category==='all'||c.type===category).sort((a,b)=>Number(related(b))-Number(related(a)));
  return {cards:visible,counts,relatedCount:cards.filter(related).length,savedCount:cards.filter(c=>saved.has(c.id)).length};
}
