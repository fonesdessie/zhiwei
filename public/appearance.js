import {appearanceKey,defaults,foreground,loadAppearance,normalize,palettes} from './appearance-state.js';
import {createDrawer} from './drawer.js';
const system=matchMedia('(prefers-color-scheme: dark)');
let settings=loadAppearance(localStorage);
const sheet=createDrawer('appearance','外观设置');
sheet.body.innerHTML='<fieldset><legend>显示模式</legend><div class="segments"></div></fieldset><fieldset><legend>主题配色</legend><div class="swatches"></div></fieldset><label class="custom-color">自定义颜色 <span></span><input type="color" aria-label="自定义颜色"></label><button class="sheet-action" id="resetAppearance">重置为默认</button>';
const field=sheet.body.querySelector('input');
function save(patch){
  settings=normalize({...settings,...patch});
  try{
    localStorage.setItem(appearanceKey,JSON.stringify(settings));
    localStorage.setItem('zhiwei-palette',settings.themeId==='sea'?'sea':'aurora');
  } catch {}
  apply();
}
for(const [mode,name] of [['light','浅色'],['dark','深色'],['system','跟随系统']]){
  const button=document.createElement('button');button.dataset.schemeChoice=mode;button.textContent=name;
  button.onclick=()=>save({mode});sheet.body.querySelector('.segments').append(button);
}
for(const [id,name,color] of palettes){
  const button=document.createElement('button');button.dataset.themeChoice=id;
  button.setAttribute('aria-label',name);button.innerHTML='<i aria-hidden="true"></i><span></span>';
  button.lastChild.textContent=name;button.style.setProperty('--sample',color);
  button.onclick=()=>save({themeId:id});sheet.body.querySelector('.swatches').append(button);
}
function apply(){
  const root=document.documentElement;
  const color=palettes.find(([id])=>id===settings.themeId)?.[2]||settings.customColor;
  const ink=foreground(color);
  root.dataset.scheme=settings.mode==='system'?(system.matches?'dark':'light'):settings.mode;
  root.dataset.palette=settings.themeId;
  root.style.setProperty('--theme-primary',color);
  root.style.setProperty('--theme-on-primary',ink);
  document.querySelector('meta[name="theme-color"]').content=color;
  document.querySelector('link[rel="icon"]').href='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="'+color+'"/><path d="m20 6 12 7v14l-12 7-12-7V13zM8 13l12 7 12-7M20 20v14" fill="none" stroke="'+ink+'" stroke-width="2.4"/></svg>');
  sheet.body.querySelectorAll('[data-scheme-choice]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.schemeChoice===settings.mode));
  sheet.body.querySelectorAll('[data-theme-choice]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.themeChoice===settings.themeId));
  field.value=settings.customColor;
  sheet.body.querySelector('.custom-color span').textContent=(settings.themeId==='custom'?'✓ ':'')+settings.customColor.toUpperCase();
  window.dispatchEvent(new CustomEvent('zhiwei:appearance',{detail:{color}}));
}
field.oninput=()=>save({themeId:'custom',customColor:field.value});
sheet.body.querySelector('#resetAppearance').onclick=()=>save(defaults);
document.querySelectorAll('[data-appearance]').forEach(b=>b.onclick=()=>sheet.open(b));
system.addEventListener('change',apply);
window.addEventListener('storage',e=>{if(!e.key||e.key===appearanceKey||e.key==='zhiwei-palette'){settings=loadAppearance(localStorage);apply();}});
apply();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)apply()});
