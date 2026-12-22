import { useEffect, useRef, useState } from "react";
import ConsultationForm, {
  type PreStudyConsultation,
} from "@/components/ConsultationForm";
import "@/styles/consultation.css";

import { trpc } from "@/lib/trpc";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";


const base = "/images/consultation/";
const checks = [["필수과목 설계","10 / 10"],["선택과목 설계","7 / 7"],["전체 설계과목","17 / 17"],["중복과목 검사","이상 없음"],["학점·학기 제한","충족"]];
const admin = [["학습자등록","학점은행제 학습자로 등록"],["학점인정신청","이수한 과목을 학점으로 인정"],["학위신청 (해당자)","학위 취득요건 및 신청기간 확인"],["자격증 신청","최종 요건 확인 후 협회 신청"]];
const supportImageRoot = "/images/employment-center/consultation/";
const cbInstitution = "https://www.cb.or.kr/creditbank/eduOrg/nEduOrg1_1.do?m_szOrgId=2022B026";
const supportPosters = {
  "01-main.png": { height: 1080, alt: "비용은 합리적으로, 관리는 세심하게. 기수별 선착순 30명" },
  "02-choice.png": { height: 1080, alt: "자격증 취득 기준은 같지만 관리의 차이는 있습니다" },
  "03-all-support.png": { height: 1200, alt: "이론수업, 현장실습, 행정절차, 자격증 신청, 일자리 정보까지 전 과정 지원" },
  "04-cohort.png": { height: 1080, alt: "한 분 한 분을 위한 기수별 선착순 30명" },
  "05-learning.png": { height: 1080, alt: "일과 육아를 병행해도 수업 일정을 놓치지 않도록" },
  "06-practice.png": { height: 1200, alt: "실습 예정월 및 배정 진행상태 실제 화면 예시" },
  "07-academic-system.png": { height: 1350, alt: "자격증 신청 예상일 및 학기별 진행현황 실제 화면 예시" },
  "08-safety-check.png": { height: 1280, alt: "학습설계 현황 및 안전검사 실제 화면 예시" },
  "09-administration.png": { height: 1200, alt: "개인별 행정절차 일정 실제 화면 예시" },
  "10-practice-map.png": { height: 1200, alt: "실습기관 지도와 거리순 목록 실제 화면 예시" },
  "11-employment.png": { height: 1350, alt: "사회복지 분야 일자리 검색 지도 실제 화면 예시" },
  "12-safe-registration.png": { height: 1080, alt: "평가인정 교육원 직접 확인 및 공식 홈페이지 결제" },
} as const;
type PosterFile = keyof typeof supportPosters;
const posterFiles = Object.keys(supportPosters) as PosterFile[];
const screenFiles = {
  "screens/semester.webp": "학기별 진행현황",
  "screens/safety.webp": "학습설계 안전검사",
  "screens/administration.webp": "개인별 행정절차",
  "screens/practice-map.webp": "실습기관 지도와 목록",
  "screens/jobs.webp": "지역별 채용정보 지도",
} as const;
type ScreenFile = keyof typeof screenFiles;
type PreviewFile = PosterFile | ScreenFile;

function isScreen(file: PreviewFile): file is ScreenFile {
  return file in screenFiles;
}
function PreviewImage({file, eager = false}: {file: PreviewFile; eager?: boolean}) {
  return isScreen(file)
    ? <img className="cl-real-screen" src={supportImageRoot + file} alt={screenFiles[file] + " 실제 화면 예시"} loading={eager ? "eager" : "lazy"} decoding="async" />
    : <SupportPoster file={file} eager={eager} />;
}

const compareItems = [
  "전체 취득기간과 필요한 과목을 투명하게 안내받았나요?",
  "수업 일정 안내와 개인별 학습설계 점검이 제공되나요?",
  "실습기관과 세미나 배정을 지원하나요?",
  "행정절차부터 자격증 신청 및 일자리 정보까지 안내하나요?",
  "등록 전 관리서비스를 체험하고 공식 홈페이지에서 직접 결제할 수 있나요?",
] as const;

type SupportModal = "certificate" | "portal" | "practice" | "jobs";
const modalTitles: Record<SupportModal, string> = {
  certificate: "자격증 신청 예상일 확인",
  portal: "학사관리시스템 체험",
  practice: "실습기관 찾기",
  jobs: "일자리 찾기",
};
const modalRoutes: Record<SupportModal, string> = {
  certificate: "/employment-center?section=certificate&embed=1",
  portal: "/portal/with-one",
  practice: "/employment-center?section=practice&embed=1",
  jobs: "/employment-center?section=jobs&embed=1",
};

function SupportPoster({ file, eager = false }: { file: PosterFile; eager?: boolean }) {
  const poster = supportPosters[file];
  return <img className="cl-support-poster" src={supportImageRoot + file} alt={poster.alt}
    width={1080} height={poster.height} loading={eager ? "eager" : "lazy"} decoding="async" />;
}

const brandImageRoot = supportImageRoot + "brand/";

export function BrandConsultationHero({ onConsultation }: { onConsultation?: () => void }) {
  return <header className="cl-brand-hero cl-premium-hero">
    <div className="cl-brand-masthead"><strong>사회복지 통합지원센터</strong><span>사회복지사 2급 취득 안내</span></div>
    <div className="cl-brand-hero-grid">
      <div className="cl-brand-hero-content">
        <p className="cl-premium-eyebrow">내 일상을 지키면서 시작하는 사회복지사 2급</p>
        <h1>학습 부담은 줄이고,<br/><em>자격증은 안전하게.</em></h1>
        <p className="cl-brand-lead">일도, 육아도 놓칠 수 없는 회원님을 위해.<br/>이론수업부터 실습, 행정절차, 자격증 신청까지 담당자가 함께합니다. 자격증 취득 후에는 일자리 정보도 확인할 수 있습니다.</p>
        <div className="cl-premium-promise"><span>개인별 학습설계</span><span>실습 배정 지원</span><span>행정 일정 안내</span></div>
        <div className="cl-brand-cap-line"><b>기수별 선착순 30명</b><span>한 분 한 분을 위한 관리 정원</span></div>
        {onConsultation
          ? <button className="cl-brand-primary" type="button" onClick={onConsultation}>나에게 맞는 취득과정 알아보기 <span>→</span></button>
          : <a className="cl-brand-primary" href="/consultation">나에게 맞는 취득과정 알아보기 <span>→</span></a>}
        <small>무료 상담 · 상담 후 결정하셔도 됩니다.</small>
      </div>
      <div className="cl-brand-hero-photo">
        <img src={brandImageRoot + "study.png"} alt="일과 육아를 병행하는 성인 학습자 이미지" fetchPriority="high" width={1672} height={941}/>
      </div>
    </div>
    <div className="cl-premium-hero-strip"><span>이론수업</span><i/><span>현장실습</span><i/><span>행정절차</span><i/><span>자격증 신청</span><i/><span>일자리 정보</span></div>
  </header>;
}

const brandConcerns = [
  { label: "처음 공부", question: "나이가 많은데, 지금 시작해도 될까요?", answer: "오랜만에 공부를 시작하는 분들도 혼자 헤매지 않도록 첫 수업 방법부터 차근차근 안내합니다.", benefit: "처음이라도 차근차근", details: ["온라인 강의 이용 방법 안내", "학습 일정 및 주요 마감일 안내"], file: "05-learning.png", photo: "0% 0%" },
  { label: "일·육아 병행", question: "일하고 아이를 돌보느라 수업을 놓치면 어떡하죠?", answer: "정해진 학습 일정을 한눈에 확인하고 중요한 일정을 놓치지 않도록 담당자가 안내합니다.", benefit: "내 일상에 맞춘 학습관리", details: ["학기별 진행 상황 확인", "주요 학사일정과 알림 안내"], file: "07-academic-system.png", photo: "50% 0%" },
  { label: "현장실습", question: "실습기관과 세미나, 제가 직접 구해야 하나요?", answer: "실습배정지원센터에서 거주지와 희망 일정에 맞는 실습기관과 현장실습 과목 운영 교육원을 함께 알아봐 드립니다.", benefit: "혼자 찾는 실습 부담을 줄이세요", details: ["가까운 실습교육원 및 기관 탐색", "세미나 일정 확인 및 배정 지원"], file: "06-practice.png", photo: "0% 100%" },
  { label: "과목·행정", question: "과목을 잘못 듣거나 신청 날짜를 놓치면요?", answer: "기존 이수내역과 학습설계를 확인하고 필요한 과목부터 개인별 행정절차까지 안내합니다.", benefit: "마지막 신청까지 꼼꼼하게", details: ["필수·선택과목 및 중복 점검", "학습자등록·학점인정·자격증 신청 일정 안내"], file: "09-administration.png", photo: "50% 100%" },
  { label: "취득 후 진로", question: "자격증을 취득하면 어디에서 일할 수 있을까요?", answer: "막연한 취업 이야기가 아닌 지역별 채용공고를 직접 살펴보며 진로를 준비할 수 있습니다.", benefit: "취득 이후에도 필요한 정보", details: ["사회복지시설 및 공공기관 채용정보", "지역·자격요건에 맞는 일자리 검색"], file: "11-employment.png", photo: "future" },
  { label: "교육원 선택", question: "비용도 중요하지만, 어디까지 관리해 줄까요?", answer: "등록 전에 개인별 취득계획과 비용, 실제 관리서비스를 먼저 확인하고 결정하실 수 있도록 안내합니다.", benefit: "비용은 합리적으로, 관리는 끝까지", details: ["필요 과목과 비용 사전 안내", "관리 시스템 직접 체험 및 공식 등록 확인"], file: "02-choice.png", photo: "100% 0%" },
] as const;

const brandSystems = [
  { label: "학기별 진행현황", title: "내 자격증은 언제 신청할 수 있을까요?", copy: "매번 담당자에게 묻지 않아도 예상 신청일과 학기별 과목 수, 남은 학기를 확인할 수 있습니다.", file: "screens/semester.webp", modal: "portal" },
  { label: "설계 안전검사", title: "과목 누락이나 중복을 미리 확인하세요.", copy: "필수·선택과목 및 전체 설계 현황과 확인된 이상 여부를 점검합니다. 개인별 이수내역 및 공식 기준 확인이 필요합니다.", file: "screens/safety.webp", modal: "portal" },
  { label: "실습 배정현황", title: "실습 준비가 어디까지 진행됐는지 한눈에.", copy: "예정월부터 접수, 배정 중, 배정 완료까지 확인할 수 있습니다. 실제 배정은 모집 현황과 일정에 따라 달라집니다.", file: "06-practice.png", modal: "portal" },
  { label: "행정절차 일정", title: "수업이 끝났다고 관리도 끝나는 건 아닙니다.", copy: "학습자등록과 학점인정신청, 해당하는 경우 학위신청 및 자격증 신청 예상 일정을 확인하세요.", file: "screens/administration.webp", modal: "portal" },
  { label: "실습기관 지도", title: "우리 집 근처에 실습기관이 있는지 확인하세요.", copy: "전국 사회복지현장실습 선정기관의 위치와 거리순 목록을 살펴볼 수 있습니다.", file: "screens/practice-map.webp", modal: "practice" },
  { label: "사회복지 채용정보", title: "미래에 일할 수 있는 곳을 미리 알아보세요.", copy: "사회복지시설과 공공기관의 지역별 공고를 검색할 수 있습니다. 채용정보 제공 서비스이며 취업을 보장하지 않습니다.", file: "screens/jobs.webp", modal: "jobs" },
] as const;

function BrandSlides({ kind, onPreview, onOpen }: { kind: "concerns" | "systems"; onPreview: (file: PreviewFile) => void; onOpen: (kind: SupportModal) => void }) {
  const isConcern = kind === "concerns";
  const count = isConcern ? brandConcerns.length : brandSystems.length;
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const change = (n: number) => setIndex(old => (old + n + count) % count);
  const concern = brandConcerns[index] ?? brandConcerns[0];
  const system = brandSystems[index] ?? brandSystems[0];
  return <div className={"cl-brand-deck cl-premium-deck " + (isConcern ? "cl-brand-deck-concern" : "cl-brand-deck-system")}
    role="region" aria-roledescription="슬라이드" aria-label={isConcern ? "고객 고민과 해결 방법" : "관리 서비스 시연"}
    onKeyDown={e => { if (e.target !== e.currentTarget) return; if (e.key === "ArrowRight") { e.preventDefault(); change(1); } if (e.key === "ArrowLeft") { e.preventDefault(); change(-1); } }}
    tabIndex={0}
    onTouchStart={e => { startX.current = e.touches[0].clientX; startY.current = e.touches[0].clientY; }}
    onTouchEnd={e => { if (startX.current === null || startY.current === null) return; const x = e.changedTouches[0].clientX - startX.current; const y = e.changedTouches[0].clientY - startY.current; if (Math.abs(x)>55 && Math.abs(x)>Math.abs(y)*1.5) change(x<0?1:-1); startX.current=null;startY.current=null; }}>
    <div className="cl-brand-tabbar" role="group" aria-label={isConcern ? "고민 선택" : "관리 서비스 선택"}>
      {Array.from({length:count},(_,i)=> {
        const label = isConcern ? brandConcerns[i].label : brandSystems[i].label;
        return <button key={i} type="button" aria-label={isConcern ? label + ": " + brandConcerns[i].question : label}
          aria-current={index===i?"true":undefined} onClick={()=>setIndex(i)}>{label}</button>;
      })}
    </div>
    {isConcern ? <div className="cl-brand-slide cl-brand-concern-slide cl-premium-concern" key={"c"+index}>
      <div className={"cl-premium-concern-visual" + (concern.photo==="future" ? " cl-premium-future" : "")} role="img" aria-label={concern.label + " 안내 이미지"} style={concern.photo==="future" ? undefined : {backgroundPosition:concern.photo}} />
      <div className="cl-brand-slide-content">
        <h3 className="cl-premium-question">“{concern.question}”</h3>
        <h3 className="cl-brand-answer">{concern.benefit}</h3><p>{concern.answer}</p>
        <ul className="cl-premium-checks">{concern.details.map(detail => <li key={detail}>{detail}</li>)}</ul>
        {index===2 && <small>실제 배정은 모집 및 일정에 따라 달라질 수 있습니다.</small>}
        <button className="cl-brand-text-button" type="button" onClick={()=>onPreview(concern.file)}>관련 안내 이미지 보기 <span>↗</span></button>
      </div>
    </div> : <div className="cl-brand-slide cl-brand-system-slide cl-premium-system" key={"s"+index}>
      <div className="cl-brand-slide-content"><span className="cl-brand-slide-label">{system.label}</span><h3>{system.title}</h3><p>{system.copy}</p>
        <button className="cl-brand-primary" type="button" onClick={()=>onOpen(system.modal)}>직접 체험하기 <span>→</span></button>
        <small>최초 체험 시작 후 24시간 동안 이용 가능</small>
      </div>
      <button className="cl-brand-device" type="button" onClick={()=>onPreview(system.file)} aria-label={system.label+" 안내 화면 확대"}>
        <PreviewImage file={system.file}/><span className="cl-brand-device-caption">실제 서비스 화면 예시 · 크게 보기 ↗</span>
      </button>
    </div>}
    <div className="cl-brand-slide-controls">
      <span aria-live="polite" className="cl-brand-index">{String(index+1).padStart(2,"0")} / {String(count).padStart(2,"0")}</span>
      <div className="cl-brand-slide-track" aria-hidden="true"><span style={{width:((index+1)/count*100)+"%"}}/></div>
      <div className="cl-brand-arrows"><button type="button" onClick={()=>change(-1)} aria-label="이전 슬라이드">←</button><button type="button" onClick={()=>change(1)} aria-label="다음 슬라이드">→</button></div>
    </div>
  </div>;
}

function SupportComparison() {
  const [checked, setChecked] = useState<boolean[]>(() => compareItems.map(() => false));
  const count = checked.filter(Boolean).length;
  return <div className="cl-comparison">
    <div className="cl-compare-progress"><strong>내가 확인한 항목</strong><span aria-live="polite">{count} / {compareItems.length}</span></div>
    <progress max={compareItems.length} value={count} aria-label="비교 항목 확인 진행률" />
    {compareItems.map((item, index) => <label key={item} className="cl-compare-check">
      <input type="checkbox" checked={checked[index]} onChange={e => setChecked(old => old.map((v, i) => i === index ? e.target.checked : v))} />
      <span>{item}</span>
    </label>)}
    <button className="cl-compare-reset" type="button" onClick={() => setChecked(compareItems.map(() => false))}>체크 초기화</button>
  </div>;
}

export function SupportServiceOverview({ onConsultation }: { onConsultation?: () => void } = {}) {
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [modal, setModal] = useState<SupportModal | null>(null);
  const [frame, setFrame] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const request = useRef(0);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const trialLogin = trpc.studentPortal.login.useMutation();
  const me = trpc.useUtils();

  function closeModal() {
    request.current += 1;
    setModal(null); setFrame(""); setBusy(false); setError(""); setNotice("");
  }

  async function openModal(kind: SupportModal) {
    const current = ++request.current;
    setModal(kind); setFrame(""); setBusy(false); setError(""); setNotice("");
    if (kind === "certificate") { setFrame(modalRoutes[kind]); return; }
    setBusy(true);
    try {
      const tokenKey = "student_portal_token:with-one";
      const expiresKey = "student_portal_trial_expires:with-one";
      const deviceKey = "student_portal_trial_device:with-one";
      const existing = window.localStorage.getItem(tokenKey);
      if (existing) {
        // 등록회원의 인증을 테스트 계정으로 덮어쓰지 않습니다.
        // 인증정보 확인 요청이 실패하면 기존 세션을 임의로 삭제하지 않습니다.
        const existingUser = await me.studentPortal.me.fetch({ token: existing });
        if (current !== request.current) return;
        if (existingUser.authenticated) {
          setNotice(existingUser.isTrialAccount ? "현재 체험 세션으로 계속 이용합니다." : "현재 로그인한 등록회원 계정으로 이용합니다.");
          setFrame(modalRoutes[kind]); return;
        }
      }
      let device = window.localStorage.getItem(deviceKey);
      if (!device || !/^[a-f0-9]{64}$/i.test(device)) {
        device = Array.from(window.crypto.getRandomValues(new Uint8Array(32)),
          b => b.toString(16).padStart(2, "0")).join("");
        window.localStorage.setItem(deviceKey, device);
      }
      const response = await trialLogin.mutateAsync({
        slug: "with-one", clientName: "테스트", phone: "01093117148", deviceToken: device,
      });
      if (current !== request.current) return;
      if (window.localStorage.getItem(tokenKey) !== existing) throw new Error("로그인 상태가 변경되었습니다. 다시 시도해 주세요.");
      if (response.student.clientName?.trim() !== "테스트") throw new Error("체험 계정을 확인할 수 없습니다.");
      const expires = new Date(response.expiresAt);
      if (!Number.isFinite(expires.getTime()) || expires.getTime() <= Date.now()) throw new Error("체험 기간이 종료되었습니다.");
      window.localStorage.setItem(expiresKey, expires.toISOString());
      window.localStorage.setItem(tokenKey, response.token);
      setNotice("테스트 계정 · 최초 체험 시작 후 24시간 이용 가능");
      setFrame(modalRoutes[kind]);
    } catch (e) {
      if (current === request.current) setError(e instanceof Error ? e.message : "체험에 연결할 수 없습니다.");
    } finally {
      if (current === request.current) setBusy(false);
    }
  }

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin === window.location.origin && e.source === frameRef.current?.contentWindow && e.data === "welfare-support-close") closeModal();
    }
    window.addEventListener("message", onMessage);
    return () => { request.current += 1; window.removeEventListener("message", onMessage); };
  }, []);

  return <>
    <div className="cl-brand-story cl-premium-story">
      <section className="cl-brand-section cl-brand-empathy slide" data-reveal>
        <div className="cl-brand-heading"><h2>시작하고 싶지만,<br/><em>걱정되는 부분이 있으시죠?</em></h2><p>회원님들이 실제로 고민하는 부분부터 해결해 드리겠습니다.</p></div>
        <BrandSlides kind="concerns" onPreview={setPreviewFile} onOpen={kind=>void openModal(kind)}/>
      </section>
      <section className="cl-brand-section cl-brand-journey slide" data-reveal>
        <div className="cl-brand-heading"><h2>비슷한 수강료라면,<br/>어디까지 관리받고 싶으세요?</h2><p>수업 안내로 끝나지 않습니다. 취득에 필요한 과정은 마지막까지 함께하고, 취득 이후에는 일자리 정보를 제공합니다.</p></div>
        <div className="cl-brand-path">
          {[
            ["이론수업", "수업 방법 · 주요 일정 알림"],
            ["현장실습", "실습교육원 · 기관 배정 지원"],
            ["행정절차", "학습자등록 · 학점인정 · 학위신청"],
            ["자격증 신청", "개인별 신청 예상일 · 절차 안내"],
            ["일자리 정보", "사회복지시설 · 공공기관 채용정보"],
          ].map(([title,copy],i)=><article key={title}><span className="cl-brand-path-number">{String(i+1).padStart(2,"0")}</span><div><h3>{title}</h3><p>{copy}</p></div></article>)}
        </div>
        <p className="cl-brand-footnote">교육 과정 및 실습 일정은 개인별 이수내역, 모집 상황과 적용 기준에 따라 달라질 수 있습니다.</p>
        <button className="cl-premium-invert-link" type="button" onClick={()=>setPreviewFile("01-main.png")}>전체 안내자료 12장 보기 <span>↗</span></button>
      </section>
      <section className="cl-brand-section cl-brand-standard slide" data-reveal>
        <div className="cl-brand-split cl-premium-standard">
          <div><h2>취득 기준은 같아도,<br/><em>관리의 차이는 있습니다.</em></h2><p>학점은행제와 한국사회복지사협회의 공통 자격 기준에 맞춰 준비합니다. 하지만 개인별 이수내역, 학습설계와 일정 관리에 따라 필요한 과정과 실제 신청 시기는 달라질 수 있습니다.</p><button type="button" className="cl-brand-primary" onClick={()=>void openModal("certificate")}>내 자격증 신청 예상일 확인하기 <span>→</span></button><small>정상 이수 및 행정절차 완료를 전제로 한 예상 일정입니다.</small></div>
          <div className="cl-brand-standard-summary">
            <img className="cl-brand-standard-photo" src={brandImageRoot + "future.png"} alt="사회복지 분야 활동을 표현한 안내 이미지" width={1672} height={941} loading="lazy" decoding="async" />
            <div><strong>나에게 필요한 과정부터 확인하세요.</strong><p>학력 요건 · 지정 교과목 · 현장실습 · 행정절차</p></div>
          </div>
        </div>
      </section>
      <section className="cl-brand-section cl-brand-demo slide" data-reveal>
        <div className="cl-brand-heading"><h2>시작하기 전에,<br/><em>관리 방법을 직접 보여드립니다.</em></h2><p>등록하기 전에는 누구나 관리를 잘해준다고 말합니다.<br/>실제 운영 중인 시스템으로 어떤 관리를 받는지 확인하고 결정하세요.</p></div>
        <BrandSlides kind="systems" onPreview={setPreviewFile} onOpen={kind=>void openModal(kind)}/>
        <div className="cl-brand-trial"><div><strong>등록 전 24시간 무료 체험</strong><p>최초 체험 시작 시점부터 24시간 동안 조회용 테스트 계정으로 직접 확인할 수 있습니다.</p><a href="tel:01093117148">체험 문의 010-9311-7148</a></div><button className="cl-brand-secondary" type="button" onClick={()=>void openModal("portal")}>학사관리시스템 체험 →</button></div>
      </section>
      <section className="cl-brand-section cl-brand-cohort slide" data-reveal>
        <div className="cl-brand-split cl-premium-cohort">
          <div className="cl-brand-seat-visual"><div className="cl-brand-cohort-photo" role="img" aria-label="학습 상담 상황 예시 이미지" /><div className="cl-brand-seat"><div>기수별 선착순</div><b>30<span>명</span></b></div></div>
          <div><h2>왜 30명만<br/><em>모집할까요?</em></h2><p>관리 소홀로 인해 회원님이 혼자 걱정하지 않도록, 한 분 한 분의 수업과 실습, 행정절차를 꼼꼼하게 확인할 수 있는 범위로 모집 인원을 제한합니다.</p><small>정원 마감 시 다음 개강반으로 안내합니다.</small></div>
        </div>
      </section>
      <section className="cl-brand-section cl-brand-safe slide" data-reveal>
        <div className="cl-brand-heading"><h2>안전한 등록은<br/><em>직접 확인하는 것부터.</em></h2><p>안내받은 교육원과 수강과목을 확인하고, 교육원 공식 홈페이지에서 결제하세요.</p></div>
        <div className="cl-premium-safe-layout">
          <div className="cl-premium-safe-photo" role="img" aria-label="학습 상담과 등록 확인 상황 이미지" />
          <div className="cl-premium-safe-steps">
            <article><span>01</span><div><h3>평가인정 교육원 확인</h3><p>국가평생교육진흥원 학점은행제에서 평가인정 과목을 직접 확인하세요.</p><a className="cl-brand-secondary" href={cbInstitution}>평가인정 교육원 확인하기 ↗</a></div></article>
            <article><span>02</span><div><h3>수강과목 및 학습설계 확인</h3><p>나에게 필요한 과목과 일정, 결제금액을 확인하세요.</p></div></article>
            <article><span>03</span><div><h3>교육원 공식 홈페이지 직접 결제</h3><p>담당자의 개인계좌로 입금하지 않습니다. 공식 홈페이지에서 직접 결제합니다.</p><a className="cl-brand-text-button" href="https://www.welfare.net/lic" target="_blank" rel="noopener noreferrer">한국사회복지사협회 자격관리센터 ↗</a></div></article>
          </div>
        </div>
      </section>
      <section className="cl-brand-section cl-brand-compare slide" data-reveal>
        <div className="cl-brand-heading"><h2>등록하기 전에,<br/><em>이 다섯 가지만 비교해 보세요.</em></h2><p>가격만큼 관리의 범위도 중요합니다. 다른 교육원과 비교 중이라면 직접 체크해 보세요.</p></div>
        <SupportComparison />
      </section>
      <section className="cl-brand-section cl-brand-final slide" data-reveal>
        <h2>고민은 가볍게,<br/>준비는 든든하게.</h2><p>나에게 필요한 과목과 기간, 실습부터 자격증 신청까지<br/>학습담당자와 먼저 확인해 보세요.</p>
        {onConsultation ? <button className="cl-brand-primary" type="button" onClick={onConsultation}>무료 상담 신청하기 <span>→</span></button> : <a className="cl-brand-primary" href="/consultation">무료 상담 신청하기 <span>→</span></a>}
        <small>상담 신청은 교육과정 등록과 별개입니다.</small>
      </section>
    </div>
    <Dialog open={previewFile !== null} onOpenChange={open => { if (!open) setPreviewFile(null); }}>
      <DialogContent className="cl-support-dialog cl-preview-dialog" style={{padding:0,maxWidth:700,width:"calc(100% - 20px)",maxHeight:"94dvh",overflow:"hidden",display:"flex",flexDirection:"column",gap:0,background:"#fff",color:"#10223e"}}>
        <DialogHeader className="cl-support-dialog-header"><DialogTitle>{previewFile && isScreen(previewFile) ? "실제 서비스 화면 예시" : "사회복지사 2급 안내자료"}</DialogTitle>
          <DialogDescription>이미지를 스크롤하여 자세히 확인하세요.</DialogDescription></DialogHeader>
        <div className="cl-preview-scroll" key={previewFile}>{previewFile && <PreviewImage file={previewFile} eager />}</div>
        {previewFile && !isScreen(previewFile) && <div className="cl-premium-gallery-controls">
          <button type="button" onClick={()=>setPreviewFile(posterFiles[(posterFiles.indexOf(previewFile)+posterFiles.length-1)%posterFiles.length])} aria-label="이전 안내자료">← 이전</button>
          <span aria-live="polite">{posterFiles.indexOf(previewFile)+1} / {posterFiles.length}</span>
          <button type="button" onClick={()=>setPreviewFile(posterFiles[(posterFiles.indexOf(previewFile)+1)%posterFiles.length])} aria-label="다음 안내자료">다음 →</button>
        </div>}
        <button className="cl-dialog-close" type="button" onClick={() => setPreviewFile(null)}>닫기 · 이전 화면으로</button>
      </DialogContent>
    </Dialog>
    <Dialog open={modal !== null} onOpenChange={open => { if (!open) closeModal(); }}>
      <DialogContent className="cl-support-dialog" style={{padding:0, maxWidth:560, width:"calc(100% - 20px)", maxHeight:"94dvh", overflow:"hidden", display:"flex", flexDirection:"column", gap:0, background:"#fff", color:"#10223e"}}>
        <DialogHeader className="cl-support-dialog-header"><DialogTitle>{modal ? modalTitles[modal] : ""}</DialogTitle>
          <DialogDescription>닫기 버튼을 누르면 이전 안내 화면으로 돌아갑니다.</DialogDescription></DialogHeader>
          {notice && <p className="cl-dialog-notice">{notice}</p>}
          {busy && <p className="cl-dialog-status" role="status">체험 계정에 연결하고 있습니다...</p>}
          {error && <div className="cl-dialog-status" role="alert"><p>{error}</p><button type="button" className="cl-button" onClick={() => { if (modal) void openModal(modal); }}>다시 시도</button><small>이미 로그인한 계정이 있다면 기존 학사관리시스템에서 로그인 상태를 확인해 주세요.</small><a href="/portal/with-one" target="_blank" rel="noopener noreferrer">기존 학사관리시스템 확인 ↗</a></div>}
          {frame && <iframe ref={frameRef} className="cl-support-iframe" src={frame} title={modal ? modalTitles[modal] : ""} allow="geolocation" />}
        <button className="cl-dialog-close" type="button" onClick={closeModal}>닫기 · 이전 화면으로</button>
      </DialogContent>
    </Dialog>
  </>;
}

export default function ConsultationPage({
  resultMode = false,
  preStudyPlan = null,
  pressNames = [],
}: {
  resultMode?: boolean;
  preStudyPlan?: PreStudyConsultation | null;
  pressNames?: string[];
}) {
  const root = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLElement>(null);
  const hero = useRef<HTMLElement>(null);
  const [showFixed, setShowFixed] = useState(false);
  useEffect(() => {
    if (resultMode) { setShowFixed(false); return; }
    const update = () => setShowFixed(Boolean(form.current && hero.current && hero.current.getBoundingClientRect().bottom < 100 && form.current.getBoundingClientRect().top > window.innerHeight - 100));
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    if (root.current) resize?.observe(root.current);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); resize?.disconnect(); };
  }, [resultMode]);
  const jump = () => form.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  useEffect(() => {
    const el = root.current;
    if (resultMode || !el || !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add("cl-visible"); observer.unobserve(entry.target); }
    }), { threshold: 0.06 });
    el.querySelectorAll("[data-reveal]").forEach(node => observer.observe(node));
    el.classList.add("cl-motion");
    return () => { observer.disconnect(); el.classList.remove("cl-motion"); };
  }, [resultMode]);
  return <div className={"cl-page" + (!resultMode ? " cl-brand-page" : "")} ref={root}>
    {!resultMode ? <>
      <section ref={hero}><BrandConsultationHero onConsultation={jump} /></section>
      <SupportServiceOverview onConsultation={jump} />
    </> : <>
    <section className="cl-section cl-dark">
      <div className="cl-heading" data-reveal><span className="cl-kicker">03 / 학사관리시스템 개발 배경</span><h2>그래서 관리 방식부터<br/><em>바꿨습니다.</em></h2><p>담당자의 안내에만 의존하지 않고, 학습자 스스로 자신의 취득과정이 올바르게 진행되는지 확인할 수 있도록 학사관리시스템을 개발했습니다.</p></div>
      <div className="cl-roles">{[["01","담당자는 관리하고","개인별 학습계획과 일정 안내"],["02","시스템은 검증하고","입력된 학습설계의 취득요건 검사"],["03","학습자는 직접 확인합니다","내 일정과 진행상황을 한눈에"]].map(([n,t,d],i)=><article data-reveal={i%2?"right":"left"} key={n}><span>{n}</span><div><strong>{t}</strong><small>{d}</small></div></article>)}</div>
      <div className="cl-bridge" data-reveal>그렇다면 실제로<br/><strong>어떤 관리를 받을 수 있을까요?</strong><span>↓</span></div>
    </section>
    <section className="cl-section cl-mint">
      <div className="cl-heading" data-reveal><span className="cl-kicker">SYSTEM 01 / 학습설계 안전검사</span><h2>잘못된 학습설계,<br/>수업이 끝난 뒤 발견하면<br/><em>이미 늦을 수 있습니다.</em></h2><p>필수과목이 빠졌거나 기존 과목을 중복 수강하면 다시 수업을 들어야 할 수 있습니다. 학습설계 단계부터 필요한 조건을 확인합니다.</p></div>
      <div className="cl-ui cl-scan" data-reveal="scale"><div className="cl-ui-top"><strong>학습설계 안전검사</strong><span>설계 검토</span></div><div className="cl-scan-track"><i/></div>{checks.map(([t,v],i)=><div className="cl-check" style={{transitionDelay:`${i*150+180}ms`}} key={t}><span>{t}</span><b>{v}　✓</b></div>)}<div className="cl-ok">✓ 현재 확인된 설계 이상 없음</div><small>화면 예시 · 입력 및 확인된 자료 기준이며 취득을 보장하는 것은 아닙니다.</small></div>
      <div className="cl-benefit" data-reveal>학습을 시작하기 전부터<br/><strong>과목 누락과 설계 오류를 점검합니다.</strong></div>
    </section>
    <section className="cl-section cl-pale">
      <div className="cl-heading" data-reveal><span className="cl-kicker">SYSTEM 02 / 개인별 학사일정</span><h2>수업은 언제 끝나고,<br/><em>자격증은 언제 신청할까요?</em></h2><p>수업 종료일과 자격증 신청 가능일은 다릅니다. 남은 과목과 실습, 행정절차까지 확인해야 실제 취득 일정을 파악할 수 있습니다.</p></div>
      <div className="cl-ui cl-dashboard" data-reveal="scale"><div className="cl-ui-top"><strong>학사관리시스템</strong><span>마이업무</span></div><div className="cl-date-card"><small>자격증 신청 예상일 · 예시</small><strong>2027년 10월</strong></div><div className="cl-progress-label">전체 진행률 <b>33%</b></div><div className="cl-progress"><i/></div><div className="cl-tabs">{["마이업무","실습","행정절차","커뮤니티"].map(t=><span key={t}>{t}</span>)}</div><div className="cl-mini"><strong>과목 이수 현황</strong><div>필수과목 <b>4 / 10</b></div><div>선택과목 <b>3 / 7</b></div><div>전체 이수과목 <b>7 / 17</b></div></div><small>이해를 돕기 위한 예시 화면입니다.</small></div>
      <div className="cl-benefit" data-reveal>담당자에게 매번 묻지 않아도<br/><strong>내 학습일정과 남은 절차를 직접 확인하세요.</strong></div>
    </section>
    <section className="cl-section cl-practice">
      <div className="cl-heading" data-reveal><span className="cl-kicker">SYSTEM 03 / 실습 배정지원센터</span><h2>실습은 어디서,<br/>언제, 어떻게 해야 할까요?</h2><p>실습은 가까운 기관을 찾는 것으로 끝나지 않습니다. 선이수 조건, 실습교육원 인정기간, 기관의 가능 일정까지 맞아야 합니다.</p></div>
      <div className="cl-ui" data-reveal="left"><div className="cl-ui-top"><strong>사회복지현장실습</strong><span>접수</span></div><div className="cl-date-card"><small>실습 예정월 · 예시</small><strong>2027년 6월</strong></div><div className="cl-steps">{["신청 전","접수","배정 중","배정 완료"].map((t,i)=><div className={i===1?"active":""} key={t}><i>{i+1}</i><span>{t}</span></div>)}</div><div className="cl-mini"><strong>실습 선이수 확인 · 예시</strong><div>필수 선이수 <b>4 / 4</b></div><div>선택 선이수 <b>2 / 2</b></div><div>실습교육원·기관 <b>배정 전</b></div><div>현장실습 <b>160시간</b></div></div><small>실습시간 및 선이수 요건은 적용 기준에 따라 달라질 수 있습니다.</small></div>
      <div className="cl-benefit" data-reveal>실습 가능 시기부터 기관 배정까지<br/><strong>혼자 알아보는 부담을 줄여드립니다.</strong></div>
    </section>
    <section className="cl-section cl-purple">
      <div className="cl-heading" data-reveal><span className="cl-kicker">SYSTEM 04 / 행정절차 관리</span><h2>모든 수업을 마쳐도<br/><em>아직 끝난 것이 아닙니다.</em></h2><p>정해진 행정절차를 놓치면 학위나 자격증 신청 시기가 늦어질 수 있습니다. 필요한 절차와 신청 일정을 함께 관리합니다.</p></div>
      <div className="cl-ui cl-timeline" data-reveal="right">{admin.map(([t,d],i)=><article key={t} style={{transitionDelay:`${i*150}ms`}}><span>{i+1}</span><div><strong>{t}</strong><small>{d}</small></div></article>)}</div>
      <div className="cl-benefit" data-reveal>수업의 마지막이 아닌<br/><strong>자격증 신청까지 놓치지 않도록.</strong></div>
    </section>
    <section className="cl-section cl-dark"><div className="cl-heading" data-reveal><span className="cl-kicker">04 / 정확한 학습설계</span><h2>교육원마다 수업일정은 달라도<br/>자격증 취득 기준은 같습니다.</h2><p>나에게 필요한 과목과 실제 신청 가능 시기를 먼저 확인하는 것이 중요합니다. 개인별 학력과 이수내역을 바탕으로 취득과정을 안내합니다.</p></div><button className="cl-button" onClick={jump}>내 취득과정 확인하기 →</button></section>
    <section className="cl-section cl-services"><div className="cl-heading" data-reveal><span className="cl-kicker">05 / 사회복지 통합지원센터</span><h2>자격증 준비부터<br/><em>취업 준비까지.</em></h2><p>자격증을 준비하면서 내 주변 실습기관과 앞으로 진출할 수 있는 일자리도 함께 확인하세요.</p></div>{[["실습기관 찾기","practice-map-mobile.png","내 주변 실습기관 위치를 지도에서 확인"],["일자리 찾기","employment-map-mobile.png","지역별 사회복지 채용정보 확인"]].map(([t,img,d],i)=><article className="cl-map" data-reveal={i?"right":"left"} key={img}><div><span className="cl-kicker">0{i+1}</span><h3>{t}</h3><p>{d}</p></div><img src={base+img} alt={t+" 화면 예시"} loading="lazy"/><small>화면 예시 · 상세정보는 등록자 로그인 후 확인</small></article>)}<div className="cl-requirements">{["자격증 신청 예상일","진로·성향 테스트","봉사활동 찾기","복지뉴스"].map(t=><div data-reveal="scale" key={t}><strong>{t}</strong></div>)}</div></section>
    {pressNames.length > 0 && (
      <section className="cl-section cl-pale"><div className="cl-heading"><h2>언론에 소개된<br/>사회복지 통합지원센터</h2></div><div className="cl-requirements">{pressNames.map(name => <div key={name}><strong>{name}</strong></div>)}</div></section>
    )}
    <section className="cl-section"><div className="cl-heading" data-reveal><span className="cl-kicker">07 / 자주 묻는 질문</span><h2>궁금한 점이 있으신가요?</h2></div><div className="cl-faq">{[["직장이나 육아와 병행할 수 있나요?","개인 일정에 맞춰 학습과 실습 계획을 확인해 드립니다."],["기존에 들었던 과목이 있다면?","이수내역과 적용 기준을 확인해 남은 과목을 안내합니다."],["상담하면 반드시 등록해야 하나요?","아닙니다. 상담 신청은 교육과정 등록과 별개입니다."]].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    <section className="cl-section cl-dark cl-final"><div className="cl-heading" data-reveal><span className="cl-kicker">08 / 나에게 맞는 취득과정</span><h2>막막했던 자격증 준비,<br/><em>정확한 계획부터 시작하세요.</em></h2><p>내 학력에 필요한 과목, 실습 가능 시기, 자격증 신청 예상일까지 확인해 드립니다.</p></div></section>
    </>}
    <section ref={form} id="consultation-form" className="cl-form"><ConsultationForm preStudyPlan={preStudyPlan} inlineMode={resultMode} /></section>
    {!resultMode && <footer className="cl-footer"><a href="/employment-center">사회복지 통합지원센터 바로가기 →</a></footer>}
    {!resultMode && showFixed && <div className="cl-fixed"><button className="cl-button" onClick={jump}>나에게 맞는 취득과정 확인하기 →</button></div>}
  </div>;
}
