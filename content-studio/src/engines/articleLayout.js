import {displayParagraphs} from './validationEngine.js';
import {imagePlan,articleLink,paragraphRuns,isBullet,bulletText,numberedHeading} from './editorialPlan.js';

// A single presentation model drives both the local preview and the saved Notion article.
// New headings use a blue block color as an explicit rich-format version marker.
const runs=(p,highlight='')=>paragraphRuns(p,highlight);
function paragraphs(s,highlight='',intro=false){
 let emphasized=false;
 if(typeof highlight!=='string'||highlight.length<4||highlight.length>85||!s.includes(highlight))highlight='';
 return displayParagraphs(s).map((p,i)=>{
  if(isBullet(p)){
   const value=bulletText(p);
   return {type:'bullet',runs:runs(value,highlight),align:'left'};
  }
  let phrase='';
  if(!emphasized&&typeof highlight==='string'&&highlight.length>=4&&highlight.length<=85&&p.includes(highlight)){phrase=highlight;emphasized=true;}
  // A short opening line gets emphasis even if the model omitted a highlight.
  if(!emphasized&&!highlight&&!intro&&i===0&&p.length<=85){phrase=p;emphasized=true;}
  return {type:'paragraph',runs:runs(p,phrase),align:intro&&p.length<=85?'center':'left'};
 });
}
export function presentation(d,imageCount,category,context){
 const plan=imagePlan(d),base=plan.length;
 if(!Number.isInteger(imageCount)||imageCount<base||imageCount>base+1||imageCount>7)throw Error('Article image count mismatch');
 const result=[{type:'image',index:0,alt:'대표 이미지'},...paragraphs(d.intro,'',true)];
 const hasList=[d.intro,...d.sections.map(s=>s.body)].some(s=>displayParagraphs(s).some(isBullet));
 const checklistSection=hasList?-1:(d.sections.findIndex(s=>s.cardKind==='checklist')>=0?d.sections.findIndex(s=>s.cardKind==='checklist'):Math.max(0,d.sections.findIndex(s=>s.cardKind==='steps'))); 
 for(let i=0;i<d.sections.length;i++){
  const s=d.sections[i],ps=paragraphs(s.body,s.highlight||'');
  // If Gemini writes only prose, expose its already validated card items as an actual list.
  if(i===checklistSection)ps.push(...s.cardItems.map(t=>({type:'bullet',runs:runs(bulletText(t)),align:'left'}))); 
  result.push({type:'heading',runs:[{text:numberedHeading(s.heading,i),bold:true}],align:'center'});
  const at=plan.findIndex(x=>x.section===i);
  // Give the reader some context before a picture; never split a checklist.
  let split=Math.min(ps.length,2);
  while(split<ps.length&&ps[split-1]?.type==='bullet'&&ps[split]?.type==='bullet')split++;
  if(at>=0){result.push(...ps.slice(0,split),{type:'image',index:at,alt:'관련 참고 이미지'},...ps.slice(split));}
  else result.push(...ps);
 }
 if(imageCount>base)result.push({type:'image',index:base,alt:'관련 공개 서비스 화면'});
 const {url,label}=articleLink(category,context);
 result.push({type:'link',runs:[{text:label,bold:true,url}],align:'center'});
 result.push({type:'tags',runs:[{text:d.tags.map(t=>'#'+t.replace(/\s/g,'')).join(' '),bold:false}],align:'left'});
 return result;
}
const rich=rs=>rs.map(r=>({type:'text',text:{content:r.text,...(r.url?{link:{url:r.url}}:{})},...(r.bold?{annotations:{bold:true}}:{})}));
export function buildChildren(d,uploaded,category,context){
 return presentation(d,uploaded.length,category,context).map(b=>{
  if(b.type==='image')return uploaded[b.index];
  const type=b.type==='heading'?'heading_2':b.type==='bullet'?'bulleted_list_item':'paragraph';
  return {object:'block',type,[type]:{rich_text:rich(b.runs),...(b.type==='heading'?{color:'blue'}:{})}};
 });
}
