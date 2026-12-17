// The same template can be copied by hand without installing Node.
import {fileURLToPath} from 'node:url';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const [id,name]=process.argv.slice(2);
if(!/^[a-z][a-z0-9-]{0,35}$/.test(id||'')||!name?.trim()||name.length>48) {
  console.error('用法  node scripts/new-scene.mjs morning-mist 晨雾');
  process.exit(1);
}
const dir=join(fileURLToPath(new URL('../src/scenes/',import.meta.url)),id);
const template=file=>readFileSync(new URL('../examples/mist/'+file,import.meta.url),'utf8');
if(existsSync(dir)){console.error('这个场景已存在，原文件已保留。');process.exit(2);}
const spec={...JSON.parse(template('scene.json')),id,name:name.trim()};
const body=template('scene.mjs');
mkdirSync(dir);
writeFileSync(join(dir,'scene.json'),JSON.stringify(spec,null,2)+'\n',{flag:'wx'});
writeFileSync(join(dir,'scene.mjs'),body,{flag:'wx'});
console.log('已创建 '+dir+'。运行 bash scripts/build.sh 即可在场景库中查看。');
