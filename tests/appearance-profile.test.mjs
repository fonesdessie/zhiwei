import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,loadAppearance,foreground,palettes} from '../public/appearance-state.js';
import {recordPart,recordStep,readRecord,clearFootprints,recordPrefix} from '../public/learning-record.js';
import {LEARNING_PATH} from '../public/knowledge-seeds.js';
class Memory extends Map {
  get length(){return this.size}
  key(i){return [...this.keys()][i]}
  getItem(k){return this.get(k)??null}
  setItem(k,v){this.set(k,String(v))}
  removeItem(k){this.delete(k)}
}
test('migrates sea, recovers from corrupt JSON and invalid fields',()=>{
  const s=new Memory([['zhiwei-palette','sea']]);
  assert.equal(loadAppearance(s).themeId,'sea');
  for(const val of ['{','null','{"mode":"broken","themeId":"unknown","customColor":"red"}']){
    s.setItem('zhiwei-appearance-v1',val);assert.deepEqual(loadAppearance(s),defaults);
  }
});
test('button foreground meets 4.5:1 for presets and a grid of custom colors',()=>{
  const colors=palettes.map(p=>p[2]);
  for(let r=0;r<256;r+=17)for(let g=0;g<256;g+=17)for(let b=0;b<256;b+=17)colors.push('#'+[r,g,b].map(c=>c.toString(16).padStart(2,'0')).join(''));
  for(const c of colors){
    const v=c.slice(1).match(/../g).map(n=>parseInt(n,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
    const y=v[0]*.2126+v[1]*.7152+v[2]*.0722;
    assert.ok((foreground(c)==='#000000'?(y+.05)/.05:1.05/(y+.05))>=4.5,c);
  }
});
test('unique parts, most recent destination, separate sample, scoped clearing',()=>{
  const s=new Memory(), parts=new Map([['bms',{title:'BMS'}],['obc',{title:'OBC'}]]);
  const read=()=>readRecord(s,parts,LEARNING_PATH.steps);
  s.setItem(recordPrefix+'sample','yes');assert.equal(read().sample,true);
  recordPart(s,'bms',100);recordPart(s,'bms',110);recordStep(s,1,110);
  assert.equal(read().visited.length,1);assert.equal(read().resume.query,'step=1');assert.equal(read().sample,false);
  recordPart(s,'obc',200);assert.equal(read().resume.query,'part=obc');
  s.setItem('zhiwei-community-v1','keep');clearFootprints(s);assert.equal(read().resume,null);assert.equal(s.size,1);
});

test('uses titanium for the new edition and honors subsequent color choices',()=>{
  const store=new Memory();
  assert.equal(loadAppearance(store).themeId,'titanium');
  store.setItem('zhiwei-appearance-v1',JSON.stringify({mode:'dark',themeId:'sunset',customColor:'#998877'}));
  assert.deepEqual(loadAppearance(store),{mode:'dark',themeId:'titanium',customColor:'#998877'});
  store.setItem('zhiwei-appearance-v2',JSON.stringify({mode:'light',themeId:'custom',customColor:'#998877'}));
  assert.equal(loadAppearance(store).themeId,'custom');
});
