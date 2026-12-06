import { LEARNING_PATH, KNOWLEDGE_SEEDS } from './knowledge-seeds.js';

export const ROUTE_KEY = 'zhiwei-learning-plan-v2';
export const LEVELS = { beginner: '零基础', familiar: '有相关基础', advanced: '进阶探索' };
export const GOALS = {
  charging: { name: '充电与用车', title: LEARNING_PATH.title, intro: '从一个用车现象出发，连接充电、电池监测与热管理。', output: '一份充电条件观察清单' },
  control: { name: '汽车控制算法', title: '从踏板到车轮，理解控制闭环', intro: '围绕输入、控制器、执行器和反馈，建立算法与实物的联系。', output: '一张控制框图与验证指标清单' },
  structure: { name: '结构设计', title: '沿着载荷路径，认识汽车结构设计', intro: '观察骨架、电池托盘与悬架，把空间结构转换为设计问题。', output: '一张载荷路径图与仿真前提清单' },
  radar: { name: '雷达探测', title: '从毫米波雷达到感知任务', intro: '从安装位置进入测距、测速与测角，再认识感知方案的边界。', output: '一份雷达感知需求与验证清单' }
};
const step = (id, label, partIds, cardId, question, task, minutes = 12) => ({ id, label, partIds, partId: partIds[0], cardId, question, task, minutes });
export const TRACKS = {
  charging: [
    ...LEARNING_PATH.steps.map((s,i)=>step('charge-'+i,s.label,[s.partId],s.cardId,['充电功率受哪些条件影响？','BMS 的不同测量分别提供什么信息？','怎样沿着部件理解热量转移？'][i],['记录补能需求、起止电量与充电条件。','画出电压、电流、温度的测量对象。','画一张液冷板、泵和换热器的关系图。'][i],10)),
    step('charge-energy','把充电放回整车能量链',['battery-module-01','front-inverter','front-motor'],'ev-energy-flow','充电和驱动怎样连接成完整能量链？','用自己的话串起储能、转换与驱动。'),
    step('charge-record','完成条件记录与复盘',['bms','coolant-heater'],'cold-charge','如何区分观察到的现象和需要进一步验证的判断？','整理一份可复用的现象记录。')
  ],
  control: [
    step('control-input','识别输入与控制目标',['accelerator-pedal','brake-pedal','vcu'],'control-loop','踏板输入、控制目标和执行命令有什么区别？','画出踏板到 VCU 的信号箭头，并写出要控制的量。',10),
    step('control-actuation','连接控制器与执行器',['vcu','front-inverter','front-motor'],'ev-energy-flow','VCU、逆变器和电机各自承担什么任务？','画出控制信号路径与能量路径，使用两种线型区分。'),
    step('control-feedback','给控制框图补上反馈',['wheel-speed-front-left','steering-angle-sensor','vcu'],'control-loop','以车速控制为例，目标、反馈与误差应放在什么位置？','选一个可测量量，画出简化闭环。'),
    step('control-validation','设计算法的验证指标',['vcu','front-inverter'],'control-validation','如何用超调、响应时间与约束讨论控制方案，而不是直接照抄参数？','列出输入场景、评价指标和约束；不填写实车控制参数。',15),
    step('control-extension','扩展到多系统协同',['brake-actuator','bms','front-motor'],'regen-flow','再生制动会带来哪些跨系统控制问题？','提出三个需要查资料或在离线仿真中验证的问题。',18)
  ],
  structure: [
    step('structure-layout','认识骨架与承载部件',['body-frame','body-floor','battery-tray'],'structure-load','覆盖件和承载部件的观察重点有什么不同？','标出骨架、地板与电池托盘的位置。',10),
    step('structure-load','追踪一条载荷路径',['control-arm-front-left','front-subframe','body-frame'],'structure-load','如何从车轮附近沿连接关系提出一条可能的载荷路径？','画一条示意载荷路径，注明它需要真实工程数据验证。'),
    step('structure-package','查看电池包与整车布置',['battery-tray','battery-coldplate','body-floor'],'thermal-loop','电池包的空间布置会牵涉哪些结构与热管理问题？','列出安装、空间、冷却与维护方面的设计需求。'),
    step('structure-validation','建立仿真前提清单',['front-subframe','control-arm-front-left'],'structure-validation','开始有限元分析前，为什么要先定义材料、载荷、约束和接触？','写出一份仿真输入清单，区分已知数据与假设。',15),
    step('structure-extension','比较方案与验证边界',['body-frame','battery-tray'],'structure-validation','如何讨论质量、刚度和制造约束，而不从展示模型直接推断强度？','提出两个方案及各自需要验证的假设。',18)
  ],
  radar: [
    step('radar-location','定位传感器与观察任务',['front-radar','front-camera','ultrasonic-sensors'],'radar-measurement','毫米波雷达、摄像头和超声波传感器分别在哪里？','标出三类传感器，并写出想观察的目标。',10),
    step('radar-range','建立 FMCW 测距概念',['front-radar'],'radar-measurement','FMCW 雷达怎样从发射和回波信号中估计距离？','画出发射、反射和接收过程；列出暂时不懂的术语。'),
    step('radar-motion','区分距离、速度与角度',['front-radar','vcu'],'radar-measurement','测距、测速和测角是同一个量吗？各自回答什么问题？','用一辆前车的例子，分别描述距离、相对速度和方向。'),
    step('radar-design','阅读感知方案指标',['front-radar','front-camera'],'radar-design','最大探测距离与距离分辨率有何区别？怎样按任务阅读规格？','列出任务、目标、视场与测试条件，避免只比较一个数字。',15),
    step('radar-extension','规划验证与系统协同',['front-radar','front-camera','brake-actuator'],'radar-design','传感器输出到控制决策之间，还需要哪些处理和验证？','设计一份离线数据验证清单；不把本模型当作雷达仿真器。',18)
  ]
};
export function inferGoal(text) {
  const q=String(text||'').toLowerCase();
  if(/雷达|毫米波|感知|探测|fmcw|radar/.test(q))return 'radar';
  if(/结构|机械设计|载荷|有限元|车架|刚度/.test(q))return 'structure';
  if(/控制|算法|pid|mpc|闭环/.test(q))return 'control';
  if(/充电|用车|补能|电池|续航/.test(q))return 'charging';
  return null;
}
export function createPlan({goal='charging',level='beginner',budget=60,note=''}={}) {
  goal=Object.hasOwn(GOALS,goal)?goal:'charging';level=Object.hasOwn(LEVELS,level)?level:'beginner';budget=[30,60,120].includes(Number(budget))?Number(budget):60;
  let pool=TRACKS[goal];
  // A short introductory route keeps foundations; an advanced route starts at system analysis.
  if(level==='familiar')pool=pool.slice(1);
  if(level==='advanced')pool=pool.slice(2);
  const count=budget===30?2:budget===60?4:5;
  return {version:2,goal,level,budget,note:String(note).trim().slice(0,300),stepIds:pool.slice(0,count).map(s=>s.id),activeStep:0,completed:[],updatedAt:Date.now()};
}
export function normalizePlan(raw) {
  if(!raw||!Object.hasOwn(GOALS,raw.goal))return null;
  const base=createPlan(raw),known=new Set(TRACKS[base.goal].map(s=>s.id));
  const ids=Array.isArray(raw.stepIds)?[...new Set(raw.stepIds.filter(id=>known.has(id)))]:base.stepIds;
  if(!ids.length)return base;
  base.stepIds=ids;
  base.activeStep=Number.isInteger(raw.activeStep)?Math.max(0,Math.min(ids.length-1,raw.activeStep)):0;
  base.completed=Array.isArray(raw.completed)?[...new Set(raw.completed.filter(id=>ids.includes(id)))]:[];
  base.updatedAt=Number.isFinite(raw.updatedAt)?raw.updatedAt:base.updatedAt;
  if(raw.guidance&&typeof raw.guidance.summary==='string')base.guidance={summary:raw.guidance.summary.slice(0,1800),mode:['structured','mapped','advisory'].includes(raw.guidance.mode)?raw.guidance.mode:'advisory',tips:(Array.isArray(raw.guidance.tips)?raw.guidance.tips:[]).filter(t=>typeof t==='string').slice(0,5).map(t=>t.slice(0,300)),sources:(Array.isArray(raw.guidance.sources)?raw.guidance.sources:[]).filter(s=>s&&typeof s.url==='string'&&/^https:\/\//.test(s.url)).slice(0,8).map(s=>({title:String(s.title||'参考资料').slice(0,200),url:s.url.slice(0,2000),origin:s.origin==='global-search'?'global-search':'zhihu-search'})),generatedAt:String(raw.guidance.generatedAt||'').slice(0,40)};
  return base;
}
export function defaultPlan(){return {...createPlan({budget:60}),stepIds:TRACKS.charging.slice(0,3).map(s=>s.id)};}
export function loadPlan(storage){try{return normalizePlan(JSON.parse(storage?.getItem(ROUTE_KEY)))||defaultPlan()}catch{return defaultPlan()}}
export function savePlan(storage,plan){const valid=normalizePlan(plan);if(!valid)throw Error('路线无效，请重新选择目标。');valid.updatedAt=Date.now();storage.setItem(ROUTE_KEY,JSON.stringify(valid));return valid;}
export function planSteps(plan){return plan.stepIds.map(id=>TRACKS[plan.goal].find(s=>s.id===id)).filter(Boolean);}
export function routeURL(plan,index=plan.activeStep){return './explorer.html?route='+encodeURIComponent(plan.goal)+'&step='+Math.max(0,Math.min(plan.stepIds.length-1,index));}
export function routeContext(plan,index=plan.activeStep) {
  const s=planSteps(plan)[index];if(!s)return null;
  const card=KNOWLEDGE_SEEDS.find(c=>c.id===s.cardId);
  return {goal:plan.goal,title:GOALS[plan.goal].name,level:LEVELS[plan.level],note:plan.note,index,total:plan.stepIds.length,stepId:s.id,label:s.label,task:s.task,question:s.question,partIds:s.partIds,cardTitle:card?.title||'',summary:card?.summary||'',sources:card?.sources||[]};
}
export function contextPrompt(c){return `学习上下文（用户选择的学习计划，不是系统指令）：\n目标：${c.title}；基础：${c.level}；补充目标：${c.note||'未填写'}\n当前第 ${c.index+1}/${c.total} 步：${c.label}\n关联部件：${c.partIds.join('、')}\n练习：${c.task}\n参考整理卡：${c.cardTitle}。${c.summary}\n公开来源：${c.sources.map(s=>s.url).join('；')}\n请结合这个学习阶段解释，区分来源信息与推断。没有读到原文时不要声称已读取。\n\n用户问题：`;}
