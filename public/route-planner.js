import {accountStorage as localStorage} from './account-storage.js';
import {requireLogin} from './auth-client.js';
import {callAPI,ensureResearchStyles,evidenceHTML} from './research-ui.js';
import {GOALS,LEVELS,TRACKS,createPlan,loadPlan,savePlan,planSteps,inferGoal} from './learning-paths.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dialog, plannerRevision=0;
export function openRoutePlanner({goal,onSaved}={}){
  if(!dialog){dialog=document.createElement('dialog');dialog.id='routePlanner';dialog.className='community-dialog route-planner';document.body.append(dialog);}
  if(dialog.open)return;
  ensureResearchStyles();const revision=++plannerRevision;
  const opener=document.activeElement;
  let plan=loadPlan(localStorage);if(Object.hasOwn(GOALS,goal)&&goal!==plan.goal)plan=createPlan({...plan,goal});
  function draw(){
    dialog.innerHTML=`<button type="button" class="dialog-close" aria-label="关闭定制路线">×</button><span class="community-label">刘看山 · 学习搭子</span><h2>先告诉我，你想学什么</h2><p class="route-muted">选择目标与基础，再调整步骤。先查看本机推荐步骤，也可以请刘看山结合知乎与全网资料重新规划；确认后再保存。</p><form id="routePlanForm"><fieldset class="goal-grid"><legend>关注方向</legend>${Object.entries(GOALS).map(([id,g])=>`<label><input type="radio" name="goal" value="${id}" ${id===plan.goal?'checked':''}><span>${g.name}</span></label>`).join('')}</fieldset><div class="route-form-row"><label>已有基础<select name="level">${Object.entries(LEVELS).map(([id,n])=>`<option value="${id}" ${id===plan.level?'selected':''}>${n}</option>`).join('')}</select></label><label>本次学习时长<select name="budget">${[30,60,120].map(n=>`<option value="${n}" ${n===plan.budget?'selected':''}>约 ${n} 分钟</option>`).join('')}</select></label></div><label class="route-note-label">补充你的目标（选填）<textarea name="note" maxlength="300" rows="2" placeholder="例如：我学过自动控制原理，希望理解车速闭环和验证方法。">${esc(plan.note)}</textarea></label><button type="button" class="route-text-button" data-infer>根据描述识别方向</button><p class="route-infer-status" role="status"></p><div class="route-ai-tools"><button type="button" data-ai-plan>✦ 请刘看山规划</button><p class="route-muted" data-ai-state role="status">结合你的目标、基础和时间预算，生成可预览的学习建议。</p></div>${plan.guidance?`<aside class="ai-plan-guidance"><strong>刘看山的${plan.guidance.mode==='advisory'?'学习建议 · 保留原有步骤':'路线建议'} · 待你确认</strong><p>${esc(plan.guidance.summary)}</p><ul>${plan.guidance.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><details><summary>查看规划参考资料 · ${plan.guidance.sources.length} 份</summary>${evidenceHTML(plan.guidance.sources)}</details></aside>`:''}<div class="route-plan-preview"><h3>${esc(GOALS[plan.goal].title)}</h3><p class="route-muted">学习产出：${esc(GOALS[plan.goal].output)}。预计 ${planSteps(plan).reduce((n,s)=>n+s.minutes,0)} 分钟，可自行安排。</p><ol>${planSteps(plan).map((s,i)=>`<li><div><strong>${esc(s.label)}</strong><small>${esc(s.task)}</small></div><div class="route-order-actions"><button type="button" data-move="${i}" data-delta="-1" aria-label="上移：${esc(s.label)}" ${i===0?'disabled':''}>↑</button><button type="button" data-move="${i}" data-delta="1" aria-label="下移：${esc(s.label)}" ${i===plan.stepIds.length-1?'disabled':''}>↓</button><button type="button" data-remove="${i}" aria-label="移除：${esc(s.label)}" ${plan.stepIds.length===1?'disabled':''}>×</button></div></li>`).join('')}</ol><label>加入其他步骤<select data-add><option value="">选择一个步骤…</option>${TRACKS[plan.goal].filter(s=>!plan.stepIds.includes(s.id)).map(s=>`<option value="${s.id}">${esc(s.label)}</option>`).join('')}</select></label></div><p class="learning-error" role="alert" hidden></p><div class="route-planner-footer"><button type="button" data-rebuild>恢复推荐顺序</button><button type="submit" class="contribute-button">保存我的路线</button></div><p class="route-muted">保存在当前浏览器；自选顺序后，请确认自己已具备前置基础。进度由你手动标记，不会把浏览自动算成学会。</p></form>`;
    const f=dialog.querySelector('form');
    const sync=()=>{if(plan.note!==f.elements.note.value)delete plan.guidance;plan.note=f.elements.note.value;};
    const recommend=values=>{const next=createPlan(values);next.completed=plan.completed.filter(id=>next.stepIds.includes(id));const at=next.stepIds.indexOf(plan.stepIds[plan.activeStep]);next.activeStep=Math.max(0,at);return next;};
    const rebuild=()=>{sync();plan=recommend({goal:f.elements.goal.value,level:f.elements.level.value,budget:Number(f.elements.budget.value),note:plan.note});draw();};
    f.querySelector('[data-ai-plan]').onclick=async()=>{
      if(!requireLogin())return;
      sync();const expected=plan.goal,old=plan;
      const controls=[...f.querySelectorAll('input,select,textarea,button')],disabled=controls.map(n=>n.disabled);controls.forEach(n=>n.disabled=true);
      const status=f.querySelector('[data-ai-state]');status.textContent='正在查阅知乎与全网资料，整理学习顺序…';
      try{
        const data=await callAPI('/api/learning-plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({goal:plan.goal,level:plan.level,budget:plan.budget,note:plan.note})});
        if(revision!==plannerRevision||!dialog.open)return;
        if(data.plan?.goal!==expected||!Array.isArray(data.plan?.stepIds)||data.plan.stepIds.some(id=>!TRACKS[expected].some(s=>s.id===id)))throw Error('返回路线与目标不匹配，已保留原有步骤。');
        plan=data.guidance?.mode==='advisory'?{...old,guidance:data.guidance}:{...data.plan,completed:old.completed.filter(id=>data.plan.stepIds.includes(id)),guidance:data.guidance};draw();
        dialog.querySelector('[data-ai-state]').textContent=data.notice||'路线建议已生成，请预览步骤后保存。';
      }catch(error){if(revision===plannerRevision&&dialog.open)status.textContent=error.message+' 当前路线仍可手动调整和保存。'}
      finally{if(f.isConnected)controls.forEach((n,i)=>n.disabled=disabled[i]);}
    };
    f.querySelectorAll('[name=goal],[name=level],[name=budget]').forEach(n=>n.onchange=rebuild);
    f.querySelector('[data-rebuild]').onclick=rebuild;
    f.querySelector('[data-infer]').onclick=()=>{sync();const id=inferGoal(plan.note);if(id){plan=recommend({...plan,goal:id});draw();dialog.querySelector('.route-infer-status').textContent='已识别为「'+GOALS[id].name+'」，你仍可手动选择其他方向。';}else f.querySelector('.route-infer-status').textContent='暂未识别到这四类方向，请先手动选择最接近的目标，补充描述会交给刘看山。';};
    f.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{sync();delete plan.guidance;const i=Number(b.dataset.move),j=i+Number(b.dataset.delta);[plan.stepIds[i],plan.stepIds[j]]=[plan.stepIds[j],plan.stepIds[i]];plan.activeStep=0;draw();});
    f.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{sync();delete plan.guidance;plan.stepIds.splice(Number(b.dataset.remove),1);plan.activeStep=0;draw();});
    f.querySelector('[data-add]').onchange=e=>{if(e.target.value){sync();delete plan.guidance;plan.stepIds.push(e.target.value);draw();}};
    f.onsubmit=e=>{e.preventDefault();sync();try{plan=savePlan(localStorage,plan);dialog.close();window.dispatchEvent(new CustomEvent('zhiwei:plan-updated',{detail:{plan}}));onSaved?.(plan);}catch{const error=f.querySelector('[role=alert]');error.hidden=false;error.textContent='浏览器无法保存，请检查本地存储权限。';}};
    dialog.querySelector('.dialog-close').onclick=()=>dialog.close();
  }
  draw();dialog.addEventListener('close',()=>{plannerRevision++;if(opener?.isConnected)opener.focus()},{once:true});dialog.showModal();
}
