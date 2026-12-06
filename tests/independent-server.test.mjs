import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createAppServer} from '../server.mjs';
import {openDatabase} from '../lib/sqlite-store.mjs';
import {createD1AuthStore} from '../lib/zhihu-auth.mjs';

test('standalone server serves models, cache validation and video ranges without exposing secrets',async()=>{
  const server=createAppServer({env:{},db:openDatabase(':memory:')});server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  try{
    let r=await fetch(base+'/');assert.equal(r.status,200);assert.match(await r.text(),/知维 · 动态展厅/);
    r=await fetch(base+'/index.html#identity');assert.equal(r.status,200);assert.match(await r.text(),/使用知乎账号登录/);
    r=await fetch(base+'/api/auth/session');assert.equal(r.status,200);assert.equal((await r.json()).user,null);
    r=await fetch(base+'/api/chat',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:'{}'});assert.equal(r.status,401);
    for(const name of ['/.env','/package.json','/lib/zhihu-auth.mjs']){r=await fetch(base+name);assert.equal(r.status,404)}
    r=await fetch(base+'/assets/zhiwei-dual-motor-ev.glb',{headers:{Range:'bytes=0-11'}});assert.equal(r.status,206);assert.equal(r.headers.get('content-type'),'model/gltf-binary');const model=new Uint8Array(await r.arrayBuffer());assert.equal(new TextDecoder().decode(model.slice(0,4)),'glTF');assert.equal(model.length,12);
    r=await fetch(base+'/studio/shenzhen-drive.mp4',{headers:{Range:'bytes=-16'}});assert.equal(r.status,206);assert.equal((await r.arrayBuffer()).byteLength,16);
    r=await fetch(base+'/studio/shenzhen-drive.mp4',{headers:{Range:'bytes=999999999-'}});assert.equal(r.status,416);
    r=await fetch(base+'/model-map.json');const etag=r.headers.get('etag');assert.equal((await r.json()).parts.length,122);
    r=await fetch(base+'/model-map.json',{headers:{'If-None-Match':etag}});assert.equal(r.status,304);
    r=await fetch(base+'/healthz');assert.deepEqual(await r.json(),{ok:true});
  }finally{await new Promise(resolve=>server.close(resolve))}
});

test('durable adapter persists sessions, consumes authorization once and enforces atomic limits',async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'zhiwei-db-test-')),file=path.join(dir,'test.sqlite');let db=openDatabase(file),store=createD1AuthStore(db);
  try{
    await store.put({id:'flow:test',kind:'flow',expires:Date.now()+60000,data:{state:'test-only'}});db.close();db=openDatabase(file);store=createD1AuthStore(db);
    assert.equal((await store.get('flow:test')).data.state,'test-only');assert.equal((await store.take('flow:test')).kind,'flow');assert.equal(await store.take('flow:test'),null);
    const sql='INSERT INTO api_usage (account, day, kind, count) VALUES (?, ?, ?, 1) ON CONFLICT(account, day, kind) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count';
    assert.equal((await db.prepare(sql).bind('a','today','chat',2).first()).count,1);assert.equal((await db.prepare(sql).bind('a','today','chat',2).first()).count,2);assert.equal(await db.prepare(sql).bind('a','today','chat',2).first(),null);
  }finally{db.close();if(path.dirname(path.resolve(dir))!==path.resolve(os.tmpdir())||!path.basename(dir).startsWith('zhiwei-db-test-'))throw Error('Unexpected test directory');await rm(dir,{recursive:true,force:true})}
});
