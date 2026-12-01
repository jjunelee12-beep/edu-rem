// Shared deterministic layout: preview, Notion and image rendering use the same plan.
const CENTER='https://welfareon.kr/employment-center';
const ROOT='https://welfareon.kr';
export function articleLink(category,context={}){
 const primary=context?.primary;
 const links={calculator:[CENTER+'?section=certificate','자격증 신청 예상일 확인하기'],guide:[ROOT+'/social-worker-guide','사회복지사 2급 취득 가이드'], 'career-test':[ROOT+'/career-test','사회복지 진로 성향 테스트'],volunteer:[ROOT+'/volunteer','봉사활동 찾아보기'],salary:[ROOT+'/salary-calculator','급여·호봉 정보 확인하기'],benefits:[ROOT+'/social-worker-benefits','사회복지사 자격증 활용 정보'], 'practice-map':[CENTER,'실습기관 지도 확인하기'],'practice-assignment':[ROOT+'/practice-support','실습 배정 지원 확인하기'],'jobs-map':[CENTER,'사회복지 일자리 지도 확인하기'],funds:[CENTER,'지원제도 찾아보기'],'portal-demo':[ROOT+'/portal/with-one','학생일정포털 체험하기'],'misleading-duration':[CENTER+'?section=certificate','자격증 신청 예상일 확인하기']};
 // CRM product destination is the separately operated CRM domain supplied by the operator.
 const fallback=category==='EduCanvas CRM'?['https://edu-crm.kr','EduCanvas CRM 살펴보기']:['사회복지사 2급','학점은행제 피해 예방','사회복지 학사관리시스템'].includes(category)?[ROOT+'/social-worker-guide','사회복지사 2급 취득 가이드']:[CENTER,'사회복지 통합지원센터 확인하기'];
 const [url,label]=links[primary]||fallback;return {url,label};
}
export function imagePlan(d){
 const candidates=d.sections.map((s,i)=>({i,s}));
 const score=x=>({steps:4,checklist:4,compare:4,insight:1}[x.s.cardKind]||0);
 const selected=[];const used=new Set();
 // Five or six generated images; a relevant public capture can make seven.
 const count=Math.min(5,candidates.length);
 for(let j=0;j<count;j++){
  const options=candidates.filter(x=>!selected.includes(x)).sort((a,b)=>(score(b)+(used.has(b.s.cardKind)?0:2))-(score(a)+(used.has(a.s.cardKind)?0:2))||a.i-b.i);
  if(!options.length)break;const chosen=options[0];selected.push(chosen);used.add(chosen.s.cardKind);
 }
 return [{section:-1,card:{cardTitle:d.title,cardText:'',cardKind:'editorial',cardItems:[]}},...selected.sort((a,b)=>a.i-b.i).map(x=>({section:x.i,card:x.s}))];
}

export function isBullet(p){return /^(?:[•·▪]|[-–]\s|\d+[.)]\s)/.test(p);}
export function bulletText(p){return p.replace(/^(?:[•·▪]\s*|[-–]\s+|\d+[.)]\s+)/,'');}
export function numberedHeading(heading,i){return `${String(i+1).padStart(2,'0')}. ${heading.replace(/^\s*\d{1,2}[.)]\s*/,'')}`;}

// Exact phrase emphasis only. Never introduce new facts or duplicate a sentence.
export function paragraphRuns(p,highlight=''){
 const label=p.match(/^(?:[•·▪]\s*)?[^:：\n]{2,22}[:：](?=\s|$)/)?.[0];
 const target=label||(typeof highlight==='string'&&highlight.length>=4&&highlight.length<=85&&p.includes(highlight)?highlight:'');
 if(!target)return [{text:p,bold:false}];
 const at=p.indexOf(target);return [{text:p.slice(0,at),bold:false},{text:target,bold:true},{text:p.slice(at+target.length),bold:false}].filter(x=>x.text);
}
