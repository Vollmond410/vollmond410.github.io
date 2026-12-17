// Build only the files on the website's allowlist. Plain assets never go into dist.
import { readFileSync, writeFileSync, mkdirSync, existsSync, lstatSync, realpathSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash, createCipheriv, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { transform } from 'esbuild';

const revision = process.env.GITHUB_SHA || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if (!/^[a-f0-9]{40}$/.test(revision)) throw Error('Invalid Git revision');
const output = resolve('dist');
if (existsSync(output)) throw Error('Build into a clean checkout with no dist directory');
const types = JSON.parse(readFileSync('deploy/types.json','utf8'));
const objects = {};
const key = randomBytes(32);
mkdirSync(join(output,'payload'),{recursive:true});
for (const [name,type] of Object.entries(types)) {
  if (name!=='index.html' && !/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(js|css|woff2|ttf|svg|txt|png|ogg|webp)$/.test(name))
    throw Error('Unexpected public path: '+name);
  if (!lstatSync(name).isFile() || realpathSync(name)!==resolve(name)) throw Error('Not a regular asset: '+name);
  let file=readFileSync(name);
  if (name!=='assets/three.min.js' && !name.startsWith('assets/data/') && /\.(css|js)$/.test(name)) {
    const loader=name.endsWith('.css')?'css':'js';
    const result=await transform(file,{loader, minify:true, charset:'utf8', sourcemap:false, legalComments:'inline'});
    file=Buffer.from(result.code);
  }
  if (!file.length || !type) throw Error('Missing asset data: '+name);
  const iv=randomBytes(12);
  const seal=createCipheriv('aes-256-gcm',key,iv);
  seal.setAAD(Buffer.from(name));
  const packet=Buffer.concat([iv,seal.update(file),seal.final(),seal.getAuthTag()]);
  const id=createHash('sha256').update(packet).digest('hex');
  if (packet.length>25*1024*1024) throw Error('Large file '+name);
  writeFileSync(join(output,'payload',id+'.bin'),packet);
  objects[name]=[id,file.length];
}
const worker=readFileSync('deploy/worker.mjs','utf8')
  .replace('__PACKETS__',JSON.stringify(objects)).replace('__TYPES__',JSON.stringify(types))
  .replace('__REVISION__',revision).replace('__KEY__',key.toString('base64'));
writeFileSync(join(output,'_worker.js'),worker);
writeFileSync(join(output,'_routes.json'),JSON.stringify({version:1,include:['/*'],exclude:[]}));
console.log('Pages build',revision,Object.keys(objects).length,'assets');
