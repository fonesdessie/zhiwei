import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createKnowledgeService,sourceURL,relatedParts} from '../lib/zhihu-service.mjs';
import {boundedChatBody,citedText} from '../public/research-ui.js';
import {createPlan,normalizePlan} from '../public/learning-paths.js';
const manifest=JSON.parse(fs.readFileSync(new URL('../public/model-map.json',import.meta.url)));
const request=(path,body)=>new Request('http://local'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const query={partId:'front-radar',messages:[{role:'user',content:'毫米波雷达怎样测距？'}]};
const zItem={Title:'雷达讨论',ContentText:'<em>真实测试</em>摘要',AuthorName:'测试作者',Url:'https://www.zhihu.com/question/123/answer/456?utm_source=original',VoteUpCount:23,CommentCount:4,AuthorityLevel:'2'};
const gItem={Title:'外部技术文档',ContentText:'规格说明摘要',Url:'https://www.ti.com/radar?utm_source=original',EditTime:1796400000,AuthorityLevel:'3'};
function fixture(extra={}){
 const calls=[];const service=createKnowledgeService({manifest,env:{ZHIHU_ACCESS_SECRET:'fixture-secret'},fetchImpl:async(url,options)=>{
  const u=new URL(url);calls.push({url:u,options});
  if(extra.fetch)return extra.fetch(u,options);
  if(u.pathname.includes('zhihu_search'))return Response.json({Code:0,Data:{Items:[zItem]}});
  if(u.pathname.includes('global_search'))return Response.json({Code:0,Data:{Items:[gItem]}});
  return Response.json({choices:[{message:{content:'两类资料需要对照[1][2]。[[part:front-radar]] [[part:not-real]] [99]',reasoning_content:'不得返回的推理'}}]});
 }});return {service,calls};
}
test('all newly exposed capabilities fail explicitly without credentials and never invoke a provider',async()=>{
 const s=createKnowledgeService({manifest,fetchImpl:()=>{throw Error('must not call')}});
 for(const req of [request('/api/hot'),request('/api/resources?source=global&partId=bms'),request('/api/quota'),request('/api/learning-plan',{goal:'control',level:'beginner',budget:60,note:''})])assert.equal((await s.handle(req)).status,503);
 assert.equal((await (await s.handle(request('/api/status'))).json()).capabilities.globalSearch,true);
});
test('global search preserves provenance and metadata; concurrent reads share one cached call',async()=>{
 const {service,calls}=fixture();const path='/api/resources?partId=front-radar&source=global&q='+encodeURIComponent('毫米波雷达 测距');
 const [a,b]=await Promise.all([service.handle(request(path)),service.handle(request(path))]);const data=await a.json();assert.equal(b.status,200);assert.equal(calls.length,1);assert.equal(data.items[0].url,gItem.Url);assert.equal(data.items[0].origin,'global-search');assert.equal(data.items[0].authority,'3');assert.equal(calls[0].url.searchParams.get('Query'),'毫米波雷达 测距');
 assert.equal(calls[0].options.headers.Authorization,'Bearer fixture-secret');assert.ok(!JSON.stringify(data).includes('fixture-secret'));
});
test('hot list preserves order, marks only lexical model matches and caches without inventing metrics',async()=>{
 const {service,calls}=fixture({fetch:async()=>Response.json({Code:0,Data:{Items:[{Title:'新能源汽车固态电池发展',Url:'https://www.zhihu.com/question/1',Summary:'讨论电池'},{Title:'今天的文学书单',Url:'https://www.zhihu.com/question/2',Summary:''},{Title:'非法链接',Url:'javascript:alert(1)'}]}})});
 const data=await(await service.handle(request('/api/hot'))).json();assert.equal(data.items.length,2);assert.ok(data.items[0].partIds.includes('bms'));assert.deepEqual(data.items[1].partIds,[]);assert.equal(data.items[0].rank,1);assert.equal(data.items[0].votes,undefined);await service.handle(request('/api/hot'));assert.equal(calls.length,1);
 assert.ok(relatedParts('毫米波雷达',manifest).includes('front-radar'));
});
test('deep answers retrieve both source types using the actual question and restrict citations and model actions',async()=>{
 const {service,calls}=fixture();const response=await service.handle(request('/api/chat',{...query,mode:'deep',sourceMode:'both'}));const data=await response.json();assert.equal(response.status,200);assert.equal(calls.length,3);
 const completion=JSON.parse(calls[2].options.body);assert.equal(completion.model,'zhida-thinking-1p5');assert.deepEqual(Object.keys(completion).sort(),['messages','model','stream']);assert.ok(completion.messages[1].content.includes(gItem.Url));
 for(const call of calls.slice(0,2))assert.match(call.url.searchParams.get('Query'),/怎样测距/);
 assert.equal(data.evidence.length,2);assert.equal(data.sources.length,2);assert.equal(data.locate[0].id,'front-radar');assert.ok(!data.answer.includes('not-real'));assert.ok(!data.answer.includes('[99]'));assert.ok(!JSON.stringify(data).includes('不得返回的推理'));
});
test('partial search failure is disclosed; explicit part-only answers skip all search calls',async()=>{
 const {service}=fixture({fetch:async u=>u.pathname.includes('global_search')?Response.json({Code:30001}):u.pathname.includes('zhihu_search')?Response.json({Code:0,Data:{Items:[zItem]}}):Response.json({choices:[{message:{content:'根据知乎资料解释[1]。'}}]})});
 const data=await(await service.handle(request('/api/chat',{...query,sourceMode:'both'}))).json();assert.match(data.notice,/全网检索未成功/);assert.equal(data.evidence.length,1);
 const f=fixture();await f.service.handle(request('/api/chat',{...query,sourceMode:'none'}));assert.equal(f.calls.length,1);assert.ok(f.calls[0].url.pathname.includes('completions'));
});
test('global guide can answer before a part is selected, but invalid modes and URLs never run',async()=>{
 const {service,calls}=fixture();const response=await service.handle(request('/api/chat',{scope:'global',messages:query.messages,sourceMode:'both'}));assert.equal(response.status,200);assert.ok((await response.json()).locate.some(p=>p.id==='front-radar'));
 const count=calls.length;for(const change of [{mode:'unsupported'},{sourceMode:'untrusted'}])assert.equal((await service.handle(request('/api/chat',{...query,...change}))).status,400);assert.equal(calls.length,count);
 for(const u of ['javascript:alert(1)','https://user:pw@example.com','http://example.com','https://localhost/a'])assert.equal(sourceURL(u),null);
});
test('AI route suggestions are constrained to real steps and time budgets; model failure is not retried',async()=>{
 let modelCalls=0;const {service}=fixture({fetch:async(u,options)=>{
  if(!u.pathname.includes('completions'))return Response.json({Code:0,Data:{Items:[]}});
  modelCalls++;const data=JSON.parse(options.body);assert.ok(data.messages[1].content.includes('control-input'));
  return Response.json({choices:[{message:{content:JSON.stringify({stepIds:['control-input','control-feedback'],rationale:'先识别输入，再观察反馈。',tips:['画一张简化闭环图。']})}}]});
 }});
 const response=await service.handle(request('/api/learning-plan',{goal:'control',level:'beginner',budget:30,note:'希望理解闭环'}));const data=await response.json();assert.equal(response.status,200);assert.deepEqual(data.plan.stepIds,['control-input','control-feedback']);assert.equal(modelCalls,1);assert.match(data.notice,/未检索到/);
 for(const ids of [['made-up-step'],['control-input','control-input'],['control-input','control-actuation','control-feedback','control-validation']]){
  const bad=fixture({fetch:async u=>!u.pathname.includes('completions')?Response.json({Code:0,Data:{Items:[]}}):Response.json({choices:[{message:{content:JSON.stringify({stepIds:ids,rationale:'测试无效路线'})}}]})});
  assert.equal((await bad.service.handle(request('/api/learning-plan',{goal:'control',level:'beginner',budget:30,note:''}))).status,502);
 }
});
test('quota is fetched only on explicit request and reports real values with a short cache',async()=>{
 const {service,calls}=fixture({fetch:async()=>Response.json({Code:0,Data:[{APIID:'global_search',APIName:'全网搜索',TotalQuota:80,TotalUsed:7,RemainingQuota:73}]})});
 await service.handle(request('/api/status'));assert.equal(calls.length,0);const data=await(await service.handle(request('/api/quota'))).json();assert.equal(data.items[0].remaining,73);await service.handle(request('/api/quota'));assert.equal(calls.length,1);
});
test('natural-language planner responses remain honest advice; prose-wrapped JSON can still be validated',async()=>{
 const run=async content=>{
  const {service}=fixture({fetch:async u=>!u.pathname.includes('completions')?Response.json({Code:0,Data:{Items:[]}}):Response.json({choices:[{message:{content}}]})});
  return (await service.handle(request('/api/learning-plan',{goal:'control',level:'beginner',budget:30,note:''}))).json();
 };
 const advice=await run('建议从控制系统的输入、执行器与反馈分别入手，再对照现有模型画出信号路径，逐步建立闭环概念。');assert.equal(advice.guidance.mode,'advisory');assert.match(advice.notice,/步骤保留本机推荐/);
 const mapped=await run('先完成「识别输入与控制目标」，再完成「给控制框图补上反馈」。请先画出踏板输入，再将轮速测量连接回控制器。');assert.equal(mapped.guidance.mode,'mapped');assert.deepEqual(mapped.plan.stepIds,['control-input','control-feedback']);
 const wrapped=await run('建议如下：\n```json\n'+JSON.stringify({stepIds:['control-input'],rationale:'先认识输入。'})+'\n```');assert.equal(wrapped.guidance.mode,'structured');
});
test('bounded UTF-8 chat payloads, escaped citations and persisted AI guidance remain safe',()=>{
 const last={role:'user',content:'最后的问题'};
 const body=boundedChatBody({messages:[...Array.from({length:8},()=>({role:'user',content:'长'.repeat(3900)})),last],references:Array.from({length:5},()=>({url:'https://www.zhihu.com/a',summary:'摘'.repeat(1200)}))});
 assert.ok(new TextEncoder().encode(JSON.stringify(body)).length<=22000);assert.equal(body.messages.at(-1).content,last.content);
 const html=citedText('<script>alert(1)</script>[1]',[{number:1,title:'来源',url:'javascript:alert(1)'}]);assert.ok(!html.includes('<script>'));assert.ok(!html.includes('href='));
 const plan=normalizePlan({...createPlan({goal:'radar'}),guidance:{summary:'建议',tips:['练习'],sources:[{title:'原始资料',url:gItem.Url,origin:'global-search'}]}});assert.equal(plan.guidance.sources[0].url,gItem.Url);
});
