/** 전국평생학습강좌표준데이터 — 출처: 공공데이터포털(15013110). 서버 전용. */
const ENDPOINT = "https://api.data.go.kr/openapi/tn_pubr_public_lftm_lrn_lctre_api";
const DIRECT_RELEVANT = /사회복지사|사회복지학|사회복지실천|사회복지행정|사회복지정책|사회복지법제|사회복지개론|사회복지실무|복지상담|사례관리|정신건강사회복지|노인인권|장애인인권|노인학대예방|장애인학대예방|아동학대예방/;
const WELFARE_CONTEXT = /사회복지|복지시설|복지기관|복지관|복지센터|노인복지|장애인복지|아동복지|청소년복지|가족복지|장기요양|요양시설|정신건강복지|돌봄서비스|돌봄인력|지역아동센터/;
const RELATED_TOPIC = /치매|돌봄|상담|프로그램|인권|학대|개인정보|안전관리|응급처치|위기개입|사회서비스|사례관리|사회복지|복지실무|역량강화|기록관리|장애인식개선/;
const WORK_CONTEXT = /종사자|실무|직무|담당자|실무자|근로자|직원|업무|전문인력|돌봄인력|사회복지사|시설장|지도자|활동지원사|요양보호사|사례관리/;

function isRelevantFreeEducation(title:string,description:string,audience:string):boolean {
  const name=compact(title);
  const topic=compact(title+" "+description);
  const people=compact(title+" "+audience);
  // 강좌명에 직접적인 복지 교육 주제가 명시되어 있으면 포함.
  if(DIRECT_RELEVANT.test(name))return true;
  // 일반적인 상담·안전·돌봄 교육은 복지 분야 및 직무 관련성이 확인될 때만 포함.
  return WELFARE_CONTEXT.test(topic+" "+people)&&
    RELATED_TOPIC.test(topic)&&
    WORK_CONTEXT.test(people+" "+topic);
}
const TTL = 6 * 60 * 60_000;
const MAX_PAGES = 500;
const PAGE_SIZE = 1000;
type Mode = "all"|"online"|"offline";
export type FreeEducationCourse = {
  id: string; title: string; provider: string; description: string;
  audience: string; method: string; place: string; address: string;
  phone: string; startsAt: string; endsAt: string;
  applyFrom: string; applyUntil: string; applyMethod: string;
  site: string; referenceDate: string; fee: number;
};
type Snapshot = {
  courses: FreeEducationCourse[];
  complete: boolean;
  fetchedAt: number;
  scanned: number;
  sourceTotal: number;
  failed: boolean;
};
let cached: Snapshot | null = null;
let pending: Promise<void> | null = null;
const val = (v: unknown) => typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
const compact = (v: string) => v.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
const list = (v: any): any[] => v == null || v === "" ? [] : Array.isArray(v) ? v : [v];
function date(value: unknown): string {
  const m = val(value).match(/^(\d{4})-?(\d{2})-?(\d{2})$/);
  if (!m) return "";
  const d = m[1]+"-"+m[2]+"-"+m[3];
  const dt = new Date(d+"T00:00:00Z");
  return Number.isFinite(dt.getTime()) && dt.toISOString().slice(0,10)===d ? d : "";
}
const today = () => new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
function safeUrl(v: unknown) {
  try {
    const u=new URL(val(v));
    return ["https:","http:"].includes(u.protocol) && !u.username && !u.password ? u.toString():"";
  } catch {return "";}
}
export function isFreeEducationEnabled() {
  // Use the existing launch switch, not another secret/variable.
  return process.env.PUBLIC_RECRUITMENT_ENABLED === "true";
}
export function normalizeFreeEducation(row: any, now = today()): FreeEducationCourse | null {
  const title=val(row.lctreNm), description=val(row.lctreCo), audience=val(row.edcTrgetType);
    const provider=val(row.operInstitutionNm), rawFee=val(row.lctreCost);
  if (!title || !provider || !/^(?:0(?:\.0+)?\s*(?:원)?|무료)$/.test(rawFee)) return null;
  if (!isRelevantFreeEducation(title,description,audience)) return null;
  const startsAt=date(row.edcStartDay), endsAt=date(row.edcEndDay), applyFrom=date(row.rceptStartDate), applyUntil=date(row.rceptEndDate);
  // Only show courses with explicit future/open application windows. No blank-date guessing.
  if (!startsAt || !endsAt || !applyFrom || !applyUntil || startsAt>endsAt || applyFrom>applyUntil || endsAt<now || applyUntil<now || applyFrom>endsAt || applyUntil>endsAt) return null;
  const address=val(row.edcRdnmadr), method=val(row.edcMthType);
  const id=JSON.stringify([compact(provider),compact(title),compact(address),startsAt,applyFrom,applyUntil,method]);
  return { id,title,provider,description,audience,method,address,place:val(row.edcPlace),
    phone:val(row.operPhoneNumber),startsAt,endsAt,applyFrom,applyUntil,applyMethod:val(row.rceptMthType),
    site:safeUrl(row.homepageUrl),referenceDate:date(row.referenceDate),fee:0 };
}
async function page(pageNo:number) {
  const rawKey=process.env.PUBLIC_DATA_API_KEY?.trim();
  if(!rawKey)throw new Error("공공데이터 인증키 미설정");
  const url=new URL(ENDPOINT);
  url.searchParams.set("serviceKey",/%[0-9A-F]{2}/i.test(rawKey)?decodeURIComponent(rawKey):rawKey);
  url.searchParams.set("pageNo",String(pageNo));
  url.searchParams.set("numOfRows",String(PAGE_SIZE));
  url.searchParams.set("type","json");
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
    const r=await fetch(url,{signal:controller.signal,headers:{Accept:"application/json"}});
    if(!r.ok){
      console.warn("[free-education-api]",{page:pageNo,status:r.status});
      throw new Error("평생학습 API HTTP 오류");
    }
    const data=await r.json();
    const root=data?.response??data;
    const code=val(root?.header?.resultCode);
    if(!["00","0"].includes(code)||!root.body){
      console.warn("[free-education-api]",{page:pageNo,code:/^[A-Z0-9_]{1,40}$/.test(code)?code:"UNKNOWN"});
      throw new Error("평생학습 API 응답 오류");
    }
    const body=root.body;
    const total=Number(body.totalCount);
    const raw=body.items;
    const items=total===0?[]:list(Array.isArray(raw)?raw:raw?.item??raw);
    if(body.totalCount==null||!Number.isSafeInteger(total)||total<0||
       Number(body.pageNo)!==pageNo||
       items.some(i=>!i||typeof i!=="object"||i.lctreNm==null)){
      throw new Error("평생학습 API 페이지 또는 필드 오류");
    }
    return {items,total};
  }finally{clearTimeout(timer);}
}
async function collectAll(previous:FreeEducationCourse[]) {
  const map=new Map<string,FreeEducationCourse>();
    const now=today();
  let scanned=0, sourceTotal=0, freeCount=0, complete=false;
  let relatedCount=0, dateOrMetadataRejected=0, duplicateCount=0;
  function consume(result:Awaited<ReturnType<typeof page>>,pageNo:number){
    const expected=Math.min(PAGE_SIZE,Math.max(0,sourceTotal-(pageNo-1)*PAGE_SIZE));
    if(result.total!==sourceTotal||result.items.length!==expected){
      throw new Error("페이지 수집 건수 불일치");
        }
    for(const row of result.items){
      if(!/^(?:0(?:\.0+)?\s*(?:원)?|무료)$/.test(val(row.lctreCost)))continue;
      freeCount++;
      if(!isRelevantFreeEducation(val(row.lctreNm),val(row.lctreCo),val(row.edcTrgetType)))continue;
      relatedCount++;
      const course=normalizeFreeEducation(row,now);

if(!course){
  dateOrMetadataRejected++;

  console.info("[free-education-rejected]", {
    title: val(row.lctreNm),
    provider: val(row.operInstitutionNm),
    startsAt: val(row.edcStartDay),
    endsAt: val(row.edcEndDay),
    applyFrom: val(row.rceptStartDate),
    applyUntil: val(row.rceptEndDate),
    referenceDate: val(row.referenceDate),
    today: now
  });

  continue;
}
      if(map.has(course.id))duplicateCount++;
      map.set(course.id,course);
    }
    scanned+=result.items.length;
    if(cached)cached={...cached,scanned,sourceTotal};
  }
  try{
    const first=await page(1);
    sourceTotal=first.total;
    console.info("[free-education-start]",{sourceTotal,pageSize:PAGE_SIZE});
    consume(first,1);
    const pages=Math.ceil(sourceTotal/PAGE_SIZE);
    const limit=Math.min(pages,MAX_PAGES);
    for(let p=2;p<=limit;p+=4){
      const numbers=Array.from({length:Math.min(4,limit-p+1)},(_,i)=>p+i);
      const results=await Promise.allSettled(numbers.map(n=>page(n)));
      let failed=false;
      for(let i=0;i<results.length;i++){
        const result=results[i];
        if(result.status==="rejected"){failed=true;continue;}
        try{consume(result.value,numbers[i]);}catch{failed=true;}
      }
      if(failed)throw new Error("일부 페이지 수집 실패");
    }
    complete=scanned===sourceTotal&&pages<=MAX_PAGES;
  }catch{
    console.warn("[free-education] collection incomplete");
  }
  const retained=map.size;
  if(!complete)for(const course of previous){
    if(!map.has(course.id))map.set(course.id,course);
    }
  cached={courses:[...map.values()],complete,fetchedAt:Date.now(),scanned,sourceTotal,failed:!complete};
  console.info("[free-education-collection]",{sourceTotal,scanned,freeCount,relatedCount,dateOrMetadataRejected,duplicateCount,retained,complete});
}
function snapshot(){
  const expired=!cached||Date.now()-cached.fetchedAt>=(cached.complete?TTL:5*60_000);
  if(expired&&!pending){
    const previous=cached?.courses??[];
    cached={courses:previous,complete:false,fetchedAt:0,scanned:0,sourceTotal:0,failed:false};
    pending=collectAll(previous).catch(()=>{
      cached={courses:previous,complete:false,fetchedAt:Date.now(),scanned:0,sourceTotal:0,failed:true};
      console.warn("[free-education] collection failed");
    }).finally(()=>{pending=null;});
  }
  return {...cached!,refreshing:pending!==null};
}
export async function getFreeEducation(input:{region:string;mode:Mode;page:number;size:number}){
  if(!isFreeEducationEnabled())return {enabled:false,courses:[] as FreeEducationCourse[],total:0,complete:true,fetchedAt:0,refreshing:false,scanned:0,sourceTotal:0,failed:false};
  const s=snapshot(), now=today(), regionTokens=input.region.trim().split(/\s+/).map(compact).filter(Boolean);
  const courses=s.courses.filter(c=>{
    if(c.applyUntil<now || c.endsAt<now)return false;
    const method=compact(c.method);
    const online=/온라인|원격|모바일/.test(method) && !/오프라인/.test(method);
    const offline=/오프라인|대면|집합/.test(method);
    const mixed=/혼합|병행/.test(method) || (online&&offline);
    if(input.mode==="online"&&!online&&!mixed)return false;
    if(input.mode==="offline"&&!offline&&!mixed)return false;
    return !regionTokens.length || (input.mode==="online" && online && !mixed) || regionTokens.every(token=>compact(c.address).includes(token));
  }).sort((a,b)=>Number(b.applyFrom<=now)-Number(a.applyFrom<=now)||a.applyUntil.localeCompare(b.applyUntil));
  return {enabled:true,total:courses.length,courses:courses.slice((input.page-1)*input.size,input.page*input.size),complete:s.complete,fetchedAt:s.fetchedAt,refreshing:s.refreshing,scanned:s.scanned,sourceTotal:s.sourceTotal,failed:s.failed};
}
