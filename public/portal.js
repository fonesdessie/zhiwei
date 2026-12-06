import {drawRibbon} from './portal-art.js';
import {authInfo,loginURL,logout} from './auth-client.js';
const entry=document.querySelector('#entry'),hall=document.querySelector('#hall'),canvas=document.querySelector('#ribbon');
const form=entry.querySelector('form');
form.replaceChildren();
const make=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
form.append(make('h2',authInfo.user?'你好，'+authInfo.user.name:'让好奇心，有迹可循。'),make('p',authInfo.user?'知乎账号已连接。继续探索你的立体知识世界。':'使用知乎账号，和刘看山一起读懂结构背后的知识。','auth-description'));
const notice=make('p','','auth-notice');notice.role='alert';form.append(notice);
const errors={not_configured:'登录服务尚未配置，请稍后重试。',bad_redirect:'登录回调地址尚未匹配，请联系项目维护者。',session_missing:'未找到这次授权记录，请在同一浏览器重新登录。',expired:'授权已过期，请重新发起登录。',state_missing:'知乎回调缺少授权校验信息，暂未建立登录会话。请联系项目维护者确认平台的 state 支持。',state_mismatch:'授权校验未通过，请重新登录。',authorization_denied:'本次授权没有完成，你仍可先浏览模型。',provider_failed:'未能读取知乎登录信息，请稍后再试。'};
const url=new URL(location.href),error=url.searchParams.get('auth_error');
if(error){notice.textContent=errors[error]||'登录暂未完成，请重试。';url.searchParams.delete('auth_error');history.replaceState(null,'',url)}
if(authInfo.unavailable)notice.textContent='账号服务暂时未连接，你可以先浏览三维模型。';
if(authInfo.user){
  const profile=make('div',authInfo.user.name,'auth-profile');if(authInfo.user.avatar){const img=document.createElement('img');img.src=authInfo.user.avatar;img.alt='知乎头像';img.referrerPolicy='no-referrer';profile.prepend(img)}form.append(profile);
  const resume=make('a','继续探索','zhihu-signin');resume.href='#hall';form.append(resume);
  const out=make('button','退出知乎登录','auth-logout');out.type='button';out.onclick=async()=>{out.disabled=true;try{await logout()}catch(e){notice.textContent=e.message;out.disabled=false}};form.append(out);
}else{
  const login=make('a','','zhihu-signin');login.href=loginURL('/index.html#hall');login.append(make('b','知'),make('span','使用知乎账号登录'));form.append(login);
  const guest=make('button','先逛一逛 · 无需登录','guest');guest.type='button';guest.id='guest';guest.onclick=()=>{sessionStorage.setItem('zhiwei-browse','yes');location.hash='hall'};form.append(guest);
}
form.append(make('p','登录仅获取知乎昵称、头像和用户标识。AI 与检索使用项目试用额度；学习路线、收藏和贡献草稿按账号保存在当前设备。','auth-note'));
function show(){hall.hidden=location.hash==='#identity'||(!authInfo.user&&location.hash!=='#hall'&&!sessionStorage.getItem('zhiwei-browse'));entry.hidden=!hall.hidden;if(!entry.hidden)drawRibbon(canvas)}
new ResizeObserver(()=>{if(!entry.hidden)drawRibbon(canvas)}).observe(canvas);
window.addEventListener('hashchange',show);window.addEventListener('zhiwei:appearance',()=>{if(!entry.hidden)drawRibbon(canvas)});show();
