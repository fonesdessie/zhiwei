import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classifyAutomotiveTopic} from '../public/topic-relevance.js';
import {createKnowledgeService} from '../lib/zhihu-service.mjs';
const manifest=JSON.parse(fs.readFileSync(new URL('../public/model-map.json',import.meta.url)));
const classify=(title,summary='')=>classifyAutomotiveTopic(title,summary,manifest);
test('the reported Beijing snow topic does not become a car topic through incidental summary words',()=>{
 const title='北京城区迎来今冬首场降雪，短时间内遍地银装，你那里雪大吗？拍到了哪些好看的雪景？';
 const result=classify(title,'北京降雪，低温下冰晶结构很美。部分汽车行驶缓慢，电动汽车也需要谨慎通行。');
 assert.equal(result.isAutomotive,false);assert.deepEqual(result.partIds,[]);
});
test('generic structures, algorithms, cooling, batteries and sensors do not establish automotive relevance',()=>{
 const examples=[
  ['蛋白质结构研究取得新进展','科学家使用控制算法分析晶体结构。'],
  ['新手机续航提升，散热和电池如何升级？','新能源汽车和动力电池也是热门话题。'],
  ['人形机器人驱动电机升级','研发参考汽车电机和电驱系统。'],
  ['AI 算法如何改变公司组织结构？','结构、控制、软件和算法都在变化。'],
  ['低温天气如何观察冰晶结构？','天气寒冷，冷却过程值得研究。'],
  ['自行车轮胎应该怎么选？','轮胎和传感器设计都有讲究。'],
  ['如何给焦虑情绪踩刹车？','学会控制情绪和调整思维结构。']
 ];
 for(const [title,summary] of examples){assert.equal(classify(title,summary).isAutomotive,false,title);assert.deepEqual(classify(title,summary).partIds,[],title)}
});
test('explicit vehicle topics retain useful, real component mappings and show their matching basis',()=>{
 for(const [title,id] of [
  ['新能源汽车的动力电池如何充电？','bms'],
  ['汽车控制算法如何实现扭矩控制？','vcu'],
  ['汽车车身结构与悬架设计有什么联系？','body-frame'],
  ['车载毫米波雷达如何测距？','front-radar'],
  ['雪天开车如何安全制动？','brake-actuator']
 ]){const r=classify(title);assert.equal(r.isAutomotive,true,title);assert.ok(r.partIds.includes(id),title);assert.ok(r.automotiveReason);for(const partId of r.partIds)assert.ok(manifest.parts.some(p=>p.id===partId))}
});
test('an industry discussion can be automotive without fabricating a body or suspension association',()=>{
 const r=classify('车企组织结构调整会带来什么影响？','公司将调整软件团队和管理结构。');
 assert.equal(r.isAutomotive,true);assert.deepEqual(r.partIds,[]);
 const lidar=classify('汽车激光雷达有哪些发展方向？');assert.equal(lidar.isAutomotive,true);assert.ok(!lidar.partIds.includes('front-radar'));
});
test('ambiguous technical headlines need corroborating automotive context in the same summary sentence',()=>{
 assert.equal(classify('固态电池技术有何突破？','研究涉及分子结构与散热。').isAutomotive,false);
 const r=classify('固态电池技术有何突破？','新方案面向电动汽车和动力电池，研究电池包安全。');assert.equal(r.isAutomotive,true);assert.ok(r.partIds.includes('bms'));
 for(let i=0;i<5;i++){assert.equal(classify('北京降雪，冰晶结构如何形成？').isAutomotive,false);assert.equal(classify('汽车动力电池热管理如何工作？').isAutomotive,true)}
});
test('hot API provides explicit relevance rather than treating any part match as car evidence',async()=>{
 const s=createKnowledgeService({manifest,env:{ZHIHU_ACCESS_SECRET:'test-only'},fetchImpl:async()=>Response.json({Code:0,Data:{Items:[
  {Title:'北京下雪了，拍到了什么雪景？',Summary:'低温下冰晶结构复杂。',Url:'https://www.zhihu.com/question/1'},
  {Title:'汽车动力电池的热管理如何工作？',Summary:'动力电池需要预热和冷却。',Url:'https://www.zhihu.com/question/2'},
  {Title:'车企组织结构如何调整？',Summary:'调整公司管理层。',Url:'https://www.zhihu.com/question/3'}
 ]}})});
 const data=await(await s.handle(new Request('http://localhost/api/hot'))).json();
 assert.equal(data.items[0].isAutomotive,false);assert.deepEqual(data.items[0].partIds,[]);assert.equal(data.items[1].isAutomotive,true);assert.equal(data.items[2].isAutomotive,true);assert.deepEqual(data.items[2].partIds,[]);
});
