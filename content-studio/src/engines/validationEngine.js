import {norm,similarity} from './knowledgeEngine.js';
const text=(s,min,max)=>typeof s==='string'&&s.trim().length>=min&&s.length<=max;
// Preserve short authored paragraphs; split long ones at sentence or clause boundaries.
export function paragraphs(s){
 const out=[];
 for(const raw of String(s).replace(/\r\n?/g,'\n').split(/\n+/)){
  let p=raw.trim();if(!p)continue;
  while(p.length>150){
   const candidates=[...p.matchAll(/[.!?。！？](?:[”’"')\]]*)\s+|[,;，；]\s+/gu)].map(m=>m.index+m[0].trimEnd().length).filter(i=>i>=35&&i<=150);
   const sentences=[...p.matchAll(/[.!?。！？](?:[”’"')\]]*)\s+/gu)].map(m=>m.index+m[0].trimEnd().length).filter(i=>i>=35&&i<=150);
   let cut=sentences.at(-1)??candidates.at(-1);
   if(!cut){const i=p.lastIndexOf(' ',150);if(i>=35)cut=i;}
   if(!cut)break; // Do not split an unbroken token or invent text.
   out.push(p.slice(0,cut).trim());p=p.slice(cut).trim();
  }
  if(p)out.push(p);
 }
 return out;
}
// Keep explicit checklist lines; merge short adjacent prose only when the combined block is mobile-friendly.
export function displayParagraphs(s){
 const out=[];
 for(const p of paragraphs(s)){
  const prev=out.at(-1);
  const bullet=x=>/^(?:[•·▪]|[-–]\s|\d+[.)]\s)/.test(x);
  if(prev&&!bullet(prev)&&!bullet(p)&&prev.length<80&&p.length<80&&prev.length+p.length+1<=135&&!/[?？]$/.test(prev)&&!/[?？]$/.test(p))out[out.length-1]=prev+' '+p;
  else out.push(p);
 }
 return out;
}
export function validateEditorial(d,category){
 const prose=[d.intro,...d.sections.map(s=>s.body)].join('\n');
 const formal=prose.match(/(?:습니다|입니다|합니다|됩니다|바랍니다|하십시오|겠습니다|됩니다|입니다)(?=[.!?。！？\s]|$)/g)||[];
 const casual=prose.match(/(?:해요|돼요|있어요|없어요|예요|이에요|세요|인데요|거예요|나요|까요|봐요|좋아요|되나요|어요|아요|죠)(?=[.!?。！？\s]|$)/g)||[];
 if(formal.length>=3&&formal.length>casual.length/4)throw Error(`Tone mismatch: formal ${formal.length}, conversational ${casual.length}; rewrite in natural 해요체`);
 const visible=[d.title,prose,...d.sections.flatMap(s=>[s.heading,s.cardTitle,s.cardText,...s.cardItems]),...(d.tags||[])].join(' ');
 const internal=/(?:운영자\s*(?:제공|설명|검토)|가상의 예방 실무|실제 구현 상태|실제 소스|제공된 (?:지식|화면|자료)|검증 상태|내부 (?:지침|경고|자료)|검토 필요 상태|JSON|프롬프트)/i;
 if(internal.test(visible))throw Error('Editorial leakage: '+visible.match(internal)[0]+'; omit internal notes');
 if(category&&category!=='EduCanvas CRM'&&/EduCanvas|WITHWAVE|에듀캔버스|CRM/i.test(visible))throw Error('Audience mismatch: learner article must not introduce B2B CRM or company brand');
 return d;
}
function plain(s){return typeof s==='string'?s.replace(/\*\*([^*\n]+)\*\*/g,'$1').replace(/^#{1,6}[ \t]+/gm,'').trim():s;}
function normalize(d){
 if(!d||typeof d!=='object')return;
 for(const field of ['title','intro'])d[field]=plain(d[field]);
 if(Array.isArray(d.sections))for(const s of d.sections){if(!s||typeof s!=='object')continue;for(const field of ['heading','body','cardTitle','cardText'])s[field]=plain(s[field]);if(Array.isArray(s.cardItems))s.cardItems=s.cardItems.map(plain);}
 if(Array.isArray(d.tags))d.tags=d.tags.map(t=>typeof t==='string'?t.trim().replace(/^#+/,''):t);
}
export function validate(d,titles,category){
 normalize(d);
 if(!text(d?.title,8,60)||/[\r\n]/.test(d.title)||!text(d.intro,60,600)||!Array.isArray(d.sections)||d.sections.length<4||d.sections.length>7||!Array.isArray(d.tags)||d.tags.length<3||d.tags.length>10||!d.tags.every(t=>text(t,1,30)&&!/[#\s]/.test(t)))throw Error('Invalid article format');
 if(titles.some(t=>norm(t)===norm(d.title)||similarity(t,d.title)>=0.85))throw Error('Duplicate or highly similar title');
 const headings=new Set();let size=d.intro.length;
 for(const s of d.sections){
  const label=`Invalid section ${headings.size+1}`;
  if(!s||typeof s!=='object')throw Error(label+': object required');
  for(const [field,min,max] of [['heading',4,80],['body',200,1000],['cardTitle',2,22],['cardText',4,65]]){
   if(!text(s[field],min,max))throw Error(`${label}: ${field} length ${typeof s[field]==='string'?s[field].length:'missing'} (required ${min}-${max})`);
  }
  if(/[\r\n]/.test(s.heading))throw Error(label+': heading contains newline');
  if(!['steps','compare','checklist','insight'].includes(s.cardKind))throw Error(label+': cardKind invalid');
  if(!Array.isArray(s.cardItems)||s.cardItems.length<2||s.cardItems.length>3)throw Error(label+': cardItems requires 2-3 items');
  for(const [i,t] of s.cardItems.entries())if(!text(t,4,42)||/[\r\n]/.test(t))throw Error(`${label}: cardItems[${i}] length ${typeof t==='string'?t.length:'missing'} or newline (required 4-42)`);
  if(headings.has(norm(s.heading)))throw Error('Duplicate section heading');headings.add(norm(s.heading));size+=s.body.length;
  if(paragraphs(s.body).some(p=>p.length>220))throw Error('Mobile paragraph too long or missing: section '+headings.size+' contains an unbroken segment');
 }
 if(size<1500||size>5200)throw Error(`Article length outside review range: ${size} (required 1500-5200; target 2400-3200)`);
 if(size<2200)console.warn(`Review note: article ${size} characters; target 2400-3200. Check information depth before publishing.`);
 if(paragraphs(d.intro).some(p=>p.length>220))throw Error('Intro paragraph too long');
 const forbidden=[[/https?:\/\/|welfareon\.kr|edu-crm\.kr/i,'external URL'],[/수강료/,'수강료'],[/100%\s*보장/,'100% 보장'],[/무조건\s*취득/,'무조건 취득'],[/작성\s*지침/,'작성 지침'],[/확인되지 않은 기능/,'확인되지 않은 기능'],[/내부\s*검증/,'내부 검증'],[/\*\*/,'unmatched Markdown']];
 const fields=[['title',d.title],['intro',d.intro],...d.sections.flatMap((s,i)=>[['heading',s.heading],['body',s.body],['cardTitle',s.cardTitle],['cardText',s.cardText],...s.cardItems.map((t,j)=>[`cardItems[${j}]`,t])].map(([k,v])=>[`section ${i+1} ${k}`,v])),...d.tags.map((t,i)=>[`tag ${i+1}`,t])];
 for(const [field,value] of fields)for(const [pattern,label] of forbidden)if(pattern.test(value))throw Error(`Disallowed content: ${field} (${label})`);
 if(category)validateEditorial(d,category);
 return d;
}
