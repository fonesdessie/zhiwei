import {accountStorage as localStorage} from './account-storage.js';
import {authInfo,loginURL,requireLogin} from './auth-client.js';
import {initResearchPanel} from './research-panel.js';
import {citedText,evidenceHTML,boundedChatBody,safeSourceURL} from './research-ui.js';
import {contextPrompt} from './learning-paths.js';
import { initCommunityPanel } from './community-panel.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const storeKey = 'zhiwei-discussions-v1';
function validURL(value) { try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && (u.hostname === 'zhihu.com' || u.hostname.endsWith('.zhihu.com')) ? u.href : null; } catch { return null; } }
export function initKnowledgePanel(controller) {
  const parts = new Map(controller.manifest.parts.map(p => [p.id, p]));
  const sessions = new Map();
  let imports = {}, current = null, tab = 'knowledge', connection = null, chatMode = 'fast', sourceMode = 'both';
  try { const saved = JSON.parse(localStorage.getItem(storeKey) || '{}'); if (saved && typeof saved === 'object' && !Array.isArray(saved)) imports = saved; } catch {}
  const panel = document.createElement('section'); panel.className = 'knowledge-panel'; panel.setAttribute('aria-label', '部件知识与问答');
  panel.innerHTML = `<div class="learning-heading"><div><span class="eyebrow">部件手册</span><h3>原理、讨论与经验</h3></div><button class="connection-button" id="knowledgeConnection" title="查看知乎接口配置">检查连接</button></div>
    <div class="learning-context" id="learningContext">点击一个部件，开始探索相关知识。</div>
    <div class="learning-tabs" role="tablist" aria-label="知识内容"><button id="knowledgeTab" role="tab" aria-controls="knowledgePane" aria-selected="true" tabindex="0">知识点 <span id="knowledgeCount"></span></button><button id="discussionTab" role="tab" aria-controls="discussionPane" aria-selected="false" tabindex="-1">相关讨论 <span id="discussionCount"></span></button><button id="chatTab" role="tab" aria-controls="chatPane" aria-selected="false" tabindex="-1">问刘看山</button></div>
    <section id="knowledgePane" role="tabpanel" aria-labelledby="knowledgeTab"></section>
    <section id="discussionPane" role="tabpanel" aria-labelledby="discussionTab" hidden><div class="discussion-toolbar"><span>沿着部件，发现好问题</span><div><button id="refreshDiscussions" title="重新检索知乎讨论">刷新</button><button id="addDiscussion">添加帖子</button></div></div><div id="discussionList" aria-live="polite"></div></section>
    <section id="chatPane" role="tabpanel" aria-labelledby="chatTab" hidden><div class="ai-intro"><span class="liu-avatar" aria-hidden="true">◕</span><div><strong>刘看山 · 学习向导</strong><p>带着当前部件和参考摘要一起聊。</p></div><button id="clearChat" title="清空当前部件的对话">清空</button></div><div class="chat-options"><label>讲解方式<select id="chatMode"><option value="fast">快速讲解</option><option value="deep">深入分析</option></select></label><label>参考范围<select id="chatSources"><option value="both">知乎 + 全网资料</option><option value="zhihu">知乎讨论</option><option value="none">仅部件资料</option></select></label></div><div id="quickQuestions" class="quick-questions"></div><div id="chatMessages" class="chat-messages" role="log" aria-live="polite" aria-label="当前部件对话"></div><div id="chatReference"></div><form id="chatForm" class="chat-composer"><label for="chatInput" class="sr-only">向刘看山提问</label><textarea id="chatInput" rows="3" maxlength="1500" placeholder="想知道它如何工作？试着问问。"></textarea><div><span id="chatState">回答会结合当前选中的部件</span><button id="sendQuestion" type="submit">发送</button></div></form><p class="learning-footnote">AI 回答供学习参考，引用以原帖为准。模型内部结构为教学示意。</p></section>`;
  document.querySelector('#detailContent').after(panel);
  const mascot = document.querySelector('.companion svg')?.cloneNode(true);
  if (mascot) panel.querySelector('.liu-avatar').replaceChildren(mascot);
  const $ = s => panel.querySelector(s);
  const community = initCommunityPanel({ host: $('#knowledgePane'), controller, ask: card => {
    const s = session(); s.reference = null; s.routeContext = null;
    s.draft = `请讲解这张知识卡，并指出需要核验的地方：\n标题：${card.title}\n结论：${card.summary}\n适用：${card.applies}\n内容：${card.body}\n作者：${card.author}（${card.seed ? '内置整理示例' : '本机投稿，未经专家认证'}）\n来源：${card.sources.map(x => x.url).join('；')}`.slice(0, 1500);
    chooseTab('chat'); $('#chatInput').focus();
  } });
  const setup = document.createElement('dialog'); setup.className = 'learning-dialog';
  setup.innerHTML = `<button class="dialog-close" data-close aria-label="关闭配置说明">×</button><span class="eyebrow">连接你的知识来源</span><h2>接入知乎，只差一份配置。</h2><p id="connectionDetail"></p><ol><li>在<a href="https://developer.zhihu.com/" target="_blank" rel="noopener noreferrer">知乎开放平台</a>申请接口权限并创建 Access Secret。</li><li>打开项目文件夹，复制 <code>.env.example</code>，将副本重命名为 <code>.env</code>。</li><li>用记事本编辑，填入 <code>ZHIHU_ACCESS_SECRET=你的密钥</code> 并保存。密钥只放在本机文件中。</li><li>关闭原来的启动窗口，再双击 <code>START-DEMO.bat</code>。回到网页点击“重新检测”。</li></ol><p>线上版本还需部署 Node 后端，并在服务器设置同名环境变量。本地的 .env 不会自动同步到线上。</p><p class="learning-footnote">不要把填写过的 .env 发给同学或上传到代码仓库。接口权限、模型可用性与额度以你的平台账户为准。</p><div class="dialog-actions"><button id="recheckConnection" class="primary-button">重新检测</button><button data-close class="outline-button">知道了</button></div>`;
  document.body.append(setup);
  setup.insertAdjacentHTML('beforeend','<section class="quota-panel"><h3>开放能力用量</h3><p>手动查询当前账号的剩余额度，不会定时轮询。</p><button type="button" id="checkQuota">查看额度</button><div id="quotaResult" aria-live="polite"></div></section>');
  setup.querySelector('#checkQuota').onclick=async()=>{const b=setup.querySelector('#checkQuota'),out=setup.querySelector('#quotaResult');b.disabled=true;out.textContent='正在查询…';try{const data=await api('/api/quota');out.innerHTML=data.items.map(x=>`<div><span>${esc(x.name)}</span><strong>剩余 ${esc(x.remaining)} / ${esc(x.total)}</strong></div>`).join('')}catch(e){out.textContent=e.message}finally{b.disabled=false}};

  const add = document.createElement('dialog'); add.className = 'learning-dialog';
  add.innerHTML = `<button class="dialog-close" data-close aria-label="关闭添加帖子">×</button><h2>为这个部件添加讨论</h2><p>填写你读过的知乎帖。链接会打开原帖；这里不会自动抓取全文。</p><form id="importDiscussionForm"><label>帖子标题<input name="title" required maxlength="200" placeholder="例如：电机是如何实现能量回收的？"></label><label>知乎原帖链接<input name="url" type="url" required placeholder="https://www.zhihu.com/question/…"></label><label>作者（可选）<input name="author" maxlength="80" placeholder="填写原作者"></label><label>你整理的摘要（可选）<textarea name="summary" rows="4" maxlength="1200" placeholder="哪些观点值得继续学习？请注明这是你整理的摘要。"></textarea></label><p id="importError" class="learning-error" role="alert"></p><p class="learning-footnote">保存在当前浏览器中，最多每个部件 10 条；不会上传为公开帖子。</p><button class="primary-button" type="submit">保存到当前部件</button></form>`;
  document.body.append(add);
  [setup, add].forEach(dialog => dialog.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dialog.close())));
  function session(id = current) { if (!sessions.has(id)) sessions.set(id, { draft: '', messages: [], results: [], loaded: false, loading: false, busy: false, error: '', reference: null }); return sessions.get(id); }
  function manual(id = current) { return (Array.isArray(imports[id]) ? imports[id] : []).filter(x => x && validURL(x.url)).slice(0, 10); }
  function saveImports() { try { localStorage.setItem(storeKey, JSON.stringify(imports)); return true; } catch { return false; } }
  function chooseTab(value) {
    tab = value;
    ['knowledge', 'discussions', 'chat'].forEach((name, i) => { const button = $(['#knowledgeTab', '#discussionTab', '#chatTab'][i]); button.setAttribute('aria-selected', String(value === name)); button.tabIndex = value === name ? 0 : -1; });
    $('#knowledgePane').hidden = value !== 'knowledge'; $('#discussionPane').hidden = value !== 'discussions'; $('#chatPane').hidden = value !== 'chat';
    if (value === 'chat') renderChat();
    if (value === 'discussions') loadDiscussions();
  }
  $('#knowledgeTab').onclick = () => chooseTab('knowledge'); $('#discussionTab').onclick = () => chooseTab('discussions'); $('#chatTab').onclick = () => chooseTab('chat');
  $('.learning-tabs').addEventListener('keydown', e => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { e.preventDefault(); const names = ['knowledge','discussions','chat']; const index = e.key === 'Home' ? 0 : e.key === 'End' ? 2 : (names.indexOf(tab) + (e.key === 'ArrowLeft' ? 2 : 1)) % 3; chooseTab(names[index]); $(['#knowledgeTab','#discussionTab','#chatTab'][index]).focus(); } });
  function showSetup() {
    setup.querySelector('h2').textContent='知乎知识服务';
    setup.querySelector('#connectionDetail').textContent=authInfo.user?(connection?.configured?'已登录知乎，知识检索与 AI 服务已连接。每个账号每日可试用 8 次问答、2 次路线规划和 40 次资料检索；繁忙时请稍后再试。':'账号已连接，知识服务暂时不可用，请稍后重试。'):'使用知乎账号登录，即可检索资料、向刘看山提问。三维探索和内置知识无需登录。';
    setup.querySelectorAll('ol,.learning-footnote,.quota-panel').forEach(n=>n.hidden=true);
    setup.querySelectorAll(':scope > p:not(#connectionDetail)').forEach(n=>n.hidden=true);
    if(!authInfo.user&&!setup.querySelector('.zhihu-signin')){const a=document.createElement('a');a.className='zhihu-signin';a.href=loginURL();a.textContent='使用知乎账号登录';setup.querySelector('.dialog-actions').before(a)}
    setup.showModal();
  }
  $('#knowledgeConnection').onclick = showSetup;
  async function api(url, options = {}) {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(95000) });
    let data; try { data = await response.json(); } catch { throw new Error('当前网页未连接后端，请用项目启动器打开本地版，或先部署后端服务。'); }
    if (!response.ok) throw new Error(data.error?.message || '服务暂时不可用，请稍后再试。'); return data;
  }
  async function checkConnection() {
    $('#knowledgeConnection').textContent = '检查连接';
    try { const data = await api('/api/status'); connection = { ...data, backend: true }; } catch { connection = { configured: false, backend: false }; }
    $('#knowledgeConnection').textContent = connection.configured ? '知乎已配置' : '连接知乎';
    $('#knowledgeConnection').classList.toggle('connected', !!connection.configured);
    renderDiscussions(); renderChat();
  }
  setup.querySelector('#recheckConnection').onclick = async () => { await checkConnection(); setup.close(); };
  const research = initResearchPanel({host:$('#discussionPane'),controller,getPart:()=>parts.get(current),getManual:()=>manual(),configured:()=>!!connection?.configured,showSetup,onCount:n=>$('#discussionCount').textContent=n||'',ask:item=>{
    const s=session();s.reference=item;if(item.origin==='global-search')sourceMode='both';
    s.draft=`请结合「${item.title}」提供的摘要，解释它与${parts.get(current)?.title}的关系，指出适用条件与需要核验的地方。`;chooseTab('chat');$('#chatInput').focus();
  },removeManual:id=>{imports[current]=manual().filter(x=>x.id!==id);if(session().reference?.id===id)session().reference=null;saveImports();}});
  function renderDiscussions(){research.render()}
  async function loadDiscussions(){return research.load()}
  $('#addDiscussion').onclick = () => { if (!current) return; add.dataset.part = current; add.querySelector('form').reset(); add.querySelector('#importError').textContent = ''; add.showModal(); };
  add.querySelector('form').onsubmit = e => {
    e.preventDefault(); const form = new FormData(e.target), id = add.dataset.part;
    const url = validURL(form.get('url')), error = add.querySelector('#importError');
    if (!url) { error.textContent = '请输入 https:// 开头的知乎原帖链接。'; return; }
    const list = manual(id); if (list.length >= 10) { error.textContent = '每个部件最多保存 10 条，请先删除不需要的帖子。'; return; }
    const item = { id: crypto.randomUUID(), title: String(form.get('title')).trim(), url, author: String(form.get('author')).trim(), summary: String(form.get('summary')).trim(), origin: 'user-added' };
    if (!item.title) { error.textContent = '请填写帖子标题。'; return; }
    if (list.some(x => x.url === url)) { error.textContent = '这个链接已经添加过了。'; return; }
    const previous = imports[id]; imports[id] = [...list, item];
    if (!saveImports()) { imports[id] = previous; error.textContent = '浏览器未允许保存数据，请检查存储设置。'; return; }
    add.close(); if (id === current) renderDiscussions();
  };
  function renderChat() {
    const s = session(), p = parts.get(current), input = $('#chatInput');
    if (input.value !== s.draft) input.value = s.draft;
    $('#chatMode').value=chatMode;$('#chatSources').value=sourceMode;$('#chatMode').disabled=s.busy;$('#chatSources').disabled=s.busy;
    input.disabled = !current || s.busy; $('#sendQuestion').disabled = !current || s.busy;
    $('#sendQuestion').textContent = s.busy ? '回答中…' : connection?.configured ? '发送' : '连接 AI';
    $('#chatState').textContent = s.busy ? '正在结合部件资料回答…' : !current ? '请先点击一个部件' : !connection?.configured ? '尚未连接 AI，草稿会保留' : `围绕${p.title}提问`;
    $('#clearChat').disabled = !current || s.busy;
    $('#quickQuestions').innerHTML = p ? ['用生活中的例子解释它的作用', '它和关联部件如何配合？', '学习它需要哪些基础知识？'].map(q => `<button type="button">${esc(q)}</button>`).join('') : '';
    $('#quickQuestions').querySelectorAll('button').forEach(b => b.onclick = () => { s.draft = `${p.title}：${b.textContent}`; input.value = s.draft; input.focus(); });
    const intro = p ? `<div class="part-primer"><span>部件速读 · 内置资料</span><strong>${esc(p.title)}</strong><p>${esc(p.description)}</p><div>${p.related_ids.filter(id => parts.has(id)).slice(0, 3).map(id => `<button data-locate="${esc(id)}">定位${esc(parts.get(id).title)}</button>`).join('')}</div></div>` : '<p class="learning-note">先选择一个部件，让问题有一个具体的起点。</p>';
    $('#chatMessages').innerHTML = intro + s.messages.map(m => `<div class="chat-bubble ${m.role}${m.error ? ' chat-error' : ''}"><span>${m.role === 'user' ? '你' : m.error ? '连接提示' : m.local ? '本机部件资料' : m.mode==='deep'?'刘看山 · 深入分析':'刘看山 · AI'}</span><p>${citedText(m.content,m.sources)}</p>${m.sources?.length ? `<div class="answer-sources"><strong>参考摘要</strong>${m.sources.map(x => `<a href="${esc(safeSourceURL(x.url))}" target="_blank" rel="noopener noreferrer">[${x.number}] ${esc(x.title)}${x.author ? ` · ${esc(x.author)}` : ''}</a>`).join('')}</div>` : ''}${m.locate?.filter(x => parts.has(x.id)).map(x => `<button class="locate-answer" data-locate="${esc(x.id)}">在模型中定位${esc(x.title)}</button>`).join('') || ''}${m.evidence?.length?`<details class="answer-evidence"><summary>查看本次检索资料 · ${m.evidence.length} 份</summary>${evidenceHTML(m.evidence)}</details>`:''}${m.notice ? `<small>${esc(m.notice)}</small>` : ''}</div>`).join('') + (s.busy ? '<p class="learning-note" role="status">刘看山正在整理回答…</p>' : '');
    $('#chatMessages').querySelectorAll('[data-locate]').forEach(b => b.onclick = () => controller.focusNode(b.dataset.locate));
    $('#chatReference').innerHTML = (s.routeContext ? `<div class="chat-route-context"><strong>学习目标：${esc(s.routeContext.title)}</strong><span>${esc(s.routeContext.level)} · 第 ${s.routeContext.index+1}/${s.routeContext.total} 步 · ${esc(s.routeContext.label)}</span><p>${esc(s.routeContext.task)}</p><button type="button" data-detach-route>退出路线上下文</button></div>` : '') + (s.reference ? `<div class="chat-reference">参考：${esc(s.reference.title)}<button aria-label="取消这篇参考摘要">×</button></div>` : '');
    $('#chatReference [data-detach-route]')?.addEventListener('click',()=>{s.routeContext=null;renderChat();});
    $('#chatReference .chat-reference button')?.addEventListener('click', () => { s.reference = null; renderChat(); });
  }
  $('#chatMode').onchange=e=>{chatMode=e.target.value};$('#chatSources').onchange=e=>{sourceMode=e.target.value};
  $('#chatInput').oninput = e => { session().draft = e.target.value; };
  $('#chatInput').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#chatForm').requestSubmit(); } };
  $('#clearChat').onclick = () => { const s = session(); s.messages = []; s.reference = null; renderChat(); };
  $('#chatForm').onsubmit = async e => {
    e.preventDefault(); if (!current || session().busy) return; if (!requireLogin())return; if (!connection?.configured) { showSetup(); return; }
    const id = current, s = session(id), question = s.draft.trim(); if (!question) { $('#chatInput').focus(); return; }
    s.messages.push({ role: 'user', content: question }); s.draft = ''; s.busy = true; renderChat(); $('#chatMessages').scrollTop = $('#chatMessages').scrollHeight;
    const history = s.messages.filter(m => !m.error).slice(-10).map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));
    if(s.routeContext && history.length){const last=history.at(-1);last.content=(contextPrompt(s.routeContext)+last.content).slice(0,4000);}
    const references = [...(s.reference ? [s.reference] : []), ...manual(id)].filter((x, i, a) => a.findIndex(y => y.url === x.url) === i).slice(0, 5);
    try { const data = await api('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(boundedChatBody({ partId: id, messages: history, references, focusUrl: s.reference?.url,mode:chatMode,sourceMode,learning:s.routeContext?{goal:s.routeContext.goal,stepId:s.routeContext.stepId}:undefined })) }); s.messages.push({ role: 'assistant', content: data.answer, sources: data.sources, evidence:data.evidence, mode:data.mode, notice: data.notice, locate: data.locate }); }
    catch (error) { s.messages.push({ role: 'assistant', error: true, content: error.message }); s.draft = question; }
    finally { s.busy = false; if (current === id) { renderChat(); $('#chatMessages').scrollTop = $('#chatMessages').scrollHeight; } }
  };
  function selectPart(id) {
    if (id === current) return;
    current = parts.has(id) ? id : null;
    community.selectPart(current);
    $('#learningContext').innerHTML = current ? `<span>当前学习</span><strong>${esc(parts.get(current).title)}</strong>` : '点击一个部件，开始探索相关知识。';
    renderDiscussions(); renderChat(); if(tab==='discussions')loadDiscussions();
  }
  window.addEventListener('zhiwei:part-selected', e => selectPart(e.detail.id));
  renderDiscussions(); renderChat();
  const connected=checkConnection();
  async function askFromGuide(id,question,send=true,routeContext=null){
    if(!parts.has(id)||!question||id!==current)return;
    chooseTab('chat');const thread=session(id);thread.routeContext=routeContext;thread.draft=question;renderChat();
    $('#chatInput').scrollIntoView({block:'nearest'});
    if(!send)return;
    await connected;
    if(id!==current||thread.draft!==question||thread.busy)return;
    if(connection?.configured){$('#chatForm').requestSubmit();return}
    thread.messages.push({role:'user',content:question},{role:'assistant',local:true,content:parts.get(id).description,notice:'当前显示模型内置说明。连接 AI 后可继续追问。'});
    thread.draft='';renderChat();$('#chatMessages').scrollTop=$('#chatMessages').scrollHeight;
  }
  window.addEventListener('zhiwei:guide-question',event=>askFromGuide(event.detail.id,event.detail.question,event.detail.send!==false,event.detail.routeContext||null));
  const url=new URL(location.href), token=url.searchParams.get('ask'), id=url.searchParams.get('part');
  const draft=new URLSearchParams(url.hash.slice(1)).get('draft');
  if(id&&(token||draft)){
    let q=draft,send=false;
    if(token){
      try{const key='zhiwei-guide:'+token,pending=JSON.parse(sessionStorage.getItem(key));sessionStorage.removeItem(key);if(pending?.id===id&&typeof pending.question==='string'){q=pending.question;send=true}}catch{}
      url.searchParams.delete('ask');
    }
    if(draft)url.hash='';
    history.replaceState(null,'',url);
    if(q)queueMicrotask(()=>askFromGuide(id,q.slice(0,1500),send));
  }
  return { selectPart, checkConnection };
}
