// Environment variables are available only in the deploy step, after tests.
import {spawnSync} from 'node:child_process';
const account=process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
const token=process.env.CLOUDFLARE_API_TOKEN?.trim().replace(/^Bearer\s+/i,'');
const sha=process.env.GITHUB_SHA;
const project='vollmond410';
const fail=message=>{console.error('::error::'+message);process.exit(1);};
if (!/^[a-f0-9]{32}$/.test(account||'')) fail('Проверьте CLOUDFLARE_ACCOUNT_ID.');
if (!token || /\s/.test(token) || /["']/.test(token)) fail('CLOUDFLARE_API_TOKEN должен содержать только токен без кавычек, пробелов и команды curl.');
if (!/^[a-f0-9]{40}$/.test(sha||'')) fail('Не определена версия сборки.');
console.log('::add-mask::'+token.replace(/%/g,'%25'));
const root='/accounts/'+account;
const endpoint=root+'/pages/projects/'+project;
async function cloudflare(route) {
  const request = await fetch('https://api.cloudflare.com/client/v4'+route,{
    headers:{Authorization:'Bearer '+token},
    redirect:'error',signal:AbortSignal.timeout(20000)
  });
  const result=await request.json().catch(()=>({}));
  return request.ok&&result.success?result.result:null;
}
const current=await cloudflare(endpoint);
if (!current) {
  const check=await cloudflare('/user/tokens/verify')||await cloudflare(root+'/tokens/verify');
  if (check?.status==='active') fail('Токен активен, но не открывает проект. Проверьте Cloudflare Pages Edit и выбранный аккаунт.');
  fail('Cloudflare не подтвердил токен. Проверьте значение CLOUDFLARE_API_TOKEN, срок действия и фильтр IP.');
}
if(current.name!==project||current.production_branch!=='main'||current.subdomain!==project+'.pages.dev')
  fail('Проверьте проект Pages, домен и ветку main.');
const child=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','pages','deploy','dist',
  '--project-name='+project,'--branch=main','--commit-hash='+sha,'--no-bundle'],
  {env:{...process.env,CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token},stdio:'inherit'});
if(child.status!==0) fail('Cloudflare Pages не подтвердил загрузку.');
for(let i=0;i<15;i++){
  const live=(await cloudflare(endpoint))?.canonical_deployment;
  const meta=live?.deployment_trigger?.metadata;
  if(live?.latest_stage?.status==='success' && live.environment==='production' &&
     meta?.branch==='main' && meta.commit_hash===sha) {
    console.log('Published '+sha+' to https://'+project+'.pages.dev/');
    process.exit(0);
  }
  await new Promise(resolve=>setTimeout(resolve,4000));
}
fail('Не удалось подтвердить номер опубликованного коммита.');
