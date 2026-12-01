import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root=fileURLToPath(new URL('../../knowledge/v2/',import.meta.url));
const read=p=>JSON.parse(readFileSync(p,'utf8'));
export const sources=read(join(root,'sources.json'));
export const knowledge=readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>readdirSync(join(root,e.name)).filter(n=>n.endsWith('.json')).sort().map(n=>read(join(root,e.name,n))));
export const norm=s=>String(s??'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const grams=s=>{const a=Array.from(norm(s));return new Set(a.slice(0,-1).map((c,i)=>c+a[i+1]));};
export function similarity(a,b){const x=grams(a),y=grams(b);let common=0;for(const g of x)if(y.has(g))common++;return x.size+y.size?2*common/(x.size+y.size):0;}
export function selectKnowledge(category,titles,attempt=0,date=new Date().toISOString().slice(0,10)){
 const entries=knowledge.filter(x=>x.category===category);
 if(!entries.length)throw Error('Unknown knowledge category: '+category);
 const recent=titles.filter(Boolean);
 const seed=Math.floor(Date.parse(date)/86400000)||0;
 const candidates=entries.flatMap(entry=>entry.topics.map(topic=>({entry,topic,score:recent.reduce((max,t)=>Math.max(max,similarity(t,topic)),0)})));
 const fresh=candidates.filter(x=>x.score<0.72).sort((a,b)=>a.score-b.score||a.entry.id.localeCompare(b.entry.id)||a.topic.localeCompare(b.topic));
 if(!fresh.length)throw Error('No sufficiently distinct topic; expand knowledge');
 const pool=fresh.slice(0,Math.min(fresh.length,Math.max(8,Math.ceil(fresh.length/2))));
 const selected=pool[((seed+attempt)%pool.length+pool.length)%pool.length];
 const related=selected.entry.related.map(id=>knowledge.find(x=>x.id===id)).filter(Boolean).slice(0,3);
 const records=[selected.entry,...related];
 const sourceIds=[...new Set(records.flatMap(r=>r.sourceIds))];
 return {topic:selected.topic,primary:selected.entry.id,records,references:sourceIds.map(id=>({id,...sources[id]}))};
}
