import {esc,callAPI,sourceMeta,safeSourceURL,ensureResearchStyles} from './research-ui.js';
import {classifyAutomotiveTopic} from './topic-relevance.js';
export function initResearchPanel({host,getPart,getManual,removeManual,ask,controller,configured,showSetup,onCount}){
  ensureResearchStyles();
  const perPart=new Map(),cache=new Map();let source='zhihu',onlyRelated=true;
  host.innerHTML=`<div class="research-sources" role="group" aria-label="资料来源"><button data-source="zhihu" aria-pressed="true">知乎经验</button><button data-source="global" aria-pressed="false">全网资料</button><button data-source="hot" aria-pressed="false">热榜探索</button></div><form class="research-search" id="resourceSearch"><label class="sr-only" for="resourceQuery">搜索与学习目标相关的资料</label><input id="resourceQuery" type="search" maxlength="160" placeholder="例如：毫米波雷达 测距原理"><button type="submit">搜索</button></form><div class="discussion-toolbar"><span id="resourceCaption"></span><div><button id="refreshDiscussions">重新查询</button><button id="addDiscussion">添加帖子</button></div></div><label class="hot-related" hidden><input id="hotRelated" type="checkbox" checked>只看汽车相关话题</label><div id="discussionList" aria-live="polite"></div><p class="research-disclaimer">展示接口摘要，完整观点请阅读原文。赞同数和热榜顺序不代表事实正确；全网资料也需要核对作者、时间和适用条件。</p>`;
  const $=s=>host.querySelector(s);
  const query=()=>perPart.get(getPart()?.id)||'';
  const key=()=>source==='hot'?'hot':source+':'+getPart()?.id+':'+query();
  function entry(){const k=key();if(!cache.has(k))cache.set(k,{items:[],loaded:false,loading:false,error:''});return cache.get(k)}
  function render(){
    const part=getPart(),e=entry(),q=query();
    $('#resourceQuery').value=q;$('#resourceSearch').hidden=source==='hot';$('.hot-related').hidden=source!=='hot';
    $('#resourceCaption').textContent=source==='hot'?'全站热榜 · 按汽车语境筛选':source==='global'?'查阅外部资料，与社区经验对照':'围绕部件，阅读真实经验';
    host.querySelectorAll('[data-source]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.source===source)));
    $('#addDiscussion').hidden=source!=='zhihu';$('#addDiscussion').disabled=!part;
    $('#refreshDiscussions').disabled=e.loading||(!part&&source!=='hot')||!configured();
    let items=source==='zhihu'?[...getManual(),...e.items]:e.items;
    items=items.filter((x,i,a)=>safeSourceURL(x.url)&&a.findIndex(y=>y.url===x.url)===i);
    if(source==='hot'){
      // Recheck cached/legacy responses too: old partIds are not relevance evidence.
      items=items.map(item=>({...item,...classifyAutomotiveTopic(item.title,item.summary,controller.manifest)}));
      if(onlyRelated)items=items.filter(x=>x.isAutomotive);
    }
    onCount(items.length);
    const noCarHot=source==='hot'&&onlyRelated&&e.loaded&&!e.loading&&!e.error&&configured()&&!items.length;
    let status=e.loading?'<p class="learning-note" role="status">正在查询'+(source==='hot'?'知乎热榜':source==='global'?'全网资料':'知乎讨论')+'…</p>':e.error?`<div class="learning-error" role="alert">${esc(e.error)}<button data-retry>重试</button></div>`:!configured()?'<div class="connection-note"><strong>连接知乎开放能力</strong><p>检索与热榜需要后端接口。手动添加的帖子仍可阅读。</p><button data-setup>查看连接配置</button></div>':!part&&source!=='hot'?'<p class="learning-note">请先选中一个部件，再搜索相关资料；也可以直接进入热榜探索。</p>':!e.loaded?'<p class="learning-note">选择来源或点击搜索，查询真实资料。</p>':!items.length?`<p class="learning-note">${source==='hot'&&onlyRelated?'当前全站热榜暂无明确的汽车话题。可以搜索当前部件的汽车讨论。':'本次没有找到结果。可以缩短搜索词或换一种说法。'}</p>`:'';
    $('#discussionList').innerHTML=status+(noCarHot?'<button type="button" class="contribute-button" data-search-auto>搜索当前部件的汽车讨论</button>':'')+items.map((item,i)=>`<article class="discussion-card research-card"><div class="discussion-source"><span>${esc(sourceMeta(item))}</span>${source==='hot'?`<span>接口顺序 ${item.rank}</span>`:''}</div><a class="discussion-title" href="${esc(safeSourceURL(item.url))}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a><p>${esc(item.summary||'接口未提供摘要，请阅读原文。')}</p>${item.authorBadge?`<small>${esc(item.authorBadge)} · 平台提供信息</small>`:''}${source==='hot'?`<p class="hot-relevance-note">${item.isAutomotive?esc(item.automotiveReason)+(item.partIds.length?' · 关联线索：'+esc(item.partReasons.join('、')):' · 暂未识别对应模型部件'):'全站话题 · 非汽车内容'}</p>`:''}<div class="research-parts">${(item.partIds||[]).filter(id=>controller.manifest.parts.some(p=>p.id===id)).slice(0,3).map(id=>`<button data-part="${esc(id)}">定位${esc(controller.manifest.parts.find(p=>p.id===id).title)}</button>`).join('')}</div><div class="discussion-actions"><a href="${esc(safeSourceURL(item.url))}" target="_blank" rel="noopener noreferrer">阅读原文</a><button data-ask="${i}">请刘看山解读</button>${item.origin==='user-added'?`<button data-remove="${esc(item.id)}">删除</button>`:''}</div></article>`).join('');
    $('#discussionList [data-search-auto]')?.addEventListener('click',()=>{source='zhihu';render();load();});
    $('#discussionList [data-setup]')?.addEventListener('click',showSetup);
    $('#discussionList [data-retry]')?.addEventListener('click',()=>load(true));
    $('#discussionList').querySelectorAll('[data-ask]').forEach(b=>b.onclick=()=>{
      const item=items[Number(b.dataset.ask)];
      if(!getPart()&&item.partIds?.length)controller.selectNode(item.partIds[0]);
      if(!getPart()){ $('#discussionList').insertAdjacentHTML('afterbegin','<p class="learning-note">先选择一个希望结合讲解的汽车部件，再解读这个话题。</p>');return; }
      ask(item);
    });
    $('#discussionList').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{removeManual(b.dataset.remove);render()});
    $('#discussionList').querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>controller.focusNode(b.dataset.part));
  }
  async function load(){
    if(!configured())return render();const part=getPart();if(!part&&source!=='hot')return render();
    const e=entry();if(e.loading||e.loaded)return render();
    const k=key(),kind=source,q=query();e.loading=true;e.error='';render();
    try{
      const url=kind==='hot'?'/api/hot':'/api/resources?'+new URLSearchParams({partId:part.id,source:kind,...(q?{q}:{})});
      const data=await callAPI(url);e.items=Array.isArray(data.items)?data.items:[];e.loaded=true;
    }catch(error){e.error=error.message}finally{e.loading=false;if(k===key())render()}
  }
  host.querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>{source=b.dataset.source;render();load()});
  $('#resourceSearch').onsubmit=e=>{e.preventDefault();const p=getPart();if(!p)return;perPart.set(p.id,$('#resourceQuery').value.trim());render();load()};
  $('#refreshDiscussions').onclick=()=>{const e=entry();if(e.loading)return;e.loaded=false;load()};
  $('#hotRelated').onchange=e=>{onlyRelated=e.target.checked;render()};
  return {render,load};
}
