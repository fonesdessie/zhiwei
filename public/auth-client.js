export const authInfo=await fetch('/api/auth/session',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(5000)}).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(()=>({hosted:true,configured:false,user:null,unavailable:true}));
export function loginURL(returnTo){if(!returnTo){const url=new URL(location.href),part=window.zhiweiEV?.getState().selected;if(part&&url.pathname.endsWith('/explorer.html'))url.searchParams.set('part',part);returnTo=url.pathname+url.search+url.hash}return '/auth/zhihu/start?'+new URLSearchParams({returnTo})}
export function requireLogin(){if(authInfo.user)return true;location.assign(loginURL());return false}
const make=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
const stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href='/auth.css';document.head.append(stylesheet);
for(const utilities of document.querySelectorAll('.utilities')){
  const a=make('a',authInfo.user?authInfo.user.name:'知乎登录');a.className='account-entry';a.href='/index.html#identity';a.title=authInfo.user?'管理知乎登录':'使用知乎账号登录';
  if(authInfo.user?.avatar){const img=document.createElement('img');img.src=authInfo.user.avatar;img.alt='';img.referrerPolicy='no-referrer';a.prepend(img)}utilities.append(a);
}
export async function logout(){
  const r=await fetch('/api/auth/logout',{method:'POST',headers:{'X-CSRF-Token':authInfo.csrf||''},credentials:'same-origin'});
  if(!r.ok)throw Error('退出未完成，请刷新后重试。');
  localStorage.setItem('zhiwei-session-revision',crypto.randomUUID());location.assign('/index.html#identity');
}
const account=authInfo.user?.id||'guest';
if(!authInfo.unavailable&&localStorage.getItem('zhiwei-session-account')!==account)localStorage.setItem('zhiwei-session-account',account);
window.addEventListener('storage',e=>{if(['zhiwei-session-revision','zhiwei-session-account'].includes(e.key))location.reload()});
