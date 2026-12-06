const SESSION_COOKIE='__Host-zhiwei_session';
const FLOW_COOKIE='__Host-zhiwei_login';
const ttl=600;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const cookies=request=>Object.fromEntries((request.headers.get('cookie')||'').split(';').map(s=>s.trim().split(/=(.*)/s)).filter(x=>x[0]));
const sameOrigin=request=>request.headers.get('origin')===new URL(request.url).origin;
const safeReturn=value=>typeof value==='string'&&/^\/(?!\/)/.test(value)&&!/[\\\r\n]/.test(value)?value:'/index.html#hall';
const safeAvatar=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
// Preserve large integer IDs before JSON.parse can round them.
export function parseLosslessJSON(text){
  let out='',i=0;
  while(i<text.length){
    if(text[i]==='"'){let j=i+1;while(j<text.length){if(text[j]==='\\'){j+=2;continue}if(text[j++]==='"')break}out+=text.slice(i,j);i=j;continue}
    if(text[i]==='-'||/[0-9]/.test(text[i])){
      const token=text.slice(i).match(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/)?.[0];
      if(token){out+=/^-?\d+$/.test(token)&&(BigInt(token)>BigInt(Number.MAX_SAFE_INTEGER)||BigInt(token)<BigInt(Number.MIN_SAFE_INTEGER))?JSON.stringify(token):token;i+=token.length;continue}
    }
    out+=text[i++];
  }
  return JSON.parse(out);
}
export function createMemoryAuthStore(){
  const records=new Map();return {async get(id){return records.get(id)||null},async put(record){records.set(record.id,record)},async take(id){const r=records.get(id)||null;records.delete(id);return r},async remove(id){records.delete(id)}};
}
export function createD1AuthStore(db){return {
  async get(id){const r=await db.prepare('SELECT id, kind, payload, expires FROM auth_records WHERE id = ?').bind(id).first();return r?{...r,data:JSON.parse(r.payload)}:null},
  async put(r){await db.prepare('DELETE FROM auth_records WHERE id IN (SELECT id FROM auth_records WHERE expires <= ? LIMIT 100)').bind(Date.now()).run();await db.prepare('INSERT OR REPLACE INTO auth_records (id, kind, payload, expires) VALUES (?, ?, ?, ?)').bind(r.id,r.kind,JSON.stringify(r.data),r.expires).run()},
  async take(id){const r=await db.prepare('DELETE FROM auth_records WHERE id = ? RETURNING id, kind, payload, expires').bind(id).first();return r?{...r,data:JSON.parse(r.payload)}:null},
  async remove(id){await db.prepare('DELETE FROM auth_records WHERE id = ?').bind(id).run()}
}}
export function createZhihuAuth({env,store,fetchImpl=fetch,now=Date.now,hosted=true}){
  const appId=env.ZHIHU_OAUTH_APP_ID,appKey=env.ZHIHU_OAUTH_APP_KEY,redirect=env.ZHIHU_OAUTH_REDIRECT_URI;
  const configured=!!(appId&&appKey&&redirect&&store);
  const cookie=(name,value,age)=>`${name}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${age}`;
  function jump(to,values=[]){const headers=new Headers({'Location':to,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});values.forEach(v=>headers.append('Set-Cookie',v));return new Response(null,{status:303,headers})}
  function fail(code){return jump('/index.html?auth_error='+code+'#identity',[cookie(FLOW_COOKIE,'',0)])}
  async function getSession(request){
    const sid=cookies(request)[SESSION_COOKIE];if(!/^[a-f0-9]{64}$/.test(sid||''))return null;
    const r=await store?.get('session:'+sid);if(!r||r.kind!=='session'||r.expires<=now()){if(r)await store.remove(r.id);return null}return r.data;
  }
  async function readProvider(response){
    if(!response.ok)throw Error('provider');const data=parseLosslessJSON(await response.text());return data?.data&&typeof data.data==='object'?data.data:data;
  }
  async function handle(request){
    const url=new URL(request.url),path=url.pathname;
    if(['/api/auth/session','/auth/zhihu/start','/auth/zhihu/callback'].includes(path)&&request.method!=='GET')return json({error:{message:'请使用 GET 访问。'}},405);
    if(path==='/api/auth/session'){
      const session=await getSession(request);return json({hosted,configured,user:session?.user||null,csrf:session?.csrf||null,expiresAt:session?.expiresAt||null,redirectUri:redirect||null});
    }
    if(path==='/auth/zhihu/start'){
      if(!configured)return fail('not_configured');
      let callback;try{callback=new URL(redirect)}catch{return fail('bad_redirect')}
      if(callback.protocol!=='https:'||callback.origin!==url.origin)return fail('bad_redirect');
      const flow=random(),state=random(),returnTo=safeReturn(url.searchParams.get('returnTo'));
      await store.put({id:'flow:'+flow,kind:'flow',expires:now()+ttl*1000,data:{state,returnTo}});
      const authorize=new URL('https://openapi.zhihu.com/authorize');authorize.searchParams.set('app_id',appId);authorize.searchParams.set('redirect_uri',redirect);authorize.searchParams.set('response_type','code');authorize.searchParams.set('state',state);
      return jump(authorize.href,[cookie(FLOW_COOKIE,flow,ttl)]);
    }
    if(path==='/auth/zhihu/callback'){
      if(!configured)return fail('not_configured');
      const flow=cookies(request)[FLOW_COOKIE];
      if(!/^[a-f0-9]{64}$/.test(flow||''))return fail('session_missing');
      const pending=await store.take('flow:'+flow);
      if(!pending||pending.expires<=now())return fail('expired');
      if(!url.searchParams.get('state'))return fail('state_missing');
      if(url.searchParams.get('state')!==pending.data.state)return fail('state_mismatch');
      const code=url.searchParams.get('authorization_code')||url.searchParams.get('code');
      if(!code||code.length>4096)return fail('authorization_denied');
      try{
        const tokens=await readProvider(await fetchImpl('https://openapi.zhihu.com/access_token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({app_id:appId,app_key:appKey,grant_type:'authorization_code',redirect_uri:redirect,code}),signal:AbortSignal.timeout(20000)}));
        if(typeof tokens.access_token!=='string'||!tokens.access_token)throw Error('token');
        const profile=await readProvider(await fetchImpl('https://openapi.zhihu.com/user',{headers:{Authorization:'Bearer '+tokens.access_token},signal:AbortSignal.timeout(15000)}));
        const uid=typeof profile.uid==='string'?profile.uid:Number.isSafeInteger(profile.uid)?String(profile.uid):'';
        const id=typeof profile.hash_id==='string'&&profile.hash_id?profile.hash_id:uid;
        if(!id||id.length>150)throw Error('identity');
        const age=Math.min(86400,Math.max(1,Math.floor(Number(tokens.expires_in)||3600)));
        const sid=random(),csrf=random(),expiresAt=now()+age*1000;
        const user={id,uid,name:String(profile.fullname||'知乎用户').slice(0,80),avatar:safeAvatar(profile.avatar_path)};
        // Login needs only basic identity. The provider token is not persisted or sent to the browser.
        await store.put({id:'session:'+sid,kind:'session',expires:expiresAt,data:{user,csrf,expiresAt}});
        return jump(pending.data.returnTo,[cookie(FLOW_COOKIE,'',0),cookie(SESSION_COOKIE,sid,age)]);
      }catch{return fail('provider_failed')}
    }
    if(path==='/api/auth/logout'){
      if(request.method!=='POST')return json({error:{message:'请使用 POST 退出。'}},405);
      const session=await getSession(request);
      if(!sameOrigin(request)||!session||request.headers.get('x-csrf-token')!==session.csrf)return json({error:{message:'会话校验失败，请刷新页面。'}},403);
      await store.remove('session:'+cookies(request)[SESSION_COOKIE]);
      return new Response(JSON.stringify({ok:true}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store','Set-Cookie':cookie(SESSION_COOKIE,'',0)}});
    }
    return null;
  }
  return {handle,getSession};
}
