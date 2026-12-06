const host=document.querySelector('#systemIndex');
async function loadSystems(){
  const response=await fetch('./model-map.json');
  if(!response.ok)throw Error('部件清单载入失败');
  const data=await response.json();
  for(const sys of data.systems){
    const a=document.createElement('a');a.href='./explorer.html?system='+encodeURIComponent(sys.id);
    const title=document.createElement('strong');title.textContent=sys.name;
    const count=document.createElement('small');count.textContent=data.parts.filter(p=>p.system_id===sys.id).length+' 个部件';
    const arrow=document.createElement('span');arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');
    a.append(title,count,arrow);host.append(a);
  }
}
loadSystems().catch(()=>{host.textContent='部件清单暂未载入，可以从上方进入三维探索。'});
