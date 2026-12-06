import {authInfo} from './auth-client.js';
// Learning data remains on this device, isolated by verified account identity.
const prefix='zhiwei-account:'+encodeURIComponent(authInfo.user?.id||'guest')+':';
const keys=()=>Object.keys(localStorage).filter(k=>k.startsWith(prefix));
export const accountStorage={get length(){return keys().length},key(i){return keys()[i]?.slice(prefix.length)||null},getItem(k){return localStorage.getItem(prefix+k)},setItem(k,v){localStorage.setItem(prefix+k,String(v))},removeItem(k){localStorage.removeItem(prefix+k)}};
window.addEventListener('storage',e=>{if(e.key?.startsWith(prefix))window.dispatchEvent(new StorageEvent('storage',{key:e.key.slice(prefix.length),oldValue:e.oldValue,newValue:e.newValue,url:e.url}))});
