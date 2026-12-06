import {authInfo} from './auth-client.js';
import {accountStorage as localStorage} from './account-storage.js';
import {ROUTE_KEY,GOALS,loadPlan,savePlan,routeURL,planSteps} from './learning-paths.js';
import {createDrawer} from './drawer.js';
import {COMMUNITY_KEY,createCommunityStore} from './knowledge-store.js';
import {LEARNING_PATH} from './knowledge-seeds.js';
import {recordPrefix,readRecord,recordPart,recordStep,clearFootprints} from './learning-record.js';
const sheet=createDrawer('profile','我的学习');
const partMap=new Map();
const manifest=fetch('./model-map.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{for(const p of data.parts)partMap.set(p.id,p)});
const identityKey='zhiwei-identity';
function names(){
  const name=authInfo.user?.name||'游客';
  document.querySelectorAll('[data-profile]').forEach(b=>{b.querySelector('.visitor-label').textContent=name;b.setAttribute('aria-label',name+' · 打开我的学习记录')});
}
function element(tag,txt,cls){
  const node=document.createElement(tag);
  if(txt!==undefined)node.textContent=txt;
  if(cls)node.className=cls;
  return node;
}
function link(label,query,cls){
  const a=element('a',label,cls);a.href='./explorer.html'+(query?'?'+query:'');return a;
}
function action(label,fn){
  const b=element('button',label,'sheet-action');b.onclick=fn;return b;
}
function section(title,empty,links){
  const out=element('section');out.append(element('h3',title));
  const list=element('div',undefined,'profile-list');
  if(!links.length)list.append(element('p',empty,'profile-note'));else list.append(...links);
  out.append(list);return out;
}
function render(){
  const plan=loadPlan(localStorage),panel=sheet.body, record=readRecord(localStorage,partMap,LEARNING_PATH.steps);
  const community=createCommunityStore({storage:localStorage,partIds:partMap.keys()});
  const snapshot=community.snapshot(),saved=community.all().filter(c=>snapshot.bookmarks.includes(c.id));
  const stats=element('div',undefined,'stats');
  for(const [v,n] of [[record.visited.length+'/'+partMap.size,'已探索部件'],[plan.completed.length+'/'+plan.stepIds.length,'路线已完成步骤'],[saved.length,'已收藏']]){
    const cell=element('div');cell.append(element('strong',v),element('small',n));stats.append(cell);
  }
  panel.replaceChildren(element('p','学习记录保存在当前设备，按知乎账号分别管理；游客记录独立保存。','profile-note'),stats);
  if(localStorage.getItem(ROUTE_KEY)){const resume=element('a','继续我的路线 · '+GOALS[plan.goal].name+' / '+planSteps(plan)[plan.activeStep].label,'portal-primary profile-link');resume.href=routeURL(plan);panel.append(resume);}
  if(record.sample)panel.append(element('p','正在预览示例学习记录','profile-note'));
  panel.append(record.resume?link('继续学习 · '+record.resume.label,record.resume.query,'portal-primary profile-link'):link('去探索','', 'portal-primary profile-link'));
  if(!record.resume||record.demo)panel.append(action(record.demo?'移除示例记录':'载入示例记录',()=>{
    if(record.demo)localStorage.removeItem(recordPrefix+'sample');else localStorage.setItem(recordPrefix+'sample','yes');
    render();
  }));
  panel.append(section('已看过','探索部件后，可以从这里再次定位。',record.visited.map(v=>link(partMap.get(v.id).title,'part='+encodeURIComponent(v.id)))));
  panel.append(section('待看 / 收藏','收藏的知识卡会出现在这里。',saved.map(c=>link(c.title,'card='+encodeURIComponent(c.id)))));
  const contribution=link('我的贡献 · '+snapshot.cards.length+' 篇','desk=mine','profile-link');panel.append(contribution);
  const foot=element('div',undefined,'profile-foot'),identity=element('a','管理知乎登录','profile-link');identity.href='./index.html#identity';identity.onclick=()=>sheet.dialog.close();
  const clear=action('清空浏览足迹',()=>{
    const confirm=action('确认清空部件和路线记录',()=>{clearFootprints(localStorage);try{savePlan(localStorage,{...plan,activeStep:0,completed:[]})}catch{}render()});
    foot.replaceChildren(element('p','收藏、投稿和积分会保留。','profile-note'),confirm,action('取消',render));confirm.focus();
  });
  foot.append(identity,clear);panel.append(foot);
}
function refresh(){names();if(sheet.dialog.open)render()}
document.querySelectorAll('[data-profile]').forEach(b=>b.onclick=async()=>{
  sheet.open(b);sheet.body.textContent='正在读取学习记录…';
  try{await manifest;render()}catch{sheet.body.textContent='部件清单加载失败，请刷新后重试。'}
});
window.addEventListener('zhiwei:part-selected',e=>{if(e.detail.id)recordPart(localStorage,e.detail.id)});
window.addEventListener('zhiwei:route-step',e=>{if(!e.detail.goal||e.detail.goal==='charging')recordStep(localStorage,e.detail.index)});
window.addEventListener('zhiwei:plan-progress',refresh);
window.addEventListener('zhiwei:plan-updated',refresh);
window.addEventListener('zhiwei:identity',names);
window.addEventListener('storage',e=>{if(!e.key||e.key===COMMUNITY_KEY||e.key===ROUTE_KEY||e.key.startsWith(recordPrefix)||e.key===identityKey)refresh()});
window.addEventListener('pageshow',refresh);names();
