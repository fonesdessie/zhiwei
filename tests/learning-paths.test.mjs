import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GOALS,TRACKS,ROUTE_KEY,createPlan,defaultPlan,normalizePlan,loadPlan,savePlan,planSteps,routeURL,routeContext,contextPrompt,inferGoal} from '../public/learning-paths.js';
import {KNOWLEDGE_SEEDS} from '../public/knowledge-seeds.js';
import {queryKnowledge} from '../public/knowledge-query.js';
import {resolveQuestion} from '../public/guide-match.js';
const manifest=JSON.parse(fs.readFileSync(new URL('../public/model-map.json',import.meta.url))),ids=new Set(manifest.parts.map(p=>p.id));
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test('every learning track and resource points to existing, distinct semantic model parts',()=>{
  for(const goal of Object.keys(GOALS)){
    const steps=TRACKS[goal];assert.equal(new Set(steps.map(s=>s.id)).size,steps.length);
    for(const s of steps){assert.ok(KNOWLEDGE_SEEDS.some(c=>c.id===s.cardId),s.cardId);for(const id of s.partIds)assert.ok(ids.has(id),id);assert.ok(s.question&&s.task)}
  }
});
test('goal, background and duration change the plan; old charging URLs remain three lessons',()=>{
  assert.equal(defaultPlan().stepIds.length,3);
  for(const goal of ['control','structure','radar']){
    const short=createPlan({goal,budget:30}),long=createPlan({goal,budget:120}),advanced=createPlan({goal,level:'advanced'});
    assert.ok(long.stepIds.length>short.stepIds.length);assert.notEqual(advanced.stepIds[0],long.stepIds[0]);
    assert.equal(new Set(planSteps(long).map(s=>s.label)).size,long.stepIds.length);
  }
});
test('edited order, manual progress and notes survive reload; corrupt or unknown steps recover safely',()=>{
  const s=storage(),p=createPlan({goal:'radar',note:'重点关注测速',budget:120});
  p.stepIds.reverse();p.activeStep=2;p.completed=[p.stepIds[1],p.stepIds[1],'not-real'];savePlan(s,p);
  const loaded=loadPlan(s);assert.deepEqual(loaded.stepIds,p.stepIds);assert.deepEqual(loaded.completed,[p.stepIds[1]]);assert.equal(loaded.note,p.note);assert.match(routeURL(loaded),/route=radar&step=2/);
  s.setItem(ROUTE_KEY,'broken');assert.equal(loadPlan(s).goal,'charging');
  assert.equal(normalizePlan({goal:'alien'}),null);
  assert.ok(normalizePlan({...p,stepIds:['missing']}).stepIds.length>0);
  assert.equal(normalizePlan({...p,activeStep:100}).activeStep,p.stepIds.length-1);
});
test('knowledge type filters work globally and bookmarks are not lost behind a different selected part',()=>{
  const q=queryKnowledge(KNOWLEDGE_SEEDS,{current:'body-frame',category:'buying'});assert.ok(q.cards.some(c=>c.id==='charge-rate'));
  const bookmarked=queryKnowledge(KNOWLEDGE_SEEDS,{current:'front-radar',savedOnly:true,bookmarks:['charge-rate']});assert.deepEqual(bookmarked.cards.map(c=>c.id),['charge-rate']);
  assert.equal(queryKnowledge(KNOWLEDGE_SEEDS,{current:'body-frame',scope:'part',category:'buying'}).cards.length,0);
  const related=queryKnowledge(KNOWLEDGE_SEEDS,{current:'front-radar'});assert.equal(related.cards[0].partIds.includes('front-radar'),true);
  assert.equal(related.counts.all,KNOWLEDGE_SEEDS.length);
});
test('Liu Kanshan distinguishes learning goals from part location and receives structured context',()=>{
  for(const [question,goal] of [['我想学汽车控制算法','control'],['想学习结构设计','structure'],['带我学雷达探测','radar']]){assert.equal(inferGoal(question),goal);assert.deepEqual(resolveQuestion(question,manifest),{kind:'learning-goal',goal})}
  assert.equal(resolveQuestion('前向毫米波雷达在哪里',manifest).kind,'parts');
  const p=createPlan({goal:'control',level:'advanced',note:'关注速度跟踪'}),c=routeContext(p,1),prompt=contextPrompt(c);
  assert.match(prompt,/汽车控制算法/);assert.match(prompt,/进阶探索/);assert.match(prompt,/关注速度跟踪/);assert.ok(prompt.includes(c.label));assert.ok(prompt.includes(c.sources[0].url));
});
