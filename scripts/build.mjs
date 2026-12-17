import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
import assemble from './assemble.js';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const input=Object.create(null);
function collect(folder) {
  for (const item of readdirSync(folder,{withFileTypes:true})) {
    if(item.name.startsWith('.'))continue;
    const name=folder+'/'+item.name;
    if(item.isDirectory()) collect(name);
    else if(item.isFile()&&/\.(mjs|js|json|css|html|png|jpg|webp)$/.test(name))
      input[name]=readFileSync(name,/\.(png|jpg|webp)$/.test(name)?'base64':'utf8');
  }
}
for(const folder of ['src/web','src/scenes','assets'])collect(folder);
const files=assemble(input);
mkdirSync('.build',{recursive:true});
for(const [name,data] of Object.entries(files)){
  if(name.endsWith('.js'))new Script(data,{filename:name});
  if(name.endsWith('.html'))new Script(data.split('<script>').pop().split('</script>')[0],{filename:name});
  writeFileSync(name,data);
}
console.log('Scenes:',JSON.parse(files['.build/scenes.json']).map(s=>s.id).join(', '));
