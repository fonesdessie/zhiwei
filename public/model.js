import * as THREE from 'three';

export const SYSTEMS = [
  { id: 'energy', name: '动力电池与能源', en: 'ENERGY & CHARGING', color: '#53c9e7', icon: 'battery', intro: '从电芯到电池包，连接储能、监测、配电与充电。' },
  { id: 'drive', name: '电驱动系统', en: 'ELECTRIC DRIVE', color: '#7ba5ff', icon: 'motor', intro: '电机、逆变器与减速传动机构，共同将电能转化为车轮的运动。' },
  { id: 'control', name: '整车控制与感知', en: 'CONTROL & SENSING', color: '#b6a0f7', icon: 'chip', intro: '控制器接收踏板与传感器信息，协调驱动、充电与整车状态。' },
  { id: 'thermal', name: '热管理系统', en: 'THERMAL MANAGEMENT', color: '#55d4b2', icon: 'thermal', intro: '通过冷却回路、制冷回路和加热部件，管理电池、电驱与座舱的温度。' },
  { id: 'chassis', name: '底盘与行驶系统', en: 'CHASSIS & DYNAMICS', color: '#edba78', icon: 'wheel', intro: '车轮、悬架、转向与制动系统，连接车辆与路面。' },
  { id: 'body', name: '车身与外饰', en: 'BODY & EXTERIOR', color: '#a9c3dd', icon: 'body', intro: '覆盖件、玻璃、车门和车灯构成整车外形，并为内部结构提供保护。' },
  { id: 'cabin', name: '座舱与人机交互', en: 'CABIN & INTERACTION', color: '#d7a58f', icon: 'seat', intro: '座椅、仪表与操作界面，让人与车辆建立联系。' },
  { id: 'electrical', name: '低压电气与线束', en: 'LOW-VOLTAGE ELECTRICAL', color: '#e5ce70', icon: 'bolt', intro: '低压电源、配电、车身控制与线束，支持整车电子设备运行。' }
];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mat = (color, metalness = .45, roughness = .38, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
const M = {
  pearl: new THREE.MeshPhysicalMaterial({ color: '#cbd8e3', metalness: .55, roughness: .25, clearcoat: 1, clearcoatRoughness: .22, side: THREE.DoubleSide }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#355368', metalness: .15, roughness: .12, transparent: true, opacity: .66, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  roofGlass: mat('#203547', .45, .18), silver: mat('#bdc9d3', .7, .3), brushed: mat('#879aa9', .65, .4),
  dark: mat('#253747', .55, .38), black: mat('#101b25', .25, .5), rubber: mat('#131c24', .02, .9),
  tireLine: mat('#26303b', .05, .75), seat: mat('#8596a5', .02, .9), seatDark: mat('#354554', .05, .8),
  pcb: mat('#176b63', .25, .5), chip: mat('#182630', .2, .55), copper: mat('#d6a26e', .75, .3),
  cell: mat('#a2afb8', .72, .32), orange: mat('#e97932', .2, .48), cool: mat('#386275', .35, .45),
  warm: mat('#d5886b', .4, .4), cyan: mat('#8be6f2', .25, .2, { emissive: '#40b8d5', emissiveIntensity: .7 }),
  red: mat('#e45560', .2, .3, { emissive: '#d52944', emissiveIntensity: .5 }),
  brake: mat('#718087', .72, .5), caliper: mat('#cc8b50', .5, .35), white: mat('#dae5ef', .3, .4)
};
const geometries = new Map();
function geo(key, create) { if (!geometries.has(key)) geometries.set(key, create()); return geometries.get(key); }
function mesh(group, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, material); m.position.set(...position); m.rotation.set(...rotation);
  m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
}
function box(g, size, pos, material = M.silver, rotation) {
  const key = 'box:' + size.join(','); return mesh(g, geo(key, () => new THREE.BoxGeometry(...size)), material, pos, rotation);
}
function roundBox(g, size, pos, material = M.silver, radius = .04, rotation) {
  const [w, h, d] = size, r = Math.min(radius, w / 3, h / 3, d / 3);
  const key = `round:${size}:${r}`;
  const geometry = geo(key, () => {
    const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const ex = new THREE.ExtrudeGeometry(s, { depth: d - r, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: r / 2, bevelThickness: r / 2, curveSegments: 4 });
    ex.translate(0, 0, -(d - r) / 2); return ex;
  });
  return mesh(g, geometry, material, pos, rotation);
}
function cyl(g, radius, length, pos = [0, 0, 0], material = M.silver, axis = 'z', radius2 = radius, segments = 24) {
  const geometry = geo(`cyl:${radius}:${radius2}:${length}:${segments}`, () => new THREE.CylinderGeometry(radius, radius2, length, segments));
  const rotation = axis === 'z' ? [Math.PI / 2, 0, 0] : axis === 'x' ? [0, 0, Math.PI / 2] : [0, 0, 0];
  return mesh(g, geometry, material, pos, rotation);
}
function torus(g, radius, tube, pos = [0, 0, 0], material = M.rubber, axis = 'z', segments = 48) {
  const geometry = geo(`torus:${radius}:${tube}:${segments}`, () => new THREE.TorusGeometry(radius, tube, 8, segments));
  return mesh(g, geometry, material, pos, axis === 'y' ? [Math.PI / 2, 0, 0] : axis === 'x' ? [0, Math.PI / 2, 0] : [0, 0, 0]);
}
function tube(g, points, radius, material = M.orange, smooth = true) {
  const pts = points.map(p => V(...p)); const curve = smooth ? new THREE.CatmullRomCurve3(pts) : new THREE.CurvePath();
  if (!smooth) for (let i = 1; i < pts.length; i++) curve.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
  return mesh(g, new THREE.TubeGeometry(curve, Math.max(12, points.length * 8), radius, 6, false), material);
}
function rod(g, start, end, radius = .025, material = M.silver) {
  const a = V(...start), b = V(...end), middle = a.clone().add(b).multiplyScalar(.5);
  const m = cyl(g, radius, a.distanceTo(b), middle.toArray(), material, 'y', radius, 12);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()); return m;
}
function quad(g, points, material) {
  const a = new Float32Array(points.flat()); const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(a, 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.computeVertexNormals();
  return mesh(g, geometry, material);
}
function bolt(g, x, y, z, radius = .017) { cyl(g, radius, .022, [x, y, z], M.brushed, 'y', radius, 6); }
function finBox(g, size = [.45, .17, .38], color = M.silver) {
  roundBox(g, size, [0, 0, 0], color, .025);
  for (let i = 0; i < 8; i++) box(g, [size[0] * .88, .022, .012], [0, size[1] / 2 + .008, (i - 3.5) * size[2] / 9], M.brushed);
  for (const x of [-1, 1]) for (const z of [-1, 1]) bolt(g, x * size[0] * .4, size[1] / 2 + .012, z * size[2] * .38);
}
function board(g, w = .26, d = .17) {
  box(g, [w, .016, d], [0, 0, 0], M.pcb);
  for (let i = 0; i < 3; i++) box(g, [.045, .018, .05], [(i - 1) * .07, .018, 0], M.chip);
  for (let i = 0; i < 8; i++) box(g, [.009, .006, .035], [(i - 3.5) * w / 10, .014, d * .36], M.copper);
  box(g, [w * .6, .035, .027], [0, .02, -d / 2], M.black);
}
function motor(g, radius = .22, length = .46) {
  const profile = [[.72,-.5],[1,-.5],[1.04,-.44],[.94,-.38],[.94,.34],[1.06,.4],[1.06,.5],[.72,.5],[.72,-.5]].map(([r,z])=>new THREE.Vector2(r*radius,z*length));
  mesh(g,new THREE.LatheGeometry(profile,64),M.brushed,[0,0,0],[Math.PI/2,0,0]);
  for(const s of [-1,1]){
    cyl(g,radius*.94,.024,[0,0,s*length*.5],M.silver,'z',radius*.94,64);
    cyl(g,radius*.26,.075,[0,0,s*(length*.5+.025)],M.dark,'z',radius*.26,32);
    torus(g,radius*.94,.008,[0,0,s*length*.52],M.dark);
    for(let j=0;j<8;j++){const a=j*Math.PI/4;cyl(g,.015,.014,[Math.cos(a)*radius*.85,Math.sin(a)*radius*.85,s*length*.54],M.dark,'z',.015,6);}
  }
  for(let i=0;i<28;i++){const a=i/28*Math.PI*2;box(g,[.012,.018,length*.67],[Math.cos(a)*radius*.96,Math.sin(a)*radius*.96,0],M.silver,[0,0,a]);}
  for(const s of [-1,1]){roundBox(g,[.16,.035,.12],[s*.13,-radius*.95,0],M.silver,.012);for(const z of [-1,1])bolt(g,s*.13,-radius*.94,z*.038,.012);}
  roundBox(g,[.105,.055,.14],[0,radius+.014,-.03],M.dark,.014);
  for(let i=0;i<3;i++)cyl(g,.014,.035,[(i-1)*.033,radius+.035,.065],M.orange,'z',.014,16);
}
function wheel(g, side) {
  torus(g, .353, .102, [0, 0, 0], M.rubber);
  for (const s of [-1, 1]) {
    torus(g, .345, .018, [0, 0, s * .092], M.tireLine);
    cyl(g, .285, .02, [0, 0, s * .09], M.dark, 'z'); torus(g, .28, .012, [0, 0, s * .105], M.silver);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; box(g, [.25, .045, .024], [Math.cos(a) * .14, Math.sin(a) * .14, s * .11], M.silver, [0, 0, a + .18]); }
    cyl(g, .062, .022, [0, 0, s * .12], M.silver, 'z');
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; cyl(g, .012, .025, [Math.cos(a) * .044, Math.sin(a) * .044, s * .135], M.dark, 'z', .012, 6); }
  }
  for (let i = 0; i < 34; i++) { const a = i * Math.PI * 2 / 34; box(g, [.025, .011, .16], [Math.sin(a) * .451, Math.cos(a) * .451, 0], M.tireLine, [0, 0, -a + .2]); }
}
function seat(g, back = false) {
  const w = back ? 1.35 : .5;
  roundBox(g, [.49, .16, w], [0, 0, 0], M.seat, .05);
  roundBox(g, [.14, .57, w], [.24, .28, 0], M.seat, .05, [0, 0, -.12]);
  for (const z of (back ? [-.45, 0, .45] : [0])) {
    roundBox(g, [.12, .2, .27], [.29, .65, z], M.seat, .04);
    for (const side of [-1, 1]) rod(g, [.29, .46, z + side * .07], [.29, .57, z + side * .07], .012, M.silver);
  }
  for (const side of [-1, 1]) box(g, [.4, .06, .025], [0, -.13, side * w * .38], M.dark);
  if (!back) for (const side of [-1, 1]) roundBox(g, [.4, .07, .06], [0, .09, side * .21], M.seatDark, .025);
}
function radiator(g, w, h, d = .075) {
  roundBox(g, [d, h, w], [0, 0, 0], M.dark, .018);
  for (let i = 0; i < 18; i++) box(g, [d + .01, .009, w * .9], [0, (i - 8.5) * h / 20, 0], M.brushed);
  for (const s of [-1, 1]) roundBox(g, [d + .035, h + .03, .055], [0, 0, s * w / 2], M.black, .018);
}

export function createVehicle() {
  const root = new THREE.Group(); root.name = 'Zhiwei_Generic_Dual_Motor_BEV_SUV';
  const parts = [], byId = new Map(), materialOriginals = new Map();
  function part(id, name, en, system, pos, builder, options = {}) {
    const group = new THREE.Group(); group.name = id; group.position.set(...pos);
    group.userData = { part_id: id, knowledge_id: id, title: name, system_id: system, schematic: true };
    builder(group);
    const sys = SYSTEMS.find(s => s.id === system);
    const p = { id, name, en, system, group, base: V(...pos), offset: V(), description: options.description || sys.intro,
      related: options.related || [], tags: options.tags || [], shell: options.shell || false, ...options };
    const sign = pos[2] >= 0 ? 1 : -1;
    const defaultOffset = {
      energy: [pos[0] * .08, .18, pos[2] * .25], drive: [Math.sign(pos[0]) * .7, .24, pos[2] * .6],
      control: [pos[0] * .16, .9 + Math.abs(pos[2]) * .2, sign * .45], thermal: [-.4, .55, sign * .5],
      chassis: [Math.sign(pos[0]) * .18, .05, sign * .62], body: [pos[0] * .15, 1.55, sign * .65],
      cabin: [pos[0] * .12, 1.28, pos[2] * .45], electrical: [pos[0] * .1, 1.1, sign * .5]
    }[system];
    p.offset.set(...(options.explode || defaultOffset));
    group.traverse(o => { if (o.isMesh) { o.userData.part_id = id; o.userData.knowledge_id = id; } });
    root.add(group); parts.push(p); byId.set(id, p); return p;
  }

  // The underfloor energy platform; representative modules and one independently selectable cell.
  part('battery-tray', '动力电池包下壳体', 'BATTERY PACK TRAY', 'energy', [0, .38, 0], g => {
    roundBox(g, [2.88, .055, 1.55], [0, -.075, 0], M.brushed, .025);
    for (const z of [-1, 1]) box(g, [2.91, .21, .043], [0, .015, z * .77], M.silver);
    for (const x of [-1, 1]) box(g, [.045, .21, 1.5], [x * 1.44, .015, 0], M.silver);
    for (let x = -1.25; x < 1.4; x += .36) for (const z of [-1, 1]) bolt(g, x, .127, z * .77);
    for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, [.15, .045, .1], [x * 1.25, -.055, z * .85], M.dark);
  }, { description: '承载电池模组，并提供机械固定与底部防护。此处展示通用底盘电池包的结构位置。', related: ['battery-module-01', 'battery-lid', 'battery-coldplate'], tags: ['机械防护', '密封', '轻量化'], explode: [0, -.03, 0] });
  part('battery-lid', '电池包上盖', 'BATTERY PACK COVER', 'energy', [0, .62, 0], g => {
    roundBox(g, [2.92, .035, 1.57], [0, 0, 0], M.brushed, .025);
    for (let i = 0; i < 7; i++) box(g, [.018, .012, 1.42], [(i - 3) * .38, .022, 0], M.dark);
    box(g, [.16, .003, .13], [.9, .027, .44], M.orange);
  }, { description: '封闭电池包顶部，与下壳体共同构成电池包外部防护结构。展开时可以观察内部模组。', related: ['battery-tray', 'battery-module-01'], tags: ['包体结构', '防护'], explode: [0, 1.0, 0] });
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
    const n = row * 3 + col + 1, id = `battery-module-${String(n).padStart(2, '0')}`;
    part(id, `电池模组 ${String(n).padStart(2, '0')}`, 'BATTERY MODULE', 'energy', [(row - 1.5) * .67, .47, (col - 1) * .47], g => {
      box(g, [.62, .025, .42], [0, -.065, 0], M.dark);
      for (let i = 0; i < 10; i++) {
        if (n === 1 && i === 0) continue;
        roundBox(g, [.053, .15, .37], [(i - 4.5) * .057, .018, 0], M.cell, .007);
        for (const z of [-1, 1]) box(g, [.022, .012, .029], [(i - 4.5) * .057, .105, z * .12], M.copper);
      }
      for (const x of [-1, 1]) box(g, [.022, .18, .44], [x * .306, .015, 0], M.silver);
      for (const z of [-1, 1]) box(g, [.58, .011, .028], [0, .115, z * .12], M.copper);
    }, { description: '由多个电芯及连接、固定部件组成。图中模组数量和电芯排列用于说明层级关系，不代表某一量产车型。', related: ['battery-cell', 'bms', 'battery-coldplate'], tags: ['电芯组合', '汇流连接', '采样'], explode: [(row - 1.5) * .1, .28 + (col % 2) * .08, (col - 1) * .12] });
  }
  part('battery-cell', '方形电芯（示例）', 'PRISMATIC CELL', 'energy', [-1.005 - .2565, .488, -.47], g => {
    roundBox(g, [.053, .15, .37], [0, 0, 0], M.cell, .007);
    for (const z of [-1, 1]) box(g, [.022, .012, .029], [0, .087, z * .12], M.copper);
  }, { description: '电池中储存并释放电能的基本单元。这里选出一个方形电芯，便于单独观察其外壳与极柱。', related: ['battery-module-01', 'cell-monitor', 'battery-coldplate'], tags: ['电化学', '正负极', '储能单元'], explode: [-.22, .88, -.28] });
  part('bms', '电池管理系统 BMS', 'BATTERY MANAGEMENT SYSTEM', 'energy', [1.22, .52, -.5], g => { roundBox(g, [.31, .08, .32], [0, 0, 0], M.dark, .02); board(g, .27, .26); box(g, [.16, .05, .03], [0, .035, -.17], M.black); }, { description: '结合电压、电流、温度等信息监测电池状态，并参与电池保护与充放电管理。', related: ['cell-monitor', 'battery-current-sensor', 'battery-temp-sensor', 'vcu'], tags: ['状态监测', '电池保护', '管理策略'], explode: [.3, .8, -.3] });
  part('cell-monitor', '电芯采样与均衡板', 'CELL MONITORING UNIT', 'energy', [.3, .58, -.68], g => { board(g, .46, .12); for (let i = 0; i < 6; i++) cyl(g, .009, .025, [(i - 2.5) * .06, .024, 0], M.dark, 'y'); }, { description: '采集电芯相关信息，并与电池管理系统协同。示意板用于区分电芯采样与整包管理的层级。', related: ['bms', 'battery-cell'], tags: ['电压采样', '均衡'], explode: [.1, .74, -.38] });
  part('hv-junction', '高压配电盒 PDU', 'HIGH-VOLTAGE DISTRIBUTION', 'energy', [-1.21, .56, .55], g => { finBox(g, [.34, .16, .3]); for (let i = 0; i < 3; i++) cyl(g, .032, .07, [-.1 + i * .1, .02, .18], M.orange, 'z'); }, { description: '为电驱动、充电与其他高压用电部件提供配电连接。实际集成形式随车型架构而变化。', related: ['hv-contactor', 'front-inverter', 'obc', 'dc-dc'], tags: ['高压配电', '电气连接'], explode: [-.22, .57, .34] });
  part('hv-contactor', '高压接触器组', 'HIGH-VOLTAGE CONTACTORS', 'energy', [-1.22, .53, .23], g => {
    for (const z of [-1, 1]) { cyl(g, .046, .09, [0, 0, z * .06], M.black, 'y'); for (const x of [-1, 1]) box(g, [.045, .015, .025], [x * .045, .052, z * .06], M.copper); }
  }, { description: '用于受控接通或断开高压回路。图中以两个代表性接触器展示器件形态。', related: ['hv-junction', 'hv-fuse', 'bms'], tags: ['高压通断', '保护'], explode: [-.1, .65, .38] });
  part('hv-fuse', '高压熔断器', 'HIGH-VOLTAGE FUSE', 'energy', [-1.19, .56, .06], g => { cyl(g, .026, .16, [0, 0, 0], M.white, 'z'); for (const s of [-1, 1]) box(g, [.05, .018, .045], [0, .008, s * .1], M.copper); }, { description: '高压回路的保护部件之一。这里单独展示其与配电部件之间的位置关系。', related: ['hv-junction', 'hv-contactor'], tags: ['回路保护'], explode: [-.18, .82, .2] });
  part('service-disconnect', '维修断开装置 MSD', 'SERVICE DISCONNECT', 'energy', [.8, .57, .66], g => { roundBox(g, [.14, .08, .1], [0, 0, 0], M.orange, .018); tube(g, [[-.05, .03, 0], [-.05, .11, 0], [.05, .11, 0], [.05, .03, 0]], .012, M.orange, false); }, { description: '用于高压系统维修隔离的结构示意。此模型用于辨认部件，不包含维修操作步骤。', related: ['battery-tray', 'hv-junction'], tags: ['高压系统', '维修隔离'], explode: [.2, .8, .4] });
  part('obc', '车载充电机 OBC', 'ON-BOARD CHARGER', 'energy', [1.6, .82, -.28], g => { finBox(g, [.48, .16, .38]); for (const z of [-1, 1]) cyl(g, .033, .055, [-.18, 0, z * .21], M.orange, 'z'); }, { description: '在交流充电时将输入电能转换为适合电池充电的直流电。直流快充具有不同的能量路径。', related: ['ac-charge-port', 'dc-charge-port', 'battery-tray'], tags: ['交流充电', '电能转换'], explode: [.55, .65, -.4] });
  part('dc-dc', '高压转低压 DC/DC', 'HV / LV DC-DC CONVERTER', 'energy', [-1.65, .9, .45], g => { finBox(g, [.37, .15, .3]); box(g, [.08, .06, .08], [-.21, .01, 0], M.orange); }, { description: '将高压电池侧电能转换为低压电气系统使用的电源。这里以独立部件示意，实际也可集成。', related: ['lv-battery', 'hv-junction', 'lv-fusebox'], tags: ['低压供电', '电能转换'] });
  part('ac-charge-port', '交流充电接口', 'AC CHARGING INLET', 'energy', [1.86, 1.02, .96], g => { roundBox(g, [.19, .24, .07], [0, 0, 0], M.black, .035); cyl(g, .071, .018, [0, .035, .047], M.dark, 'z'); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; cyl(g, .009, .02, [Math.cos(a) * .041, .035 + Math.sin(a) * .041, .06], M.copper, 'z'); } }, { description: '交流充电的车辆侧输入接口，通过车载充电机连接充电路径。插孔外形为通用教学示意。', related: ['obc', 'dc-charge-port'], tags: ['交流输入', '充电连接'], explode: [.35, .46, .8] });
  part('dc-charge-port', '直流快充接口', 'DC FAST-CHARGING INLET', 'energy', [1.86, .91, .96], g => { roundBox(g, [.19, .1, .07], [0, 0, 0], M.black, .025); for (const x of [-1, 1]) { cyl(g, .028, .022, [x * .044, 0, .05], M.dark, 'z'); cyl(g, .012, .025, [x * .044, 0, .06], M.copper, 'z'); } }, { description: '车辆侧的直流充电连接部件。直流充电由外部设备提供直流电，并与电池管理等系统协同。', related: ['bms', 'hv-junction', 'ac-charge-port'], tags: ['直流充电', '充电协同'], explode: [.35, .23, .8] });
  part('hv-cable-front', '前部高压线束', 'FRONT HV HARNESS', 'energy', [0, 0, 0], g => {
    for (const z of [-.04, .04]) tube(g, [[-1.25, .6, .58 + z], [-1.56, .67, .58 + z], [-1.85, .72, .25 + z], [-1.55, .87, .04 + z]], .019, M.orange);
  }, { description: '高压电池配电与前部电驱部件之间的连接示意。橙色用于识别高压电气连接。', related: ['hv-junction', 'front-inverter'], tags: ['高压连接'], explode: [-.25, .25, .15] });
  part('hv-cable-rear', '后部高压线束', 'REAR HV HARNESS', 'energy', [0, 0, 0], g => {
    for (const z of [-.04, .04]) tube(g, [[1.2, .58, .57 + z], [1.52, .67, .58 + z], [1.72, .79, .14 + z], [1.55, .89, .04 + z]], .019, M.orange);
    tube(g, [[1.25, .59, .62], [1.65, .68, .76], [1.86, .9, .95]], .021, M.orange);
  }, { description: '连接后部电驱与充电区域的高压线束示意。布线用于展示结构关系。', related: ['rear-inverter', 'dc-charge-port', 'battery-tray'], tags: ['高压连接'], explode: [.3, .25, .2] });

  // Two e-axles with separately selectable electric, power-electronic and transmission components.
  for (const axle of [{ key: 'front', name: '前', x: -1.5 }, { key: 'rear', name: '后', x: 1.5 }]) {
    const { key, name, x } = axle;
    part(`${key}-motor`, `${name}驱动电机`, `${key.toUpperCase()} TRACTION MOTOR`, 'drive', [x, .67, -.12], g => motor(g), { description: '将电能转化为机械能，驱动车轮；在适当工况下也可参与能量回收。外部壳体与轴端可独立观察。', related: [`${key}-inverter`, `${key}-reducer`, 'vcu'], tags: ['电磁转换', '驱动力', '能量回收'] });
    part(`${key}-inverter`, `${name}电机控制器 / 逆变器`, `${key.toUpperCase()} TRACTION INVERTER`, 'drive', [x, .98, -.08], g => { finBox(g, [.44, .17, .43]); for (let i = 0; i < 3; i++) cyl(g, .022, .075, [-.13 + i * .13, -.06, .25], M.orange, 'z'); }, { description: '根据控制需求调节驱动电机的供电。此处拆开表示，便于区分电机本体与控制电力电子部件。', related: [`${key}-motor`, 'hv-junction', 'vcu'], tags: ['功率电子', '电机控制', '逆变'] });
    part(`${key}-reducer`, `${name}减速器`, `${key.toUpperCase()} REDUCTION GEAR`, 'drive', [x, .67, .24], g => { cyl(g, .18, .2, [0, 0, 0], M.silver, 'z'); cyl(g, .12, .12, [.15, -.06, 0], M.brushed, 'z'); box(g, [.25, .07, .22], [.07, -.17, 0], M.dark); }, { description: '通过齿轮传动匹配电机与车轮的转速和扭矩需求。外形为简化壳体示意。', related: [`${key}-motor`, `${key}-differential`], tags: ['齿轮传动', '转速匹配'] });
    part(`${key}-differential`, `${name}差速机构`, `${key.toUpperCase()} DIFFERENTIAL`, 'drive', [x, .57, .03], g => { cyl(g, .12, .35, [0, 0, 0], M.dark, 'z'); for (const z of [-1, 1]) cyl(g, .07, .035, [0, 0, z * .2], M.silver, 'z'); }, { description: '允许同一车轴左右车轮在转弯等情形下具有不同转速。实际可与减速器集成。', related: [`${key}-reducer`, `${key}-halfshaft-left`, `${key}-halfshaft-right`], tags: ['差速', '车轴传动'] });
    for (const s of [-1, 1]) part(`${key}-halfshaft-${s < 0 ? 'right' : 'left'}`, `${name}${s > 0 ? '左' : '右'}驱动半轴`, 'DRIVE HALF-SHAFT', 'drive', [x, .56, s * .61], g => { cyl(g, .027, .55, [0, 0, 0], M.silver, 'z'); for (const z of [-1, 1]) { cyl(g, .064, .095, [0, 0, z * .23], M.black, 'z'); for (let j = 0; j < 4; j++) torus(g, .058 - j * .003, .008, [0, 0, z * .23 + (j - 1.5) * .017], M.rubber); } }, { description: '将差速机构输出的机械动力传递到车轮，端部万向节适应悬架与转向引起的相对运动。', related: [`${key}-differential`, `wheel-${key}-${s > 0 ? 'left' : 'right'}`], tags: ['动力传递', '万向节'] });
  }

  // Control, sensing and driver inputs.
  part('vcu', '整车控制器 VCU', 'VEHICLE CONTROL UNIT', 'control', [-.89, 1.04, -.12], g => { finBox(g, [.32, .095, .25]); for (let i = 0; i < 3; i++) box(g, [.075, .045, .055], [-.1 + i * .1, 0, .15], M.black); }, { description: '接收驾驶需求与车辆状态，协调驱动、能量及其他整车功能。功能分配会随电子电气架构变化。', related: ['accelerator-pedal', 'brake-pedal', 'front-inverter', 'bms'], tags: ['扭矩协调', '整车状态', '控制策略'] });
  part('gateway', '车载网络网关', 'VEHICLE NETWORK GATEWAY', 'control', [-.65, 1.08, .3], g => { roundBox(g, [.23, .065, .17], [0, 0, 0], M.dark, .015); board(g, .18, .12); }, { description: '连接不同车载网络或控制域，为控制器之间的信息交换提供通道。', related: ['vcu', 'can-harness', 'body-controller'], tags: ['通信', '网络连接'] });
  part('accelerator-pedal', '加速踏板与位置传感器', 'ACCELERATOR PEDAL', 'control', [-.72, .79, .31], g => { rod(g, [0, .13, 0], [-.09, -.09, 0], .016, M.dark); roundBox(g, [.055, .15, .07], [-.1, -.12, 0], M.black, .01, [0, 0, -.25]); box(g, [.09, .06, .09], [.015, .12, 0], M.chip); }, { description: '把驾驶者的踏板输入转换为控制系统可读取的需求信号。', related: ['vcu', 'front-inverter'], tags: ['驾驶输入', '位置检测'] });
  part('brake-pedal', '制动踏板与行程传感器', 'BRAKE PEDAL', 'control', [-.72, .8, .54], g => { rod(g, [0, .14, 0], [-.1, -.09, 0], .021, M.silver); roundBox(g, [.065, .1, .13], [-.1, -.12, 0], M.black, .014, [0, 0, -.25]); }, { description: '采集驾驶者的制动需求，与制动控制和车辆控制功能关联。', related: ['brake-actuator', 'vcu'], tags: ['驾驶输入', '制动需求'] });
  part('steering-angle-sensor', '转向角传感器', 'STEERING ANGLE SENSOR', 'control', [-.43, 1.12, .46], g => { torus(g, .055, .018, [0, 0, 0], M.black, 'x'); box(g, [.045, .035, .04], [0, .055, 0], M.pcb); }, { description: '检测转向相关角度，为车辆控制功能提供输入信息。', related: ['steering-column', 'steering-wheel', 'vcu'], tags: ['角度检测', '驾驶状态'] });
  part('battery-current-sensor', '电池电流传感器', 'BATTERY CURRENT SENSOR', 'control', [-1.12, .54, -.12], g => { torus(g, .038, .018, [0, 0, 0], M.pcb, 'z'); box(g, [.08, .035, .03], [0, .045, 0], M.black); rod(g, [0, 0, -.07], [0, 0, .07], .014, M.copper); }, { description: '测量电池回路电流，为状态估计、监测与保护提供信息。', related: ['bms', 'hv-junction'], tags: ['电流检测', '状态估计'], explode: [-.2, .95, -.3] });
  part('battery-temp-sensor', '电池温度传感器组', 'BATTERY TEMPERATURE SENSORS', 'control', [.55, .57, .22], g => { for (let i = 0; i < 4; i++) { box(g, [.021, .015, .025], [i * .12 - .18, 0, 0], M.black); rod(g, [i * .12 - .18, 0, 0], [i * .12 - .18, .015, .08], .003, M.warm); } tube(g, [[-.18, .015, .08], [0, .015, .08], [.18, .015, .08]], .005, M.black); }, { description: '采集代表性位置的温度信息，供电池管理和热管理功能使用。传感器数量和位置为示意。', related: ['bms', 'battery-coldplate', 'thermal-pump'], tags: ['温度检测', '热管理'] });
  part('front-camera', '前视摄像头', 'FRONT-VIEW CAMERA', 'control', [-.52, 1.77, 0], g => { roundBox(g, [.13, .08, .14], [0, 0, 0], M.black, .018); cyl(g, .026, .025, [-.074, 0, 0], M.cool, 'x'); }, { description: '通过图像采集获取车辆前方环境信息。此处表示一种常见的感知部件安装区域。', related: ['gateway', 'front-radar'], tags: ['环境感知', '图像采集'] });
  part('front-radar', '前向毫米波雷达', 'FRONT RADAR', 'control', [-2.39, .83, 0], g => { roundBox(g, [.07, .12, .23], [0, 0, 0], M.black, .02); box(g, [.008, .08, .18], [-.04, 0, 0], M.cool); }, { description: '利用雷达信号感知前方目标的相关信息，与其他感知部件协同。', related: ['front-camera', 'gateway'], tags: ['环境感知', '雷达'] });
  for (const x of [-1.5, 1.5]) for (const s of [-1, 1]) {
    const axle = x < 0 ? 'front' : 'rear', side = s > 0 ? 'left' : 'right';
    part(`wheel-speed-${axle}-${side}`, `${x < 0 ? '前' : '后'}${s > 0 ? '左' : '右'}轮速传感器`, 'WHEEL SPEED SENSOR', 'control', [x + .08, .57, s * .9], g => { box(g, [.045, .035, .03], [0, 0, 0], M.black); tube(g, [[0, 0, 0], [.08, .06, -.08 * s], [.18, .1, -.15 * s]], .005, M.black); }, { description: '获取车轮转动相关信息，为制动与车辆动态控制提供输入。', related: ['brake-actuator', `wheel-${axle}-${side}`], tags: ['速度检测', '制动控制'], explode: [Math.sign(x) * .3, .4, s * .9] });
  }
  part('ultrasonic-sensors', '前后泊车超声波传感器', 'PARKING ULTRASONIC SENSORS', 'control', [0, 0, 0], g => { for (const x of [-2.45, 2.45]) for (const z of [-.68, -.23, .23, .68]) cyl(g, .023, .02, [x, .87, z], M.dark, 'x'); }, { description: '用于近距离环境感知。模型以一组传感器展示其在保险杠附近的分布。', related: ['body-controller', 'gateway'], tags: ['近距感知', '泊车'], explode: [0, .4, 0] });
  part('can-harness', '车载通信线束', 'VEHICLE COMMUNICATION HARNESS', 'control', [0, 0, 0], g => { tube(g, [[-1.75, .81, -.55], [-.85, .96, -.55], [-.7, .83, -.68], [.8, .8, -.68], [1.65, .86, -.4]], .009, M.warm); tube(g, [[-.85, .96, -.55], [-.8, 1.06, -.12], [-.65, 1.06, .3]], .008, M.warm); }, { description: '表示控制器和相关电子部件之间的信息连接。实际网络拓扑和布线路径需按车型设计。', related: ['vcu', 'gateway', 'bms'], tags: ['车载网络', '信号连接'], explode: [0, .75, -.3] });

  // Thermal-management components and representative coolant/refrigerant routes.
  part('radiator', '前部冷却散热器', 'COOLANT RADIATOR', 'thermal', [-2.13, .86, 0], g => radiator(g, 1.2, .39), { description: '通过与空气换热帮助冷却回路散热。模型中与风扇、泵和管路形成位置关联。', related: ['radiator-fans', 'thermal-pump', 'coolant-pipes'], tags: ['换热', '冷却回路'] });
  part('radiator-fans', '电子冷却风扇组', 'ELECTRIC COOLING FANS', 'thermal', [-2.02, .86, 0], g => { for (const z of [-.3, .3]) { torus(g, .17, .015, [0, 0, z], M.black, 'x'); cyl(g, .036, .05, [0, 0, z], M.dark, 'x'); for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7; box(g, [.015, .115, .045], [0, Math.cos(a) * .09, z + Math.sin(a) * .09], M.black, [a + .4, 0, 0]); } } }, { description: '调节经过换热器的空气流动，与散热器共同参与热管理。', related: ['radiator', 'condenser'], tags: ['空气流动', '散热'] });
  part('condenser', '空调冷凝器', 'A/C CONDENSER', 'thermal', [-2.25, .88, 0], g => radiator(g, 1.1, .34, .035), { description: '制冷回路中的换热部件之一，在车辆前部与其他换热器形成布置关系。', related: ['ac-compressor', 'chiller'], tags: ['制冷回路', '换热'] });
  part('thermal-pump', '电子冷却液泵', 'ELECTRIC COOLANT PUMP', 'thermal', [-1.83, .68, -.61], g => { cyl(g, .068, .16, [0, 0, 0], M.dark, 'y'); cyl(g, .07, .05, [0, -.08, 0], M.silver, 'y'); cyl(g, .02, .07, [.07, -.06, 0], M.cool, 'x'); cyl(g, .02, .07, [0, -.06, .07], M.cool, 'z'); }, { description: '推动冷却液在相关回路中循环，将热量带到换热部件。', related: ['battery-coldplate', 'radiator', 'coolant-pipes'], tags: ['循环', '液冷'] });
  part('ac-compressor', '电动空调压缩机', 'ELECTRIC A/C COMPRESSOR', 'thermal', [-1.78, .63, .61], g => { cyl(g, .1, .23, [0, 0, 0], M.brushed, 'z'); finBox(g, [.17, .06, .17]); for (const x of [-1, 1]) cyl(g, .018, .045, [x * .07, .11, .04], M.silver, 'y'); }, { description: '驱动制冷剂循环，为座舱和相关热管理功能提供制冷回路支持。', related: ['condenser', 'chiller', 'hv-junction'], tags: ['电动压缩', '制冷'] });
  part('chiller', '电池冷却换热器 Chiller', 'BATTERY CHILLER', 'thermal', [-1.05, .91, -.62], g => { roundBox(g, [.19, .11, .16], [0, 0, 0], M.silver, .015); for (let i = 0; i < 6; i++) box(g, [.2, .006, .17], [0, (i - 2.5) * .016, 0], M.brushed); for (const z of [-1, 1]) cyl(g, .018, .055, [-.03, .08, z * .05], M.cool, 'y'); }, { description: '连接冷却液与制冷回路的换热部件示意。用于说明电池冷却与整车热管理之间的联系。', related: ['battery-coldplate', 'ac-compressor', 'thermal-pump'], tags: ['回路换热', '电池冷却'] });
  part('battery-coldplate', '电池液冷板', 'BATTERY COOLING PLATE', 'thermal', [0, .34, 0], g => { roundBox(g, [2.7, .018, 1.4], [0, 0, 0], M.cool, .008); for (let i = 0; i < 7; i++) tube(g, [[-1.2, .016, -.58 + i * .19], [-.6, .016, -.58 + i * .19], [.6, .016, -.58 + i * .19], [1.2, .016, -.58 + i * .19]], .012, M.brushed); }, { description: '与模组附近结构进行热交换，通过冷却液回路带走或传递热量。通道布局为教学示意。', related: ['battery-module-01', 'thermal-pump', 'chiller'], tags: ['热传递', '液冷通道'], explode: [0, .08, 0] });
  part('coolant-reservoir', '冷却液膨胀壶', 'COOLANT RESERVOIR', 'thermal', [-1.35, 1.0, -.67], g => { roundBox(g, [.2, .21, .19], [0, 0, 0], mat('#b7d6df', .05, .3, { transparent: true, opacity: .72 }), .03); cyl(g, .045, .035, [0, .12, 0], M.black, 'y'); }, { description: '冷却回路中的储液和膨胀补偿部件。模型用于展示其在前舱的相对位置。', related: ['thermal-pump', 'coolant-pipes'], tags: ['冷却液', '回路部件'] });
  part('coolant-heater', '冷却液电加热器', 'ELECTRIC COOLANT HEATER', 'thermal', [-.8, .81, -.67], g => { finBox(g, [.25, .12, .17]); cyl(g, .02, .045, [.15, 0, .04], M.cool, 'x'); }, { description: '为相关冷却液回路提供加热能力，参与低温条件下的温度管理。是否采用及其形式因架构而异。', related: ['battery-coldplate', 'thermal-pump'], tags: ['加热', '低温管理'] });
  part('coolant-pipes', '冷却液管路', 'COOLANT CIRCUIT PIPES', 'thermal', [0, 0, 0], g => {
    tube(g, [[-2.12, .72, -.55], [-1.84, .62, -.66], [-1.42, .44, -.79], [1.15, .4, -.79], [1.48, .63, -.55]], .018, M.cool);
    tube(g, [[-2.12, .73, .55], [-1.7, .62, .73], [-1.35, .4, .79], [1.1, .4, .79], [1.5, .64, .54]], .018, M.cool);
  }, { description: '以蓝色管路示意关键部件间的冷却液连接。并非某一车型完整的流体拓扑。', related: ['radiator', 'thermal-pump', 'battery-coldplate'], tags: ['流体回路', '结构连接'], explode: [0, .25, 0] });

  // Running gear, braking, steering and chassis structure.
  for (const x of [-1.5, 1.5]) {
    const key = x < 0 ? 'front' : 'rear', axle = x < 0 ? '前' : '后';
    part(`${key}-subframe`, `${axle}副车架`, `${key.toUpperCase()} SUBFRAME`, 'chassis', [x, .42, 0], g => { for (const z of [-1, 1]) rod(g, [-.43, 0, z * .55], [.43, 0, z * .55], .043, M.dark); for (const a of [-1, 1]) rod(g, [a * .34, 0, -.55], [a * .34, 0, .55], .045, M.dark); }, { description: '为悬架、驱动等部件提供支承与安装连接。外形采用简化梁架示意。', related: [`${key}-motor`, `suspension-${key}-left`, `suspension-${key}-right`], tags: ['支承结构', '安装连接'] });
    for (const s of [-1, 1]) {
      const side = s > 0 ? 'left' : 'right', cn = s > 0 ? '左' : '右';
      part(`wheel-${key}-${side}`, `${axle}${cn}车轮与轮胎`, 'WHEEL & TIRE', 'chassis', [x, .49, s * 1.0], g => wheel(g, s), { description: '车轮总成包括轮辋与轮胎，承担车辆与路面之间的接触、承载和力的传递。', related: [`brake-disc-${key}-${side}`, `suspension-${key}-${side}`], tags: ['轮辋', '轮胎', '路面接触'], explode: [Math.sign(x) * .16, 0, s * .75] });
      part(`brake-disc-${key}-${side}`, `${axle}${cn}制动盘`, 'BRAKE DISC', 'chassis', [x, .49, s * .87], g => { cyl(g, .23, .025, [0, 0, 0], M.brake, 'z'); cyl(g, .075, .05, [0, 0, 0], M.dark, 'z'); for (let j = 0; j < 20; j++) { const a = j / 20 * Math.PI * 2; cyl(g, .006, .027, [Math.cos(a) * .18, Math.sin(a) * .18, 0], M.dark, 'z', .006, 8); } }, { description: '摩擦制动部件，与制动钳及摩擦片共同产生制动力矩。', related: [`brake-caliper-${key}-${side}`, 'brake-actuator'], tags: ['摩擦制动', '机械结构'], explode: [Math.sign(x) * .16, .03, s * .5] });
      part(`brake-caliper-${key}-${side}`, `${axle}${cn}制动钳`, 'BRAKE CALIPER', 'chassis', [x + .16, .56, s * .87], g => { roundBox(g, [.12, .21, .09], [0, 0, 0], M.caliper, .025, [0, 0, -.35]); }, { description: '通过摩擦片夹持制动盘，参与车轮摩擦制动。外部形状为简化示意。', related: [`brake-disc-${key}-${side}`, 'brake-actuator'], tags: ['制动执行'], explode: [Math.sign(x) * .25, .14, s * .55] });
      part(`suspension-${key}-${side}`, `${axle}${cn}弹簧减振器`, 'SPRING & DAMPER', 'chassis', [x, .83, s * .76], g => { cyl(g, .025, .48, [0, 0, 0], M.silver, 'y'); cyl(g, .047, .24, [0, -.12, 0], M.dark, 'y'); const pts = []; for (let i = 0; i <= 100; i++) { const a = i / 100 * Math.PI * 12; pts.push([Math.cos(a) * .065, -.12 + i / 100 * .31, Math.sin(a) * .065]); } tube(g, pts, .008, M.brushed); for (const y of [-.14, .2]) cyl(g, .087, .015, [0, y, 0], M.dark, 'y'); }, { description: '弹簧与减振元件共同参与悬架的承载与振动控制。此处用组合结构示意。', related: [`wheel-${key}-${side}`, `control-arm-${key}-${side}`], tags: ['悬架', '振动控制'], explode: [Math.sign(x) * .28, .43, s * .43] });
      part(`control-arm-${key}-${side}`, `${axle}${cn}悬架控制臂`, 'SUSPENSION CONTROL ARM', 'chassis', [x, .38, s * .62], g => { rod(g, [-.24, 0, -s * .21], [0, .05, s * .2], .027, M.silver); rod(g, [.24, 0, -s * .21], [0, .05, s * .2], .027, M.silver); rod(g, [-.24, 0, -s * .21], [.24, 0, -s * .21], .022, M.dark); for (const a of [-1, 1]) cyl(g, .045, .065, [a * .24, 0, -s * .21], M.black, 'x'); }, { description: '连接轮端与车架，约束车轮相对车身的运动。实际悬架形式和几何关系会因车型不同而变化。', related: [`${key}-subframe`, `wheel-${key}-${side}`], tags: ['运动约束', '底盘连接'] });
    }
  }
  part('steering-rack', '电动助力转向机 EPS', 'ELECTRIC POWER STEERING RACK', 'chassis', [-1.32, .57, 0], g => { cyl(g, .047, 1.2, [0, 0, 0], M.silver, 'z'); cyl(g, .085, .18, [.1, .04, .2], M.dark, 'z'); for (const s of [-1, 1]) rod(g, [0, 0, s * .55], [-.12, .02, s * .87], .018, M.silver); }, { description: '将转向输入传递至轮端，并提供电动助力。图中简化展示齿条壳体和横拉杆。', related: ['steering-column', 'steering-wheel'], tags: ['转向', '电动助力'] });
  part('steering-column', '转向管柱', 'STEERING COLUMN', 'chassis', [-.73, .97, .46], g => { rod(g, [-.52, -.35, 0], [.32, .33, 0], .021, M.silver); cyl(g, .045, .12, [0, .06, 0], M.black, 'x'); }, { description: '连接方向盘与转向机构，并承载相关操作及传感部件。', related: ['steering-wheel', 'steering-rack', 'steering-angle-sensor'], tags: ['转向传递', '机械连接'] });
  part('brake-actuator', '集成制动控制单元', 'INTEGRATED BRAKE ACTUATOR', 'chassis', [-1.02, .98, .67], g => { finBox(g, [.23, .14, .19], M.brushed); cyl(g, .075, .14, [.13, 0, 0], M.dark, 'x'); roundBox(g, [.1, .09, .13], [0, .11, 0], M.white, .015); for (let i = 0; i < 4; i++) cyl(g, .008, .04, [-.07 + i * .045, -.09, .08], M.copper, 'y'); }, { description: '根据制动需求协调并执行相关制动功能。模型用于区分驾驶输入、控制单元与车轮制动部件。', related: ['brake-pedal', 'vcu', 'brake-disc-front-left'], tags: ['制动控制', '执行机构'] });
  part('body-floor', '车身地板与纵梁', 'FLOOR & LONGITUDINAL RAILS', 'chassis', [0, .69, 0], g => { box(g, [3.45, .035, 1.48], [0, 0, 0], M.dark); for (const z of [-1, 1]) box(g, [4.1, .12, .07], [0, -.08, z * .77], M.brushed); for (const x of [-.7, .55]) box(g, [.075, .09, 1.55], [x, -.04, 0], M.silver); }, { description: '车身承载结构的简化地板与纵梁，为座舱及底部部件提供连接参考。', related: ['battery-tray', 'front-subframe', 'rear-subframe'], tags: ['承载', '结构连接'], explode: [0, .65, 0] });

  // Exterior: shaped side shells with wheel arches, glasshouse, body panels and lighting.
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'left' : 'right', name = s > 0 ? '左' : '右';
    part(`body-side-${side}`, `${name}侧围与翼子板`, 'SIDE BODY & FENDERS', 'body', [0, 0, s * .95], g => {
      const sh = new THREE.Shape(); sh.moveTo(-2.45, .72); sh.lineTo(-2.46, 1.01); sh.quadraticCurveTo(-2.3, 1.18, -1.95, 1.2); sh.lineTo(1.82, 1.24); sh.quadraticCurveTo(2.4, 1.22, 2.46, 1.02); sh.lineTo(2.46, .72); sh.lineTo(2.037, .7); sh.absarc(1.5, .58, .55, .22, Math.PI - .22, false); sh.lineTo(-.963, .7); sh.absarc(-1.5, .58, .55, .22, Math.PI - .22, false); sh.lineTo(-2.45, .72);
      const eg = new THREE.ExtrudeGeometry(sh, { depth: .065, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, steps: 1, curveSegments: 16 }); eg.translate(0, 0, -.0325); mesh(g, eg, M.pearl);
      box(g, [1.62, .09, .08], [.05, .71, s * .04], M.black);
      for (const x of [-1.5, 1.5]) { const curve = new THREE.EllipseCurve(x, .58, .563, .563, .18, Math.PI - .18, false, 0); tube(g, curve.getPoints(30).map(p => [p.x, p.y, s * .06]), .023, M.black); }
    }, { shell: true, description: '形成车身侧面轮廓，包含轮拱和侧围的简化结构。可隐藏外壳查看内部部件。', related: ['body-floor', 'front-door-left', 'rear-door-left'], tags: ['车身覆盖件', '轮拱'], explode: [0, .55, s * 1.05] });
    for (const door of [{ id: 'front', name: '前', x: -.28, width: 1.1 }, { id: 'rear', name: '后', x: .84, width: 1.06 }]) {
      part(`${door.id}-door-${side}`, `${name}${door.name}车门`, 'DOOR ASSEMBLY', 'body', [door.x, 1.03, s * 1.005], g => {
        roundBox(g, [door.width, .35, .025], [0, -.01, 0], M.pearl, .02);
        box(g, [.16, .022, .025], [.24, .12, s * .025], M.dark);
        if (door.id === 'front') quad(g, [[-.53, .21, -s * .04], [-.18, .83, -s * .17], [.52, .83, -s * .17], [.52, .21, -s * .04]], M.glass);
        else quad(g, [[-.5, .21, -s * .04], [-.5, .83, -s * .17], [.32, .83, -s * .17], [.52, .21, -s * .04]], M.glass);
        const posts = door.id === 'front' ? [[-.53, .21, -.04 * s], [-.18, .83, -.17 * s], [.52, .83, -.17 * s], [.52, .21, -.04 * s]] : [[-.5, .21, -.04 * s], [-.5, .83, -.17 * s], [.32, .83, -.17 * s], [.52, .21, -.04 * s]];
        for (let i = 0; i < posts.length - 1; i++) rod(g, posts[i], posts[i + 1], .022, i === 1 ? M.pearl : M.black);
      }, { shell: true, description: '车门覆盖件、玻璃和边框的组合示意。展开后可以观察其与座舱的位置关系。', related: ['body-floor', door.id === 'front' ? 'front-seat-left' : 'rear-seat'], tags: ['覆盖件', '座舱入口'], explode: [door.id === 'front' ? -.2 : .2, .8, s * 1.3] });
    }
    part(`mirror-${side}`, `${name}外后视镜`, 'EXTERIOR MIRROR', 'body', [-.82, 1.37, s * 1.08], g => { rod(g, [.05, -.04, -s * .12], [0, 0, 0], .026, M.black); roundBox(g, [.22, .12, .17], [0, .02, s * .04], M.pearl, .04); box(g, [.012, .07, .12], [.112, .02, s * .04], M.glass); }, { shell: true, description: '提供车辆侧后方观察的外部部件。此处展示壳体与镜面的位置关系。', related: [`front-door-${side}`], tags: ['外饰', '观察'], explode: [-.2, 1.1, s * 1.3] });
  }
  part('hood', '前舱盖', 'FRONT HOOD', 'body', [-1.71, 1.16, 0], g => {
    const rows = 10, cols = 12, verts = [], idx = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const u = i / rows, v = j / cols; verts.push((u - .5) * 1.39, -.085 + u * .15 + Math.sin(v * Math.PI) * .027, (v - .5) * (1.72 + u * .1)); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geometry.setIndex(idx); geometry.computeVertexNormals(); mesh(g, geometry, M.pearl);
    for (const s of [-1, 1]) rod(g, [-.58, -.08, s * .66], [.6, .05, s * .58], .007, M.brushed);
  }, { shell: true, description: '前舱的外覆盖件。展开后可以观察前部电驱、散热与电气部件。', related: ['front-motor', 'radiator', 'lv-battery'], tags: ['覆盖件', '前舱'], explode: [-.65, 1.35, 0] });
  part('roof', '车顶与全景玻璃', 'ROOF & PANORAMIC GLASS', 'body', [.38, 1.93, 0], g => { roundBox(g, [2.05, .055, 1.69], [0, 0, 0], M.pearl, .025); roundBox(g, [1.64, .013, 1.39], [0, .035, 0], M.roofGlass, .006); for (const s of [-1, 1]) roundBox(g, [1.9, .035, .035], [0, .055, s * .77], M.dark, .012); }, { shell: true, description: '车顶和玻璃区域的组合示意。可通过隐藏或透视外壳观察座舱。', related: ['windshield', 'rear-window', 'rear-seat'], tags: ['上车身', '玻璃'], explode: [0, 2.05, 0] });
  part('windshield', '前风挡玻璃', 'WINDSHIELD', 'body', [0, 0, 0], g => { quad(g, [[-1.02, 1.25, -.88], [-.62, 1.94, -.81], [-.62, 1.94, .81], [-1.02, 1.25, .88]], M.glass); for (const s of [-1, 1]) rod(g, [-1.02, 1.25, s * .89], [-.62, 1.95, s * .82], .035, M.pearl); rod(g, [-1.01, 1.26, -.88], [-1.01, 1.26, .88], .018, M.black); for (const s of [-1, 1]) rod(g, [-1.025, 1.27, s * .67], [-.92, 1.4, s * .2], .008, M.black); }, { shell: true, description: '车辆前部玻璃和 A 柱边框示意。前视摄像头位于其附近。', related: ['front-camera', 'dashboard'], tags: ['玻璃', '前方视野'], explode: [-.6, 1.65, 0] });
  part('rear-window', '后风挡玻璃与后柱', 'REAR WINDOW', 'body', [0, 0, 0], g => { quad(g, [[1.42, 1.93, -.81], [2.13, 1.28, -.86], [2.13, 1.28, .86], [1.42, 1.93, .81]], M.glass); for (const s of [-1, 1]) rod(g, [1.42, 1.94, s * .82], [2.15, 1.27, s * .88], .045, M.pearl); }, { shell: true, description: '后部玻璃及周围边框，构成车尾上部的视野与外形。', related: ['roof', 'tailgate'], tags: ['玻璃', '后车身'], explode: [.55, 1.65, 0] });
  part('tailgate', '尾门与后部覆盖件', 'TAILGATE', 'body', [2.29, 1.08, 0], g => { roundBox(g, [.28, .31, 1.72], [0, 0, 0], M.pearl, .04); box(g, [.015, .09, .35], [.15, -.08, 0], M.black); }, { shell: true, description: '车辆后部覆盖件与尾门下部的简化结构。展开后可观察后部电驱及充电部件。', related: ['rear-motor', 'rear-window'], tags: ['覆盖件', '后舱'], explode: [.75, 1.08, 0] });
  part('front-bumper', '前保险杠总成', 'FRONT BUMPER', 'body', [-2.43, .84, 0], g => { roundBox(g, [.16, .33, 1.86], [0, 0, 0], M.pearl, .05); roundBox(g, [.04, .13, 1.3], [-.095, -.05, 0], M.black, .018); for (const s of [-1, 1]) roundBox(g, [.04, .14, .13], [-.095, -.025, s * .76], M.black, .018); }, { shell: true, description: '前部外饰与防护相关组件的外形示意，雷达和泊车传感器布置在附近。', related: ['front-radar', 'ultrasonic-sensors', 'radiator'], tags: ['外饰', '前部防护'], explode: [-.85, .28, 0] });
  part('rear-bumper', '后保险杠总成', 'REAR BUMPER', 'body', [2.43, .8, 0], g => { roundBox(g, [.15, .25, 1.86], [0, 0, 0], M.pearl, .04); roundBox(g, [.04, .09, 1.5], [.08, -.07, 0], M.black, .02); }, { shell: true, description: '车尾下部外覆盖总成，示意其与后车身及底盘的位置关系。', related: ['tailgate', 'ultrasonic-sensors'], tags: ['外饰', '后部防护'], explode: [.85, .25, 0] });
  part('front-lights', '前大灯与贯穿灯带', 'FRONT LIGHTING', 'body', [-2.4, 1.1, 0], g => { tube(g, [[.02, .02, -.84], [-.055, -.015, -.5], [-.065, -.02, 0], [-.055, -.015, .5], [.02, .02, .84]], .015, M.cyan); for (const s of [-1, 1]) { roundBox(g, [.04, .065, .3], [0, .035, s * .68], M.black, .013); for (let j = 0; j < 3; j++) box(g, [.047, .026, .065], [-.027, .038, s * .68 + (j - 1) * .08], M.cyan); } }, { shell: true, description: '整车照明部件的简化组合。与低压电气和车身控制功能关联。', related: ['body-controller', 'lv-fusebox'], tags: ['照明', '外饰'], explode: [-.8, .7, 0] });
  part('rear-lights', '后尾灯与贯穿灯带', 'REAR LIGHTING', 'body', [2.43, 1.1, 0], g => { tube(g, [[0, 0, -.83], [.02, .025, -.4], [.025, .025, .4], [0, 0, .83]], .021, M.red); for (const s of [-1, 1]) box(g, [.04, .055, .22], [0, -.015, s * .72], M.red); }, { shell: true, description: '后部灯具组合的简化外形，展示其在整车中的位置。', related: ['body-controller', 'lv-fusebox'], tags: ['照明', '车身电气'], explode: [.8, .65, 0] });

  // Passenger compartment and low-voltage electronics.
  for (const s of [-1, 1]) part(`front-seat-${s > 0 ? 'left' : 'right'}`, `前排${s > 0 ? '左' : '右'}座椅`, 'FRONT SEAT', 'cabin', [-.08, .93, s * .46], g => seat(g), { description: '前排座椅与头枕的组合示意。座椅下方的导轨连接车身地板。', related: ['body-floor', 'dashboard'], tags: ['座舱', '人体工学'] });
  part('rear-seat', '后排座椅', 'REAR BENCH SEAT', 'cabin', [1.04, .94, 0], g => seat(g, true), { description: '后排座椅与头枕的组合示意，用于建立座舱与后部结构之间的空间关系。', related: ['body-floor', 'roof'], tags: ['座舱', '乘员空间'] });
  part('dashboard', '仪表台与前围区域', 'DASHBOARD', 'cabin', [-.77, 1.21, 0], g => { roundBox(g, [.38, .18, 1.58], [0, 0, 0], M.seatDark, .05); for (const s of [-1, 1]) roundBox(g, [.04, .04, .22], [.21, .025, s * .62], M.black, .01); box(g, [.008, .02, 1.2], [.204, .06, 0], M.brushed); }, { description: '承载仪表与操作界面的座舱结构，同时为观察踏板、控制器和前舱提供位置参考。', related: ['instrument-display', 'center-display', 'accelerator-pedal'], tags: ['座舱结构', '操作界面'] });
  part('steering-wheel', '方向盘', 'STEERING WHEEL', 'cabin', [-.43, 1.32, .46], g => { torus(g, .17, .022, [0, 0, 0], M.black, 'x'); cyl(g, .066, .045, [0, 0, 0], M.seatDark, 'x'); for (const a of [-.7, .7, Math.PI]) rod(g, [0, 0, 0], [0, Math.cos(a) * .145, Math.sin(a) * .145], .018, M.brushed); }, { description: '驾驶者的转向操作界面，通过转向管柱等结构与转向系统关联。', related: ['steering-column', 'steering-angle-sensor'], tags: ['驾驶输入', '人机交互'] });
  part('center-display', '中央信息显示屏', 'CENTER INFORMATION DISPLAY', 'cabin', [-.55, 1.47, -.05], g => { roundBox(g, [.035, .24, .42], [0, 0, 0], M.black, .012); box(g, [.004, .204, .382], [.022, 0, 0], M.cool); box(g, [.006, .008, .22], [.025, -.065, 0], M.cyan); }, { description: '显示车辆和座舱相关信息的人机交互部件，形状和尺寸为示意。', related: ['gateway', 'body-controller'], tags: ['信息显示', '座舱电子'] });
  part('instrument-display', '驾驶仪表显示屏', 'DRIVER INSTRUMENT CLUSTER', 'cabin', [-.67, 1.4, .46], g => { roundBox(g, [.04, .12, .3], [0, 0, 0], M.black, .014); box(g, [.005, .085, .26], [.023, 0, 0], M.cool); }, { description: '向驾驶者呈现车辆状态信息的显示部件。', related: ['vcu', 'gateway'], tags: ['状态显示', '人机交互'] });
  part('center-console', '中央扶手与控制台', 'CENTER CONSOLE', 'cabin', [.02, .94, 0], g => { roundBox(g, [.86, .27, .24], [0, 0, 0], M.seatDark, .04); roundBox(g, [.3, .055, .25], [.2, .16, 0], M.seat, .025); for (const x of [-.18, -.04]) cyl(g, .047, .025, [x, .15, 0], M.black, 'y'); }, { description: '座舱中央的储物、扶手及操作区域示意。', related: ['front-seat-left', 'center-display'], tags: ['座舱布置'] });
  part('lv-battery', '12V 低压蓄电池', 'LOW-VOLTAGE BATTERY', 'electrical', [-1.52, 1.03, -.55], g => { roundBox(g, [.32, .22, .23], [0, 0, 0], M.black, .02); box(g, [.34, .025, .25], [0, .12, 0], M.dark); for (const s of [-1, 1]) { cyl(g, .016, .025, [s * .1, .15, 0], s > 0 ? M.red : M.silver, 'y'); box(g, [.07, .004, .07], [s * .1, .136, 0], s > 0 ? M.red : M.black); } }, { description: '为低压电子设备及相关功能提供电源。示意架构使用 12V 低压系统，其他车型可采用不同低压方案。', related: ['dc-dc', 'lv-fusebox', 'body-controller'], tags: ['低压电源', '电气系统'] });
  part('lv-fusebox', '低压配电与熔断器盒', 'LOW-VOLTAGE FUSE BOX', 'electrical', [-1.13, 1.0, .48], g => { roundBox(g, [.24, .1, .22], [0, 0, 0], M.black, .02); for (let i = 0; i < 6; i++) box(g, [.025, .027, .045], [(i % 3 - 1) * .06, .065, (Math.floor(i / 3) - .5) * .08], i % 2 ? M.cool : M.orange); }, { description: '低压回路的配电与保护部件，为车身、照明等电子设备提供连接。', related: ['lv-battery', 'body-controller', 'front-lights'], tags: ['低压配电', '回路保护'] });
  part('body-controller', '车身控制器 BCM', 'BODY CONTROL MODULE', 'electrical', [-.56, 1.07, -.57], g => { roundBox(g, [.26, .07, .2], [0, 0, 0], M.dark, .015); for (let i = 0; i < 3; i++) box(g, [.06, .045, .04], [-.08 + i * .08, 0, .12], M.black); }, { description: '协调部分车身电子功能，例如灯光、门锁等。实际功能分配随车辆架构不同。', related: ['gateway', 'front-lights', 'rear-lights', 'lv-fusebox'], tags: ['车身电子', '功能控制'] });
  part('lv-harness', '低压供电线束', 'LOW-VOLTAGE POWER HARNESS', 'electrical', [0, 0, 0], g => { tube(g, [[-1.6, 1.0, -.55], [-1.1, .99, -.58], [-.7, .9, .63], [1.0, .81, .65], [2.15, .96, .61]], .012, M.black); tube(g, [[-1.1, .99, -.58], [-1.2, .99, .5], [-2.25, 1.02, .74]], .011, M.black); }, { description: '以简化路径表示低压设备之间的供电连接。与橙色高压线束及蓝色冷却管路区分。', related: ['lv-battery', 'lv-fusebox', 'body-controller'], tags: ['低压连接', '线束布置'], explode: [0, .7, .36] });

  root.updateMatrixWorld(true);
  for (const p of parts) {
    p.baseBox = new THREE.Box3().setFromObject(p.group);
    p.centerLocal = p.baseBox.getCenter(V()).sub(p.base);
    p.group.traverse(o => {
      if (!o.isMesh) return;
      // Each mesh owns its material so interaction never changes a different part.
      o.material = o.material.clone(); o.userData.material_key = o.uuid; materialOriginals.set(o.uuid, o.material.clone());
      o.userData.originalRenderOrder = o.renderOrder;
    });
  }
  return { root, parts, byId, systems: SYSTEMS, materialOriginals };
}

export function modelManifest(parts) {
  return {
    schema_version: '1.0', title: '知维 · 通用双电机纯电 SUV 结构教学模型',
    coordinate_system: { up: '+Y', front: '-X', left: '+Z', units: 'meters' },
    scope: '通用架构与近似布置；逻辑部件组可独立点选。数量、比例与连接用于结构教学。',
    systems: SYSTEMS,
    sources: [
      { title: 'Bosch — Battery electric drives', url: 'https://www.bosch-mobility.com/en/solutions/powertrain/battery-electric/' },
      { title: 'Bosch — Vehicle control unit', url: 'https://www.bosch-mobility.com/en/solutions/control-units/vehicle-control-unit/' },
      { title: 'TI — HEV/EV OBC & DC/DC converter', url: 'https://www.ti.com/en-us/applications/automotive/hev-ev-powertrain/hevev-obc-dc-dc-converter' }
    ],
    parts: parts.map(p => ({ id: p.id, knowledge_id: p.id, model_object: p.group.name, title: p.name, english_name: p.en, system_id: p.system, description: p.description, related_ids: p.related, tags: p.tags, exterior: p.shell, assembled_position: p.base.toArray(), exploded_offset: p.offset.toArray() }))
  };
}
