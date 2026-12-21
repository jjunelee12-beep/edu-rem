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
  regionCode?: string;
  publicRegionCodes?: string[];
  publicRegions?: string[];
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
type PublicRegionLocation = { region:string; latitude:number; longitude:number };
const REGION_ALIASES:Record<string,string> = {
  서울:"서울특별시",서울특별시:"서울특별시",부산:"부산광역시",부산광역시:"부산광역시",
  대구:"대구광역시",대구광역시:"대구광역시",인천:"인천광역시",인천광역시:"인천광역시",
  광주:"광주광역시",광주광역시:"광주광역시",대전:"대전광역시",대전광역시:"대전광역시",
  울산:"울산광역시",울산광역시:"울산광역시",세종:"세종특별자치시",세종특별자치시:"세종특별자치시",
  경기:"경기도",경기도:"경기도",강원:"강원특별자치도",강원도:"강원특별자치도",강원특별자치도:"강원특별자치도",
  충북:"충청북도",충청북도:"충청북도",충남:"충청남도",충청남도:"충청남도",
  전북:"전북특별자치도",전라북도:"전북특별자치도",전북특별자치도:"전북특별자치도",
  전남:"전라남도",전라남도:"전라남도",경북:"경상북도",경상북도:"경상북도",
  경남:"경상남도",경상남도:"경상남도",제주:"제주특별자치도",제주도:"제주특별자치도",제주특별자치도:"제주특별자치도",
};
function publicRegionName(raw:string):string {
  const parts=raw.normalize("NFKC").trim().split(/\s+/).filter(Boolean);
  const province=Object.prototype.hasOwnProperty.call(REGION_ALIASES,parts[0])?REGION_ALIASES[parts[0]]:"";
  if(!province)return "";
  const rest=parts.slice(1);
  // 행정구역만 허용. 전국, 미정, 여러 도가 섞인 주소, 도로명은 지도에 올리지 않는다.
  if(rest.length>2||rest.some(p=>! /^[가-힣]+(?:시|군|구)$/.test(p)||REGION_ALIASES[p]))return "";
  return [province,...rest].join(" ");
}
function publicRegionNames(raw:string):string[]{
  const regions=raw.split(/[,，;；|/·\n]+/).flatMap(part=>{
    const single=publicRegionName(part);
    if(single)return [single];
    const tokens=part.trim().split(/\s+/).filter(Boolean);
    return tokens.length>1&&tokens.every(t=>Object.prototype.hasOwnProperty.call(REGION_ALIASES,t))?tokens.map(t=>REGION_ALIASES[t]):[];
  });
  return [...new Set(regions)];
}
const publicRegionCache = new Map<string,{value:PublicRegionLocation|null;expiresAt:number}>();
const publicRegionPending = new Set<string>();
async function fetchPublicRegionLocation(region:string):Promise<PublicRegionLocation|null>{
  const key=process.env.KAKAO_REST_API_KEY?.trim();
  if(!key)return null;
  const u=new URL("https://dapi.kakao.com/v2/local/search/address.json");
  u.searchParams.set("query",region);
  u.searchParams.set("size","30");
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  try{
    const r=await fetch(u,{signal:controller.signal,headers:{Authorization:"KakaoAK "+key}});
    if(!r.ok)throw new Error("지역 좌표 조회 실패");
    const body=await r.json();
    // 지명(REGION)이며 행정구역명이 같은 결과만 사용. 임의 건물 좌표는 금지.
    const doc=arr(body?.documents).find(d=>d?.address_type==="REGION"&&
      publicRegionName(val(d.address_name))===region);
    if(!doc||!val(doc.x)||!val(doc.y))return null;
    const latitude=Number(doc.y),longitude=Number(doc.x);
    if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||
      latitude<33||latitude>39||longitude<124||longitude>132)return null;
    return {region,latitude,longitude};
  }finally{clearTimeout(timer);}
}
function preparePublicRegions(regions:string[]){
  const missing=[...new Set(regions)].filter(region=>{
    const cached=publicRegionCache.get(region);
    return !cached||cached.expiresAt<=Date.now();
  });
  const free=Math.max(0,4-publicRegionPending.size);
  for(const region of missing.filter(r=>!publicRegionPending.has(r)).slice(0,free)){
    publicRegionPending.add(region);
    void (async()=>{
      let value:PublicRegionLocation|null=null;
      try{value=await fetchPublicRegionLocation(region);}catch{}
      publicRegionCache.set(region,{value,expiresAt:Date.now()+(value?24*60*60_000:5*60_000)});
      publicRegionPending.delete(region);
      console.info("[employment-region-map]",{region,located:!!value});
    })();
  }
  return missing.length>0;
}
function getPublicRegionLocation(region:string){
  const entry=publicRegionCache.get(region);
  return entry&&entry.expiresAt>Date.now()?entry.value:null;
}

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
  const endpoint = u.pathname;
  u.searchParams.set("serviceKey", /%[0-9A-F]{2}/i.test(key) ? decodeURIComponent(key) : key);
  for (const [k,v] of Object.entries(params)) u.searchParams.set(k,v);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(),12_000);
  // 인증키, 전체 요청 URL, 원본 공고 개인정보는 로그에 남기지 않는다.
  const report = (kind:string, status?:number, rawCode?:unknown) => {
    const code = val(rawCode);
    console.warn("[employment-api]", {
      endpoint, kind, status,
      code: /^[A-Z0-9_]{1,40}$/.test(code) ? code : undefined,
    });
  };
  try {
    const res = await fetch(u, { signal:controller.signal, headers:{Accept: format==="json"?"application/json":"application/xml"} });
    const body = await res.text();
    if (!res.ok) {
      let code:unknown;
      if (body.trim().startsWith("<")) {
        const xml=parser.parse(body);
        code=xml?.OpenAPI_ServiceResponse?.cmmMsgHeader?.returnReasonCode
          ?? xml?.response?.header?.resultCode;
      } else {
        try { code=JSON.parse(body)?.resultCode; } catch {}
      }
      report("HTTP_ERROR",res.status,code);
      throw new Error("공공 API HTTP 오류");
    }
    if (body.trim().startsWith("<")) {
      const xml=parser.parse(body);
      const root=xml?.response;
      const code=val(root?.header?.resultCode ?? xml?.OpenAPI_ServiceResponse?.cmmMsgHeader?.returnReasonCode);
      if (format==="json") {
        report("UNEXPECTED_XML",res.status,code);
        throw new Error("공공 API JSON 대신 XML 응답");
      }
      if (code==="03") return {items:[],totalCount:0};
      if (!root || !["00","0","200"].includes(code) || !root.body) {
        report("XML_RESULT_ERROR",res.status,code);
        throw new Error("공공 API XML 결과코드 오류");
      }
      return root.body;
    }
    if (format!=="json") {
      report("UNEXPECTED_RESPONSE",res.status);
      throw new Error("공공 API XML 응답 형식 오류");
    }
    let data:any;
    try { data=JSON.parse(body); } catch {
      report("INVALID_JSON",res.status);
      throw new Error("공공 API JSON 형식 오류");
    }
    const code=val(data?.resultCode);
    if (!["200","00","0"].includes(code)) {
      report("JSON_RESULT_ERROR",res.status,code);
      throw new Error("공공 API 결과코드 오류");
    }
    return data;
  } catch (error) {
    if (controller.signal.aborted) report("TIMEOUT");
    else if (error instanceof TypeError) report("NETWORK_ERROR");
    throw error;
  } finally { clearTimeout(timer); }
}
export function normalizeAlio(item: any): UnifiedJob | null {
  const id = val(item.recrutPblntSn ?? item.sn),
  company = val(item.instNm),
  title = val(item.recrutPbancTtl);
  const closesAt = dateKey(item.pbancEndYmd), registeredAt = dateKey(item.pbancBgngYmd);
  if (!/^\d{1,30}$/.test(id) || !company || !title || !closesAt || closesAt < today()) return null;
  const qualificationText = val(item.aplyQlfcCn ?? item.aplyQlfc);
const preference = [val(item.prefCn), val(item.prefCondCn)]
  .filter(Boolean)
  .join(" ");
  // The NCS category also includes religion, so require welfare relevance in actual text.
  if (!/사회복지|복지사|복지시설|복지사업|돌봄|사례관리|복지관|복지서비스|생활복지|복지재단/.test([title,company,qualificationText,preference].join(" "))) return null;
    const detailUrl = officialUrl(item.srcUrl, ["job.alio.go.kr","www.alio.go.kr","alio.go.kr"]) ;
  return { id: "alio-" + id, company, title, address: val(item.workRgnNmLst), salary: "", employmentType: val(item.hireTypeNmLst),
    registeredAt, closesAt, detailUrl, occupationCode: "R600007", source:"alio", institution:"public",
    qualification: classifyQualification(qualificationText + " " + preference,title), qualificationText, mapEligible:false, publicRegionCodes:val(item.workRgnLst).split(",").map(s=>s.trim()).filter(Boolean), publicRegions:publicRegionNames(val(item.workRgnNmLst)) };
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
        // 시설 주소 기준 표시. 실제 근무지는 공고 원문에서 확인.
    mapEligible:!!recruitmentRoad(address) };
}

const NARA_RELEVANT = /사회복지|복지사|복지시설|복지사업|복지관|사회서비스원|사례관리|정신건강복지센터|돌봄/;
function isNaraResultNotice(title:string) {
  return /최종\s*합격자|추가\s*합격자|서류\s*(?:전형\s*)?합격자|면접\s*(?:시험\s*)?합격자|합격자\s*(?:발표|공고|안내)|(?:채용|모집)\s*(?:취소|결과)|심사\s*결과/.test(title);
}
/** 나라일터 목록 응답: 실제 미리보기 XML 필드명 기준. */
export function normalizeNara(item: any, regionNames: Map<string,string> = new Map(), now = today(), requireRelevant = true): UnifiedJob | null {
  const id = val(item.idx);
  const company = val(item.insttname);
  const title = val(item.title);
  const registeredAt = dateKey(item.regdate);
  const closesAt = dateKey(item.enddate);
  if (!/^\d{1,30}$/.test(id) || !company || !title || !registeredAt ||
      !closesAt || closesAt < now || !/^g0[1-4]$/.test(val(item.type02))) return null;
  // 키워드 결과 전체를 표시하지 않고 공고명/기관명의 사회복지 관련성을 추가 확인.
  if (requireRelevant && !NARA_RELEVANT.test(title + " " + company)) return null;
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
    regionCode:areaCode || undefined,
    publicRegions:address ? publicRegionNames(address) : [],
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
    for (const parent of await getWork24Regions()) {
      regionNames.set(parent.code,publicRegionName(parent.name)||parent.name);
      for(const child of parent.children){
        const full=publicRegionName(parent.name+" "+child.name);
        const qualified=child.name.includes(" ")?publicRegionName(child.name):"";
        regionNames.set(child.code,full||qualified||"");
      }
    }
  } catch {
    // 지역 정보가 없으면 추측하지 않는다.
  }
  const NARA_PAGE_SIZE = 100;
  const NARA_MAX_PAGES = 150;
  const DETAIL_LIMIT = 1000;
  const CONCURRENCY = 4;
  const candidates = new Map<string,UnifiedJob>();
  const ids = new Set<string>();
  let expected=0,received=0,malformed=0,duplicate=0,successfulPages=0;
  let detailChecked=0,detailFailed=0,complete=true;
  async function fetchPage(page:number) {
    const body=await request(
      "https://apis.data.go.kr/1760000/PblJobService/getList",
      {pageNo:String(page),numOfRows:String(NARA_PAGE_SIZE),
       Pblanc_ty:"",Instt_se:"",Instt_nm:"",
       Begin_de:begin,End_de:end,Kwrd:"",Sort_order:"1"},
      "xml"
    );
    const total=Number(body?.totalCount);
    const items=arr(body?.items?.item);
    if(body?.totalCount==null||!Number.isSafeInteger(total)||total<0||
       (total>0&&Number(body?.pageNo)!==page)) {
      throw new Error("나라일터 목록 응답 구조 오류");
    }
    return {total,items};
  }
  function consume(result:Awaited<ReturnType<typeof fetchPage>>,page:number) {
    const count=Math.min(NARA_PAGE_SIZE,Math.max(0,expected-(page-1)*NARA_PAGE_SIZE));
    if(result.total!==expected||result.items.length!==count) {
      throw new Error("나라일터 페이지 건수 변경 또는 누락");
    }
    successfulPages++;
    received+=result.items.length;
    for(const item of result.items) {
      const id=val(item?.idx);
      if(!/^\d{1,30}$/.test(id)||!val(item?.title)||!val(item?.insttname)){
        malformed++;continue;
      }
      if(ids.has(id)){duplicate++;continue;}
      ids.add(id);
      const title=val(item.title);
      // 합격자·심사결과·취소 등 실제 신규 모집이 아닌 게시물 제외.
      if(isNaraResultNotice(title))continue;
      // 관련성은 상세조회 후 판단. 먼저 모집 마감 여부, 기관 구분 등 확인.
      const job=normalizeNara(item,regionNames,dateEnd,false);
      if(job)candidates.set(job.id,job);
    }
  }
  try {
    const first=await fetchPage(1);
    expected=first.total;
    console.info("[employment-collection-start]",{source:"nara",expected});
    consume(first,1);
    const pages=Math.ceil(expected/NARA_PAGE_SIZE);
    const limit=Math.min(pages,NARA_MAX_PAGES);
    if(pages>NARA_MAX_PAGES)complete=false;
    for(let page=2;page<=limit;page+=CONCURRENCY){
      const numbers=Array.from({length:Math.min(CONCURRENCY,limit-page+1)},(_,i)=>page+i);
      const results=await Promise.allSettled(numbers.map(fetchPage));
      let batchFailed=false;
      for(let i=0;i<results.length;i++){
        const result=results[i];
        if(result.status==="rejected"){batchFailed=true;continue;}
        try{consume(result.value,numbers[i]);}catch{batchFailed=true;}
      }
      if(batchFailed){complete=false;break;}
    }
  } catch {
    complete=false;
  }
  if(!successfulPages){
    console.warn("[employment-collection]",{source:"nara",expected,received,retained:0,malformed,duplicate,complete:false});
    throw new Error("나라일터 채용정보 조회 실패");
  }
  if(received!==expected||malformed||duplicate)complete=false;
  const relevant=(job:UnifiedJob)=>NARA_RELEVANT.test(job.title+" "+job.company);
  // 명시적으로 관련된 제목을 우선하고, 일반 제목도 상세조회로 2급 필수/우대 여부 확인.
  const sorted=[...candidates.values()].sort((a,b)=>
    Number(relevant(b))-Number(relevant(a))||
    b.registeredAt.localeCompare(a.registeredAt));
  const jobs=new Map<string,UnifiedJob>();
  for(const job of sorted)if(relevant(job))jobs.set(job.id,job);
  const targets=sorted.slice(0,DETAIL_LIMIT);
  if(sorted.length>DETAIL_LIMIT)complete=false;
  for(let i=0;i<targets.length;i+=CONCURRENCY){
    const results=await Promise.allSettled(targets.slice(i,i+CONCURRENCY).map(enrichNaraJob));
    for(const result of results){
      if(result.status==="rejected"){detailFailed++;complete=false;continue;}
      detailChecked++;
      const job=result.value;
      if(relevant(job)||job.qualification==="certified")jobs.set(job.id,job);
    }
  }
  console.info("[employment-collection]",{
    source:"nara",expected,received,retained:jobs.size,malformed,duplicate,
    activeCandidates:candidates.size,detailChecked,detailFailed,complete
  });
  return {jobs:[...jobs.values()],complete,fetchedAt:Date.now()};
}


async function collect(source: "alio" | "welfare"): Promise<Collection> {
  const jobs: UnifiedJob[] = [];
  let received=0, expected=0, complete=false, malformed=0;
  let successfulPages=0;
  for (let page=1;page<=MAX_PAGES;page++) {
    try {
      const params={pageNo:String(page),numOfRows:String(PAGE_SIZE)};
      const data=source==="alio"
        ? await request("https://apis.data.go.kr/1051000/recruitment/list",
            {...params,ncsCdLst:"R600007",ongoingYn:"Y",resultType:"json"},"json")
        : await request("https://apis.data.go.kr/B554287/sclWlfrFcltInfoInqirService2/getFcltByJoInfo2",params,"xml");
      const raw=source==="alio"?data?.result:data?.items?.item ?? data?.items;
      expected=Number(data?.totalCount);
      const items = expected === 0
  ? []
  : arr(raw).map(row =>
      source === "alio" ? (row?.item ?? row) : row
    );
      if (!Number.isFinite(expected)||expected<0||(expected>received&&!items.length)) {
        console.warn("[employment-page]",{source,page,kind:"INVALID_PAGE",total:Number.isFinite(expected)?expected:null});
        throw new Error("비정상 페이지 응답");
      }
      successfulPages++;
      received+=items.length;
      for (const item of items) {
        if (!item || (source==="alio" ? (item.recrutPblntSn ?? item.sn)==null || item.recrutPbancTtl==null : item.seq==null || item.fcltNm==null)) {
          malformed++;
          continue;
        }
        const job=source==="alio"?normalizeAlio(item):normalizeFacility(item);
        if (!job) continue;
        if (source==="welfare" && job.qualification==="unknown" &&
          !/사회복지|복지사|돌봄|프로그램|사례관리|행정보조|사무보조|지원인력|생활재활교사|생활복지사|생활지도원/.test(
            [job.title,job.dutyText,val(item.relateJssfc),val(item.rcrtFld)].join(" ")
          )) continue;
        jobs.push(job);
      }
      if (received>=expected) {complete=malformed===0;break;}
    } catch (error) {
      console.warn("[employment-page]",{source,page,kind:"PAGE_FAILED",received,retained:jobs.length});
      if (!successfulPages) throw error;
      break; // 이후 페이지 오류에도 먼저 수집된 공고는 보존
    }
  }
  console.info("[employment-collection]",{source,expected,received,retained:jobs.length,malformed,complete});
  return {jobs,complete,fetchedAt:Date.now()};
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
    return !!(val(f.fcltCd)||val(f.srvInstId)) && !!val(f.fcltKindCd) &&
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
      "https://apis.data.go.kr/B554287/sclWlfrFcltInfoInqirService2/getFcltByBassInfoInqire2",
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
  const ttl = source === "nara" ? 6 * 60 * 60_000 : source === "work24Preparing" ? 60 * 60_000 : TTL;
  if (old && Date.now() - old.fetchedAt < ttl) return old;
    const background = source !== "work24";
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
/** 기관명·도로명과 건물번호를 맞추되, 다른 지역/지점은 합치지 않는다. */
function recruitmentRoad(address:string):string {
  if (!address) return "";
  const aliases:Record<string,string>={
    서울:"서울특별시",부산:"부산광역시",대구:"대구광역시",인천:"인천광역시",
    광주:"광주광역시",대전:"대전광역시",울산:"울산광역시",세종:"세종특별자치시",
    경기:"경기도",강원:"강원특별자치도",강원도:"강원특별자치도",
    충북:"충청북도",충남:"충청남도",전북:"전북특별자치도",전라북도:"전북특별자치도",
    전남:"전라남도",경북:"경상북도",경남:"경상남도",제주:"제주특별자치도",제주도:"제주특별자치도",
  };
  const normalized=address.normalize("NFKC").trim()
    .replace(/^(\S+)(?=\s)/,first=>aliases[first]||first);
  // 전국 어디에나 존재할 수 있는 도로명만으로는 동일 시설을 판단하지 않는다.
  if (!/^(?:서울특별시|부산광역시|대구광역시|인천광역시|광주광역시|대전광역시|울산광역시|세종특별자치시|경기도|강원특별자치도|충청북도|충청남도|전북특별자치도|전라남도|경상북도|경상남도|제주특별자치도)\s/.test(normalized)) return "";
  return roadKey(normalized);
}

function institutionKey(job:UnifiedJob):string {
  const road=recruitmentRoad(job.address);
  return job.company && road ? normalizeName(job.company)+"|"+road : "";
}

function recruitmentDuplicateKey(job:UnifiedJob):string {
  const institution=institutionKey(job);
  const end=dateKey(job.closesAt);
  // 접수마감일 또는 상세 주소가 없다면 다른 공고와 함부로 합치지 않는다.
  if (!institution || !job.title || !end) return "";
  return [institution,normalizeName(job.title),end].join("|");
}

function mergeRecruitment(a:UnifiedJob,b:UnifiedJob):UnifiedJob {
  // 근무지 좌표 사용이 가능한 공고, 특히 고용24를 우선 표시한다.
  const rank=(job:UnifiedJob)=>job.mapEligible ? (job.source==="work24"?3:2):1;
  const [main,other]=rank(b)>rank(a)?[b,a]:[a,b];
  const institution=main.institution==="unknown"?other.institution:main.institution;
  const qualification=main.qualification==="unknown"?other.qualification:
    other.qualification==="unknown"||main.qualification===other.qualification?main.qualification:"unknown";
  return {
    ...main,
    institution,
    qualification,
    salary:main.salary||other.salary,
    employmentType:main.employmentType||other.employmentType,
    // 원문 출처와 ID는 반드시 동일하게 유지
    detailUrl:main.detailUrl,
    qualificationText:main.qualificationText||other.qualificationText,
    dutyText:main.dutyText||other.dutyText,
  };
}

export function consolidateRecruitment(input:UnifiedJob[]):UnifiedJob[] {
  // 동일 기관의 공식 시설 구인공고가 있다면 고용24의 동일 기관·주소 공고에도 시설 분류를 적용한다.
  // 시설 기본정보 조회를 추가로 호출하지 않는다.
  const types=new Map<string,Set<UnifiedJob["institution"]>>();
  for (const job of input) {
    const key=institutionKey(job);
    if (!key || job.institution==="unknown") continue;
    const known=types.get(key)||new Set<UnifiedJob["institution"]>();
    known.add(job.institution);
    types.set(key,known);
  }

  const byId=new Map<string,UnifiedJob>();
  for (const raw of input) {
    const known=types.get(institutionKey(raw));
    const inferred=raw.institution==="unknown"&&known?.size===1?[...known][0]:raw.institution;
    const job={...raw,institution:inferred};
    const existing=byId.get(job.id);
    byId.set(job.id,existing?mergeRecruitment(existing,job):job);
  }

  const result:UnifiedJob[]=[];
  const buckets=new Map<string,UnifiedJob[]>();
  for (const job of byId.values()) {
    const key=recruitmentDuplicateKey(job);
    if (!key) {result.push(job);continue;}
    const bucket=buckets.get(key)||[];
    bucket.push(job);
    buckets.set(key,bucket);
  }
  for (const group of buckets.values()) {
    // 같은 출처에 별도 ID가 여러 개 있으면 다른 모집일 가능성이 있어 유지한다.
    if (new Set(group.map(job=>job.source)).size!==group.length) {
      result.push(...group);
      continue;
    }
    result.push(group.reduce(mergeRecruitment));
  }
  return result;
}

export async function getUnifiedSnapshot(filters:JobFilters={}) {
  const enabled=process.env.PUBLIC_RECRUITMENT_ENABLED==="true";
  const sources:CollectionSource[]=enabled
    ? ["work24","alio","welfare","nara","work24Preparing"]
    : ["work24"];
  const results=await Promise.allSettled(sources.map(fetchSource));
  const failures:CollectionSource[]=[],incomplete:CollectionSource[]=[];
  let fetchedAt=Date.now();
  const collected:UnifiedJob[]=[];
  results.forEach((result,index)=>{
    const source=sources[index];
    if (result.status==="rejected") {failures.push(source);return;}
    // 다른 출처가 기다리는 동안 백그라운드 수집이 끝난 경우 최신 캐시를 사용한다.
    const latest=cache.get(source);
    const value=!pending.has(source)&&latest&&latest.fetchedAt>=result.value.fetchedAt
      ? latest : result.value;
    if (!pending.has(source)&&Date.now()-(failedAt.get(source)||0)<60_000) failures.push(source);
    if (!value.complete) incomplete.push(source);
    fetchedAt=Math.min(fetchedAt,value.fetchedAt);
    for (const job of value.jobs) {
      const end=dateKey(job.closesAt);
      if (!end || end>=today()) collected.push(job);
    }
  });
  if (failures.length===sources.length) throw new Error("채용정보를 불러오지 못했습니다.");
  // 출처 통합, 기관 유형 보강, 중복 제거를 끝낸 뒤 최종 필터 적용
  const jobs=consolidateRecruitment(collected)
    .filter(job=>matches(job,filters))
    .sort((a,b)=>dateKey(b.registeredAt).localeCompare(dateKey(a.registeredAt)));
  return {
    jobs,total:jobs.length,complete:!failures.length&&!incomplete.length,
    fetchedAt,failures,incomplete,
    refreshing:sources.some(source=>pending.has(source)),
  };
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
  const snapshot=await getUnifiedSnapshot(input);
  const regionCandidates=snapshot.jobs.filter(j=>!j.mapEligible&&j.institution==="public"&&
    (j.source==="alio"||j.source==="nara")&&j.publicRegions?.length);
  const regionPreparing=preparePublicRegions(regionCandidates.flatMap(j=>j.publicRegions??[]));
  const regionalJobs=regionCandidates.map(job=>({
    ...job,
    locationPrecision:"region" as const,
    regionLocations:(job.publicRegions??[]).map(getPublicRegionLocation)
      .filter((location):location is PublicRegionLocation=>location!==null),
  })).filter(j=>j.regionLocations.length>0);
  const regionalIds=new Set(regionalJobs.map(j=>j.id));
  // 기존 실제 주소 위치 계산과 가까운 30건은 그대로 유지.
  const result=await getWork24NearbyJobs<UnifiedJob>(input,{
    ...snapshot,jobs:snapshot.jobs.filter(j=>j.mapEligible),
  });
  return {...result,total:snapshot.total,failures:snapshot.failures,incomplete:snapshot.incomplete,
    enabled:process.env.PUBLIC_RECRUITMENT_ENABLED==="true",refreshing:snapshot.refreshing,
    preparing:result.preparing||regionPreparing,
    complete:result.complete&&!regionPreparing,
    regionalJobs,
    unlocatedJobs:[...snapshot.jobs.filter(j=>!j.mapEligible&&!regionalIds.has(j.id)),
      ...result.unlocatedJobs].slice(0,30),
  };
}
