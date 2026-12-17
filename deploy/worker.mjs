// The only public routes are the document and its same-origin subresources.
// Stored objects remain sealed even when Pages falls back to static serving.
const objects = __PACKETS__;
const types = __TYPES__;
const revision = "__REVISION__";
const bytes = s => Uint8Array.from(atob(s),x=>x.charCodeAt(0));
let cryptoKey;
const deny = (status=404) => new Response(null,{status,headers:{'Cache-Control':'private, no-store'}});

// Fetch Metadata and the same-origin rule prevent hotlinking. Visitors can still copy rendered data.
function fromPage(req,type) {
  const site=req.headers.get('Sec-Fetch-Site'),dest=req.headers.get('Sec-Fetch-Dest');
  const ref=req.headers.get('Referer');
  if(site && site!=='same-origin')return false;
  if(ref && !ref.startsWith(new URL(req.url).origin+'/'))return false;
  if(!site && !ref)return false;
  if(req.headers.get('Sec-Fetch-Mode')==='navigate')return false;
  if(!dest)return !!ref;
  if(type.startsWith('audio/')) return dest==='audio' || dest==='empty';
  if(type.startsWith('font/'))return dest==='font';
  if(type.startsWith('image/'))return dest==='image' || dest==='empty';
  if(type.startsWith('text/css'))return dest==='style';
  return dest==='script';
}


export default {
  async fetch(req,env) {
    const url=new URL(req.url);
    if (!['GET','HEAD'].includes(req.method)) return deny();
    const page=url.pathname==='/'||url.pathname==='/index.html';
    const name=page?'index.html':url.pathname.slice(1);
    if(!Object.hasOwn(objects,name)) return deny();
    const type=types[name];
    if(!page && !fromPage(req,type)) return deny();
    const [id,size]=objects[name];
    const headers=new Headers({
      'Content-Type':type, 'Cache-Control':'private, no-store',
      'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'same-origin',
      'Cross-Origin-Resource-Policy':'same-origin',
      'Vary':'Sec-Fetch-Dest, Sec-Fetch-Site, Sec-Fetch-Mode, Referer',
      'X-Vollmond-Build':revision,'ETag':'"'+id+'"'
    });
    const audio=type.startsWith('audio/');
    if(audio)headers.set('Accept-Ranges','bytes');
    const head=req.method==='HEAD';
    let start=0,end=size-1,status=200;
    const raw=audio&&!head&&req.headers.get('Range');
    if(raw && (!req.headers.has('If-Range') || req.headers.get('If-Range')===headers.get('ETag'))){
      const m=/^bytes=(\d*)-(\d*)$/.exec(raw);
      start=m?.[1]?Number(m[1]):Math.max(0,size-Number(m?.[2]));
      end=m?.[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
      if(!m || !Number.isSafeInteger(start) || end<start || start>=size) {
        headers.set('Content-Range','bytes */'+size);
        return new Response(null,{status:416,headers});
      }
      status=206;
      headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
    }
    headers.set('Content-Length',String(end-start+1));
    if(head)return new Response(null,{headers});
    // Never pass the client's Range, cookies or HTTP validators to the encrypted object.
    const asset=await env.ASSETS.fetch(new Request(new URL('/payload/'+id+'.bin',url)));
    if(asset.status!==200)return deny(503);
    const packet=await asset.arrayBuffer();
    if(packet.byteLength!==size+28)return deny(503);
    cryptoKey??=crypto.subtle.importKey('raw',bytes('__KEY__'),'AES-GCM',false,['decrypt']);
    try{
      const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(packet,0,12),
        additionalData:new TextEncoder().encode(name)},await cryptoKey,new Uint8Array(packet,12));
      return new Response(new Uint8Array(data,start,end-start+1),{status,headers});
    }catch{return deny(503)}
  }
};
