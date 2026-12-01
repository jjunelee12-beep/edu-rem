import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
const DAY=86400000,MAX=10*1024*1024;
export const photoQueries={study:'study desk notebook books',books:'modern study desk notebook laptop',laptop:'laptop notebook desk',office:'office desk documents',consultation:'meeting table notebook',welfare:'community center empty room',schedule:'weekly planner notebook modern desk',employment:'resume documents desk',parenting:'home study desk books',paperwork:'paperwork folders desk'};
export const cacheRoot=()=>process.env.STUDIO_CLOUD==='1'?'/data/studio-state/pixabay':join(homedir(),'.withwave-studio','pixabay');
function trusted(value,hosts){try{const u=new URL(value);return u.protocol==='https:'&&hosts.includes(u.hostname)&&!u.username&&!u.password&&!u.port?u.href:null;}catch{return null;}}
export function cleanHits(hits){const used=new Set();return (Array.isArray(hits)?hits:[]).filter(h=>h&&Number.isSafeInteger(h.id)&&h.id>0&&h.type==='photo'&&h.imageWidth>=640&&h.imageHeight>=400&&trusted(h.pageURL,['pixabay.com','www.pixabay.com'])&&trusted(h.largeImageURL,['cdn.pixabay.com','images.pixabay.com','pixabay.com'])&&!used.has(h.id)&&used.add(h.id)).map(h=>({id:h.id,pageURL:h.pageURL,largeImageURL:h.largeImageURL,user:String(h.user||'').slice(0,80),tags:String(h.tags||'').slice(0,300)}));}
async function save(path,data){const tmp=path+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,JSON.stringify(data),{mode:0o600});await rename(tmp,path);}finally{await unlink(tmp).catch(()=>{});}}
export async function searchPhotos(category,{key=process.env.PIXABAY_API_KEY,root=cacheRoot(),fetcher=fetch,now=Date.now()}={}){
 if(!key||!Object.hasOwn(photoQueries,category))return [];
 await mkdir(root,{recursive:true,mode:0o700});
 const params=new URLSearchParams({q:photoQueries[category],image_type:'photo',orientation:'horizontal',safesearch:'true',min_width:'640',min_height:'400',per_page:'20',lang:'en'});
 const file=join(root,'search-'+createHash('sha256').update(params.toString()).digest('hex')+'.json');
 try{const cached=JSON.parse(await readFile(file,'utf8'));if(now>=cached.at&&now-cached.at<DAY&&Array.isArray(cached.hits))return cached.hits;}catch{}
 params.set('key',key);
 let r;try{r=await fetcher('https://pixabay.com/api/?'+params,{redirect:'error',signal:AbortSignal.timeout(12000)});}catch{throw Error('Pixabay search network error');}
 if(!r.ok)throw Error('Pixabay search HTTP '+r.status);
 const hits=cleanHits((await r.json()).hits);await save(file,{at:now,hits});return hits;
}
export async function downloadPhoto(hit,dir,category,{fetcher=fetch}={}){
 const url=trusted(hit.largeImageURL,['cdn.pixabay.com','images.pixabay.com','pixabay.com']);if(!url)throw Error('Unapproved photo URL');
 const r=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Photo download HTTP '+r.status);
 const type=(r.headers.get('content-type')||'').split(';')[0];if(!['image/jpeg','image/png','image/webp'].includes(type)||Number(r.headers.get('content-length'))>MAX||!r.body)throw Error('Unsupported photo response');
 const reader=r.body.getReader();let size=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX)throw Error('Photo exceeds size limit');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const bytes=Buffer.concat(chunks);if(bytes.length<100)throw Error('Empty photo');
 const ext=type==='image/jpeg'?'jpg':type==='image/png'?'png':'webp';const file=`pixabay-${hit.id}.${ext}`,path=join(dir,file);await writeFile(path,bytes);
 return {category,key:`pixabay:${hit.id}`,id:hit.id,file,path,source:hit.pageURL,user:hit.user,license:'Pixabay Content License',provider:'Pixabay'};
}
export async function recentIds(root=cacheRoot(),now=Date.now()) {try{const rows=JSON.parse(await readFile(join(root,'recent.json'),'utf8'));return rows.filter(x=>now-x.at<30*DAY&&now>=x.at&&Number.isSafeInteger(x.id));}catch{return [];}}
export async function rememberPhoto(photo,root=cacheRoot(),now=Date.now()) {if(photo.provider!=='Pixabay')return;await mkdir(root,{recursive:true,mode:0o700});const rows=await recentIds(root,now);await save(join(root,'recent.json'),[{id:photo.id,at:now,source:photo.source,user:photo.user,license:photo.license},...rows.filter(x=>x.id!==photo.id)].slice(0,300));}
// One focused search per selected category, at most two downloaded photos per article.
export async function remotePhotos(plan,article,dir,{key=process.env.PIXABAY_API_KEY,root=cacheRoot(),search=searchPhotos,download=downloadPhoto}={}){
 if(!key)return [];
 const {selectPhotos}=await import('../engines/photoLibrary.js');
 const probes=Object.keys(photoQueries).map(category=>({category,key:category}));
 const selected=selectPhotos(plan,article,probes).filter(p=>p.photo).map(p=>p.photo.category);
 const used=new Set((await recentIds(root)).map(x=>x.id));const out=[];
 for(const category of selected){try{const hits=await search(category,{key,root});const candidates=hits.filter(h=>!used.has(h.id));
 // Vary results while never reusing a recently recorded photo; fall back to information cards if exhausted.
 const seed=createHash('sha256').update(article.title+'|'+category+'|'+new Date().toISOString().slice(0,10)).digest().readUInt32BE();
 if(!candidates.length)continue;const hit=candidates[seed%candidates.length];const photo=await download(hit,dir,category);used.add(hit.id);out.push(photo);
 }catch{console.warn('Pixabay photo unavailable; using local photo or information card ('+category+')');}}
 return out;
}
// A distinct third photo for the cover; never changes the existing article image count.
export async function coverPhoto(article,dir,usedPhotos=[],{key=process.env.PIXABAY_API_KEY,root=cacheRoot(),search=searchPhotos,download=downloadPhoto}={}){
 if(!key)return null;
 const title=article.title||'';const category=/CRM|업무|기관 운영/.test(title)?'office':/취업|채용/.test(title)?'employment':/실습|일정|계획|담당자/.test(title)?'schedule':'laptop';
 const used=new Set([...usedPhotos.map(p=>p.id),...(await recentIds(root)).map(p=>p.id)]);
 try{const hits=(await search(category,{key,root})).filter(h=>!used.has(h.id));if(!hits.length)return null;const seed=createHash('sha256').update(title+'|cover').digest().readUInt32BE();return await download(hits[seed%hits.length],dir,category);}catch{return null;}
}
