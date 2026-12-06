import {execFileSync} from 'node:child_process';
import {readFile,stat} from 'node:fs/promises';
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const problems=[];let largest={file:'',size:0};
for(const file of files){
  if(file!=='.env.example'&&/(^|\/)(?:\.env[^/]*|data|outputs|node_modules|\.git|\.wrangler|\.sites-runtime)(?:\/|$)|\.(?:sqlite[^/]*|db|pem|key|p12|pfx|zip|log)$/i.test(file))problems.push(file+'：包含应排除的配置或运行数据');
  const info=await stat(file);if(info.size>largest.size)largest={file,size:info.size};
  if(/\.(?:mjs|js|json|yaml|html|md)$/.test(file)||file==='.env.example'){
    const content=await readFile(file,'utf8');
    const inline=/\b(?:ZHIHU_ACCESS_SECRET|ZHIHU_OAUTH_APP_KEY)\s*[:=]\s*(['"])([^\r\n'"]{12,})\1/g;
    for(const match of content.matchAll(inline))if(!(file.startsWith('tests/')&&/^(?:test-|mock-|fixture-)/.test(match[2])))problems.push(file+'：发现疑似写入源码的知乎密钥，请在本机检查');
    if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(content))problems.push(file+'：发现私钥内容');
  }
}
if(problems.length){console.error(problems.join('\n'));process.exitCode=1}else console.log(`可发布文件 ${files.length} 个；未发现应排除的运行文件或内嵌知乎密钥。最大文件 ${largest.file}，${(largest.size/1024/1024).toFixed(2)} MiB。`);
