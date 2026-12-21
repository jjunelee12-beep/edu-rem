/** Public recruitment integration, server only. No API keys in browser bundles. */
import { XMLParser } from "fast-xml-parser";
import {
  getWork24Jobs,
  getWork24AllJobs,
  getWork24NearbyJobs,
  getWork24Regions,
  getWork24FacilityCandidates,
  getWork24JobDetail,
  type Work24FacilityCandidate,
  type Work24Job,
} from "./work24.service";

type Source = "work24" | "alio" | "welfare" | "nara";
type CollectionSource = Source | "work24Preparing";
export type Qualification = "all" | "preparing" | "certified";
export type Institution = "all" | "welfare" | "public";
export type JobFilters = { qualification?: Qualification; institution?: Institution };
export type UnifiedJob = Work24Job & {
  source: Source;
  qualification: "preparing" | "certified" | "unknown";
  institution: "welfare" | "public" | "unknown";
  qualificationText?: string;
  dutyText?: string;
  mapEligible?: boolean;
};
type Collection = { jobs: UnifiedJob[]; complete: boolean; fetchedAt: number };
const parser = new XMLParser({ ignoreAttributes: false, trimValues: true, parseTagValue: false });
const TTL = 15 * 60_000;
const MAX_PAGES = 30;
const PAGE_SIZE = 100;
const cache = new Map<CollectionSource, Collection>();
const pending = new Map<CollectionSource, Promise<Collection>>();
const failedAt = new Map<CollectionSource, number>();
const val = (v: unknown) => typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
const arr = (v: any): any[] => v == null || v === "" ? [] : Array.isArray(v) ? v : [v];
function dateKey(value: unknown): string {
  const s = val(value).replace(/[^0-9]/g, "").slice(0, 8);
  if (!/^\d{8}$/.test(s)) return "";
  const d = new Date(Date.UTC(+s.slice(0,4), +s.slice(4,6)-1, +s.slice(6,8)));
  return d.toISOString().slice(0,10).replace(/-/g,"") === s ? s : "";
}
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).replace(/-/g,"");
function officialUrl(v: unknown, hosts: string[]): string {
  try {
    const u = new URL(val(v));
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password || !hosts.includes(u.hostname)) return "";
    u.protocol = "https:";
    return u.toString();
  } catch { return ""; }
}
export function classifyQualification(requirements: string, title: string, duty = "", isFacility = false): UnifiedJob["qualification"] {
  const text = requirements.normalize("NFKC").replace(/\s+/g, " ");
  const combined = [title, text, duty].join(" ");
  // Do not treat a job with blank or ambiguous requirements as unlicensed.
  const certMention = /사회복지사\s*(?:[12]\s*급)?\s*(?:자격증|자격|소지자|보유자|필수|우대)/;
  const explicitNo = /(?:사회복지사\s*(?:[12]\s*급)?\s*)?자격(?:증)?\s*(?:불필요|무관|미소지자?\s*(?:가능|지원 가능)|없어도\s*(?:가능|지원 가능)|필요\s*없음)/.test(text);
  const otherCert = /(?:요양보호사|간호사|간호조무사|보육교사|장애인활동지원사|운전면허|정신건강사회복지사)/.test(text);
  const restrict = /필수|반드시|소지자에\s*한|보유자에\s*한|자격\s*요건/.test(text.replace(/자격\s*요건\s*[:：]/g,""));
  const licensedRole = /사회복지사|생활복지사|시설장|생활지도원/.test(title);
  const supportRole = /보조|지원인력|행정보조|사무보조|프로그램\s*지원|돌봄\s*보조|업무\s*지원/.test(title + " " + duty);
  if (isFacility && explicitNo && !otherCert && !restrict && !licensedRole && supportRole && !certMention.test(text.replace(/자격(?:증)?\s*(?:불필요|무관)/g,""))) return "preparing";
  if (certMention.test(text) && !explicitNo && !/1\s*급|정신건강사회복지사|의료사회복지사|학교사회복지사/.test(combined)) return "certified";
  return "unknown";
}
async function request(url: string, params: Record<string,string>, format: "json"|"xml"): Promise<any> {
  const key = process.env.PUBLIC_DATA_API_KEY?.trim();
  if (!key) throw new Error("공공데이터 인증키 미설정");
  const u = new URL(url);
  // Decode already-encoded keys once; URLSearchParams encodes exactly once.
  u.searchParams.set("serviceKey", /%[0-9A-F]{2}/i.test(key) ? decodeURIComponent(key) : key);
  for (const [k,v] of Object.entries(params)) u.searchParams.set(k,v);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(),12_000);
  try {
    const res = await fetch(u, { signal: controller.signal, headers: { Accept: format === "json" ? "application/json" : "application/xml" } });
    if (!res.ok) throw new Error("공공 API HTTP 오류 " + res.status);
    const body = await res.text();
    if (format === "json") {
      const data = JSON.parse(body);
      if (!["200","00","0"].includes(val(data.resultCode))) throw new Error("공공 API 결과코드 오류");
      return data;
    }
    const data = parser.parse(body)?.response;

if (val(data?.header?.resultCode) === "03") {
  return {
    items: [],
    totalCount: 0,
  };
}
    if (!data || !["00","0","200"].includes(val(data.header?.resultCode))) throw new Error("공공 API XML 결과코드 오류");
    return data.body;
  } finally { clearTimeout(timer); }
}
export function normalizeAlio(item: any): UnifiedJob | null {
  const id = val(item.sn), company = val(item.instNm), title = val(item.recrutPbancTtl);
  const closesAt = dateKey(item.pbancEndYmd), registeredAt = dateKey(item.pbancBgngYmd);
  if (!/^\d{1,30}$/.test(id) || !company || !title || !closesAt || closesAt < today()) return null;
  const qualificationText = val(item.aplyQlfc), preference = val(item.prefCn);
  // The NCS category also includes religion, so require welfare relevance in actual text.
  if (!/사회복지|복지사|복지시설|복지사업|돌봄|사례관리|복지관|복지서비스|생활복지|복지재단/.test([title,company,qualificationText,preference].join(" "))) return null;
  const detailUrl = officialUrl(item.srcUrl, ["job.alio.go.kr","www.alio.go.kr","alio.go.kr"]) ;
  return { id: "alio-" + id, company, title, address: val(item.workRgnNmLst), salary: "", employmentType: val(item.hireTypeNmLst),
    registeredAt, closesAt, detailUrl, occupationCode: "R600007", source:"alio", institution:"public",
    qualification: classifyQualification(qualificationText + " " + preference,title), qualificationText, mapEligible:false };
}
export function normalizeFacility(item: any): UnifiedJob | null {
  const inst = val(item.srvInstId) || val(item.fcltCd), seq = val(item.seq);
  const company = val(item.fcltNm), title = val(item.title), closesAt = dateKey(item.accpClseDe);
  if (!/^[A-Za-z0-9-]+$/.test(inst) || !/^\d+$/.test(seq) || !company || !title || !closesAt || closesAt < today() || val(item.useYn) !== "Y") return null;
  const qualificationText = val(item.applyQlfc), dutyText = val(item.dtyCntn);
  const qualification = classifyQualification(qualificationText,title,dutyText,true);
  const address = [val(item.fcltAddr), val(item.fcltDtl_1Addr), val(item.fcltDtl_2Addr)].filter(Boolean).join(" ");
  return { id: "welfare-" + inst + "-" + seq, company, title, address, salary: val(item.wageCond), employmentType:val(item.emplStle),
    registeredAt: dateKey(item.regDt || item.accpBgnDe), closesAt,
    detailUrl: officialUrl(item.urllnk, ["www.w4c.go.kr","w4c.go.kr","www.welfare.go.kr","welfare.go.kr"]) ,
    occupationCode:val(item.rcrtFldCd), source:"welfare", institution:"welfare", qualification, qualificationText, dutyText,
    // Facility's registered address is not necessarily the actual worksite.
    mapEligible:false };
}

/** 나라일터 목록 응답: 실제 미리보기 XML의 필드명 기준. */
export function normalizeNara(item: any, regionNames: Map<string,string> = new Map(), now = today()): UnifiedJob | null {
  const id = val(item.idx);
  const company = val(item.insttname);
  const title = val(item.title);
  const registeredAt = dateKey(item.regdate);
  const closesAt = dateKey(item.enddate);
  if (!/^\d{1,30}$/.test(id) || !company || !title || !registeredAt ||
      !closesAt || closesAt < now || !/^g0[1-4]$/.test(val(item.type02))) return null;
  // 키워드 결과 전체를 표시하지 않고 공고명/기관명의 사회복지 관련성을 추가 확인.
  if (!/사회복지|복지사|복지시설|복지사업|복지관|사회서비스원|사례관리|정신건강복지센터|돌봄/.test(title + " " + company)) return null;
  const areaCode = val(item.areacode);
  // 지역코드만 있어 정확한 근무지 주소와 거리는 원문 확인 전까지 제공하지 않는다.
  const address = regionNames.get(areaCode) || "";
  return {
    id: "nara-" + id,
    company,
    title,
    address,
    salary: "",
    employmentType: "",
    registeredAt,
    closesAt,
    detailUrl: "https://www.gojobs.go.kr/apmView.do?empmnsn=" + encodeURIComponent(id),
    occupationCode: "",
    source: "nara",
    institution: "public",
    qualification: "unknown",
    mapEligible: false,
  };
}

function naraQualificationEvidence(contents: string) {
  const text = contents
    .normalize("NFKC")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (
    /사회복지사\s*1\s*급|정신건강사회복지사|학교사회복지사|의료사회복지사|미소지|불인정|제외|불필요|무관|필요\s*없|지원\s*불가/.test(text)
  ) {
    return "";
  }

  const match = text.match(
    /사회복지사\s*2\s*급\s*(?:이상\s*)?(?:\(?\s*자격증?\s*\)?\s*)?(?:소지자|보유자|소지\s*필수|보유\s*필수|필수|우대)/
  );

  return match?.[0] || "";
}

async function enrichNaraJob(
  job: UnifiedJob
): Promise<UnifiedJob> {
  const idx = job.id.replace(/^nara-/, "");

  const body = await request(
    "https://apis.data.go.kr/1760000/PblJobService/getItem",
    { idx },
    "xml"
  );

  const item = body?.item;

  if (!item || val(item.idx) !== idx) {
    throw new Error("나라일터 상세정보 불일치");
  }

  const evidence = naraQualificationEvidence(
    val(item.contents)
  );

  return {
    ...job,
    qualification: evidence
      ? "certified"
      : "unknown",
    qualificationText: evidence || undefined,
  };
}

async function collectNara(): Promise<Collection> {
  const dateEnd = today();
  const end = dateEnd.slice(0,4)+"-"+dateEnd.slice(4,6)+"-"+dateEnd.slice(6,8);
  const beginDate = new Date(end+"T00:00:00Z");
  beginDate.setUTCDate(beginDate.getUTCDate()-90);
  const begin = beginDate.toISOString().slice(0,10);

  const regionNames = new Map<string,string>();
  try {
    const regions = await getWork24Regions();
    for (const parent of regions) {
      regionNames.set(parent.code, parent.name);
      for (const child of parent.children)
        regionNames.set(child.code, parent.name + " " + child.name);
    }
  } catch {
    // 지역코드 변환 실패 시 지역정보를 추측하지 않는다.
  }

  const types = ["e01","e02","e03","e04"];
  const keywords = ["사회복지","복지관"];
  const requests = types.flatMap(type => keywords.map(keyword=>({type,keyword})));
  const jobs = new Map<string,UnifiedJob>();
  let success = 0;
  let complete = true;

  async function fetchGroup(type:string, keyword:string) {
    let received = 0;
    const collected: UnifiedJob[] = [];
    // 목록은 그룹당 최대 3페이지. 운영 호출량은 실제 테스트 후 조정한다.
    for (let page=1;page<=3;page++) {
      const body = await request(
        "https://apis.data.go.kr/1760000/PblJobService/getList",
        {
          pageNo:String(page),numOfRows:"100",Pblanc_ty:type,
          Instt_se:"",Begin_de:begin,End_de:end,Kwrd:keyword,Sort_order:"1",
        },
        "xml"
      );
      const items = arr(body?.items?.item);
      const total = Number(body?.totalCount);
      if (!Number.isFinite(total) || total < 0 ||
          (total > received && items.length === 0) ||
          items.some(item => item?.idx == null || item?.title == null))
        throw new Error("나라일터 목록 응답 구조 오류");
      received += items.length;
      for (const item of items) {
        const j=normalizeNara(item,regionNames,dateEnd);
        if (j) collected.push(j);
      }
      if (received>=total)return {jobs:collected,complete:true};
    }
    return {jobs:collected,complete:false};
  }

  // 병렬 호출량 제한: 한 번에 최대 네 그룹.
  for (let i=0;i<requests.length;i+=4) {
    const results = await Promise.allSettled(
      requests.slice(i,i+4).map(r=>fetchGroup(r.type,r.keyword))
    );
    for (const result of results) {
      if (result.status==="rejected") { complete=false; continue; }
      success++;
      if (!result.value.complete) complete=false;
      for (const job of result.value.jobs) jobs.set(job.id,job);
    }
  }
  if (!success) {
  throw new Error("나라일터 채용정보 조회 실패");
}

const collected = [...jobs.values()].sort(
  (a, b) =>
    dateKey(b.registeredAt).localeCompare(
      dateKey(a.registeredAt)
    )
);

const DETAIL_LIMIT = 12;
const DETAIL_CONCURRENCY = 4;

const targets = collected.slice(0, DETAIL_LIMIT);

if (collected.length > DETAIL_LIMIT) {
  complete = false;
}

for (
  let i = 0;
  i < targets.length;
  i += DETAIL_CONCURRENCY
) {
  const batch = targets.slice(
    i,
    i + DETAIL_CONCURRENCY
  );

  const results = await Promise.allSettled(
    batch.map(enrichNaraJob)
  );

  for (const result of results) {
    if (result.status === "fulfilled") {
      jobs.set(
        result.value.id,
        result.value
      );
    } else {
      complete = false;
    }
  }
}

return {
  jobs: [...jobs.values()],
  complete,
  fetchedAt: Date.now(),
};
}


async function collect(source: "alio" | "welfare"): Promise<Collection> {
  const jobs: UnifiedJob[] = [];
  let expected = 0, received = 0, complete = false;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const params = { pageNo:String(page), numOfRows:String(PAGE_SIZE) };
    const data = source === "alio"
      ? await request("https://apis.data.go.kr/1051000/recruitment/list", {...params, ncsCdLst:"R600007", ongoingYn:"Y", resultType:"json"}, "json")
      : await request("https://apis.data.go.kr/B554287/sclWlfrFcltInfoInqirService2/getFcltByJoInfo",params,"xml");
    const items = source === "alio" ? arr(data.result) : arr(data?.items?.item);
    expected = Number(data.totalCount);
    if (!Number.isFinite(expected) || expected < 0 || (expected > received && items.length === 0)) throw new Error("비정상 페이지 응답");
    if (items.length && !items.every(item => source === "alio"
      ? item && item.sn != null && item.recrutPbancTtl != null
      : item && item.seq != null && item.fcltNm != null)) throw new Error("공고 필드 구조 확인 필요");
    received += items.length;
    for (const item of items) {
      const job = source === "alio" ? normalizeAlio(item) : normalizeFacility(item);
      if (job && (source !== "welfare" || job.qualification !== "unknown" || /사회복지|복지사|돌봄|프로그램|사례관리|행정보조|사무보조|지원인력/.test(job.title+" "+job.dutyText))) jobs.push(job);
    }
    if (received >= expected) { complete = true; break; }
  }
  return { jobs, complete, fetchedAt: Date.now() };
}
/** 시설 정보와 고용24의 사업자번호·시설명·근무지 도로명 건물번호를 일치시킨다. */
const normalizeName = (s: string) => s.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
function roadKey(value: string): string {
  const stripped = value.normalize("NFKC").replace(/\([^)]*\)/g," ").trim();
  const m = stripped.match(/^(.+?(?:대로|로|길))\s*(\d+(?:-\d+)?)(?=\D|$)/);
  return m ? normalizeName(m[1])+":" + m[2] : "";
}
export function verifiedFacility(candidate: Work24FacilityCandidate, facilities: any[]): boolean {
  const road=roadKey(candidate.workAddress);
  if (!road || !/^\d{10}$/.test(candidate.businessNumber)) return false;
  return facilities.some(f => {
    const no=val(f.bizno).replace(/\D/g,"");
    const address=[val(f.fcltAddr),val(f.fcltDtl_1Addr),val(f.fcltDtl_2Addr)].filter(Boolean).join(" ");
    return !!val(f.fcltCd) && !!val(f.fcltKindCd) &&
      no===candidate.businessNumber &&
      normalizeName(val(f.fcltNm))===normalizeName(candidate.company) &&
      roadKey(address)===road;
  });
}
/** '자격면허' 필드에 명시적 무관/없음이 있을 때만 허용. 빈 값은 미확인. */
export function normalizeWork24Preparing(candidate: Work24FacilityCandidate, detail: any): UnifiedJob | null {
  const root=detail?.wantedDtl, info=root?.wantedInfo;
  if (!root || !info || val(root.wantedAuthNo)!==candidate.id) return null;
  const detailRoad=roadKey(val(info.workRegion));
  if (detailRoad && detailRoad!==roadKey(candidate.workAddress)) return null;
  const certificate=val(info.certificate);
  if (!/^(?:무관|관계없음|관계 없음|없음|해당없음|해당 없음|불필요|자격증 불필요|자격증 무관)$/.test(certificate)) return null;
  const duty=val(info.jobCont);
  const other=[val(info.etcPfCond),val(info.pfCond),val(info.etcHopeCont),duty].join(" ");
  const qualification="자격증 불필요 "+other;
  if (classifyQualification(qualification,candidate.title,duty,true)!=="preparing") return null;
  const closesAt=dateKey(info.receiptCloseDt)||dateKey(candidate.closesAt);
  if (!closesAt || closesAt<today()) return null;
  // 공개 응답에는 사업자번호·시설검증 내부 데이터를 내보내지 않는다.
  const {businessNumber,workAddress,...job}=candidate;
  return {...job,closesAt,source:"work24",institution:"welfare",qualification:"preparing",
    qualificationText:"자격면허: "+certificate,dutyText:duty,mapEligible:true};
}

async function collectWork24Preparing(): Promise<Collection> {
  const groups=["복지관","사회복지시설","복지센터"].flatMap(keyword=>
    (["1","2"] as const).map(empTpGb=>({keyword,empTpGb})));
  const candidates=new Map<string,Work24FacilityCandidate>();
  let complete=true, successfulGroups=0;
  const MAX_CANDIDATES=40; // 초기 실측 전 API 호출 한도 보호
  const assist=/보조|지원인력|행정지원|사무지원|프로그램 지원|돌봄 보조/;
  for (let i=0;i<groups.length;i+=3) {
    const batch=await Promise.allSettled(groups.slice(i,i+3).map(async group=>{
      const items:Work24FacilityCandidate[]=[];
      let received=0;
      for(let page=1;page<=2;page++){
        const res=await getWork24FacilityCandidates({...group,page,size:50});
        if(res.total>received && res.received===0) throw new Error("고용24 시설 후보 페이지 오류");
        received+=res.received;
        items.push(...res.jobs);
        if(received>=res.total)return {items,complete:true};
      }
      return {items,complete:false};
    }));
    for(const r of batch){
      if(r.status==="rejected"){complete=false;continue;}
      successfulGroups++;
      if(!r.value.complete)complete=false;
      // 공고명상 보조업무만 후보. 이 단계에서는 절대로 자격증 미소지로 판정하지 않는다.
      for(const item of r.value.items) if(assist.test(item.title) && dateKey(item.closesAt)>=today() && roadKey(item.workAddress)) candidates.set(item.id,item);
    }
  }
  if(!successfulGroups)throw new Error("고용24 미소지 후보 수집 실패");
  const sorted=[...candidates.values()].sort((a,b)=>dateKey(b.registeredAt).localeCompare(dateKey(a.registeredAt)));
  if(sorted.length>MAX_CANDIDATES)complete=false;
  const lookupCache=new Map<string,Promise<any[]>>();
  function facilities(name:string){
    const key=normalizeName(name);
    const existing=lookupCache.get(key);
    if(existing)return existing;
    const task=request(
      "https://apis.data.go.kr/B554287/sclWlfrFcltInfoInqirService2/getFcltByBassInfoInqire",
      {pageNo:"1",numOfRows:"30",fcltNm:name},"xml"
    ).then(body=>arr(body?.items?.item));
    lookupCache.set(key,task);
    return task;
  }
  const jobs:UnifiedJob[]=[];
  for(let i=0;i<Math.min(sorted.length,MAX_CANDIDATES);i+=4){
    const results=await Promise.allSettled(sorted.slice(i,Math.min(i+4,MAX_CANDIDATES)).map(async candidate=>{
      if(!verifiedFacility(candidate,await facilities(candidate.company)))return null;
      return normalizeWork24Preparing(candidate,await getWork24JobDetail(candidate.id));
    }));
    for(const result of results){
      if(result.status==="rejected"){complete=false;continue;}
      if(result.value)jobs.push(result.value);
    }
  }
  return {jobs,complete,fetchedAt:Date.now()};
}

async function fetchSource(source: CollectionSource): Promise<Collection> {
  const old = cache.get(source);
  const ttl = source === "nara" || source === "work24Preparing" ? 60 * 60_000 : TTL;
  if (old && Date.now() - old.fetchedAt < ttl) return old;
  const background =
  source === "work24Preparing" ||
  source === "nara";
  const partial = () => old && Date.now() - old.fetchedAt < ttl * 2
    ? {...old,complete:false}
    : {jobs:[] as UnifiedJob[],complete:false,fetchedAt:Date.now()};
  const active = pending.get(source);
  if (active) return background ? partial() : active;
  if (Date.now() - (failedAt.get(source) || 0) < 60_000) throw new Error("출처 일시적 조회 실패");
  const task = (async () => {
    if (source === "work24") {
      const data = await getWork24AllJobs();
      return {...data,jobs:data.jobs.map((job):UnifiedJob=>({...job,source:"work24",institution:"unknown",qualification:"certified",mapEligible:true}))};
    }
    if (source === "nara") return collectNara();
    if (source === "work24Preparing") return collectWork24Preparing();
    return collect(source);
  })();
  const managed=task.then(result=>{
    cache.set(source,result);
    failedAt.delete(source);
    return result;
  }).catch(()=>{
    failedAt.set(source,Date.now());
    console.warn("[employment] source temporarily unavailable:",source);
    throw new Error("채용정보 출처 조회 실패");
  }).finally(()=>pending.delete(source));
  pending.set(source,managed);
  if (background) {
    void managed.catch(()=>{});
    return partial();
  }
  return managed;
}
export function matches(job: UnifiedJob, f: JobFilters): boolean {
  if (f.institution && f.institution !== "all" && job.institution !== f.institution) return false;
  if (f.qualification === "preparing") return job.institution === "welfare" && job.qualification === "preparing";
  if (f.qualification === "certified") return job.qualification === "certified";
  return true;
}
export async function getUnifiedSnapshot(filters: JobFilters = {}) {
  const enabled = process.env.PUBLIC_RECRUITMENT_ENABLED === "true";
  const sources: CollectionSource[] = enabled
  ? ["work24", "alio", "welfare", "nara", "work24Preparing"]
  : ["work24"];
  const results = await Promise.allSettled(sources.map(fetchSource));
  const failures: CollectionSource[] = [], incomplete: CollectionSource[] = [];
  let fetchedAt = Date.now();
  const byId = new Map<string,UnifiedJob>();
  results.forEach((result,index) => {
    if (result.status === "rejected") { failures.push(sources[index]); return; }
    if (!result.value.complete) incomplete.push(sources[index]);
    fetchedAt = Math.min(fetchedAt,result.value.fetchedAt);
    for (const job of result.value.jobs) if ((!dateKey(job.closesAt) || dateKey(job.closesAt) >= today()) && matches(job,filters)) byId.set(job.id,job);
  });
  if (failures.length === sources.length) throw new Error("채용정보를 불러오지 못했습니다.");
  // Conservative cross-source dedup: identical institution, title, full address and deadline.
  const keys = new Set<string>();
  const norm = (s: string) => s.normalize("NFKC").replace(/\s+/g,"").toLowerCase();
  const jobs = [...byId.values()].sort((a,b) => dateKey(b.registeredAt).localeCompare(dateKey(a.registeredAt))).filter(j => {
    if (!j.company || !j.title || !j.address || !dateKey(j.closesAt)) return true;
    const key = [j.company,j.title,j.address,dateKey(j.closesAt)].map(norm).join("|");
    if (keys.has(key)) return false;
    keys.add(key); return true;
  });
  return { jobs, total:jobs.length, complete:!failures.length && !incomplete.length, fetchedAt, failures,incomplete, refreshing:
  pending.has("work24Preparing") ||
  pending.has("nara") };
}
export async function getUnifiedJobs(input: JobFilters & { page:number; size:number }) {
  if (process.env.PUBLIC_RECRUITMENT_ENABLED !== "true") {
    const allowed = (!input.institution || input.institution==="all") && input.qualification!=="preparing";
    const legacy = allowed ? await getWork24Jobs(input) : {jobs:[],total:0};
    return { ...legacy, complete:true, fetchedAt:Date.now(), failures:[], incomplete:[], enabled:false, refreshing:false,
      jobs:legacy.jobs.map((j):UnifiedJob=>({...j,source:"work24",qualification:"certified",institution:"unknown",mapEligible:true})),
      page:input.page,size:input.size };
  }
  const snapshot = await getUnifiedSnapshot(input);
  // Keep detailed qualification and duties in authenticated search.
  const jobs = snapshot.jobs.slice((input.page-1)*input.size,input.page*input.size).map(({qualificationText,dutyText,...job})=>job);
  return { ...snapshot, jobs,page:input.page,size:input.size,enabled:true };
}
export async function getUnifiedNearbyJobs(input: JobFilters & { lat:number; lng:number }) {
  const snapshot = await getUnifiedSnapshot(input);
  const result = await getWork24NearbyJobs<UnifiedJob>(input, { ...snapshot, jobs:snapshot.jobs.filter(j=>j.mapEligible) });
  // New sources publish broad regions or facility addresses, not verified worksite coordinates.
  return { ...result, total:snapshot.total, failures:snapshot.failures,incomplete:snapshot.incomplete,
    enabled:process.env.PUBLIC_RECRUITMENT_ENABLED==="true", refreshing:snapshot.refreshing,
    unlocatedJobs:snapshot.jobs.filter(j=>!j.mapEligible).slice(0,30) };
}
