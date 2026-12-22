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
const cbSearch = "https://www.cb.or.kr/creditbank/eduOrg/nEduOrg1_3_List.do";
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

const compareItems = [
  "전체 취득기간과 비용을 투명하게 안내받았나요?",
  "개인별 학습설계와 안전검사를 확인할 수 있나요?",
  "수업 일정 및 알림 서비스가 제공되나요?",
  "실습기관과 세미나 배정을 지원하나요?",
  "행정절차 및 자격증 신청까지 안내하나요?",
  "취득 이후 일자리 정보를 확인할 수 있나요?",
  "등록 전에 실제 학습관리시스템을 체험할 수 있나요?",
  "교육원 공식 홈페이지에서 직접 결제하나요?",
] as const;

type SupportModal = "certificate" | "portal" | "practice" | "jobs" | "institution";
const modalTitles: Record<SupportModal, string> = {
  certificate: "자격증 신청 예상일 확인",
  portal: "학사관리시스템 체험",
  practice: "실습기관 찾기",
  jobs: "일자리 찾기",
  institution: "평가인정 교육훈련기관 확인",
};
const modalRoutes: Record<Exclude<SupportModal, "institution">, string> = {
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

const customerConcerns: { question: string; answer: string; file: PosterFile }[] = [
  { question: "나이가 많은데 수업을 잘할 수 있을까요?", answer: "처음 시작하시는 분도 수업 방법부터 단계별로 안내합니다. 일과 육아를 병행하면서 주요 일정을 놓치지 않도록 지원합니다.", file: "05-learning.png" },
  { question: "실습기관과 세미나를 직접 구해야 하나요?", answer: "거주지와 희망 일정에 맞는 실습교육원·기관 배정을 지원합니다. 실제 배정은 모집 여부와 일정에 따라 달라질 수 있습니다.", file: "06-practice.png" },
  { question: "과목을 잘못 듣거나 취득이 늦어지면요?", answer: "필요한 과목의 누락·중복과 학습설계 조건을 확인하여 불필요한 추가 수강과 취득 지연을 예방하도록 지원합니다.", file: "08-safety-check.png" },
  { question: "복잡한 행정절차를 놓치면 어떡하죠?", answer: "학습자등록부터 자격증 신청까지 개인별 신청 일정과 방법을 안내합니다.", file: "09-administration.png" },
  { question: "자격증 취득 후 어디에서 일할 수 있을까요?", answer: "지역별 사회복지시설 및 공공기관 채용정보를 제공합니다. 채용정보 제공이며 취업을 보장하지 않습니다.", file: "11-employment.png" },
];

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
  const [previewFile, setPreviewFile] = useState<PosterFile | null>(null);
  const [institutionName, setInstitutionName] = useState("올티칭");
  const [copyNotice, setCopyNotice] = useState("");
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
    if (kind === "institution") { setCopyNotice(""); return; }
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
    <section className="cl-section cl-support-section cl-poster-section slide" data-reveal>
      <SupportPoster file="02-choice.png" />
      <div className="cl-compact-info">
        <p>국가평생교육진흥원 학점은행제 제도와 한국사회복지사협회 자격관리 기준에 따라 준비합니다. 이수내역과 관리 방식에 따라 실제 일정과 학습 부담은 달라질 수 있습니다.</p>
        <button type="button" className="cl-button cl-support-action" onClick={() => void openModal("certificate")}>자격증 신청 예상일 확인하기 →</button>
        <small className="cl-support-note">정상 이수와 행정절차 완료를 전제로 한 예상 일정입니다.</small>
      </div>
    </section>
    <section className="cl-section cl-support-section cl-poster-section cl-pale slide" data-reveal>
      <SupportPoster file="03-all-support.png" />
      <p className="cl-support-body cl-support-center">단순히 수업만 안내하지 않습니다. 이론수업부터 실습, 행정절차, 자격증 신청, 취득 이후 일자리 정보까지 지원합니다.</p>
    </section>
    <section className="cl-section cl-support-section cl-poster-section slide" data-reveal>
      <SupportPoster file="04-cohort.png" />
      <p className="cl-support-body cl-support-center">등록 이후에도 안심하고 진행하실 수 있도록 한 분 한 분의 취득과정을 세심하게 관리합니다. 정원 마감 시 다음 개강반으로 안내합니다.</p>
    </section>
    <section className="cl-section cl-support-section cl-pale slide" data-reveal>
      <div className="cl-heading"><h2>저희와 함께 진행하신다면<br/><em>걱정은 줄이고, 더 편하게.</em></h2><p>회원님이 걱정하시는 부분을 저희도 잘 알고 있습니다.</p></div>
      <div className="cl-customer-concerns">
        {customerConcerns.map(({ question, answer, file }) => (
          <article className="cl-customer-card" key={file}>
            <h3>{question}</h3><p>{answer}</p>
            <button type="button" className="cl-preview-link" onClick={() => setPreviewFile(file)}>안내 화면 크게 보기 <span aria-hidden="true">›</span></button>
          </article>
        ))}
      </div>
    </section>
    <section className="cl-section cl-support-section slide" data-reveal>
      <div className="cl-heading"><h2>시작하기 전에<br/><em>실제로 어떻게 관리하는지<br/>직접 확인하세요.</em></h2>
        <p>등록하기 전에는 누구나 관리를 잘해 준다고 이야기합니다. 저희는 운영 중인 서비스를 직접 확인하실 수 있도록 제공합니다.</p></div>
      <article className="cl-service-feature">
        <h3>학사관리시스템</h3>
        <p>내 취득과정, 학기별 현황, 학습설계 점검, 실습 배정 및 행정절차 일정을 확인할 수 있습니다.</p>
        <div className="cl-preview-grid">
          {([["07-academic-system.png", "학기별 진행현황"], ["08-safety-check.png", "설계 안전검사"], ["06-practice.png", "실습 배정현황"], ["09-administration.png", "행정절차 일정"]] as const).map(([file, label]) => (
            <button className="cl-preview-tile" key={file} type="button" onClick={() => setPreviewFile(file)}>
              <SupportPoster file={file} /><span>{label} · 확대 ↗</span>
            </button>
          ))}
        </div>
        <button type="button" className="cl-button cl-support-action" onClick={() => void openModal("portal")}>학사관리시스템 직접 체험하기 →</button>
      </article>
      <div className="cl-service-summary">
        <article><div><h3>실습기관 찾기</h3><p>거주지 주변 실습기관을 지도와 거리순으로 확인하세요.</p></div>
          <button type="button" className="cl-preview-link" onClick={() => setPreviewFile("10-practice-map.png")}>실제 화면 크게 보기 ↗</button>
          <button type="button" className="cl-button cl-support-action" onClick={() => void openModal("practice")}>실습기관 찾기 체험 →</button>
        </article>
        <article><div><h3>사회복지 분야 일자리 정보</h3><p>지역별 사회복지시설 및 공공기관 채용정보를 확인하세요.</p></div>
          <button type="button" className="cl-preview-link" onClick={() => setPreviewFile("11-employment.png")}>실제 화면 크게 보기 ↗</button>
          <button type="button" className="cl-button cl-support-action" onClick={() => void openModal("jobs")}>일자리 찾기 체험 →</button>
        </article>
      </div>
      <div className="cl-support-reference cl-trial-note">
        <strong>등록 전 실제 시스템 24시간 체험</strong>
        <p>테스트 계정은 최초 체험 시작 시점부터 24시간 동안 조회용으로 이용하실 수 있습니다.</p>
        <a href="tel:01093117148">체험 문의 010-9311-7148</a>
      </div>
    </section>
    <section className="cl-section cl-support-section cl-poster-section cl-pale slide" data-reveal>
      <SupportPoster file="12-safe-registration.png" />
      <div className="cl-compact-info">
        <p>실제로 안내받은 교육원의 평가인정 여부와 수강과목·결제금액을 확인한 뒤 공식 홈페이지에서 직접 결제하세요.</p>
        <button type="button" className="cl-button cl-support-action" onClick={() => void openModal("institution")}>평가인정 교육원 확인하기 →</button>
        <a className="cl-support-link" href="https://www.cb.or.kr/" target="_blank" rel="noopener noreferrer">국가평생교육진흥원 학점은행제 공식 홈페이지 ↗</a>
        <a className="cl-support-link" href="https://www.welfare.net/lic" target="_blank" rel="noopener noreferrer">한국사회복지사협회 자격관리센터 ↗</a>
      </div>
    </section>
    <section className="cl-section cl-support-section slide" data-reveal>
      <div className="cl-heading"><h2>어느 교육원에서 시작하시든<br/><em>비용과 관리 범위를 함께<br/>비교해 보세요.</em></h2></div>
      <SupportComparison />
    </section>
    <section className="cl-section cl-support-section cl-registration-cta slide" data-reveal>
      <div className="cl-heading"><h2>자격증 취득을 결심하셨다면,<br/>이제 어떻게 준비할지<br/><em>선택하세요.</em></h2><p>합리적인 비용과 체계적인 관리, 어느 하나도 포기하지 마세요.</p></div>
      <div className="cl-cta-capacity"><strong>기수별 선착순 30명</strong><span>한 분 한 분을 위한 밀착 학습관리</span></div>
      {onConsultation ? <button type="button" className="cl-button" onClick={onConsultation}>개강일 및 등록 가능 여부 확인하기 →</button>
        : <a className="cl-button cl-support-action" href="/consultation">개강일 및 등록 가능 여부 확인하기 →</a>}
      <small>상담신청은 교육과정 등록과 별개입니다.</small>
    </section>
    <Dialog open={previewFile !== null} onOpenChange={open => { if (!open) setPreviewFile(null); }}>
      <DialogContent className="cl-support-dialog cl-preview-dialog" style={{padding:0,maxWidth:700,width:"calc(100% - 20px)",maxHeight:"94dvh",overflow:"hidden",display:"flex",flexDirection:"column",gap:0,background:"#fff",color:"#10223e"}}>
        <DialogHeader className="cl-support-dialog-header"><DialogTitle>관리 서비스 안내 화면</DialogTitle>
          <DialogDescription>화면을 아래로 스크롤하여 자세한 내용을 확인하세요.</DialogDescription></DialogHeader>
        <div className="cl-preview-scroll">{previewFile && <SupportPoster file={previewFile} eager />}</div>
        <button className="cl-dialog-close" type="button" onClick={() => setPreviewFile(null)}>닫기 · 이전 화면으로</button>
      </DialogContent>
    </Dialog>
    <Dialog open={modal !== null} onOpenChange={open => { if (!open) closeModal(); }}>
      <DialogContent className="cl-support-dialog" style={{padding:0, maxWidth:560, width:"calc(100% - 20px)", maxHeight:"94dvh", overflow:"hidden", display:"flex", flexDirection:"column", gap:0, background:"#fff", color:"#10223e"}}>
        <DialogHeader className="cl-support-dialog-header"><DialogTitle>{modal ? modalTitles[modal] : ""}</DialogTitle>
          <DialogDescription>{modal === "institution" ? "국가평생교육진흥원 공식 조회 안내" : "닫기 버튼을 누르면 이전 안내 화면으로 돌아갑니다."}</DialogDescription></DialogHeader>
        {modal === "institution" ? <div className="cl-institution-content">
          <label htmlFor="institution-query"><strong>조회할 교육원명</strong></label>
          <input id="institution-query" value={institutionName} onChange={e => { setInstitutionName(e.target.value); setCopyNotice(""); }} placeholder="교육원명을 입력하세요" onFocus={e => e.currentTarget.select()} />
          <div className="cl-institution-actions">
            <button type="button" disabled={!institutionName.trim()} onClick={async () => {
              try {
                await navigator.clipboard.writeText(institutionName.trim());
                setCopyNotice("기관명을 복사했습니다. 공식 사이트 검색창에 붙여넣으세요.");
              } catch {
                setCopyNotice("자동 복사가 지원되지 않습니다. 입력한 기관명을 직접 복사해 주세요.");
              }
            }}>기관명 복사</button>
            <button type="button" onClick={() => { setInstitutionName("올티칭"); setCopyNotice(""); }}>올티칭으로 초기화</button>
          </div>
          {copyNotice && <p role="status" className="cl-institution-feedback">{copyNotice}</p>}
          <div className="cl-support-reference"><strong>공식 조회 방법</strong><p>올티칭이 기본으로 입력되어 있습니다. 다른 기관도 입력할 수 있으며, 아래 공식 홈페이지에서 해당 기관명을 검색하고 평가인정 여부와 수강과목을 확인해 주세요.</p></div>
          <a className="cl-button cl-support-action" href={cbSearch} target="_blank" rel="noopener noreferrer">공식 홈페이지 직접 확인하기 ↗</a>
          <small>현재 창에서는 기관명을 준비하는 기능만 제공합니다. 실제 평가인정 조회는 공식 사이트에서 진행됩니다.</small>
        </div> : <>
          {notice && <p className="cl-dialog-notice">{notice}</p>}
          {busy && <p className="cl-dialog-status" role="status">체험 계정에 연결하고 있습니다...</p>}
          {error && <div className="cl-dialog-status" role="alert"><p>{error}</p><button type="button" className="cl-button" onClick={() => { if (modal) void openModal(modal); }}>다시 시도</button><small>이미 로그인한 계정이 있다면 기존 학사관리시스템에서 로그인 상태를 확인해 주세요.</small><a href="/portal/with-one" target="_blank" rel="noopener noreferrer">기존 학사관리시스템 확인 ↗</a></div>}
          {frame && <iframe ref={frameRef} className="cl-support-iframe" src={frame} title={modal ? modalTitles[modal] : ""} allow="geolocation" />}
        </>}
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
  return <div className="cl-page" ref={root}>
    {!resultMode ? <>
      <section ref={hero} className="cl-hero cl-hero-integrated">
        <h1 className="cl-sr-only">사회복지사 2급, 비용은 합리적으로 관리는 세심하게</h1>
        <img className="cl-hero-img" src={supportImageRoot + "01-main.png"} width={1080} height={1080} alt={supportPosters["01-main.png"].alt} fetchPriority="high" />
        <div className="cl-hero-action"><button type="button" className="cl-button" onClick={jump}>개강일 및 등록 가능 여부 확인하기 <span>→</span></button><small>개인별 학력과 이수내역에 맞춘 무료 상담</small></div>
      </section>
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
    {!resultMode && showFixed && <div className="cl-fixed"><button className="cl-button" onClick={jump}>개강일 및 등록 가능 여부 확인 →</button></div>}
  </div>;
}
