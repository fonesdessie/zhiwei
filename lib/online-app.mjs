import manifest from '../public/model-map.json' with {type:'json'};
import {createKnowledgeService} from './knowledge-service.mjs';
import {createZhihuAuth,createD1AuthStore} from './zhihu-auth.mjs';
let currentEnv,auth,knowledge;
const reply=(message,status)=>Response.json({error:{message}},{status,headers:{'Cache-Control':'no-store'}});
async function allowance(db,account,kind,maximum){
  const day=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const row=await db.prepare('INSERT INTO api_usage (account, day, kind, count) VALUES (?, ?, ?, 1) ON CONFLICT(account, day, kind) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count').bind(account,day,kind,maximum).first();
  return !!row;
}
export async function onlineApp(request,env){
  const path=new URL(request.url).pathname;
  if(!path.startsWith('/api/')&&!path.startsWith('/auth/zhihu/'))return null;
  if(!env.DB)return reply('登录服务正在准备，请稍后刷新。',503);
  if(currentEnv!==env){currentEnv=env;auth=createZhihuAuth({env,store:createD1AuthStore(env.DB)});knowledge=createKnowledgeService({manifest,env})}
  const result=await auth.handle(request);if(result)return result;
  if(path==='/api/status'){const response=await knowledge.handle(request),data=await response.json();return Response.json({...data,hosted:true,loginRequired:true},{status:response.status,headers:{'Cache-Control':'no-store'}})}
  if(!['/api/discussions','/api/resources','/api/hot','/api/quota','/api/chat','/api/learning-plan'].includes(path))return reply('接口不存在。',404);
  const session=await auth.getSession(request);
  if(!session)return reply('请先使用知乎账号登录，再使用资料检索和 AI 讲解。',401);
  if(!['GET','HEAD'].includes(request.method)&&request.headers.get('origin')!==new URL(request.url).origin)return reply('请求来源校验失败。',403);
  if(path==='/api/quota'&&session.user.id!==env.ZHIHU_ADMIN_UID)return reply('额度由产品维护者管理。',403);
  const kind=path==='/api/chat'?'chat':path==='/api/learning-plan'?'plan':'search';
  if(!await allowance(env.DB,session.user.id,kind,{chat:8,plan:2,search:40}[kind]))return reply('已达到今日试用次数，明天可以继续学习。',429);
  if(kind==='search'&&!await allowance(env.DB,'__product__',path==='/api/hot'?'hot':'search',path==='/api/hot'?60:600))return reply('今日资料检索试用次数已用完，明天可以继续学习。',429);
  if(kind!=='search'&&!await allowance(env.DB,'__product__','model',60))return reply('今天的学习服务较繁忙，请明天再试。',429);
  return knowledge.handle(request);
}
