import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCommunityStore } from '../public/knowledge-store.js';
import { KNOWLEDGE_SEEDS, LEARNING_PATH } from '../public/knowledge-seeds.js';
const manifest=JSON.parse(await readFile(new URL('../public/model-map.json',import.meta.url),'utf8'));
const partIds=manifest.parts.map(p=>p.id);
const input={title:'测试知识卡：BMS 的监测作用',summary:'这是一条足够完整的测试结论，用于验证投稿和审核。',type:'principle',author:'测试贡献者',expertise:'测试领域经验自述',applies:'通用纯电系统入门，不代表具体车型。',body:'这是一篇用于测试投稿流程的知识卡。它不会作为真实知识发布。我们使用这段超过五十字的正文来验证适用范围、来源链接和关联部件是否能够按预期被保存和审核。',partIds:['bms'],disciplines:['电路'],sources:[{title:'TI 文档',url:'https://www.ti.com/document-viewer/lit/html/SCDA037'}],disclosure:'无商业关联'};
function setup(){let value=null,fail=false;const storage={getItem:()=>value,setItem:(_key,v)=>{if(fail)throw Error('quota exceeded');value=v;}};return {storage,fail:()=>fail=true,store:createCommunityStore({storage,partIds,now:()=> '2026-12-03T05:00:00Z',uid:()=> 'test-contribution'})};}
test('examples and learning path only reference real model parts and have source provenance',()=>{
  assert.ok(KNOWLEDGE_SEEDS.length>=10);
  for(const c of KNOWLEDGE_SEEDS){assert.equal(c.seed,true);assert.ok(c.sources.length);for(const id of c.partIds)assert.ok(partIds.includes(id),id);}
  for(const step of LEARNING_PATH.steps){assert.ok(partIds.includes(step.partId));assert.ok(KNOWLEDGE_SEEDS.some(c=>c.id===step.cardId));}
});
test('pending cards are private to drafts, rejected cards can be revised without rewards',()=>{
  const {store}=setup(), card=store.submit(input);
  assert.equal(card.status,'pending');assert.equal(store.balance(),0);assert.equal(store.all().length,KNOWLEDGE_SEEDS.length);
  store.review(card.id,false,'请补充适用条件');assert.equal(store.balance(),0);
  const revised=store.submit({...input,summary:'修改后的结论，已经补充了更完整的适用条件。'},card.id);
  assert.equal(revised.version,2);assert.equal(revised.history.length,3);
  store.review(card.id,true,'已核对来源与适用范围');assert.equal(store.all().length,KNOWLEDGE_SEEDS.length+1);assert.equal(store.balance(),5);
});
test('approval and resource unlock are idempotent; balance cannot go negative',()=>{
  const {store}=setup();assert.throws(()=>store.unlock(),/需要 5 积分/);assert.equal(store.balance(),0);
  const c=store.submit(input);assert.throws(()=>store.review(c.id,true,'短'),/审核意见/);
  store.review(c.id,true,'测试审核条件已确认');assert.equal(store.balance(),5);
  assert.throws(()=>store.review(c.id,true,'重复审核不能奖励'),/已处理/);assert.equal(store.balance(),5);
  assert.equal(store.unlock(),true);assert.equal(store.balance(),0);assert.equal(store.unlock(),false);assert.equal(store.balance(),0);
  assert.equal(store.snapshot().ledger.length,2);
});
test('state survives reload; storage failure rolls back status and reward together',()=>{
  const fixture=setup(),c=fixture.store.submit(input);
  const loaded=createCommunityStore({storage:fixture.storage,partIds});assert.equal(loaded.snapshot().cards[0].id,c.id);
  fixture.fail();assert.throws(()=>loaded.review(c.id,true,'来源范围已经核对'),/quota/);
  assert.equal(loaded.balance(),0);assert.equal(loaded.snapshot().cards[0].status,'pending');
});
test('invalid content, unsafe links and duplicate submissions do not enter the ledger',()=>{
  const {store}=setup();
  for(const change of [{body:'太短'},{partIds:['not-a-part']},{sources:[{title:'无效',url:'javascript:alert(1)'}]},{disclosure:''}])assert.throws(()=>store.submit({...input,...change}));
  store.submit(input);assert.throws(()=>store.submit(input),/同名投稿/);assert.equal(store.balance(),0);
});
