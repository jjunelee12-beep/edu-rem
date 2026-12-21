/** 전국평생학습강좌표준데이터 — 출처: 공공데이터포털(15013110). 서버 전용. */
const ENDPOINT = "https://api.data.go.kr/openapi/tn_pubr_public_lftm_lrn_lctre_api";
const KEYWORDS = ["사회복지", "사례관리", "복지시설", "복지기관", "노인인권", "장애인인권", "돌봄"];
const RELEVANT = /사회복지|복지시설|복지기관|사례관리|노인\s*인권|장애인\s*인권|돌봄/;
const WORK_CONTEXT = /사회복지|복지시설|복지기관|사례관리|종사자|실무|직무|돌봄\s*(?:인력|종사자|활동가|업무|실무|전문|지도)|노인\s*인권|장애인\s*인권/;
const TTL = 6 * 60 * 60_000;
const MAX_PAGES = 4;
const PAGE_SIZE = 100;
type Mode = "all"|"online"|"offline";
export type FreeEducationCourse = {
  id: string; title: string; provider: string; description: string;
  audience: string; method: string; place: string; address: string;
  phone: string; startsAt: string; endsAt: string;
  applyFrom: string; applyUntil: string; applyMethod: string;
  site: string; referenceDate: string; fee: number;
};
type Snapshot = { courses: FreeEducationCourse[]; complete: boolean; fetchedAt: number };
let cached: Snapshot | null = null;
let pending: Promise<Snapshot> | null = null;
let failedAt = 0;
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
  if (!RELEVANT.test(title+" "+description) || !WORK_CONTEXT.test(title+" "+description+" "+audience)) return null;
  const startsAt=date(row.edcStartDay), endsAt=date(row.edcEndDay), applyFrom=date(row.rceptStartDate), applyUntil=date(row.rceptEndDate);
  // Only show courses with explicit future/open application windows. No blank-date guessing.
  if (!startsAt || !endsAt || !applyFrom || !applyUntil || startsAt>endsAt || applyFrom>applyUntil || endsAt<now || applyUntil<now || applyFrom>endsAt || applyUntil>endsAt) return null;
  const address=val(row.edcRdnmadr), method=val(row.edcMthType);
  const id=JSON.stringify([compact(provider),compact(title),compact(address),startsAt,applyFrom,applyUntil,method]);
  return { id,title,provider,description,audience,method,address,place:val(row.edcPlace),
    phone:val(row.operPhoneNumber),startsAt,endsAt,applyFrom,applyUntil,applyMethod:val(row.rceptMthType),
    site:safeUrl(row.homepageUrl),referenceDate:date(row.referenceDate),fee:0 };
}
async function page(keyword:string,pageNo:number,field:"lctreNm"|"lctreCo") {
  const rawKey=process.env.PUBLIC_DATA_API_KEY?.trim();
  if (!rawKey) throw new Error("공공데이터 인증키 미설정");
  const url=new URL(ENDPOINT);
  url.searchParams.set("serviceKey",/%[0-9A-F]{2}/i.test(rawKey)?decodeURIComponent(rawKey):rawKey);
  // 수강료 값의 표현 차이로 원본이 탈락하지 않도록 서버 정규화에서 무료 여부를 검증한다.
  for (const [k,v] of Object.entries({pageNo:String(pageNo),numOfRows:String(PAGE_SIZE),type:"json",[field]:keyword})) url.searchParams.set(k,v);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  try {
    const r=await fetch(url,{signal:controller.signal,headers:{Accept:"application/json"}});
    if (!r.ok) {
      console.warn("[free-education-api]",{field,keyword,page:pageNo,status:r.status});
      throw new Error("평생학습 API HTTP 오류");
    }
    const data=await r.json();
    const root=data?.response ?? data;
    const code=val(root?.header?.resultCode);
    if (code==="03") return {items:[],total:0};
    if (!["00","0"].includes(code) || !root.body) {
      console.warn("[free-education-api]",{field,keyword,page:pageNo,code:/^[A-Z0-9_]{1,40}$/.test(code)?code:"UNKNOWN"});
      throw new Error("평생학습 API 응답 오류");
    }
    const raw=root.body.items;
    const total=Number(root.body.totalCount);
    const items=total===0?[]:list(Array.isArray(raw)?raw:raw?.item ?? raw);
    if (!Number.isFinite(total)||total<0||items.some(i=>!i || i.lctreNm==null)) throw new Error("평생학습 API 필드 확인 필요");
    return {items,total};
  } finally {clearTimeout(timer);}
}

async function collectKeyword(keyword:string,field:"lctreNm"|"lctreCo"="lctreNm") {
  const courses:FreeEducationCourse[]=[];
  let received=0, total=0, freeCount=0;
  const now=today();
  for(let p=1;p<=MAX_PAGES;p++){
    const result=await page(keyword,p,field);
    total=result.total;
    if(result.total>received && result.items.length===0) throw new Error("불완전한 강좌 목록");
    received+=result.items.length;
    for(const row of result.items){
      if (/^(?:0(?:\.0+)?\s*(?:원)?|무료)$/.test(val(row.lctreCost))) freeCount++;
      const course=normalizeFreeEducation(row,now);
      if(course)courses.push(course);
    }
    if(received>=total)break;
  }
  const complete=received>=total;
  console.info("[free-education-collection]",{field,keyword,total,received,freeCount,retained:courses.length,complete});
  return {courses,complete};
}
async function snapshot():Promise<Snapshot>{
  if(cached && Date.now()-cached.fetchedAt<TTL)return cached;
  if(pending)return pending;
  if(Date.now()-failedAt<60_000) throw new Error("무료 직무교육 정보를 잠시 후 다시 조회해주세요.");
  const task=(async()=>{
    const groups=[
      ...KEYWORDS.map(keyword=>({keyword,field:"lctreNm" as const})),
      ...["사회복지","사례관리","복지시설","노인인권","장애인인권"].map(keyword=>({keyword,field:"lctreCo" as const})),
    ];
    const result:PromiseSettledResult<Awaited<ReturnType<typeof collectKeyword>>>[]=[];
    for(let i=0;i<groups.length;i+=4) {
      result.push(...await Promise.allSettled(
        groups.slice(i,i+4).map(group=>collectKeyword(group.keyword,group.field))
      ));
    }
    const map=new Map<string,FreeEducationCourse>();
    let successes=0, complete=true;
    for(const r of result){
      if(r.status==="rejected"){complete=false;continue;}
      successes++;
      if(!r.value.complete)complete=false;
      for(const course of r.value.courses)map.set(course.id,course);
    }
    if(!successes)throw new Error("무료 직무교육 정보를 불러오지 못했습니다.");
    return {courses:[...map.values()],complete,fetchedAt:Date.now()};
  })();
  pending=task;
  try{const value=await task;cached=value;return value;}
  catch{failedAt=Date.now();console.warn("[free-education] collection failed");throw new Error("무료 직무교육 정보를 불러오지 못했습니다.");}
  finally{pending=null;}
}
export async function getFreeEducation(input:{region:string;mode:Mode;page:number;size:number}){
  if(!isFreeEducationEnabled())return {enabled:false,courses:[] as FreeEducationCourse[],total:0,complete:true,fetchedAt:0};
  const s=await snapshot(), now=today(), regionTokens=input.region.trim().split(/\s+/).map(compact).filter(Boolean);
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
  return {enabled:true,total:courses.length,courses:courses.slice((input.page-1)*input.size,input.page*input.size),complete:s.complete,fetchedAt:s.fetchedAt};
}
