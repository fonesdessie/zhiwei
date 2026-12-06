import {Vector3} from 'three';
// The car-paint, glazing, insulating materials and orange connectors keep their distinct finishes.
export function finishPowertrainMesh(o, partId){
  if(!/^(battery-(tray|lid|cell|module-\d+)|(front|rear)-(motor|inverter|reducer|differential))$/.test(partId))return;
  const m=o.material;
  if(!m.isMeshStandardMaterial)return;
  const c=m.color;
  const warm=c.r>c.b*1.6&&c.r>c.g*1.12;
  if(warm){m.roughness=.38;m.envMapIntensity=.48;return}
  const l=c.getHSL({}).l;
  m.color.set(l<.052?0x545963:l<.17?0xa8aaae:0xd6d6d4);
  m.metalness=.97;m.roughness=l<.052?.32:.21;m.envMapIntensity=.60;
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox;
  const size=bb.getSize(new Vector3());const localCenter=bb.getCenter(new Vector3());
  m.onBeforeCompile=shader=>{
    shader.uniforms.surfaceCenter={value:localCenter};shader.uniforms.surfaceSize={value:size};
    shader.vertexShader='varying vec3 vBrushedCoord;uniform vec3 surfaceSize;uniform vec3 surfaceCenter;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBrushedCoord=(position-surfaceCenter)/max(surfaceSize,vec3(.0001));');
    shader.fragmentShader='varying vec3 vBrushedCoord;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 nStudio=inverseTransformDirection(normal,viewMatrix);
      vec3 eyeStudio=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 refl=reflect(-eyeStudio,nStudio);
      float sweep=dot(refl,normalize(vec3(.59,.68,-.44))) + dot(vBrushedCoord,vec3(.48,.13,-.36));
      float band=exp(-pow(abs((sweep-.57)/.22),2.))+.40*exp(-pow(abs((sweep+.58)/.12),2.));
      float fill= .08 + .32*smoothstep(-.70,.02,sweep) + 1.7*band;
      float scratch=sin(vBrushedCoord.y*780.0+sin(vBrushedCoord.x*7.0)*.12+vBrushedCoord.z*800.0);
      float linearGrain=1.0+.023*scratch*clamp(1.0-fwidth(vBrushedCoord.y*155.+vBrushedCoord.z*155.),0.,1.);
      vec3 reflection=fill*diffuseColor.rgb*linearGrain;
      outgoingLight=.32*outgoingLight + .85*reflection;
      #include <opaque_fragment>
    `);
  };
  m.needsUpdate=true;

}
