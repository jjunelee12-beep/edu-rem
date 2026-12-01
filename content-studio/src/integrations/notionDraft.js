import {api,history,source} from './notion.js';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export const textOf=items=>(items||[]).map(t=>t.plain_text??t.text?.content??'').join('');
export function approvedLink(value){
 if(!value)return undefined;
 const u=new URL(value);
 if(u.protocol!=='https:'||!['welfareon.kr','www.welfareon.kr','edu-crm.kr','www.edu-crm.kr'].includes(u.hostname)||u.username||u.password||u.port)throw Error('Unexpected article link');
 return u.href;
}
export const isRichDraft=blocks=>blocks.some(b=>b.type==='heading_2'&&b.heading_2?.color==='blue'&&/^\d{2}\.\s/.test(textOf(b.heading_2.rich_text)));
// Preserve native Notion lists, annotations and links; old drafts remain plain text.
export function draftTextBlock(b,rich=false,atIntro=false){
 const value=b[b.type];
 if(!['paragraph','heading_2','bulleted_list_item','numbered_list_item'].includes(b.type))throw Error('Unsupported Notion block: '+b.type);
 const text=textOf(value?.rich_text);
 if(!text.trim())return null;
 const bullet=['bulleted_list_item','numbered_list_item'].includes(b.type);
 const prefix=bullet?'　• ':'';
 const item={type:b.type,text:prefix+text};
 if(!rich)return item;
 const runs=(value.rich_text||[]).map(t=>{
  const content=t.plain_text??t.text?.content??'';
  const url=approvedLink(t.href??t.text?.link?.url);
  return {text:content,bold:b.type==='heading_2'||t.annotations?.bold===true,...(url?{url}:{})};
 }).filter(r=>r.text);
 if(prefix)runs.unshift({text:prefix,bold:false});
 item.runs=runs;
 item.align=b.type==='heading_2'||(!bullet&&atIntro&&text.length<=85)||runs.some(r=>r.url)?'center':'left';
 return item;
}
export async function loadDraft(dir,id){
 const rows=await history(await source());
 const eligible=rows.filter(p=>textOf(p.properties['발행 상태']?.rich_text)==='원고 완료 · 검토 필요');
 const record=id?eligible.find(p=>p.id.replaceAll('-','')===id.replaceAll('-','')):eligible[0];
 if(!record)throw Error('No eligible Notion draft');
 const title=textOf(record.properties['제목']?.title);
 const blocks=[];let cursor;
 do{const r=await api(`blocks/${record.id}/children?page_size=100${cursor?'&start_cursor='+encodeURIComponent(cursor):''}`);blocks.push(...r.results);cursor=r.has_more?r.next_cursor:null;}while(cursor);
 const items=[];let count=0,atIntro=true;
 const rich=isRichDraft(blocks);
 for(const b of blocks){
  if(b.type==='image'){
   const url=b.image?.file?.url;
   if(!url||new URL(url).protocol!=='https:')throw Error('Expected Notion hosted image');
   const r=await fetch(url,{signal:AbortSignal.timeout(60000)});
   if(!r.ok)throw Error('Image download failed: '+r.status);
   const bytes=Buffer.from(await r.arrayBuffer());
   if(bytes.length>20*1024*1024||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Invalid PNG');
   const path=join(dir,`image-${++count}.png`);await writeFile(path,bytes);items.push({type:'image',path});
  }else{
   if(b.type==='heading_2')atIntro=false;
   const item=draftTextBlock(b,rich,atIntro);if(item)items.push(item);
  }
 }
 if(!title||count<3||count>9||!items.some(i=>i.type==='paragraph'))throw Error('Incomplete draft');
 if(rich&&(count<5||count>7))throw Error('V2.4 requires 5-7 images');
 return {id:record.id,title,items,count,rich};
}
