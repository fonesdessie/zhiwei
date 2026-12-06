import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveQuestion,isLocationQuestion} from '../public/guide-match.js';
const manifest=JSON.parse(readFileSync(new URL('../public/model-map.json',import.meta.url)));
const resolve=(q,id)=>resolveQuestion(q,manifest,id);
test('global guide resolves all exact part IDs and keeps front/rear mentions distinct',()=>{
  for(const p of manifest.parts)assert.ok(resolve(p.id).parts?.some(hit=>hit.id===p.id),p.id);
  assert.deepEqual(resolve('前逆变器在哪？').parts.map(p=>p.id),['front-inverter']);
  assert.deepEqual(resolve('逆变器在哪？').parts.map(p=>p.id).sort(),['front-inverter','rear-inverter']);
  assert.ok(resolve('前逆变器与后电机如何配合？').parts.some(p=>p.id==='rear-motor'));
  assert.ok(isLocationQuestion('它在什么位置？'));
});
test('charge symptoms, topic cards, follow-ups and unknown questions use distinct routes',()=>{
  assert.equal(resolve('冬天充电变慢了').kind,'route');
  assert.equal(resolve('动能回收怎么工作？').card.id,'regen-flow');
  assert.equal(resolve('它是做什么的？','bms').parts[0].id,'bms');
  assert.equal(resolve('它是做什么的？').kind,'none');
  assert.equal(resolve('完全无关的话题').kind,'none');
});
