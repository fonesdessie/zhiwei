import {accountStorage as localStorage} from './account-storage.js';
import { COMMUNITY_KEY, createCommunityStore } from './knowledge-store.js';
import { KNOWLEDGE_TYPES } from './knowledge-seeds.js';
import {queryKnowledge} from './knowledge-query.js';
import {GOALS, LEVELS, ROUTE_KEY, createPlan, defaultPlan, loadPlan, savePlan, planSteps, routeContext} from './learning-paths.js';
import {openRoutePlanner} from './route-planner.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons = { principle:'◈', buying:'◇', repair:'⊕', engineering:'⌘' };
export function initCommunityPanel({ host, controller, ask }) {
  const parts = new Map(controller.manifest.parts.map(x => [x.id,x]));
  let store = createCommunityStore({ storage:localStorage, partIds:[...parts.keys()] });
  let current = null, filter = 'all', savedOnly = false, selected = null, editId = null, deskTab = 'mine', pathStep = -1, scope = 'all', plan = loadPlan(localStorage), routeActive = false;
  host.innerHTML = `<div class="community-intro"><h3 id="manualTitle">部件经验</h3><button class="route-quick-entry" id="customizeRouteTop">✦ 定制学习路线</button></div><div class="community-tools"><button id="communityDesk">我的贡献 <span id="pendingCount"></span></button><button id="savedKnowledge" aria-pressed="false">只看收藏</button></div><div class="knowledge-filters" role="group" aria-label="知识类型"><button data-category="all" aria-pressed="true">全部</button>${Object.entries(KNOWLEDGE_TYPES).map(([id,label])=>`<button data-category="${id}" aria-pressed="false">${label.split('与')[0]}</button>`).join('')}</div><div class="knowledge-scope-tools" role="group" aria-label="知识范围"><button data-scope="all" aria-pressed="true">全车知识</button><button data-scope="part" aria-pressed="false">当前部件</button></div><p id="knowledgeScopeStatus" class="knowledge-scope-status"></p><div id="knowledgeCards" aria-live="polite"></div><button id="publishKnowledge" class="manual-write">＋ 写一条经验</button><div class="learning-route" id="learningRouteMount"></div><p class="community-demo-note">共建演示 · 投稿、审核和积分保存在当前浏览器，尚未跨用户共享。内置卡片为公开资料整理示例。</p>`;
  const $ = s => host.querySelector(s);
  const viewer = document.createElement('dialog'); viewer.className='community-dialog knowledge-viewer'; viewer.id='knowledgeViewer';
  const editor = document.createElement('dialog'); editor.className='community-dialog knowledge-editor'; editor.id='knowledgeEditor';
  const desk = document.createElement('dialog'); desk.className='community-dialog community-desk'; desk.id='communityDeskDialog';
  const route = document.createElement('dialog'); route.className='community-dialog route-dialog'; route.id='knowledgeRoute';
  document.body.append(viewer,editor,desk,route);
  const notice = document.createElement('div'); notice.className='community-toast'; notice.setAttribute('role','status'); document.body.append(notice); let noticeTimer;
  function tell(message){notice.textContent=message;notice.classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.classList.remove('show'),4500);}
  function date(value){const d=new Date(value);return Number.isNaN(d.valueOf())?'日期未提供':d.toLocaleDateString('zh-CN');}
  function closeButtons(dialog){dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>dialog.close());}
  const close = '<button class="dialog-close" data-close aria-label="关闭窗口">×</button>';
  function knowledgeQuery(){return queryKnowledge(store.all(),{current,scope,category:filter,savedOnly,bookmarks:store.snapshot().bookmarks});}
  function badge(card){return `<span class="knowledge-kind ${card.type}">${esc(KNOWLEDGE_TYPES[card.type])}</span><span class="knowledge-provenance">${card.seed?'内置示例':'本机演示审核通过'}</span>`;}
  function render(){
    const result=knowledgeQuery(), cards=result.cards, snapshot=store.snapshot();
    $('#manualTitle').textContent='知识与经验';
    host.querySelectorAll('[data-scope]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.scope===scope));b.disabled=b.dataset.scope==='part'&&!current;b.textContent=b.dataset.scope==='part'?'当前部件 · '+result.relatedCount:'全车知识 · '+store.all().length;});
    $('#knowledgeScopeStatus').textContent=(savedOnly?'我的收藏 · ':'')+(scope==='part'?'仅显示「'+(parts.get(current)?.title||'未选择部件')+'」直接关联内容':'全车内容'+(current?'，与「'+parts.get(current).title+'」直接相关的优先显示':''))+' · '+cards.length+' 张卡';
    $('#publishKnowledge').textContent=current&&!store.all().some(c=>c.partIds.includes(current)&&!c.seed)?'＋ 写第一条经验':'＋ 写一条经验'; $('#pendingCount').textContent=snapshot.cards.filter(x=>x.status==='pending').length||'';
    const count=document.querySelector('#knowledgeCount');if(count)count.textContent=cards.length||'';
    $('#knowledgeCards').innerHTML=cards.length?cards.map(c=>`<article class="knowledge-card" data-card="${esc(c.id)}"><div class="knowledge-card-top">${badge(c)}${current&&c.partIds.includes(current)?'<span class="knowledge-current">关联当前部件</span>':''}</div><button class="knowledge-card-title" data-read="${esc(c.id)}">${esc(c.title)}</button><p>${esc(c.summary)}</p><div class="knowledge-disciplines">${c.disciplines.map(t=>`<span>${esc(t)}</span>`).join('')}</div><div class="knowledge-author"><span>${esc(c.author)}</span><small>v${c.version} · ${date(c.updatedAt)}</small></div><div class="knowledge-card-actions"><button data-read="${esc(c.id)}">阅读全文</button><button data-scene="${esc(c.id)}">查看相关结构</button><button data-save="${esc(c.id)}" aria-pressed="${snapshot.bookmarks.includes(c.id)}">${snapshot.bookmarks.includes(c.id)?'已收藏':'收藏'}</button></div></article>`).join(''):`<div class="learning-empty"><strong>${savedOnly?"当前条件下没有收藏":scope==="part"?"这个部件尚无此类知识卡":"此分类暂时没有知识卡"}</strong><p>${savedOnly?"收藏会保存在本机。可切换分类或取消收藏筛选，先阅读再收藏。":scope==="part"?"这里只列出直接关联的内容。你可以查看全车知识，也可以为这个部件贡献经验。":"欢迎贡献有来源、有适用范围的知识卡。"}</p><div class="knowledge-empty-actions">${scope==='part'?'<button data-show-all>查看全车知识</button>':''}${savedOnly?'<button data-clear-saved>取消收藏筛选</button>':''}${filter!=='all'?'<button data-reset-category>查看全部分类</button>':''}</div></div>`;
    host.querySelectorAll('[data-category]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.category===filter));b.textContent=(b.dataset.category==='all'?'全部':KNOWLEDGE_TYPES[b.dataset.category].split('与')[0])+' '+(result.counts[b.dataset.category]||0);});
    $('#knowledgeCards [data-show-all]')?.addEventListener('click',()=>{scope='all';render();});
    $('#knowledgeCards [data-clear-saved]')?.addEventListener('click',()=>{savedOnly=false;render();});
    $('#knowledgeCards [data-reset-category]')?.addEventListener('click',()=>{filter='all';render();});
    $('#savedKnowledge').setAttribute('aria-pressed',String(savedOnly));
    $('#savedKnowledge').textContent=(savedOnly?'已开启收藏':'只看收藏')+' '+result.savedCount;
    $('#knowledgeCards').querySelectorAll('[data-read]').forEach(b=>b.onclick=()=>read(b.dataset.read));
    $('#knowledgeCards').querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>scene(b.dataset.scene));
    $('#knowledgeCards').querySelectorAll('[data-save]').forEach(b=>b.onclick=()=>toggleSave(b.dataset.save));
  }
  function toggleSave(id){try{store.bookmark(id);render();if(viewer.open)read(id,false);}catch{tell('浏览器无法保存，请检查存储空间与权限。');}}
  function find(id){return store.all().find(x=>x.id===id);}
  function scene(id){const card=find(id);if(!card)return;viewer.close();route.close();controller.exploreNodes(card.partIds,card.title);tell(`已高亮 ${card.partIds.length} 个关联部件；可在模型中逐个查看。`);}
  function read(id,show=true){
    const c=find(id);if(!c)return;selected=id;
    viewer.innerHTML=`${close}<div class="knowledge-reader-meta">${badge(c)}</div><h2>${esc(c.title)}</h2><div class="reader-author"><span>${esc(c.author)}<small>${esc(c.expertise)}</small></span><span>v${c.version}<small>更新于 ${date(c.updatedAt)}</small></span></div><blockquote>${esc(c.summary)}</blockquote><div class="knowledge-scope"><strong>适用范围</strong><p>${esc(c.applies)}</p></div><div class="knowledge-body">${esc(c.body)}</div><div class="reader-disciplines"><strong>涉及学科</strong>${c.disciplines.map(x=>`<span>${esc(x)}</span>`).join('')}</div><section class="reader-related"><h3>把知识放回结构中</h3><p>一起观察这些部件，理解它们如何配合。</p><div>${c.partIds.filter(id=>parts.has(id)).map(id=>`<button data-locate="${esc(id)}">${esc(parts.get(id).title)}</button>`).join('')}</div><button class="contribute-button" id="readScene">展开并高亮关联部件</button></section><section class="reader-sources"><h3>依据与版本</h3>${c.sources.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} <span>阅读来源</span></a>`).join('')}<p>商业关联：${esc(c.disclosure)}</p><p>${c.seed?'本卡由知维根据公开资料整理，用于原型演示，尚未经过专业同行审核。':'作者经验为自述；此处展示的是本机演示审核结果，不代表专家认证。'}</p>${c.history?`<details><summary>查看版本记录</summary>${c.history.map(h=>`<p>${date(h.at)} · ${esc(h.action)}${h.note?`：${esc(h.note)}`:''}</p>`).join('')}</details>`:''}</section><div class="reader-actions"><button id="askKnowledge" class="contribute-button">请刘看山讲解</button><button id="saveReader">${store.snapshot().bookmarks.includes(c.id)?'已收藏':'收藏这张卡'}</button><button id="supplementKnowledge">补充这份知识</button></div>`;
    closeButtons(viewer);
    viewer.querySelector('#readScene').onclick=()=>scene(id);
    viewer.querySelectorAll('[data-locate]').forEach(b=>b.onclick=()=>{viewer.close();controller.focusNode(b.dataset.locate);});
    viewer.querySelector('#saveReader').onclick=()=>toggleSave(id);
    viewer.querySelector('#askKnowledge').onclick=()=>{viewer.close();controller.selectNode(c.partIds[0]);ask(c);};
    viewer.querySelector('#supplementKnowledge').onclick=()=>{viewer.close();openEditor(null,c);};
    if(show&&!viewer.open)viewer.showModal();
  }
  function openEditor(id=null,base=null){
    editId=id;const old=id?store.snapshot().cards.find(x=>x.id===id):null;
    const c=old||{title:'',summary:'',type:'principle',author:'',expertise:'',applies:'',body:'',disciplines:[],disclosure:'无商业关联',partIds:current?[current]:[],sources:[]};
    editor.innerHTML=`${close}<span class="community-label">把专业经验，留在它的位置</span><h2>${old?'修改并重新提交':'贡献一张知识卡'}</h2><p class="dialog-intro">说明适用条件，留下来源。投稿通过演示审核后获得 5 积分。</p>${base?`<div class="knowledge-scope">你正在补充「${esc(base.title)}」。请在正文说明补充或纠错点，并引用原卡来源。</div>`:''}<form id="knowledgePublishForm"><div class="editor-columns"><label>知识类型<select name="type">${Object.entries(KNOWLEDGE_TYPES).map(([v,l])=>`<option value="${v}" ${v===c.type?'selected':''}>${l}</option>`).join('')}</select></label><label>作者姓名 / 昵称<input name="author" required maxlength="50" value="${esc(c.author)}" placeholder="你的公开署名"></label></div><label>相关领域与经验（自述）<input name="expertise" required maxlength="120" value="${esc(c.expertise)}" placeholder="例如：电气工程学生 / 电池测试工作经历"></label><label>标题<input name="title" required minlength="6" maxlength="100" value="${esc(c.title)}" placeholder="用一个具体问题，让读者知道能学到什么"></label><label>一句话结论<textarea name="summary" required minlength="12" maxlength="220" rows="2" placeholder="先告诉读者最值得带走的认识">${esc(c.summary)}</textarea></label><label>适用范围与限制<textarea name="applies" required minlength="8" maxlength="350" rows="2" placeholder="适用车型、技术路线或条件；哪些情况不适用">${esc(c.applies)}</textarea></label><label>解释、案例或方案<textarea name="body" required minlength="50" maxlength="4000" rows="6" placeholder="至少 50 字。选购内容说明比较条件；维修内容区分用户观察和专业检查。">${esc(c.body)}</textarea></label><fieldset class="part-picker"><legend>关联部件（最多 6 个）</legend><input id="linkPartSearch" type="search" placeholder="搜索部件 / BMS" aria-label="筛选关联部件"><div class="picked-parts" id="pickedParts"></div><div id="linkPartOptions"></div></fieldset><label>涉及学科（用逗号分隔）<input name="disciplines" maxlength="150" value="${esc(c.disciplines.join('，'))}" placeholder="电化学，热学，控制工程"></label><div class="editor-columns"><label>来源标题<input name="sourceTitle" required maxlength="100" value="${esc(c.sources[0]?.title||'')}" placeholder="技术文档、论文或原帖名称"></label><label>来源链接<input name="sourceURL" type="url" required value="${esc(c.sources[0]?.url||'')}" placeholder="https://…"></label></div><label>商业关联说明<input name="disclosure" required maxlength="200" value="${esc(c.disclosure)}" placeholder="无商业关联；或说明任职、赞助等关系"></label><label class="check-label"><input type="checkbox" name="confirmation" required>我确认有权分享这些内容，并已说明适用范围与来源。</label><p id="publishError" class="learning-error" role="alert" hidden></p><div class="editor-footer"><span>提交后进入待审核；此时不会获得积分。</span><button type="submit" class="contribute-button">提交审核</button></div><p class="community-demo-note">本机原型：不认证专家身份、不公开上传；可在“我的贡献”导出稿件。</p></form>`;
    closeButtons(editor);const picked=new Set(c.partIds);if(base)base.partIds.forEach(id=>picked.add(id));
    function renderPicker(){const query=editor.querySelector('#linkPartSearch').value.toLowerCase();editor.querySelector('#pickedParts').innerHTML=[...picked].map(id=>`<button type="button" data-unpick="${esc(id)}">${esc(parts.get(id)?.title||id)} ×</button>`).join('');editor.querySelector('#linkPartOptions').innerHTML=[...parts.values()].filter(p=>!picked.has(p.id)&&(p.title.toLowerCase().includes(query)||p.id.includes(query))).slice(0,9).map(p=>`<button type="button" data-pick="${esc(p.id)}">＋ ${esc(p.title)}</button>`).join('');editor.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{if(picked.size>=6){tell('每张卡最多关联 6 个部件。');return;}picked.add(b.dataset.pick);renderPicker();});editor.querySelectorAll('[data-unpick]').forEach(b=>b.onclick=()=>{picked.delete(b.dataset.unpick);renderPicker();});}
    editor.querySelector('#linkPartSearch').oninput=renderPicker;renderPicker();
    if(base){editor.querySelector('[name=title]').value=`补充：${base.title}`;editor.querySelector('[name=sourceTitle]').value=base.sources[0]?.title||'';editor.querySelector('[name=sourceURL]').value=base.sources[0]?.url||'';}
    editor.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);try{store.submit({...Object.fromEntries(f),partIds:[...picked],disciplines:String(f.get('disciplines')).split(/[,，、]/),sources:[{title:f.get('sourceTitle'),url:f.get('sourceURL')}]},editId);editor.close();render();tell('投稿已进入待审核，通过后会出现在相关部件下。');openDesk('mine');}catch(error){const node=editor.querySelector('#publishError');node.hidden=false;node.textContent=error.message;node.scrollIntoView({block:'nearest'});}};
    editor.showModal();
  }
  function openDesk(tab='mine'){deskTab=tab;renderDesk();if(!desk.open)desk.showModal();}
  function renderDesk(){
    const state=store.snapshot(),pending=state.cards.filter(c=>c.status==='pending');
    desk.innerHTML=`${close}<span class="community-label">知识有来处，贡献有回响</span><h2>我的共建空间</h2><div class="contribution-stats"><div><strong>${state.cards.filter(c=>c.status==='published').length}</strong><span>通过的知识卡</span></div><div><strong>${pending.length}</strong><span>待审核投稿</span></div><div><strong>${store.balance()}</strong><span>可用积分</span></div></div><nav class="desk-tabs" aria-label="共建空间栏目"><button data-desk="mine" aria-pressed="${deskTab==='mine'}">我的投稿</button><button data-desk="review" aria-pressed="${deskTab==='review'}">演示审核</button><button data-desk="points" aria-pressed="${deskTab==='points'}">积分与权益</button></nav><div id="deskContent"></div><p class="community-demo-note">本机演示可切换作者与审核者角色。正式上线需要独立账号、审核权限与服务端积分账本。</p>`;
    closeButtons(desk);desk.querySelectorAll('[data-desk]').forEach(b=>b.onclick=()=>{deskTab=b.dataset.desk;renderDesk();});const content=desk.querySelector('#deskContent');
    if(deskTab==='mine'){
      content.innerHTML=`<div class="desk-toolbar"><span>先投稿，再审核，积分随贡献记入。</span><button id="exportContributions">导出我的投稿</button></div>${state.cards.length?state.cards.map(c=>`<article class="contribution-row"><div><span class="submission-state ${c.status}">${{pending:'待审核',published:'演示审核通过',rejected:'待补充'}[c.status]}</span><span>v${c.version} · ${date(c.updatedAt)}</span></div><h3>${esc(c.title)}</h3><p>${esc(c.summary)}</p>${c.reviewNote?`<p class="review-note">审核意见：${esc(c.reviewNote)}</p>`:''}<footer>${c.status==='pending'?'<span>通过后 +5 积分</span>':c.status==='published'?'<span>已记录首发奖励 +5</span>':'<span>补充后可再次提交</span>'}<button data-submission="${esc(c.id)}">${c.status==='rejected'?'修改重投':c.status==='published'?'阅读知识卡':'前往演示审核'}</button></footer></article>`).join(''):'<div class="desk-empty"><strong>第一张知识卡，从你的经验开始。</strong><p>围绕一个部件，分享一条有条件、有来源的认识。</p><button id="firstContribution" class="contribute-button">开始投稿</button></div>'}`;
      content.querySelector('#firstContribution')?.addEventListener('click',()=>{desk.close();openEditor();});
      content.querySelectorAll('[data-submission]').forEach(b=>b.onclick=()=>{const c=state.cards.find(x=>x.id===b.dataset.submission);if(c.status==='rejected'){desk.close();openEditor(c.id);}else if(c.status==='published'){desk.close();read(c.id);}else{deskTab='review';renderDesk();}});
      content.querySelector('#exportContributions').onclick=()=>{const blob=new Blob([JSON.stringify({schema:'zhiwei-contributions-v1',exportedAt:new Date().toISOString(),cards:state.cards},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='知维-我的知识投稿.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);tell('已导出投稿文件，可发给队员整理。');};
    } else if(deskTab==='review'){
      content.innerHTML=`<div class="review-mode-note"><strong>演示审核工作台</strong><p>请检查来源是否支持结论、适用范围是否清楚、内容是否重复。这里模拟审核流程，不代表专业认证。</p></div>${pending.length?pending.map(c=>`<article class="review-row" data-review-card="${esc(c.id)}"><div class="knowledge-reader-meta"><span class="knowledge-kind ${c.type}">${esc(KNOWLEDGE_TYPES[c.type])}</span><span>${esc(c.author)} · 经验自述</span></div><h3>${esc(c.title)}</h3><blockquote>${esc(c.summary)}</blockquote><p><strong>适用：</strong>${esc(c.applies)}</p><details><summary>展开正文与来源</summary><p class="review-fulltext">${esc(c.body)}</p>${c.sources.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>`).join('')}<p>领域经验：${esc(c.expertise)}</p><p>商业关联：${esc(c.disclosure)}</p></details><label>审核意见<textarea rows="2" maxlength="400" minlength="5" placeholder="说明判断依据，或需要补充的内容"></textarea></label><label class="check-label"><input type="checkbox">已检查来源、适用范围和内容</label><p class="learning-error" role="alert" hidden></p><div class="review-actions"><button data-approve class="contribute-button">通过并奖励 5 积分</button><button data-reject>退回补充</button></div></article>`).join(''):'<div class="desk-empty"><strong>暂无待审核投稿</strong><p>提交知识卡后，可在这里体验审核与积分流程。</p></div>'}`;
      content.querySelectorAll('[data-review-card]').forEach(row=>{function review(approved){try{if(approved&&!row.querySelector('input').checked)throw Error('请先确认已检查来源、适用范围和内容。');store.review(row.dataset.reviewCard,approved,row.querySelector('textarea').value);render();renderDesk();tell(approved?'审核通过：知识卡已展示，积分账本新增 +5。':'已退回；作者可在“我的投稿”修改后重投。');}catch(e){const node=row.querySelector('.learning-error');node.hidden=false;node.textContent=e.message;}}row.querySelector('[data-approve]').onclick=()=>review(true);row.querySelector('[data-reject]').onclick=()=>review(false);});
    } else {
      const unlocked=state.unlocks.includes('charge-checklist');
      content.innerHTML=`<div class="points-explainer"><h3>积分奖励可复用的贡献</h3><p>知识卡首次通过审核 +5。同一投稿不会重复奖励，内置示例和收藏不产生积分。本机积分仅用于体验，无现金价值。</p></div><article class="reward-card"><span class="community-label">学习权益 · 5 积分</span><h3>充电观察与就修沟通模板</h3><p>把发生条件、车辆提示与问题整理成一张可保存的清单。</p><button id="unlockResource" class="contribute-button">${unlocked?'查看已解锁模板':'使用 5 积分解锁'}</button></article><h3 class="ledger-heading">积分记录</h3>${state.ledger.length?state.ledger.map(x=>`<div class="ledger-row"><span>${esc(x.title)}<small>${date(x.at)}</small></span><strong class="${x.delta>0?'positive':'negative'}">${x.delta>0?'+':''}${x.delta}</strong></div>`).join(''):'<p class="learning-note">还没有积分记录。通过第一张知识卡后，从这里开始积累。</p>'}`;
      content.querySelector('#unlockResource').onclick=()=>{try{store.unlock();render();renderDesk();showResource();}catch(e){tell(e.message);}};
    }
  }
  function showResource(){
    desk.close();viewer.innerHTML=`${close}<span class="community-label">已解锁 · 可反复查看</span><h2>充电观察与就修沟通模板</h2><p class="dialog-intro">用于记录现象和沟通，不作故障判断。</p><div class="resource-checklist">${['发生时间与地点','环境温度、天气与停车条件','充电开始和结束时的电量','充电设备信息与显示功率','车辆仪表提示原文','是否反复发生、是否有其他异常'].map(t=>`<label><span>${esc(t)}</span><input placeholder="填写你的观察"></label>`).join('')}</div><p>涉及高压系统的检查与处置请遵循车辆手册，由具备资质的人员处理。</p><button id="downloadChecklist" class="contribute-button">保存我的记录</button>`;closeButtons(viewer);viewer.querySelector('#downloadChecklist').onclick=()=>{const text=[...viewer.querySelectorAll('label')].map(l=>`${l.querySelector('span').textContent}：${l.querySelector('input').value}`).join('\n'),url=URL.createObjectURL(new Blob(['知维 · 充电观察记录\n\n'+text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='知维-充电观察记录.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};viewer.showModal();
  }
  const coach=document.createElement('aside');coach.id='routeCoach';coach.className='route-coach';coach.hidden=true;coach.setAttribute('aria-label','刘看山学习向导');document.body.append(coach);
  function safeSave(){try{plan=savePlan(localStorage,plan);return true;}catch{tell('学习路线暂时无法保存；请检查浏览器存储权限。');return false;}}
  function renderRoute(){
    const steps=planSteps(plan);pathStep=Math.max(0,Math.min(steps.length-1,pathStep<0?plan.activeStep:pathStep));
    $('#learningRouteMount').innerHTML=`<span class="community-label">刘看山 · 我的学习路线</span><h4>${esc(GOALS[plan.goal].title)}</h4><p>${esc(LEVELS[plan.level])} · 已完成 ${plan.completed.length}/${steps.length} 步</p><button class="route-customize" data-customize>定制我的路线 ↗</button><div>${steps.map((s,i)=>`<button data-path-step="${i}" aria-current="${i===pathStep&&routeActive?'step':'false'}"><span>${plan.completed.includes(s.id)?'✓':i+1}</span>${esc(s.label)}</button>`).join('')}</div><div class="route-link-actions"><button data-open-route>查看路线全貌</button><button data-resume-route>${routeActive?'回到当前步骤':'开始 / 继续学习'}</button></div>`;
    $('#learningRouteMount [data-customize]').onclick=()=>openRoutePlanner();
    $('#learningRouteMount [data-open-route]').onclick=()=>{location.href='./route.html?goal='+plan.goal;};
    $('#learningRouteMount [data-resume-route]').onclick=()=>startStep(plan.activeStep);
    $('#learningRouteMount').querySelectorAll('[data-path-step]').forEach(b=>b.onclick=()=>startStep(Number(b.dataset.pathStep)));
    if(!routeActive){coach.hidden=true;return;}
    const st=steps[pathStep],done=plan.completed.includes(st.id);coach.hidden=false;
    coach.innerHTML=`<header><span>✦ 刘看山 · 学习搭子</span><button data-hide-coach aria-label="收起学习向导">×</button></header><small>${esc(GOALS[plan.goal].name)} · 第 ${pathStep+1}/${steps.length} 步</small><h3>${esc(st.label)}</h3><p>${esc(st.task)}</p><div class="route-coach-actions"><button data-route-ask>请刘看山带我学</button><button data-route-card>阅读知识卡</button><button data-route-done aria-pressed="${done}">${done?'✓ 已完成（点击撤销）':'标记本步完成'}</button></div><footer><button data-route-prev ${pathStep===0?'disabled':''}>上一步</button><span>已完成 ${plan.completed.length}/${steps.length}</span><button data-route-next ${pathStep===steps.length-1?'disabled':''}>下一步</button></footer>${plan.completed.length===steps.length?'<p class="route-complete">本条路线已完成！可以定制下一个目标，或向刘看山复盘。</p>':''}`;
    coach.querySelector('[data-hide-coach]').onclick=()=>{routeActive=false;renderRoute();};
    coach.querySelector('[data-route-card]').onclick=()=>read(st.cardId);
    coach.querySelector('[data-route-prev]').onclick=()=>startStep(pathStep-1);
    coach.querySelector('[data-route-next]').onclick=()=>startStep(pathStep+1);
    coach.querySelector('[data-route-done]').onclick=()=>{plan.completed=done?plan.completed.filter(id=>id!==st.id):[...plan.completed,st.id];if(safeSave()){renderRoute();window.dispatchEvent(new CustomEvent('zhiwei:plan-progress'));}};
    coach.querySelector('[data-route-ask]').onclick=()=>{
      const context=routeContext(plan,pathStep);routeActive=false;renderRoute();controller.selectNode(st.partId);
      window.dispatchEvent(new CustomEvent('zhiwei:guide-question',{detail:{id:st.partId,question:st.question,send:false,routeContext:context}}));
    };
  }
  function startStep(index){
    const steps=planSteps(plan);if(!Number.isInteger(index)||!steps[index])return;
    pathStep=index;plan.activeStep=index;safeSave();routeActive=true;const st=steps[index],c=find(st.cardId);
    controller.exploreNodes([...new Set([...st.partIds,...(c?.partIds||[])])].filter(id=>parts.has(id)),`${GOALS[plan.goal].name} ${index+1}/${steps.length} · ${st.label}`);
    renderRoute();window.dispatchEvent(new CustomEvent('zhiwei:route-step',{detail:{index,goal:plan.goal}}));
    tell(`第 ${index+1} 步：${st.label}。模型已定位，右上角向导可以带你继续。`);
  }
  window.addEventListener('zhiwei:plan-updated',()=>{plan=loadPlan(localStorage);pathStep=plan.activeStep;startStep(pathStep);});
  window.addEventListener('zhiwei:customize-route',e=>openRoutePlanner({goal:e.detail?.goal}));
  host.querySelectorAll('[data-category]').forEach(b=>b.onclick=()=>{filter=b.dataset.category;render();});
  host.querySelectorAll('[data-scope]').forEach(b=>b.onclick=()=>{scope=b.dataset.scope;render();});
  $('#customizeRouteTop').onclick=()=>openRoutePlanner();$('#publishKnowledge').onclick=()=>openEditor();$('#communityDesk').onclick=()=>openDesk('mine');$('#savedKnowledge').onclick=()=>{savedOnly=!savedOnly;if(savedOnly)scope='all';render();};
  render();renderRoute();
  window.addEventListener('storage',e=>{
    if(!e.key||e.key===ROUTE_KEY){
      const before=JSON.stringify([plan.goal,plan.stepIds,plan.activeStep]);
      plan=loadPlan(localStorage);pathStep=plan.activeStep;
      if(before!==JSON.stringify([plan.goal,plan.stepIds,plan.activeStep]))routeActive=false;
      renderRoute();
    }
    if(e.key && e.key!==COMMUNITY_KEY)return;
    store=createCommunityStore({storage:localStorage,partIds:parts.keys()});
    render();if(desk.open)renderDesk();if(viewer.open && find(selected))read(selected,false);
  });
  const query=new URLSearchParams(location.search);
  // Apply after the explorer has installed its selection listeners and initialized the scene.
  queueMicrotask(()=>{
    if(query.has('step') && /^\d{1,2}$/.test(query.get('step'))){
      const goal=query.get('route');
      if(GOALS[goal]){if(plan.goal!==goal)plan=createPlan({goal});}
      else plan=defaultPlan(); // Legacy ?step= still opens the original three charging lessons.
      startStep(Number(query.get('step')));
      if(query.get('coach')==='ask')queueMicrotask(()=>coach.querySelector('[data-route-ask]')?.click());
    }
    else if(parts.has(query.get('part')))controller.focusNode(query.get('part'));
    else if(find(query.get('card')))read(query.get('card'));
    else if(query.get('desk')==='mine')openDesk('mine');
  });
  return { selectPart(id){current=parts.has(id)?id:null;render();} };
}
