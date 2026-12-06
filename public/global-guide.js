import {callAPI,citedText,evidenceHTML,ensureResearchStyles} from './research-ui.js';
ensureResearchStyles();
import {GOALS} from './learning-paths.js';
import {createDrawer} from './drawer.js';
import {LEARNING_PATH, KNOWLEDGE_SEEDS} from './knowledge-seeds.js';
import {resolveQuestion,isLocationQuestion} from './guide-match.js';

const sheet=createDrawer('globalGuide','问刘看山');
sheet.body.innerHTML='<p class="guide-intro">定位一个部件、定制学习路线，或结合知乎与全网资料解答你的问题。</p><form class="guide-form"><label for="guideQuestion">你的问题</label><input id="guideQuestion" maxlength="1500" type="text" required autocomplete="off" placeholder="例如：前逆变器在车上哪里？"><button type="submit">提问 ↗</button></form><div class="guide-examples" aria-label="试试这些问题"></div><div class="guide-answer" aria-live="polite"></div>';
const form=sheet.body.querySelector('form'),input=form.querySelector('input'),out=sheet.body.querySelector('.guide-answer');
let manifestPromise,revision=0;
function getManifest(){
  if(window.zhiweiEV?.ready)return Promise.resolve(window.zhiweiEV.manifest);
  if(!manifestPromise)manifestPromise=fetch('./model-map.json').then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{manifestPromise=null;throw e});
  return manifestPromise;
}
function make(tag,text){const node=document.createElement(tag);node.textContent=text;return node}
function link(label,url){const a=make('a',label);a.href=url;out.append(a)}
function locate(part,question){
  const ask=!!question && !isLocationQuestion(question);
  const ctl=window.zhiweiEV;
  if(ctl?.ready){
    sheet.dialog.close();
    if(ask)ctl.selectNode(part.id);else ctl.focusNode(part.id);
    if(ask)window.dispatchEvent(new CustomEvent('zhiwei:guide-question',{detail:{id:part.id,question}}));
    return;
  }
  const url=new URL('./explorer.html',location.href);
  url.searchParams.set('system',part.system_id);url.searchParams.set('part',part.id);
  if(ask){
    try{
      const token=crypto.randomUUID();sessionStorage.setItem('zhiwei-guide:'+token,JSON.stringify({id:part.id,question}));url.searchParams.set('ask',token);
    }catch{url.hash=new URLSearchParams({draft:question}).toString()}
  }
  location.assign(url);
}
function option(part,question){const b=make('button',part.title+' ↗');b.onclick=()=>locate(part,question);out.append(b)}
for(const text of ['前逆变器在哪里？','为什么冬天充电慢？','我想学汽车控制算法','我想学结构设计','我想学雷达探测']){
  const b=make('button',text);b.onclick=()=>{input.value=text;form.requestSubmit()};sheet.body.querySelector('.guide-examples').append(b);
}
document.querySelectorAll('[data-global-guide]').forEach(b=>b.onclick=()=>{sheet.open(b);input.focus()});
sheet.dialog.addEventListener('close',()=>revision++);
form.onsubmit=async e=>{
  e.preventDefault();const q=input.value.trim();if(!q){input.focus();return}
  const run=++revision;out.textContent='正在查找相关结构…';
  let manifest;
  try{manifest=await getManifest()}catch{if(run===revision)out.textContent='部件目录暂时无法读取，请再试一次。';return}
  if(run!==revision||!sheet.dialog.open)return;
  const current=window.zhiweiEV?.getState().selected,result=resolveQuestion(q,manifest,current);
  out.replaceChildren();
  switch(result.kind){
    case 'learning-goal': {
      out.append(make('p','可以从「'+GOALS[result.goal].name+'」开始：'+GOALS[result.goal].intro));
      out.append(make('p','告诉我你的基础和本次学习时长，再挑选步骤。可以先看本机推荐，再请刘看山结合资料规划；进入模型后继续讲解。'));
      const b=make('button','定制这条路线 ↗');b.onclick=()=>{sheet.dialog.close();if(window.zhiweiEV?.ready||document.body.classList.contains('course'))window.dispatchEvent(new CustomEvent('zhiwei:customize-route',{detail:{goal:result.goal}}));else location.href='./route.html?goal='+result.goal;};out.append(b);break;
    }
    case 'parts':
      if(result.parts.length===1){locate(result.parts[0],q);return}
      out.append(make('p','这个问题涉及多个部件。你想先看哪一个？'));
      result.parts.forEach(p=>option(p,q));break;
    case 'route':
      out.append(make('p','充电速度会受充电设备、电池电量和温度影响。你想从哪个环节看起？'));
      LEARNING_PATH.steps.forEach((step,i)=>link(step.label+' ↗','./explorer.html?step='+i));
      break;
    case 'card':
      out.append(make('p',result.card.summary));link('阅读相关知识卡 ↗','./explorer.html?card='+encodeURIComponent(result.card.id));
      manifest.parts.filter(p=>result.card.partIds.includes(p.id)).forEach(p=>option(p,q));break;
    case 'system':
      link('观察'+result.system.name+' ↗','./explorer.html?system='+encodeURIComponent(result.system.id));break;
    default:
      out.append(make('p','还没找到明确对应的结构。可以补充一个部件名称，或选择当前观察的部件继续提问。'));
      if(current){const p=manifest.parts.find(x=>x.id===current);if(p)option(p,q)}
      link('浏览全部部件 ↗','./explorer.html?mode=2');
  }
  const consult=make('button','✦ 请刘看山查资料并解答');consult.className='guide-research-button';out.append(consult);
  consult.onclick=async()=>{
    consult.disabled=true;const submit=form.querySelector('[type=submit]');submit.disabled=true;
    const status=make('p','正在检索知乎与全网资料，结合问题整理回答…');out.append(status);
    try{
      const data=await callAPI('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scope:'global',...(current?{partId:current}:{}),messages:[{role:'user',content:q}],mode:'fast',sourceMode:'both'})});
      if(run!==revision||!sheet.dialog.open)return;
      status.remove();const answer=make('section');answer.className='guide-ai-answer';const heading=make('strong','刘看山 · 资料解读'),body=make('p');body.innerHTML=citedText(data.answer,data.sources);answer.append(heading,body);
      for(const item of data.locate||[]){const p=manifest.parts.find(p=>p.id===item.id);if(p){const b=make('button','在模型中定位'+p.title);b.onclick=()=>locate(p);answer.append(b)}}
      if(data.evidence?.length){const details=make('details'),summary=make('summary','查看检索资料 · '+data.evidence.length+' 份');details.append(summary);details.insertAdjacentHTML('beforeend',evidenceHTML(data.evidence));answer.append(details)}
      if(data.notice)answer.append(make('small',data.notice));out.append(answer);
    }catch(error){if(run===revision&&sheet.dialog.open)status.textContent=error.message}
    finally{consult.disabled=false;submit.disabled=false}
  };

};

