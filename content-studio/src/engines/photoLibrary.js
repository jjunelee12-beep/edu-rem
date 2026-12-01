import {readdirSync,readFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
export const photoRoot=fileURLToPath(new URL('../../assets/photos/',import.meta.url));
export const photoCategories=['study','books','laptop','office','consultation','welfare','schedule','employment','parenting','paperwork'];
const patterns={study:/학습|수강|공부|수업|교육/,books:/과목|교재|이론|독서|학습/,laptop:/온라인|포털|시스템|CRM|조회|컴퓨터/,office:/기관|업무|담당자|관리|인수인계/,consultation:/상담|문의|대화|면접/,welfare:/복지기관|봉사|돌봄|현장실습/,schedule:/일정|학기|기간|계획|예상일|마감/,employment:/취업|채용|일자리|이력서/,parenting:/육아|부모|가정/,paperwork:/서류|행정|학점인정|기록|신청|증명/};
// Only explicitly approved, local files with documented rights are eligible.
export function loadPhotos(root=photoRoot){
 let manifest;try{manifest=JSON.parse(readFileSync(join(root,'approved.json'),'utf8'));}catch{return [];}if(!Array.isArray(manifest))return [];
 const seen=new Set();const photos=[];
 for(const p of manifest){if(!p||!photoCategories.includes(p.category)||typeof p.file!=='string'||!/^[-\w가-힣 .]+\.(?:jpg|jpeg|png|webp)$/i.test(p.file)||p.file.includes('..')||p.approved!==true||typeof p.source!=='string'||!p.source.trim()||typeof p.license!=='string'||!p.license.trim())continue;
 const key=p.category+'/'+p.file;if(seen.has(key))continue;
 const path=join(root,p.category,p.file);try{const s=lstatSync(path);if(!s.isFile()||s.size<100||s.size>20*1024*1024)continue;}catch{continue;}
 seen.add(key);photos.push({...p,key,path});}
 return photos;
}
const hash=s=>createHash('sha256').update(s).digest('hex');
// Keep the cover and at least two information cards; replace at most two section cards.
// Rank by section relevance, then use a daily/title seed for variety. No claim of history-based deduplication.
export function selectPhotos(plan,article,photos=loadPhotos(),date=new Date().toISOString().slice(0,10)){
 const result=plan.map(p=>({...p}));const used=new Set();const slots=plan.map((p,i)=>({p,i})).filter(x=>x.p.section>=0);
 const limit=Math.min(2,Math.max(0,slots.length-2));
 for(let n=0;n<limit;n++){
 const pairs=[];
 for(const {p,i} of slots){if(result[i].photo)continue;const section=article.sections[p.section];const text=[section.heading,section.body,article.title].join(' ');
 for(const photo of photos){if(used.has(photo.key))continue;const relevance=(patterns[photo.category]?.test(section.heading)?5:0)+(patterns[photo.category]?.test(text)?2:0);if(!relevance)continue;
 pairs.push({i,photo,score:relevance+(p.card.cardKind==='insight'?2:0),tie:hash(`${date}|${article.title}|${i}|${photo.key}`)});}}
 pairs.sort((a,b)=>b.score-a.score||a.tie.localeCompare(b.tie));if(!pairs.length)break;const best=pairs[0];result[best.i].photo=best.photo;used.add(best.photo.key);
 }
 return result;
}
