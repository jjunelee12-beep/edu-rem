import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { BLOG_ID, postUrl, matchFeed } from './rules.js';
import * as notion from '../integrations/notion.js';
export async function readFeed(blogId) {
  if (!BLOG_ID.test(blogId)) throw Error('Invalid blog account');
  const res = await fetch(`https://rss.blog.naver.com/${encodeURIComponent(blogId)}.xml`, {redirect:'error',signal:AbortSignal.timeout(10000),headers:{accept:'application/rss+xml, application/xml, text/xml'}});
  if (!res.ok) throw Error('Public RSS unavailable');
  const reader = res.body?.getReader();
  if (!reader) throw Error('Empty RSS');
  const chunks = []; let bytes = 0;
  try {
    while (true) { const {value,done} = await reader.read(); if(done)break; bytes+=value.length; if(bytes>2*1024*1024)throw Error('RSS too large'); chunks.push(Buffer.from(value)); }
  } finally { await reader.cancel().catch(()=>{}); }
  const xml = Buffer.concat(chunks).toString('utf8');
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml)!==true) throw Error('Unexpected RSS format');
  const channel = new XMLParser({ignoreAttributes:true,parseTagValue:false,processEntities:false}).parse(xml)?.rss?.channel;
  if (!channel || typeof channel !== 'object') throw Error('RSS channel not found');
  const rows = Array.isArray(channel.item)?channel.item:channel.item?[channel.item]:[];
  return rows.flatMap(row => {
    const url = postUrl(row?.link,blogId), time=Date.parse(row?.pubDate);
    return url && typeof row?.title==='string' && Number.isFinite(time)?[{title:row.title,url,time}]:[];
  });
}
export async function markActualPublished(id, match) {
  await notion.update(id, {'발행 상태':notion.prop('발행 완료'),'실제 발행일':{date:{start:new Date(match.time).toISOString()}},'네이버 URL':{url:match.url},'오류':{rich_text:[]}});
}
export async function syncReserved(blogId) {
  const feed=await readFeed(blogId);
  const rows=await notion.history(await notion.source());
  let updated=0;
  for (const p of rows) {
    const text=(name,type='rich_text')=>(p.properties[name]?.[type]||[]).map(t=>t.plain_text??t.text?.content??'').join('');
    if (text('발행 상태')!=='예약 완료')continue;
    const due=Date.parse(p.properties['예약 발행일']?.date?.start);
    if (!Number.isFinite(due)||due>Date.now())continue;
    const match=matchFeed(feed,text('제목','title'),due);
    if(match && await notion.getPublishStatus(p.id)==='예약 완료'){await markActualPublished(p.id,match);updated++;}
  }
  return updated;
}
