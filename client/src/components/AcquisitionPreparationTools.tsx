import { useState } from "react";
import {
  ChevronRight, ExternalLink, FileText, GraduationCap, Search, ShieldCheck,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

const INSTITUTION_URL =
  "https://www.cb.or.kr/creditbank/eduOrg/nEduOrg1_1_List.do";
const COURSE_SOURCE =
  "https://www.semyung.ac.kr/cop/bbs/BBSMSTR_000000001802/selectBoardArticle.do?mno=sitemap_12&nttId=477188&pageIndex=1&searchCnd=&searchWrd=";
const OLDER_SOURCE = "https://www.iasw.or.kr/m/apply/info03.php";
const LICENSE_CENTER = "https://www.welfare.net/lic";
const CERTIFICATE_PAGE = "/employment-center?section=certificate";
const ISSUERS = [
  { name: "써트피아", description: "대학교 증명서 온라인 발급", url: "https://www.certpia.com/" },
  { name: "대학증명발급 웹민원센터", description: "대학교별 인터넷 증명발급", url: "https://www.webminwon.com/" },
  { name: "정부24", description: "대학교 성적증명 민원 신청", url: "https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=13404000008" },
] as const;

type CourseGroup = {
  category: "필수과목" | "선택과목";
  names: string[];
  aliases: string[];
};

// 비교 자료: 인천광역시사회복지사협회 이수과목/동일과목 공개표.
// 우선 표에 없는 명칭은 참고 자료로만 표시한다.
// 별도 기관별 심의 결과나 비슷한 과목명은 자동 인정하지 않는다.
const required = (names: string, aliases = ""): CourseGroup => ({
  category: "필수과목", names: names.split("|"), aliases: aliases ? aliases.split("|") : [],
});
const elective = (names: string, aliases = ""): CourseGroup => ({
  category: "선택과목", names: names.split("|"), aliases: aliases ? aliases.split("|") : [],
});
const REFERENCE_COURSES: CourseGroup[] = [
  required("사회복지학개론|사회복지개론", "사회사업개론|사회사업론|사회복지론|사회복지학|사회복지총론|사회복지학총론|사회복지(학)총론"),
  required("인간행동과사회환경", "인간행동과사회환경연구|인간행동과사회환경론|인간행동과사회환경이론"),
  required("사회복지정책론", "고급사회복지정책연구|사회사업정책|사회복지정책이론|사회복지정책"),
  required("사회복지법제와 실천|사회복지법제", "사회복지법제론|사회복지법제연구|사회복지법규|사회복지법제이론"),
  required("사회복지실천론", "사회복지실천연구|사회복지실천|사회사업실천|사회사업실천론|사회사업실천(론)|사회복지실천이론"),
  required("사회복지실천기술론", "사회복지실천기술연구|사회복지실천기술"),
  required("사회복지조사론", "사회복지조사연구|사회복지조사|사회사업조사|사회복지조사개론|사회복지조사방법|사회복지조사및연구방법|사회복지조사이론|사회복지조사통계"),
  required("사회복지행정론", "사회복지행정연구|사회복지행정|사회사업행정|사회복지행정이론"),
  required("지역사회복지론", "지역사회복지연구|지역사회복지|지역사회사업|지역사회사업론|지역사회사업(론)"),
  required("사회복지현장실습", "사회복지현장실습및세미나|사회복지실습"),
  elective("아동복지론", "아동복지연구|아동복지|아동복지개론"),
  elective("청소년복지론", "청소년복지연구|청소년복지|청소년복지개론"),
  elective("노인복지론", "노인복지연구|노인복지|노인복지개론"),
  elective("장애인복지론", "장애인복지연구|장애인복지|장애인복지개론"),
  elective("여성복지론", "여성복지연구|여성복지|여성복지개론"),
  elective("가족복지론", "가족복지연구|가족복지|가족복지개론"),
  elective("산업복지론", "산업복지연구|산업복지|산업복지개론"),
  elective("의료사회복지론|의료사회사업론", "의료사회사업연구|의료사회사업|의료사회복지|의료사회사업개론"),
  elective("학교사회복지론|학교사회사업론", "학교사회사업연구|학교사회사업|학교사회복지|학교사회사업개론"),
  elective("정신건강론", "정신건강연구|정신건강|정신건강개론"),
  elective("교정복지론", "교정복지연구|교정복지|교정복지개론"),
  elective("사회보장론", "사회보장연구|사회보장|사회보장개론|사회보장분석"),
  elective("사회문제론", "사회문제연구|사회문제|사회문제개론"),
  elective("자원봉사론", "자원봉사연구|자원봉사|자원봉사개론|자원봉사자론"),
  elective("정신건강사회복지론|정신보건사회복지론", "정신보건사회복지연구|정신보건사회복지|정신보건사회복지개론"),
  elective("사회복지지도감독론", "사회복지지도감독연구|사회복지지도감독"),
  elective("사회복지자료분석론", "사회복지자료분석세미나|사회복지자료분석특강|사회복지자료분석특론|사회복지자료분석연구|사회복지자료분석|사회복지자료분석개론|사회복지자료분석이론"),
  elective("프로그램개발과 평가", "프로그램개발과평가세미나|프로그램개발과평가특강|프로그램개발과평가특론|프로그램개발과평가연구|프로그램개발과평가개론|사회복지프로그램개발과평가|프로그램개발및평가"),
  elective("사회복지역사|사회복지발달사", "사회복지발달세미나|사회복지발달사특강|사회복지발달사특론|사회복지발달사연구|사회복지역사와사상|사회복지발달역사"),
  elective("사회복지윤리와철학", "사회복지윤리와철학세미나|사회복지윤리와철학특강|사회복지윤리와철학특론|사회복지윤리와철학연구|사회복지윤리와철학이론"),
  // 법정 과목명만 일치하는 경우에도 이수시기별 인정 기준은 별도 확인.
  elective("가족상담 및 치료"),
  elective("가족상담 및 가족치료"),
  elective("국제사회복지론"),
  elective("복지국가론"),
  elective("빈곤론"),
  elective("사례관리론"),
  elective("사회복지와 문화다양성"),
  elective("사회복지와 인권"),
];

// 2026-07-01 세명대학교 사회복지학과 게시 공통인정교과목 이미지 기준.
const COURSES: CourseGroup[] = [
  required("사회복지학개론", "사회복지개론|사회사업개론|사회사업론|사회복지론|사회복지학|사회복지(학)총론|사회복지총론|사회복지학총론"),
  required("사회복지법제와 실천", "사회복지법제|사회복지법규|사회복지법|사회복지법과 실천"),
  required("사회복지실천기술론", "사회사업실천기술|집단사회사업"),
  required("사회복지실천론", "사회사업실천|개별사회사업"),
  required("사회복지정책론", "사회사업정책"),
  required("사회복지조사론", "사회사업조사|사회복지조사개론|사회복지조사방법|사회복지조사및연구방법|사회복지조사통계"),
  required("사회복지행정론", "사회사업행정"),
  required("사회복지현장실습", "사회복지현장실습및 세미나|사회복지실습|사회사업실습|사회사업현장실습"),
  required("인간행동과 사회환경", "인간행동사회환경"),
  required("지역사회복지론", "지역사회사업"),
  elective("가족복지론"),
  elective("가족상담 및 가족치료", "가족상담 및 치료|상담 및 가족치료|가족상담과 가족치료"),
  elective("교정복지론"),
  elective("국제사회복지론"),
  elective("노인복지론"),
  elective("복지국가론"),
  elective("빈곤론"),
  elective("사례관리론"),
  elective("사회문제론"),
  elective("사회보장론"),
  elective("사회복지역사", "사회복지발달사|사회복지역사와사상|사회복지발달역사|사회복지와 역사"),
  elective("사회복지와 문화다양성", "다문화사회복지론|사회복지문화다양성"),
  elective("사회복지와 인권", "사회복지인권"),
  elective("사회복지윤리와철학", "사회복지윤리철학"),
  elective("사회복지자료분석론"),
  elective("사회복지지도감독론"),
  elective("산업복지론"),
  elective("아동복지론"),
  elective("여성복지론"),
  elective("의료사회복지론", "의료사회사업"),
  elective("자원봉사론", "자원봉사자론|자원봉사실천"),
  elective("장애인복지론", "장애자복지"),
  elective("정신건강론", "정신위생"),
  elective("정신건강사회복지론", "정신보건사회복지"),
  elective("청소년복지론"),
  elective("프로그램 개발과 평가", "사회복지프로그램 개발과 평가|프로그램개발 및 평가"),
  elective("학교사회복지론", "학교사회사업"),
];

const normalize = (value: string) => value.normalize("NFKC").replace(/\s+/g, "");
type MatchKind = "legal" | "listed" | "rule" | "reference" | "ambiguous";
type CourseMatch = { group: CourseGroup; kind: MatchKind };
const MODIFIER = "(?:개론|학|고급|연구|연습|세미나|이론|특론|특강|분석|실무|실습|심화|원론|총론)";
const modifierPattern = new RegExp("^(?:" + MODIFIER + "(?:(?:및|과|와)?" + MODIFIER + ")*)?$");

function equivalentConnectors(name: string) {
  // Only the recognized conjunction positions in listed subject phrases.
  return name.replace(/(법제|법|행동|개발|상담|역사|윤리|사회복지|조사|현장실습)(?:및|과|와)(?=실천|사회환경|평가|가족치료|치료|사상|철학|문화다양성|인권|연구방법|역사|세미나)/g, "$1·");
}
function equivalentTitle(name: string) {
  return equivalentConnectors(normalize(name).replace(/사회사업/g, "사회복지"));
}

function forms(group: CourseGroup): string[] {
  const keys = new Set<string>();
  for (const name of [...group.names, ...group.aliases]) keys.add(equivalentTitle(name));
  // The 2026 resource permits omission of final 론 in statutory names.
  for (const name of group.names) {
    const key = equivalentTitle(name);
    if (key.endsWith("론")) keys.add(key.slice(0, -1));
  }
  return [...keys];
}
const RULE_FORMS = COURSES.map(group => ({group, keys: forms(group)}));
function recognizedMarker(name: string): string {
  // Explicit examples in the 2026 source; unknown annotations are not removed.
  return name.replace(/^(?:\((?:AL|FL|PBL)\)|AL|FL|PBL)/i,"")
    .replace(/(?:\((?:캡스톤디자인|AL|FL|PBL)\)|AL|FL|PBL)$/i,"");
}
function matchesModifiers(key: string, base: string): boolean {
  for (let start = key.indexOf(base); start >= 0; start = key.indexOf(base, start + 1)) {
    if (modifierPattern.test(key.slice(0,start)) && modifierPattern.test(key.slice(start+base.length))) return true;
  }
  return false;
}
export function lookupCourse(name: string): CourseMatch | null {
  const key = normalize(name);
  if (!key) return null;
  // Exact primary legal/title matches take priority over generated variants.
  for (const group of COURSES) {
    if (group.names.some(value => normalize(value) === key)) return { group, kind: "legal" };
    if (group.aliases.some(value => normalize(value) === key)) return { group, kind: "listed" };
  }
  const withoutMarker = recognizedMarker(key);
  if (withoutMarker !== key) {
    // Internal educational markers apply only to otherwise exact statutory titles.
    const legal = COURSES.find(group => group.names.some(value => normalize(value) === withoutMarker));
    return legal ? {group:legal,kind:"rule"} : null;
  }
  const equivalent = equivalentTitle(key);
  const candidates = RULE_FORMS.filter(({keys}) => keys.some(base => matchesModifiers(equivalent,base)));
  if (candidates.length === 1) return { group: candidates[0].group, kind: "rule" };
  if (candidates.length > 1) return { group: candidates[0].group, kind: "ambiguous" };
  // Different secondary published list: do not promote to current-list result.
  const reference = REFERENCE_COURSES.find(group =>
    [...group.names,...group.aliases].some(value => normalize(value) === key)
  );
  if (reference) {
    const primary = COURSES.find(group => [...reference.names,...reference.aliases].some(value =>
      group.names.some(n => normalize(n) === normalize(value)) || group.aliases.some(n => normalize(n) === normalize(value))
    ));
    return {group: primary || reference,kind:"reference"};
  }
  return null;
}

const cardClass = "group flex min-h-[86px] w-full items-center gap-3 overflow-hidden rounded-[17px] border px-4 py-3 text-left shadow-[0_3px_12px_rgba(15,43,83,0.035)] transition-colors";
const linkClass = "flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 text-left hover:border-blue-300";

export default function AcquisitionPreparationTools() {
  const [open, setOpen] = useState<"courses" | "institution" | null>(null);
  const [input, setInput] = useState("");
  const [searched, setSearched] = useState<string[]>([]);
  const [institution, setInstitution] = useState("올티칭");
  const [copyMessage, setCopyMessage] = useState("");

  function searchCourses() {
    const unique = new Map<string, string>();
    for (const raw of input.split(/[\n,;]/)) {
      const name = raw.trim();
      if (name && !unique.has(normalize(name))) unique.set(normalize(name), name);
    }
    setSearched([...unique.values()].slice(0, 30));
  }

  return (
    <>
      <button type="button" onClick={() => setOpen("courses")}
        className={cardClass + " border-emerald-100 bg-gradient-to-r from-white via-white to-emerald-50"}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-emerald-100 text-emerald-700"><FileText size={23}/></span>
        <span className="min-w-0 flex-1">
          <b className="block break-keep text-[13px] font-extrabold text-slate-900">성적증명서 발급 및 이수과목 확인</b>
          <small className="mt-1 block text-[11px] leading-4 text-slate-500">대학 성적증명서 발급 · 동일교과목 조회</small>
        </span>
        <ChevronRight size={18} className="shrink-0 text-slate-600"/>
      </button>
      <button type="button" onClick={() => setOpen("institution")}
        className={cardClass + " border-violet-100 bg-gradient-to-r from-white via-white to-violet-50"}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-violet-100 text-violet-700"><ShieldCheck size={23}/></span>
        <span className="min-w-0 flex-1">
          <b className="block break-keep text-[13px] font-extrabold text-slate-900">평가인정 교육훈련기관 확인하기</b>
          <small className="mt-1 block text-[11px] leading-4 text-slate-500">국가평생교육진흥원 교육기관 조회</small>
        </span>
        <ChevronRight size={18} className="shrink-0 text-slate-600"/>
      </button>

      <Dialog open={open === "courses"} onOpenChange={value => { if (!value) setOpen(null); }}>
        <DialogContent className="max-h-[85dvh] w-[92vw] max-w-[500px] overflow-y-auto rounded-2xl p-5">
          <DialogHeader>
            <DialogTitle>성적증명서 발급 및 이수과목 확인</DialogTitle>
            <DialogDescription>기존에 이수한 과목을 확인하고 자격증 취득을 준비하세요.</DialogDescription>
          </DialogHeader>
          <section className="space-y-2">
            <h3 className="text-sm font-extrabold text-slate-900">성적증명서 발급</h3>
            {ISSUERS.map(issuer => (
              <a key={issuer.name} href={issuer.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                <span><b className="block text-sm text-slate-900">{issuer.name}</b><small className="text-xs text-slate-500">{issuer.description}</small></span>
                <ExternalLink size={16} className="shrink-0 text-slate-400"/>
              </a>
            ))}
            <p className="text-[11px] leading-relaxed text-slate-500">학교에 따라 발급처, 수수료, 수령 방식이 다릅니다. 발급은 각 사이트에서 직접 진행합니다.</p>
          </section>

          <form className="space-y-3 border-t border-slate-200 pt-4" onSubmit={e => { e.preventDefault(); searchCourses(); }}>
            <h3 className="text-sm font-extrabold text-slate-900">동일교과목 조회</h3>
            <label htmlFor="acquisition-course-input" className="block text-xs text-slate-600">성적증명서의 과목명만 입력하세요. 여러 과목은 한 줄에 하나씩 입력할 수 있습니다.</label>
            <textarea id="acquisition-course-input" maxLength={2000} rows={4} value={input}
              onChange={e => {setInput(e.target.value);setSearched([]);}}
              placeholder={"예: 사회사업론\n노인복지연구"}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-blue-500"/>
            <button type="submit" disabled={!input.trim()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
              <Search size={16}/> 과목 조회하기
            </button>
            {searched.length > 0 && (
              <div className="space-y-2" aria-live="polite">
                <p className="text-xs text-slate-500">조회 {searched.length}개 과목 · 최대 30개씩 검색</p>
                {searched.map(name => {
                  const result = lookupCourse(name);
                  return (
                    <div key={normalize(name)} className="rounded-xl border border-slate-200 p-3">
                      <p className="break-words text-sm font-bold text-slate-900">{name}</p>
                      {result ? (
                        <>
                          <span className={"mt-2 inline-block rounded-full px-2 py-1 text-[11px] font-bold " + (result.kind === "reference" || result.kind === "ambiguous" ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-700")}>{{ legal: "법정 과목명 일치", listed: "공통 인정 목록 수록", rule: "공개표 명칭 규칙 해당", reference: "다른 공개자료 수록 · 별도 확인", ambiguous: "복수 과목 후보 · 확인 필요" }[result.kind]}</span>
                          {result.kind !== "ambiguous" && <p className="mt-2 text-xs text-slate-600">{result.group.category} · 대응 법정 과목명</p>}
                          {result.kind !== "ambiguous" && <p className="mt-1 text-sm font-bold text-slate-900">{result.group.names.join(" / ")}</p>}
                          {(result.kind === "reference" || result.kind === "ambiguous") && <p className="mt-2 text-xs text-amber-700">자동 인정 대상으로 확정하지 않습니다. 자격관리센터에서 확인하세요.</p>}
                          {result.group.names.length > 1 && <p className="mt-1 text-[11px] text-slate-500">적용 시기별 명칭이 다를 수 있으며 중복 과목으로 별도 합산하지 않습니다.</p>}
                        </>
                      ) : (
                        <><span className="mt-2 inline-block rounded-full bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800">목록 미확인</span><p className="mt-2 text-xs text-slate-600">불인정 판정이 아닙니다. 협회 기준과 개별 심의 여부를 확인하세요.</p></>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </form>

          <div className="rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
            2026년 7월 1일 세명대학교 사회복지학과 게시 공통인정표 및 명칭 규칙을 우선 참고합니다. 협회 최종 판정이 아니며 이수시기·학과·학점·실습요건·개별 심의에 따라 달라집니다. 모호하거나 별도 자료에만 있는 과목은 추가 확인 대상으로 표시합니다. 입력 내용은 서버에 전송하거나 저장하지 않습니다.
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2">
              <a href={COURSE_SOURCE} target="_blank" rel="noopener noreferrer" className="font-bold text-blue-700 underline">2026.07.01 공통인정표 게시 자료</a>
              <a href={OLDER_SOURCE} target="_blank" rel="noopener noreferrer" className="font-bold text-blue-700 underline">인천사회복지사협회 참고 자료</a>
              <a href={LICENSE_CENTER} target="_blank" rel="noopener noreferrer" className="font-bold text-blue-700 underline">사회복지사 자격관리센터</a>
            </div>
          </div>
          <a href={CERTIFICATE_PAGE} onClick={() => setOpen(null)} className="flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700">
            <GraduationCap size={18}/> 자격증 신청 예상일 확인
          </a>
        </DialogContent>
      </Dialog>

      <Dialog open={open === "institution"} onOpenChange={value => { if (!value) setOpen(null); }}>
        <DialogContent className="max-h-[85dvh] w-[92vw] max-w-[450px] overflow-y-auto rounded-2xl p-5">
          <DialogHeader>
            <DialogTitle>평가인정 교육훈련기관 확인</DialogTitle>
            <DialogDescription>국가평생교육진흥원에서 교육훈련기관과 평가인정 과목을 확인할 수 있습니다.</DialogDescription>
          </DialogHeader>
          <label htmlFor="acquisition-institution-name" className="text-xs font-bold text-slate-700">검색할 교육훈련기관명</label>
          <div className="flex gap-2">
            <input id="acquisition-institution-name" value={institution} onChange={e => {setInstitution(e.target.value);setCopyMessage("");}} maxLength={100}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm"/>
            <button type="button" disabled={!institution.trim()} onClick={async () => {
              try {
                await navigator.clipboard.writeText(institution.trim());
                setCopyMessage("기관명을 복사했습니다.");
              } catch {
                setCopyMessage("기관명을 직접 복사해주세요.");
              }
            }} className="rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700 disabled:opacity-50">복사</button>
          </div>
          {copyMessage && <p role="status" className="text-xs text-slate-600">{copyMessage}</p>}
          <p className="text-xs leading-relaxed text-slate-600">아래 공식 조회 페이지에서 기관명을 입력하고, 수강하려는 과목의 평가인정 및 개설 여부를 직접 확인하세요.</p>
          <a href={INSTITUTION_URL} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white">공식 교육훈련기관 조회 <ExternalLink size={16}/></a>
        </DialogContent>
      </Dialog>
    </>
  );
}
