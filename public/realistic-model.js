import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createVehicle, SYSTEMS } from './model.js';

// Keep the knowledge IDs of the energy, control and drive systems; replace the
// old proxy exterior with attributed, independently selectable glTF geometry.
export async function createRealisticVehicle(onProgress) {
  const vehicle = createVehicle();
  const { root, parts, byId, materialOriginals } = vehicle;
  const gltf = await new GLTFLoader().loadAsync('./assets/realistic-car-source.glb', onProgress);
  const source = gltf.scene;
  source.rotation.y = -Math.PI / 2;
  source.position.y = .17;
  source.updateMatrixWorld(true);
  const imported = new Map();
  const sourceMeshNames = [];
  const removed = ['Engine', 'License_Plate', 'InteriorSteeringEmblem', 'Axles'];
  const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);

  function sourceMaterial(original) {
    const m = original.clone(), name = original.name || '';
    if (name.includes('Paint')) {
      m.color.set(name.includes('Paint 2') ? '#26313a' : '#444d57');
      m.metalness = .8; m.roughness = .3;
      m.normalMap = null; m.aoMapIntensity = 0;
      if ('clearcoat' in m) { m.clearcoat = .75; m.clearcoatRoughness = .22; }
      if ('iridescence' in m) m.iridescence = 0;
    }
    if (name.includes('Interior 3')) { m.color.set('#202a31'); m.roughness = .72; m.normalScale?.set(.15,.15); }
    if (name === 'Interior 1') { m.color.set('#101820'); m.roughness = .63; }
    if (name === 'Interior 2') { m.color.set('#3b444c'); m.roughness = .74; }
    if (name === 'Glass') { m.color.set('#405563'); m.roughness = .09; m.transmission = 0; m.transparent=true;m.opacity=.3;m.depthWrite=false;m.side=THREE.DoubleSide; }
    if (name === 'Mechanical') { m.color.set('#495760'); m.metalness = .7; m.roughness = .45; m.aoMapIntensity = .6; }
    if (name === 'Brake') { m.color.set('#8b3834'); m.roughness = .36; }
    if (name === 'Tireside' || name === 'Tiretread') { m.roughness = .79; m.aoMapIntensity = .5; }
    if (name === 'Rim1' || name === 'Rim2') { m.color.set('#929da6'); m.metalness = .86; m.roughness = .23; }
    if (name === 'Headlight') { m.emissive.set('#d9f3ff'); m.emissiveIntensity = .65; }
    if (name === 'Dashboard') m.emissiveIntensity = .9;
    m.needsUpdate = true; return m;
  }

  // Split a combined source mesh by triangle location while preserving every
  // attribute (normal, UV, second UV for baked occlusion, etc.).
  function splitGeometry(geometry, classify, connected=false) {
    const plain = geometry.index ? geometry.toNonIndexed() : geometry;
    const pos = plain.attributes.position, buckets = new Map();
    let componentKeys;
    if(connected){
      const count=pos.count/3,parent=Array.from({length:count},(_,i)=>i),vertexOwners=new Map();
      const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x};
      for(let t=0;t<count;t++)for(let c=0;c<3;c++){
        const i=t*3+c,key=`${Math.round(pos.getX(i)*10000)},${Math.round(pos.getY(i)*10000)},${Math.round(pos.getZ(i)*10000)}`;
        if(vertexOwners.has(key))parent[find(t)]=find(vertexOwners.get(key));else vertexOwners.set(key,t);
      }
      const bounds=new Map();for(let t=0;t<count;t++){const r=find(t);if(!bounds.has(r))bounds.set(r,new THREE.Box3());for(let c=0;c<3;c++)bounds.get(r).expandByPoint(V(pos.getX(t*3+c),pos.getY(t*3+c),pos.getZ(t*3+c)));}
      const labels=new Map([...bounds].map(([r,b])=>{const c=b.getCenter(V());return[r,classify(c.x,c.y,c.z)]}));
      componentKeys=Array.from({length:count},(_,t)=>labels.get(find(t)));
    }
    for (let i = 0; i < pos.count; i += 3) {
      const x = (pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3;
      const y = (pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
      const z = (pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3;
      const key = componentKeys ? componentKeys[i/3] : classify(x,y,z);
      if (!key) continue;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(i,i+1,i+2);
    }
    const result = new Map();
    for (const [key, indices] of buckets) {
      const g = new THREE.BufferGeometry();
      for (const [name,a] of Object.entries(plain.attributes)) {
        const values = new Float32Array(indices.length*a.itemSize);
        for (let i=0;i<indices.length;i++) for(let c=0;c<a.itemSize;c++) values[i*a.itemSize+c]=a.getComponent(indices[i],c);
        g.setAttribute(name,new THREE.Float32BufferAttribute(values,a.itemSize));
      }
      g.computeBoundingBox(); g.computeBoundingSphere(); result.set(key,g);
    }
    if (geometry.index) plain.dispose(); return result;
  }
  function add(id, geometry, material, sourceName) {
    if(!imported.has(id)) imported.set(id,[]);
    const m = new THREE.Mesh(geometry, material); m.name=sourceName; m.castShadow=m.receiveShadow=true;
    imported.get(id).push(m);
  }
  source.traverse(o => {
    if(!o.isMesh) return;
    const chain=[];for(let n=o;n&&n!==source;n=n.parent)chain.push(n.name);
    const has = text=>chain.some(n=>n===text);
    if(removed.some(has))return;
    const name=chain.find(n=>n&&!n.startsWith('mesh_'))||o.name;
    const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);
    const material=sourceMaterial(o.material);
    sourceMeshNames.push(name);
    const wheel=chain.find(n=>/^Wheel(Front|Rear)[LR]/.test(n));
    if(wheel){
      const m=wheel.match(/^Wheel(Front|Rear)(L|R)/), axle=m[1].toLowerCase(), side=m[2]==='L'?'left':'right';
      const type=wheel.includes('BrakeDisc')?'brake-disc':wheel.includes('BrakePad')?'brake-caliper':'wheel';
      add(`${type}-${axle}-${side}`,geometry,material,name);return;
    }
    if(has('InteriorSeatsColor1')||has('InteriorSeatsColor2')||has('InteriorSeatsFrame1')||has('InteriorSeatsFrame2')){
      const splits=splitGeometry(geometry,(x,y,z)=>x>.35?'rear-seat':z>.06?'front-seat-left':z<-.06?'front-seat-right':'driver-seat-center',true);
      for(const[id,g]of splits)add(id,g,material.clone(),name);geometry.dispose();return;
    }
    if(has('BodyPanelsColor2')){
      const splits=splitGeometry(geometry,(x,y,z)=>x<-1.75?'front-bumper':x>1.45?'rear-bumper':z>0?'body-side-left':'body-side-right');
      for(const[id,g]of splits)add(id,g,material.clone(),name);geometry.dispose();return;
    }
    let id;
    if(has('BodyDoorLMirror')||has('BodyDoorLMirrorColor1')||has('BodyDoorLMirrorColor2'))id='mirror-left';
    else if(has('BodyDoorRMirror')||has('BodyDoorRMirrorColor1')||has('BodyDoorRMirrorColor2'))id='mirror-right';
    else if(has('BodyDoorLColor1'))id='front-door-left';
    else if(has('BodyDoorRColor1'))id='front-door-right';
    else if(has('BodyHeadlights'))id='front-lights';
    else if(has('BodyHood'))id='hood';
    else if(has('BodyRearwindow')||has('BodyWindowsRearSides'))id='rear-window';
    else if(has('BodyTaillights')||has('BodyTurnsignalsRear'))id='rear-lights';
    else if(has('BodyRearPanelsColor1'))id='tailgate';
    else if(has('BodyRoofPanel'))id='roof';
    else if(has('BodyPillars'))id='body-frame';
    else if(has('BodyWindshieldWipers')||has('BodyWindshieldWipersBase'))id='windshield-wipers';
    else if(has('BodyWindshield')||has('BodyWindshieldGasket'))id='windshield';
    else if(has('InteriorPedalAccel')||has('InteriorPedalAccelArm'))id='accelerator-pedal';
    else if(has('InteriorPedalBrake')||has('InteriorPedalBrakeArm'))id='brake-pedal';
    else if(has('InteriorSteeringCylinder'))id='steering-wheel';
    else if(has('InteriorSteeringDash'))id='instrument-display';
    else if(has('InteriorSteeringBase')||has('InteriorSteeringDashColumn'))id='steering-column';
    else if(has('InteriorSteeringHandleL')||has('InteriorSteeringHandleR'))id='steering-switches';
    else if(has('InteriorDashMid')||has('InteriorDashSides'))id='dashboard';
    else if(has('InteriorMid'))id='center-console';
    else if(has('InteriorCage')||has('InteriorPillar'))id='interior-headliner';
    else if(has('InteriorFloor')||has('InteriorFloormats')||name==='BodyUnderside')id='body-floor';
    else id='interior-trim';
    add(id,geometry,material,name);
  });

  const oldById = new Map(parts.map(p=>[p.id,p]));
  const deleteIds=new Set(['rear-door-left','rear-door-right']);
  for(const p of [...parts]){
    if(imported.has(p.id)||deleteIds.has(p.id)||p.system==='body'||(p.system==='cabin'&&p.id!=='center-display')){
      root.remove(p.group);parts.splice(parts.indexOf(p),1);byId.delete(p.id);continue;
    }
    // Package the generic EV internals beneath the lower, detailed concept body.
    p.base.y*=.76;p.group.position.copy(p.base);p.group.scale.y*=.76;
    if(p.base.x>1.25&&['drive','chassis','control'].includes(p.system)) {p.base.x-=.18;p.group.position.x=p.base.x;}
    p.offset.y*=.58;
    if(p.system==='energy'&&p.id.startsWith('battery-module'))p.offset.y=.17;
    if(p.id==='battery-lid')p.offset.set(0,.8,0);
    if(p.id==='battery-tray')p.offset.set(0,-.015,0);
    if(p.id==='battery-cell')p.offset.set(-.32,.64,-.34);
    if(p.id==='bms')p.offset.set(.5,.48,-.7);
    if(p.id==='front-camera'){p.base.set(-.85,1.15,0);p.group.position.copy(p.base);}
    if(p.id==='center-display'){p.base.set(-1.2,.9,.4);p.group.position.copy(p.base);p.group.scale.set(.8,.8,.8);}
    if(p.id==='steering-angle-sensor'){p.base.set(-1.15,.79,0);p.group.position.copy(p.base);}
    if(p.id==='ac-charge-port'||p.id==='dc-charge-port'){
      p.base.set(.83,p.id==='ac-charge-port'?1.02:.91,1.08);p.group.position.copy(p.base);p.offset.set(.25,.25,.7);
    }
    if(p.id==='ultrasonic-sensors'){
      p.group.scale.set(1,1,1);p.group.traverse(o=>{if(!o.isMesh)return;o.position.x=o.position.x<0?-2.39:1.925;o.position.y=.57;o.position.z*=.8;});
    }
    if(p.id==='hv-cable-rear'){
      const material=p.group.children[0].material.clone();p.group.clear();p.group.scale.set(1,1,1);
      const line=points=>{const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(a=>V(...a))),40,.017,8,false),material.clone());m.castShadow=true;p.group.add(m)};
      for(const z of [-.035,.035])line([[1.1,.44,.55+z],[1.37,.5,.58+z],[1.55,.61,.12+z],[1.32,.74,.05+z]]);
      line([[1.1,.44,.62],[1.25,.55,.8],[.83,.77,.99],[.83,.91,1.08]]);
    }
  }
  const specs={
    'body-frame':{name:'车身骨架与门框',en:'BODY FRAME & PILLARS',system:'body',shell:false,explode:[0,0,0],description:'保留车顶边梁、立柱和门框的写实曲面结构。分层爆炸时骨架留在装配位置，用来理解各部件的空间关系。',related:['hood','front-door-left','front-door-right','body-floor']},
    'windshield-wipers':{name:'前风挡雨刮总成',en:'WINDSHIELD WIPERS',system:'body',shell:true,explode:[-.55,.8,0],related:['windshield','body-controller']},
    'steering-switches':{name:'转向柱组合开关',en:'STEERING COLUMN SWITCHES',system:'control',shell:false,explode:[-.2,.4,.25],related:['steering-wheel','body-controller']},
    'interior-headliner':{name:'车内顶棚与立柱饰板',en:'HEADLINER & PILLAR TRIM',system:'cabin',shell:false,explode:[0,1.15,0],related:['roof','body-frame']},
    'interior-trim':{name:'座舱内饰结构',en:'INTERIOR TRIM',system:'cabin',shell:false,explode:[0,.4,0],related:['dashboard','body-floor']},
    'driver-seat-center':{name:'驾驶座椅中部结构',en:'DRIVER SEAT STRUCTURE',system:'cabin',shell:false,explode:[0,.5,0],related:['front-seat-left','front-seat-right']}
  };
  const overrides={
    'hood':{name:'前舱覆盖总成',explode:[-.8,.8,0]},'roof':{explode:[0,1.55,0]},
    'front-door-left':{name:'左侧车门总成',explode:[0,.18,1.35]},'front-door-right':{name:'右侧车门总成',explode:[0,.18,-1.35]},
    'tailgate':{name:'后舱车身覆盖总成',explode:[.8,.6,0]},'windshield':{explode:[-.6,1,0]},'rear-window':{explode:[.5,1.1,0]},
    'body-floor':{name:'车身底部承载与地板',explode:[0,.42,0]},
    'body-side-left':{name:'左侧下部覆盖件',explode:[0,.05,.55]},'body-side-right':{name:'右侧下部覆盖件',explode:[0,.05,-.55]},
    'front-bumper':{name:'前部下护板与导流件',explode:[-.9,.05,0]},'rear-bumper':{name:'后部下护板与饰件',explode:[.9,.05,0]},
    'mirror-left':{explode:[0,.3,1.5]},'mirror-right':{explode:[0,.3,-1.5]},
    'front-seat-left':{name:'左侧座椅结构',explode:[0,.55,.3]},'front-seat-right':{name:'右侧座椅结构',explode:[0,.55,-.3]},'rear-seat':{explode:[.3,.55,0]},
    'dashboard':{explode:[-.35,.6,0]},'center-console':{name:'座舱中部饰板与通道',description:'源模型的座舱中部与侧围内饰组合，用于观察内饰、地板与车体骨架之间的位置关系。',explode:[0,.6,0]},'steering-wheel':{explode:[-.1,.7,.15]},
    'front-lights':{explode:[-.9,.4,0]},'rear-lights':{explode:[.9,.4,0]}
  };
  for(const[id,meshes]of imported){
    const old=oldById.get(id),spec={...(old||{}),...(specs[id]||{}),...(overrides[id]||{})};
    const group=new THREE.Group();group.name=id;for(const m of meshes)group.add(m);root.add(group);root.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(group),center=bounds.getCenter(V());
    for(const m of meshes)m.geometry.translate(-center.x,-center.y,-center.z);group.position.copy(center);
    const sys=spec.system||'cabin';
    const p={id,name:spec.name||id,en:spec.en||id.toUpperCase(),system:sys,description:spec.description||SYSTEMS.find(s=>s.id===sys).intro,related:spec.related||[],tags:spec.tags||['写实几何','结构探索'],shell:Boolean(spec.shell),group,base:center.clone(),offset:V(...(spec.explode||[0,.5,0])),geometry_source:'CarConcept · Eric Chadwick / DGG · CC BY 4.0'};
    group.userData={part_id:id,knowledge_id:id,title:p.name,system_id:sys,geometry_source:p.geometry_source};parts.push(p);byId.set(id,p);
  }
  const aliases={'rear-door-left':'tailgate','rear-door-right':'tailgate'};
  materialOriginals.clear();root.updateMatrixWorld(true);
  for(const p of parts){
    p.related=[...new Set(p.related.map(id=>aliases[id]||id).filter(id=>byId.has(id)&&id!==p.id))];
    p.group.userData={...p.group.userData,part_id:p.id,knowledge_id:p.id,title:p.name,system_id:p.system};
    p.baseBox=new THREE.Box3().setFromObject(p.group);p.centerLocal=p.group.worldToLocal(p.baseBox.getCenter(V()));
    p.group.traverse(o=>{if(!o.isMesh)return;o.material=o.material.clone();o.userData={part_id:p.id,knowledge_id:p.id,material_key:o.uuid,originalRenderOrder:0};materialOriginals.set(o.uuid,o.material.clone());});
  }
  root.name='Zhiwei_Realistic_BEV_Concept';
  vehicle.metadata={
    title:'知维 · 写实纯电概念车结构探索',model_version:'2.0',
    scope:'公开授权的写实概念车车体与座舱，结合自行建模的通用纯电双电机内部系统。原资产的 Engine 与 Axles 已移除。内部布置、尺寸与连接为教学示意，不代表量产车型装配数据。',
    geometry_assets:[{title:'Car Concept',creator:'Eric Chadwick / Darmstadt Graphics Group GmbH (2024)',original_model:'Unity Fan (public-domain source)',license:'CC BY 4.0',url:'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept',changes:'车漆及内饰材质调整；移除 Engine、Axles、车牌与方向盘徽标；按功能部件重组；加入通用纯电内部系统。'}],
    previous_id_aliases:aliases,source_objects_excluded:removed
  };
  return vehicle;
}
