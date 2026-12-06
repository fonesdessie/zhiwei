import {accountStorage as localStorage} from './account-storage.js';
import {evidenceHTML,ensureResearchStyles} from './research-ui.js';
ensureResearchStyles();
import {KNOWLEDGE_SEEDS} from './knowledge-seeds.js';
import {GOALS,LEVELS,ROUTE_KEY,createPlan,loadPlan,savePlan,planSteps,routeURL} from './learning-paths.js';
import {openRoutePlanner} from './route-planner.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let plan=loadPlan(localStorage),manifest=null;
const requested=new URLSearchParams(location.search).get('goal');
if(Object.hasOwn(GOALS,requested)&&requested!==plan.goal){plan=createPlan({goal:requested});try{plan=savePlan(localStorage,plan)}catch{}}
fetch('./model-map.json').then(r=>r.json()).then(m=>{manifest=m;render()}).catch(()=>{});
const tabs=document.querySelector('.lesson-index'),panel=document.querySelector('.lesson-detail');
const intro=document.querySelector('.course-intro');
const controls=document.createElement('section');controls.className='course-route-controls';controls.setAttribute('aria-label','我的学习路线');intro.after(controls);
const guidance=document.createElement('aside');guidance.className='course-ai-guidance';controls.after(guidance);
function index(){const match=/^#step-(\d{1,2})$/.exec(location.hash);return Math.max(0,Math.min(plan.stepIds.length-1,match?Number(match[1])-1:plan.activeStep));}
function persist(){try{plan=savePlan(localStorage,plan);return true}catch{controls.querySelector('[role=status]').textContent='本次修改尚未保存，浏览器存储不可用。';return false}}
function render(){
  const steps=planSteps(plan),i=index(),s=steps[i],card=KNOWLEDGE_SEEDS.find(c=>c.id===s.cardId),goal=GOALS[plan.goal];
  intro.querySelector('h1').textContent=goal.title;intro.querySelector('p').textContent=goal.intro;
  controls.innerHTML=`<div><span class="community-label">刘看山 · 学习搭子</span><p>${esc(LEVELS[plan.level])} · 已完成 ${plan.completed.length}/${steps.length} 步 · 预计 ${steps.reduce((n,s)=>n+s.minutes,0)} 分钟</p><small>学习产出：${esc(goal.output)}</small>${plan.note?`<p class="route-user-note">我的目标：${esc(plan.note)}</p>`:''}</div><div><button class="contribute-button" data-customize>定制我的路线 ↗</button><p class="route-muted">支持本机推荐与 AI 辅助规划。</p><p role="status"></p></div>`;
  controls.querySelector('[data-customize]').onclick=()=>openRoutePlanner();
  guidance.hidden=!plan.guidance;guidance.innerHTML=plan.guidance?`<strong>刘看山 · 学习建议</strong><p>${esc(plan.guidance.summary)}</p><ul>${plan.guidance.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><details><summary>规划参考资料 · ${plan.guidance.sources.length} 份</summary>${evidenceHTML(plan.guidance.sources)}</details>`:'';
  tabs.replaceChildren();steps.forEach((st,n)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-controls',panel.id);b.setAttribute('aria-pressed',String(n===i));b.innerHTML=`<small>${plan.completed.includes(st.id)?'✓':String(n+1).padStart(2,'0')}</small><span>${esc(st.label)}</span>`;b.onclick=()=>{plan.activeStep=n;persist();location.hash='step-'+(n+1);render()};tabs.append(b)});
  const figure=panel.querySelector('figure');
  if(plan.goal==='charging'&&/^charge-[0-2]$/.test(s.id))figure.innerHTML=`<img class="lesson-image" src="./assets/study${s.id.slice(-1)}.webp" alt="${esc(s.label)}，关联部件结构示意">`;
  else figure.innerHTML=`<div class="route-concept-diagram"><span>${esc(goal.name)} / ${String(i+1).padStart(2,'0')}</span><h3>${esc(s.label)}</h3><div>${s.partIds.map(id=>`<a href="./explorer.html?part=${encodeURIComponent(id)}">${esc(manifest?.parts.find(p=>p.id===id)?.title||id)} <b>↗</b></a>`).join('')}</div><small>部件关系学习示意 · 点击进入三维定位</small></div>`;
  panel.querySelector('h2').textContent=card.title;panel.querySelector('p').textContent=card.summary;panel.querySelector('.lesson-body').textContent=s.task;
  const actions=panel.querySelector('.lesson-actions');
  actions.innerHTML=`<a class="action-link launch-step" href="${esc(routeURL(plan,i))}">在模型中观察 ↗</a><a class="text-link read-step" href="./explorer.html?card=${encodeURIComponent(card.id)}">阅读知识卡 →</a><button data-route-ask>请刘看山带我学 ✦</button><button data-complete aria-pressed="${plan.completed.includes(s.id)}">${plan.completed.includes(s.id)?'✓ 已完成（点击撤销）':'标记本步完成'}</button>`;
  actions.querySelector('.launch-step').onclick=()=>{plan.activeStep=i;persist()};
  actions.querySelector('[data-route-ask]').onclick=()=>{plan.activeStep=i;if(persist())location.href=routeURL(plan,i)+'&coach=ask'};
  actions.querySelector('[data-complete]').onclick=()=>{const done=plan.completed.includes(s.id);plan.completed=done?plan.completed.filter(id=>id!==s.id):[...plan.completed,s.id];plan.activeStep=i;persist();render()};
}
window.addEventListener('zhiwei:plan-updated',()=>{plan=loadPlan(localStorage);history.replaceState(null,'','./route.html?goal='+plan.goal+'#step-'+(plan.activeStep+1));render()});
window.addEventListener('storage',e=>{if(!e.key||e.key===ROUTE_KEY){plan=loadPlan(localStorage);history.replaceState(null,'','./route.html?goal='+plan.goal+'#step-'+(plan.activeStep+1));render()}});
window.addEventListener('hashchange',render);
window.addEventListener('zhiwei:customize-route',e=>openRoutePlanner({goal:e.detail?.goal}));
render();
