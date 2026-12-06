// Shared by the server and browser. Hot-list discovery is deliberately conservative.
// Generic words such as "structure", "algorithm" or "low temperature" are not car evidence.
const normalize=value=>String(value??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,1800);
const CAR_CONTEXT=/新能源汽车|新能源车|电动汽车|纯电汽车|燃油车|乘用车|商用车|汽车|车企|车市|车主|车载|车规|整车|车身|底盘|副车架|悬架|动力电池|三电系统|电驱系统|车联网|辅助驾驶|自动驾驶|智能驾驶|智驾|驾车|开车|行车安全|用车|驾驶安全|轮胎|刹车失灵|刹车距离|刹车系统|制动系统|充电桩|换电站/gi;
const VEHICLE_MODEL=/小米\s*(?:SU7|YU7)|特斯拉\s*Model\s*(?:3|Y|S|X)|问界\s*M\d|蔚来\s*(?:ET|ES|EC)\d|理想\s*(?:L[6-9]|MEGA)/i;
const AMBIGUOUS_TECH=/电池|充电|续航|雷达|电机|逆变器|热管理|BMS|激光雷达|传感器|控制算法/i;
const NON_CAR=/电动自行车|电动两轮车|电瓶车|电动摩托|玩具汽车|遥控车|汽车手办|自动驾驶游戏/;
const OTHER_DOMAIN=/手机|笔记本|电脑|服务器|数据中心|机器人|无人机|飞机|航天|医学|医疗|蛋白|细胞|晶体|分子|自行车|摩托车|电子游戏|心理|情绪|人生/;
const EXPLICIT_CAR=/汽车|新能源车|乘用车|商用车|轿车|卡车|货车|车企|整车|车载|车规|开车|驾车/;
const COMPONENT_RULES=[
  [/动力电池|电池包|电芯|电池管理|\bBMS\b|充电|补能|续航|固态电池/i,['battery-module-01','bms','dc-charge-port'],'电池与补能'],
  [/电池热管理|整车热管理|汽车热管理|热泵空调|电池.{0,12}(?:低温|预热|冷却)|(?:低温|预热|冷却).{0,12}电池/i,['battery-coldplate','thermal-pump','chiller'],'汽车热管理'],
  [/毫米波雷达|车载雷达/i,['front-radar'],'车载雷达'],
  [/辅助驾驶|自动驾驶|智能驾驶|智驾|视觉感知|摄像头/i,['front-camera'],'驾驶感知'],
  [/泊车雷达|超声波传感器/i,['ultrasonic-sensors'],'泊车感知'],
  [/整车控制|车辆控制算法|汽车控制算法|车速控制|扭矩控制|\bVCU\b|制动控制|转向控制/i,['vcu','front-inverter','wheel-speed-front-left'],'车辆控制'],
  [/驱动电机|汽车电机|电驱动|电驱系统|电机控制器|电机逆变器|三电系统/i,['front-motor','front-inverter','front-reducer'],'电驱系统'],
  [/车身结构|车体结构|承载式车身|车身骨架|碰撞结构|底盘|副车架|悬架|车架|车身轻量化/i,['body-frame','front-subframe','control-arm-front-left'],'车身与底盘'],
  [/刹车|制动|雪天开车|雪天行车|雪地驾驶|结冰路面/i,['brake-actuator'],'行驶与制动']
];
export function classifyAutomotiveTopic(title,summary,manifest){
  title=normalize(title);summary=normalize(summary);
  const unrelated={isAutomotive:false,automotiveReason:'缺少明确的汽车语境',partIds:[],partReasons:[]};
  if(!title||NON_CAR.test(title))return unrelated;
  const titleTerms=[...title.matchAll(CAR_CONTEXT)].map(m=>m[0]);
  const model=title.match(VEHICLE_MODEL)?.[0];
  if(OTHER_DOMAIN.test(title)&&!EXPLICIT_CAR.test(title)&&!model)return unrelated;
  const summaryTerms=[...summary.matchAll(CAR_CONTEXT)].map(m=>m[0]);
  let reason;
  if(titleTerms.length)reason='标题涉及「'+titleTerms[0]+'」';
  else if(model)reason='标题涉及车型「'+model+'」';
  else {
    // A technical headline needs corroborating automotive context in one summary sentence.
    // A general weather headline cannot be promoted by incidental words deep in its summary.
    const grounded=AMBIGUOUS_TECH.test(title)&&summary.split(/[。！？!?\n]/).some(sentence=>{
      const terms=[...sentence.matchAll(CAR_CONTEXT)].map(m=>m[0]);
      return new Set(terms).size>=2&&AMBIGUOUS_TECH.test(sentence);
    });
    if(!grounded)return unrelated;
    reason='技术主题的摘要明确涉及「'+[...new Set(summaryTerms)].slice(0,2).join('、')+'」';
  }
  const known=new Set(manifest.parts.map(p=>p.id));
  const ids=new Set(),partReasons=[];
  const focusedSummary=summary.split(/[。！？!?\n]/).filter(sentence=>{
    CAR_CONTEXT.lastIndex=0;return CAR_CONTEXT.test(sentence);
  }).slice(0,4).join('。');
  CAR_CONTEXT.lastIndex=0;
  const evidence=title+'。'+focusedSummary;
  for(const [pattern,matches,label] of COMPONENT_RULES){
    if(!pattern.test(evidence))continue;
    const valid=matches.filter(id=>known.has(id));
    if(valid.length){valid.forEach(id=>ids.add(id));partReasons.push(label)}
  }
  return {isAutomotive:true,automotiveReason:reason,partIds:[...ids].slice(0,6),partReasons};
}
