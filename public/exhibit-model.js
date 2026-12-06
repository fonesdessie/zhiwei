import {finishPowertrainMesh} from './brushed-metal.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Use the same assembled asset, straight-ahead wheel pose and finish as the driving film.
export async function loadExhibitVehicle(){
  const [gltf,manifest]=await Promise.all([
    new GLTFLoader().loadAsync('./assets/zhiwei-dual-motor-ev.glb'),
    fetch('./model-map.json').then(r=>{if(!r.ok)throw Error('无法读取部件清单');return r.json()})
  ]);
  const root=gltf.scene.children[0];
  root.updateMatrixWorld(true);
  const nodes=new Map();
  root.traverse(o=>{if(o.userData.title && o.userData.part_id)nodes.set(o.userData.part_id,o)});
  const straight=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/6);
  for(const side of ['left','right']){
    const pivot=nodes.get('wheel-front-'+side).position.clone();
    for(const name of ['wheel','brake-disc','brake-caliper']){
      const node=nodes.get(name+'-front-'+side);
      if(node.userData.road_aligned)continue;
      node.position.sub(pivot).applyQuaternion(straight).add(pivot);
      node.quaternion.premultiply(straight);node.userData.road_aligned=true;
    }
  }
  root.updateMatrixWorld(true);
  const materialOriginals=new Map();
  const parts=manifest.parts.map(data=>{
    const group=nodes.get(data.id);
    if(!group)throw Error('模型缺少部件 '+data.id);
    group.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const m=mesh.material=mesh.material.clone();
      if(m.name.startsWith('Paint')){m.color.set(m.name.includes('1')?0x9ca6b2:0x444d5a);m.metalness=.86;m.roughness=.23}
      if(m.name==='Glass'){m.color.set(0x344454);m.opacity=.82;m.transparent=true}
      if(m.name==='Headlight'){m.emissive.set(0xddeeff);m.emissiveIntensity=1.5}
      finishPowertrainMesh(mesh,data.id);
      mesh.castShadow=true;mesh.receiveShadow=true;
      Object.assign(mesh.userData,{part_id:data.id,knowledge_id:data.id,system_id:data.system_id,material_key:mesh.uuid,originalRenderOrder:mesh.renderOrder});
      const pristine=m.clone();
      pristine.onBeforeCompile=m.onBeforeCompile;
      materialOriginals.set(mesh.uuid,pristine);
    });
    const baseBox=new THREE.Box3().setFromObject(group);
    return {id:data.id,name:data.title,en:data.english_name,system:data.system_id,description:data.description,related:data.related_ids,tags:data.tags,shell:data.exterior,
      group,base:group.position.clone(),offset:new THREE.Vector3().fromArray(data.exploded_offset),baseBox,centerLocal:group.worldToLocal(baseBox.getCenter(new THREE.Vector3()))};
  });
  const {parts:sourceParts,...metadata}=manifest;
  return {root,parts,byId:new Map(parts.map(p=>[p.id,p])),materialOriginals,metadata};
}
