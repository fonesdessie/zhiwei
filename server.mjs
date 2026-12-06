import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {pipeline} from 'node:stream/promises';
import {createGzip} from 'node:zlib';
import {onlineApp} from './lib/online-app.mjs';
import {openDatabase} from './lib/sqlite-store.mjs';
const projectRoot=path.dirname(fileURLToPath(import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.glb':'model/gltf-binary','.txt':'text/plain; charset=utf-8','.md':'text/markdown; charset=utf-8','.woff2':'font/woff2'};
export function createAppServer({env=process.env,db}={}){
  const root=path.join(projectRoot,'public');
  const supplied=env.PUBLIC_ORIGIN||env.RENDER_EXTERNAL_URL;
  const publicOrigin=supplied?new URL(supplied).origin:null;
  if(publicOrigin&&!publicOrigin.startsWith('https://')&&!/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(publicOrigin))throw Error('PUBLIC_ORIGIN requires HTTPS');
  const database=db||openDatabase(env.DATABASE_PATH||path.join(projectRoot,'data','zhiwei.sqlite'));
  const runtime={...env,DB:database,ZHIHU_OAUTH_REDIRECT_URI:env.ZHIHU_OAUTH_REDIRECT_URI||(publicOrigin?publicOrigin+'/auth/zhihu/callback':'')};
  const server=http.createServer(async(req,res)=>{
    try{
      res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
      const localOrigin='http://'+(req.headers.host||'localhost');
      const requestURL=new URL(req.url,publicOrigin||localOrigin);
      if(requestURL.pathname==='/healthz'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"ok":true}');return}
      if(requestURL.pathname.startsWith('/api/')||requestURL.pathname.startsWith('/auth/zhihu/')){
        const chunks=[];let size=0;
        for await(const chunk of req){size+=chunk.length;if(size>24000){res.writeHead(413,{'Content-Type':'application/json'});res.end('{"error":{"message":"内容过长，请缩短后重试。"}}');return}chunks.push(chunk)}
        const headers=new Headers();for(const [k,v]of Object.entries(req.headers))if(v)headers.set(k,Array.isArray(v)?v.join(', '):v);
        const body=Buffer.concat(chunks);const request=new Request(requestURL,{method:req.method,headers,...(body.length&&!['GET','HEAD'].includes(req.method)?{body}:{} )});
        const response=await onlineApp(request,runtime);
        for(const[k,v]of response.headers)if(k!=='set-cookie')res.setHeader(k,v);
        const cookies=response.headers.getSetCookie();if(cookies.length)res.setHeader('Set-Cookie',cookies);
        res.statusCode=response.status;res.end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));return;
      }
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});res.end();return}
      let pathname;try{pathname=decodeURIComponent(requestURL.pathname)}catch{res.writeHead(400);res.end();return}
      if(pathname.includes('\0')||pathname.includes('\\')){res.writeHead(400);res.end();return}
      if(pathname==='/')pathname='/studio.html';
      const target=path.resolve(root,'.'+pathname);
      if(!target.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
      let info;try{info=await stat(target)}catch{res.writeHead(404);res.end('Not found');return}
      if(!info.isFile()){res.writeHead(404);res.end();return}
      const ext=path.extname(target),etag='W/"'+info.size+'-'+Math.floor(info.mtimeMs)+'"';
      res.setHeader('Content-Type',types[ext]||'application/octet-stream');res.setHeader('ETag',etag);res.setHeader('Accept-Ranges','bytes');
      res.setHeader('Cache-Control',ext==='.html'?'no-cache':/\.(glb|webp|png|jpg|mp4|woff2)$/.test(ext)?'public, max-age=3600':'public, max-age=0, must-revalidate');
      if(req.headers['if-none-match']===etag){res.writeHead(304);res.end();return}
      let start=0,end=info.size-1,status=200;
      const range=req.headers.range;
      if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(match&&(match[1]||match[2])){if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]))}else start=Math.max(0,info.size-Number(match[2]));status=206}else status=416;
        if(start>end||start>=info.size||!Number.isSafeInteger(start)||status===416){res.writeHead(416,{'Content-Range':'bytes */'+info.size});res.end();return}res.setHeader('Content-Range',`bytes ${start}-${end}/${info.size}`);
      }
      const gzip=status===200&&info.size>1024&&/\.(html|js|css|json|svg)$/.test(ext)&&/\bgzip\b/.test(req.headers['accept-encoding']||'');
      res.setHeader('Vary','Accept-Encoding');if(gzip)res.setHeader('Content-Encoding','gzip');else res.setHeader('Content-Length',end-start+1);
      res.writeHead(status);if(req.method==='HEAD'){res.end();return}
      const stream=createReadStream(target,{start,end});if(gzip)await pipeline(stream,createGzip(),res);else await pipeline(stream,res);
    }catch{if(!res.headersSent)res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});if(!res.writableEnded)res.end('{"error":{"message":"服务暂时不可用，请稍后重试。"}}')}
  });
  server.on('close',()=>database.close());return server;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{process.loadEnvFile(path.join(projectRoot,'.env'))}catch(e){if(e.code!=='ENOENT')throw Error('Invalid local environment configuration')}
  const server=createAppServer(),port=Number(process.env.PORT||4179);
  server.listen(port,process.env.HOST||'0.0.0.0',()=>console.log('知维服务已启动，端口 '+port));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>process.exit(0)));
}
