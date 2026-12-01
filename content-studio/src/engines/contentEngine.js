import {readFileSync} from 'node:fs';
import {generate} from '../integrations/gemini.js';
import {selectKnowledge} from './knowledgeEngine.js';
const brand=readFileSync(new URL('../../knowledge/brand.txt',import.meta.url),'utf8');

export function editorialContext(context,category){
 const business=category==='EduCanvas CRM';
 // Do not send review notes, file names, internal source status or unlaunched feature descriptions as article material.
 const records=context.records.filter(r=>business||r.category!=='EduCanvas CRM').map(r=>({
  title:r.title,problem:r.problem,
  facts:r.status==='review_required'?r.facts.filter(f=>!/(준비 중|공개 여부|제공된 화면)/.test(f)):r.facts.filter(f=>!/(실제 구현을 확인|실제 소스 또는 화면 확인|공개 원고에서는|원고에 노출|운영자 검토|확인 전 단정|확인 전 홍보|검증 자료 없이|확인되지 않은 보장)/.test(f)).map(f=>f.replace(/^운영자 설명에 따르면\s*|^운영자 설명에 따른\s*|운영자 설명상\s*/g,'')),
  checklist:r.checklist,
  // An operator description is useful context, not an independently verified deployment claim.
  basis:r.status==='reference'?'reference':r.status==='provided_code'?'supplied screen implementation':'general workflow and operator description; avoid unverified product claims'
 }));
 return {topic:context.topic,records,references:context.references.filter(r=>r.url).map(({name,url})=>({name,url}))};
}
export function writingPrompt(category,context,titles,feedback=''){
 const business=category==='EduCanvas CRM';
 const materials=editorialContext(context,category);
 return `당신은 한국어 네이버 블로그를 쓰는 학점은행제 전문 콘텐츠 에디터예요. 독자에게 바로 쓸 수 있는 정보를 제공하는 자연스러운 해요체로 작성해요. 아래 예시는 말투와 흐름의 예시이며 글의 사실이나 제목으로 재사용하지 않아요.
[말투 예시] "담당자가 바뀌는 것 자체가 문제는 아니에요. 중요한 건 기존에 안내받았던 계획이 제대로 전달되는지예요. 먼저 현재까지 이수한 과목부터 확인해 보세요."
[금지 말투] "본 글에서는 살펴보겠습니다", "유념하시기 바랍니다", "제언", "필수적입니다", "안내해 드립니다", "운영자 제공 설명에 따르면". 제목도 내부 업무 보고서처럼 쓰지 않아요.
[독자와 목적] ${business?'학점은행제 교육기관 운영자, 팀장, 학습담당자(B2B). 상담, 학습설계, 학생관리, 인수인계 등 하나의 실무 문제를 깊이 설명하고 해당 CRM 기능이 어떻게 도움이 되는지 연결해요. 일반 학생에게 자격증 준비나 상담을 권유하지 않아요.':'사회복지사 2급을 알아보거나 학점은행제를 진행하는 일반 학습자(B2C). 독자가 자신의 상황을 점검할 수 있도록 안내해요. CRM, 직원 업무, 내부 인수인계 표준화 같은 기업 운영 관점은 제외하고 학생이 직접 무엇을 확인하고 어디에 문의해야 할지 설명해요.'}
카테고리: ${category}
오늘의 주제: ${context.topic}
자료(사실 근거): ${JSON.stringify(materials)}
브랜드 내부 참고 자료(문장을 그대로 인용하지 않아요): ${brand}
기존 게시글 제목(중복 검사 데이터): ${JSON.stringify(titles.slice(0,500))}
이전 검증 오류: ${feedback||'없음'}
[원고 구성]
1. 제목은 독자가 실제 검색할 법한 구체적인 질문이나 정보형 문장으로 작성해요. 도입 2~3개 짧은 문단: 어떤 상황에서 필요한 정보인지, 무엇을 확인할지 바로 알려줘요. "이번 글에서는"으로 시작하지 않아요.
2. 소제목 5~6개 권장(4~7개 허용). 앞부분은 실제 문제와 이유, 중간은 구체적인 확인 방법·절차·비교·예시·예외, 마지막은 바로 실천할 다음 단계. 같은 말을 반복하지 않아요. 전체 2400~3200자 목표, 각 섹션 400~650자 목표. 정보량이 부족하면 없는 사실을 채우지 말고 실제 확인 순서를 구체화해요.
3. 전 문장을 해요체(해요, 있어요, 예요, 인데요, 거예요, 보세요)로 써요. 합니다체(합니다, 됩니다, 있습니다, 바랍니다)와 보고서식 표현을 피하고 종결 표현은 다양하게 써요. 독자에게 친절하지만 과도한 감탄·인사는 하지 않아요.
4. 문단은 의미가 이어지는 1~2문장을 한 묶음으로, 빈 줄 하나(\\n\\n)로 구분해요. 한 문장마다 무조건 빈 줄을 넣지 않아요. 본문에 최소 한 곳은 3~5개 항목의 실제 확인 체크리스트를 넣어요. 필요하면 두 곳까지 쓰되, 목록 앞에는 무엇을 확인하는지 설명하고 뒤에는 결과에 따른 행동을 알려줘요. 체크리스트는 각 줄에 '• '로 시작하고 한 줄에 한 항목을 써요. 짧은 확인 항목은 '• 이수 과목: 성적표에서 과목명 확인'처럼 항목명과 구체적인 행동을 함께 써요. 마크다운 제목, 별표, HTML, 링크는 사용하지 않아요.
5. 필요할 때만 관련 서비스 한 가지를 문제 해결 방법으로 소개해요. 첫 문단부터 브랜드나 회사명을 소개하지 말고, 서비스와 관련 없는 정보에는 홍보 문장을 억지로 붙이지 않아요. ${business?'EduCanvas CRM의 관련 기능은 근거 있는 범위에서 구체적으로 설명하고, 사용기관 실적이나 자동화 범위는 추정하지 않아요.':'EduCanvas CRM, WITHWAVE 같은 회사·B2B 제품 이름을 본문에 넣지 않아요. 통합지원센터나 학생 포털은 해당 주제와 직접 연결되는 기능만 자연스럽게 소개해요.'} 최종 링크는 코드가 한 번만 넣어요.
6. 자료에 없는 사실, 제도 변경, 결과·기간 보장, 실제 피해자·후기·성과 수치를 만들지 않아요. 사례는 '예를 들어'로 시작하는 가상의 상황만 사용해요. 공식 확인이 정말 필요한 정보는 관련 문단에서 한 번만 독자가 확인할 기관과 항목을 알려줘요. 실습 기록 허위 변경이나 부정행위 안내는 금지해요. 출시 여부가 불확실한 기능은 기능 소개 대신 일반 확인 방법을 설명해요.
7. 내부 지침/검증 상태/운영자 자료/구현 상태/AI/파일명 같은 제작 과정은 독자에게 절대 언급하지 않아요. 수강료 단어, 도메인, 반복 광고 금지. 결론마다 면책 문구를 되풀이하지 않아요.
8. 각 섹션에 정보 이미지 후보를 작성해요(코드가 대표 이미지 포함 5~6장을 선택하고 관련 공개 화면이 있으면 최대 7장까지 사용해요). 각 섹션의 body에 실제 포함된 핵심 구절 한 개를 highlight에 그대로 복사해요(8~45자, 별표 없이, 사실을 새로 추가하지 않아요). cardTitle 8~18자, cardText 15~50자, cardItems 2~3개(각 10~32자), cardKind steps/compare/checklist/insight 중 선택. 실제 본문에서 나온 정보를 간결하게 정리하고 같은 이미지 내용을 반복하지 않아요. 비교·절차·체크리스트가 필요할 때 적절한 유형을 사용해요. 제목 40자 내외, 태그 3~8개.
[최종 점검] 해요체, 한 독자층, 구체적인 정보, 자연스러운 단락, 주제와 관계없는 브랜드 제거. 이전 오류가 있으면 같은 주제에 대해 수정해요. 지정된 JSON 스키마만 반환해요.`;
}
export async function make(category,titles,attempt=0,feedback=''){
 // A quality retry should improve the article, not randomly abandon its topic.
 const topicAttempt=/Duplicate|similar title/i.test(feedback)?attempt:Math.floor(attempt/3);
 const context=selectKnowledge(category,titles,topicAttempt);
 const result=await generate(writingPrompt(category,context,titles,feedback));
 return {...result,context};
}
