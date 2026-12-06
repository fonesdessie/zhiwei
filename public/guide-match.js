import {inferGoal} from './learning-paths.js';
import { KNOWLEDGE_SEEDS } from './knowledge-seeds.js';

const aliases = {
  'front-inverter':['前逆变器','前电机控制器','逆变器','inverter'], 'rear-inverter':['后逆变器','后电机控制器','逆变器','inverter'],
  'front-motor':['前电机','驱动电机','电动机','电机'], 'rear-motor':['后电机','驱动电机','电动机','电机'],
  'front-reducer':['前减速器','减速器'], 'rear-reducer':['后减速器','减速器'],
  'battery-tray':['电池包','动力电池包','动力电池'], 'bms':['电池管理系统','电池管理','bms'],
  'battery-temp-sensor':['电池温度传感器','电池温度探头'], 'battery-coldplate':['电池冷板','液冷板'],
  'dc-charge-port':['快充口','直流充电口'], 'ac-charge-port':['慢充口','交流充电口'],
  'obc':['车载充电机','obc'], 'dc-dc':['dcdc','dc/dc'], 'vcu':['整车控制器']
};
const topics=[
  [/能量回收|再生制动|动能回收/,'regen-flow'],[/热管理|液冷|散热路径/,'thermal-loop'],
  [/动力传递|能量路径|电能.*车轮|车轮.*驱动/,'ev-energy-flow'],[/交流.*直流|直流.*交流/,'ac-dc-charge'],
  [/低压供电|低压系统/,'low-voltage'],[/充电功率|快充功率/,'charge-rate']
];
const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s·_/-]+/g,'');
export function resolveQuestion(question, manifest, currentId){
  const q=normalize(question);
  if(!q)return {kind:'none'};
  const goal=inferGoal(q);
  if(goal&&/想学|学习|入门|路线|课程|怎么学|带我学|定制|规划/.test(q))return {kind:'learning-goal',goal};
  if(/(?:充电|快充|补能).*(?:慢|变低|下降)|(?:冬天|低温|天气冷).*(?:充电|快充)|充不快/.test(q))return {kind:'route'};
  const hits=[];
  for(const part of manifest.parts){
    const terms=[part.title,part.id,part.english_name,...part.title.split(/[（(/]/),...(aliases[part.id]||[])];
    const matched=terms.map(normalize).filter(t=>t.length>=2 && q.includes(t));
    if(matched.length)hits.push({part,matched});
  }
  // A longer mention wins over its own abbreviation at the same text position.
  // Separate mentions ("前逆变器和电机") still yield separate choices.
  const allTerms=hits.flatMap(hit=>hit.matched);
  const parts=hits.filter(hit=>hit.matched.some(t=>{
    let pos=q.indexOf(t);
    while(pos>=0){
      const covered=allTerms.some(longer=>{
        if(longer.length<=t.length)return false;
        let start=q.indexOf(longer);
        while(start>=0){if(start<=pos && start+longer.length>=pos+t.length)return true;start=q.indexOf(longer,start+1)}
        return false;
      });
      if(!covered)return true;
      pos=q.indexOf(t,pos+1);
    }
    return false;
  })).map(x=>x.part);
  if(parts.length)return {kind:'parts',parts};
  const topic=topics.find(([pattern])=>pattern.test(q));
  const card=KNOWLEDGE_SEEDS.find(c=>c.id===topic?.[1]||normalize(c.title)===q);
  if(card)return {kind:'card',card};
  const sys=manifest.systems.find(s=>q.includes(normalize(s.name)));
  if(sys)return {kind:'system',system:sys};
  const current=manifest.parts.find(p=>p.id===currentId);
  if(current && /它|这个部件|该部件|这个零件/.test(q))return {kind:'parts',parts:[current]};
  return {kind:'none'};
}
export function isLocationQuestion(q){
  return /在哪|哪里|哪儿|什么位置|哪个位置|定位|找(?:到|一下)|带我看|where|locate/i.test(q);
}

