import {readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
async function check(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const file=dir+'/'+entry.name;if(entry.isDirectory()){if(!['vendor','assets','node_modules'].includes(entry.name))await check(file)}else if(/\.(mjs|js)$/.test(entry.name))execFileSync(process.execPath,['--check',file],{stdio:'pipe'})}}
await check('public');await check('lib');console.log('前端及服务端 JavaScript 语法检查通过');
