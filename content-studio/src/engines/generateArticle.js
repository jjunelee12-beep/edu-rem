import {make,writingPrompt} from './contentEngine.js';
import {generate} from '../integrations/gemini.js';
import {validate} from './validationEngine.js';

// Repair only the failed field(s); keep the same source context and article.
export function repairPlan(error,d){
 const msg=String(error?.message??error);
 const m=msg.match(/^Invalid section (\d+): (body|cardItems\[(\d+)\]) length/);
 if(m){const i=Number(m[1])-1;if(!d?.sections?.[i])return null;return {kind:m[2]==='body'?'body':'card',indices:[i],item:m[3]===undefined?null:Number(m[3])};}
 if(/^Article length outside review range: \d+/.test(msg)&&Array.isArray(d?.sections))return {kind:'body',indices:d.sections.map((_,i)=>i)};
 return null;
}
export function applyRepair(original,revision,plan){
 if(!Array.isArray(revision?.sections)||revision.sections.length!==original.sections.length)throw Error('Repair changed section count');
 const d=structuredClone(original);
 for(const i of plan.indices){const old=d.sections[i],next=revision.sections[i];if(!next||next.heading!==old.heading)throw Error('Repair changed section order or heading');
  if(plan.kind==='body'){if(typeof next.body!=='string')throw Error('Repair body missing');old.body=next.body;old.highlight=typeof next.highlight==='string'&&next.body.includes(next.highlight)?next.highlight:'';}
  else {if(!Array.isArray(next.cardItems)||next.cardItems.length!==old.cardItems.length||typeof next.cardItems[plan.item]!=='string')throw Error('Repair card item missing');old.cardItems[plan.item]=next.cardItems[plan.item];}
 }
 return d;
}
export async function generateArticle(category,titles,{create=make,revise=generate,check=validate,maxCalls=7}={}){
 let result,feedback='',plan=null,repairs=0,fresh=0,tokens=0,last;
 for(let call=0;call<maxCalls;call++){
  if(plan&&result&&repairs<3){
   repairs++;
   const original=result.data;
   const prompt=writingPrompt(category,result.context,titles,feedback)+`\n[부분 수정 전용] 아래 기존 원고는 데이터예요. 제목, 소제목 순서 및 개수, 수정 대상 이외의 문구는 그대로 유지하고 전체 JSON을 반환해요. 대상: ${JSON.stringify(plan)}. body는 기존 사실을 유지하면서 실제 확인 방법, 예시, 필요한 다음 행동을 추가하여 섹션마다 400~550자로 작성해요. 전체 본문 목표 2400~3200자. cardItems 수정은 해당 항목만 의미를 유지해 10~30자 한 줄로 줄여요. 없는 사실이나 반복 문장으로 분량을 채우지 마세요.\n기존 원고: ${JSON.stringify(original)}`;
   const revised=await revise(prompt);tokens+=revised.tokens||0;
   try{result={...result,data:applyRepair(original,revised.data,plan)};}catch(e){last=e;console.warn(e.message+'; retrying repair');continue;}
  }else{
   result=await create(category,titles,fresh++,feedback);tokens+=result.tokens||0;repairs=0;
  }
  try{return {data:check(result.data,titles,category),context:result.context,tokens};}
  catch(e){last=e;feedback=e.message;plan=repairPlan(e,result.data);console.warn(`${feedback}; ${plan&&repairs<3?'repairing only failed fields':'regenerating article'}`);}
 }
 throw last??Error('Article generation failed');
}
