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
const screenFallbacks: Record<ScreenFile, PosterFile> = {
  "screens/semester.webp": "07-academic-system.png",
  "screens/safety.webp": "08-safety-check.png",
  "screens/administration.webp": "09-administration.png",
  "screens/practice-map.webp": "10-practice-map.png",
  "screens/jobs.webp": "11-employment.png",
};

function ScreenPreview({ file, eager }: { file: ScreenFile; eager: boolean }) {
  const [stage, setStage] = useState(0);
  if (stage >= 2) return <span className="cl-campaign-screen-unavailable">이미지를 불러오지 못했습니다.<br/>실제 서비스 체험에서 확인할 수 있습니다.</span>;
  const fallback = screenFallbacks[file];
  return <img className="cl-real-screen" src={supportImageRoot + (stage === 0 ? file : fallback)}
    alt={stage === 0 ? screenFiles[file] + " 실제 화면 예시" : supportPosters[fallback].alt}
    loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setStage(current => current + 1)} />;
}

function PreviewImage({file, eager = false}: {file: PreviewFile; eager?: boolean}) {
  return isScreen(file)
    ? <ScreenPreview key={file} file={file} eager={eager} />
    : <SupportPoster file={file} eager={eager} />;
}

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

const campaignRoot = supportImageRoot + "campaign/";
const campaignPhotos = {
  hero: "01-hero.webp", online: "02-online-study.webp", seminar: "03-seminar.webp",
  practice: "04-field-practice.webp", admin: "05-administration.webp", cohort: "06-cohort.webp",
} as const;
type CampaignPhoto = keyof typeof campaignPhotos;

function CampaignPhoto({ photo, alt, eager = false, className }: {
  photo: CampaignPhoto; alt: string; eager?: boolean; className?: string;
}) {
  return <img className={className} src={campaignRoot + campaignPhotos[photo]}
    alt={alt} width={724} height={362} loading={eager ? "eager" : "lazy"} decoding="async"
    fetchPriority={eager ? "high" : "auto"} />;
}

const innovationChanges: ReadonlyArray<{
  title: string; before: string; after: string; detail: string; highlights: readonly string[];
  photo: CampaignPhoto; file: PreviewFile; modal: SupportModal; action: string;
}> = [
  {
    title: "자격증 신청 예상일",
    before: "상담을 받아야만 언제 취득할 수 있는지 알 수 있었나요?",
    after: "행정절차까지 포함한 예상일을 확인하세요.",
    detail: "최종학력과 기존 이수내역을 기준으로 수업·실습·행정절차를 반영한 개인별 최단 취득 과정을 안내합니다.",
    highlights: ["수업기간과 신청 가능일 구분", "개인별 자격증 신청 예상일"],
    photo: "hero", file: "screens/semester.webp", modal: "certificate", action: "내 자격증 신청 예상일 확인",
  },
  {
    title: "학사관리 · 설계 안전검사",
    before: "내 학습 일정이 궁금할 때마다 담당자의 답변을 기다리시나요?",
    after: "처음부터 마지막까지 내 과정이 한눈에.",
    detail: "학기별 과목과 진행현황, 실습 및 행정절차 일정을 직접 확인하고 입력된 학습설계의 누락·중복 여부를 점검합니다.",
    highlights: ["학기별 일정과 전체 진행현황", "필수과목·중복과목 설계 안전검사"],
    photo: "online", file: "screens/safety.webp", modal: "portal", action: "학사관리시스템 체험",
  },
  {
    title: "실습배정지원센터",
    before: "실습기관 목록을 받고 직접 연락해서 구하고 계신가요?",
    after: "내 거주지와 일정에 맞춰 실습을 준비합니다.",
    detail: "학습자·실습교육원·실습기관의 가능 일정을 조율하고 거주지 인근 대면세미나 교육원과 실습기관 배정을 지원합니다.",
    highlights: ["대면세미나와 기관실습 각각 확인", "거주지·희망 일정 고려"],
    photo: "practice", file: "screens/practice-map.webp", modal: "practice", action: "내 주변 실습기관 확인",
  },
  {
    title: "행정절차 일정 관리",
    before: "수업을 다 마치고도 복잡한 서류와 신청 일정을 혼자 챙기시나요?",
    after: "마지막 신청까지 필요한 절차를 확인하세요.",
    detail: "학습자등록, 학점인정신청, 학위신청(해당자), 자격증 신청의 개인별 일정을 확인해 불필요한 지연을 예방합니다.",
    highlights: ["내게 필요한 신청 절차 확인", "개인별 행정 일정과 진행 여부 확인"],
    photo: "admin", file: "screens/administration.webp", modal: "portal", action: "행정절차 관리 체험",
  },
  {
    title: "실시간 취업정보",
    before: "자격증을 취득하면 언제, 어디에서 일할 수 있을까요?",
    after: "준비하는 동안 내 지역 채용공고를 확인하세요.",
    detail: "고용24 연동 사회복지 분야 채용공고와 지역별 사회복지시설·공공기관의 일자리 정보를 확인합니다. 채용정보 제공 서비스입니다.",
    highlights: ["거주지 주변 채용공고", "사회복지 분야 일자리 정보"],
    photo: "cohort", file: "screens/jobs.webp", modal: "jobs", action: "내 주변 채용정보 확인",
  },
];

const innovationFaq: ReadonlyArray<{
  question: string; answer: string; action: string; modal?: SupportModal;
}> = [
  { question: "자격증을 언제 취득할 수 있을까요?", answer: "수업기간뿐 아니라 실습과 행정절차까지 반영한 개인별 자격증 신청 예상일을 확인하세요.", action: "신청 예상일 확인", modal: "certificate" },
  { question: "일이나 육아를 병행할 수 있을까요?", answer: "기수별 30명 정원제로 운영하며, 온라인 수업 이용 방법과 주요 학습 일정을 안내하고 실습·행정절차까지 함께 준비합니다. 실제 교육과정의 이수 요건은 충족해야 합니다.", action: "개인별 취득 과정 안내받기" },
  { question: "전체 취득비용은 얼마나 들까요?", answer: "최종학력과 기존 이수내역에 따라 필요한 과목 및 비용이 달라집니다. 전문 학습담당자의 개인별 학습설계와 함께 안내받으실 수 있습니다.", action: "개인별 비용 안내받기" },
  { question: "다른 교육기관과 어떤 차이가 있나요?", answer: "동일한 자격기준을 바탕으로 전문 학습담당자의 관리에 자체 개발한 차세대 통합 학습관리 시스템을 더했습니다. 취득 과정과 일정을 직접 확인하고 학습설계를 점검할 수 있습니다.", action: "실제 관리 시스템 확인", modal: "portal" },
  { question: "어떤 관리를 받을 수 있나요?", answer: "학기별 학습현황, 설계 안전검사, 실습 배정현황, 행정절차와 자격증 신청 예상일까지 직접 확인할 수 있습니다.", action: "24시간 무료 체험", modal: "portal" },
  { question: "실습이 걱정돼요.", answer: "거주지와 희망 일정에 맞춰 대면세미나 교육원과 실습기관을 탐색하고 배정을 지원합니다.", action: "실습기관 찾기", modal: "practice" },
  { question: "취득 후 어디에서 일할 수 있을까요?", answer: "고용24 연동 지역별 사회복지시설 및 공공기관 채용정보를 직접 확인할 수 있습니다.", action: "채용정보 확인", modal: "jobs" },
];

// Native horizontal scroll-snap: every slide remains mounted.
function useCampaignSlides(count: number) {
  const [active, setActive] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const select = (index: number) => {
    const track = viewport.current;
    const next = Math.max(0, Math.min(count - 1, index));
    const card = track?.children.item(next);
    if (!track || !card) return;
    const left = track.scrollLeft + card.getBoundingClientRect().left - track.getBoundingClientRect().left;
    track.scrollTo({ left, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const sync = () => {
    const track = viewport.current;
    if (!track) return;
    let nearest = 0, distance = Infinity;
    const origin = track.getBoundingClientRect().left;
    Array.from(track.children).forEach((card, index) => {
      const delta = Math.abs(card.getBoundingClientRect().left - origin);
      if (delta < distance) { nearest = index; distance = delta; }
    });
    setActive(nearest);
  };
  const go = (step: number) => select(active + step);
  return { active, viewport, select, sync, go };
}

const heroScenes: ReadonlyArray<{ photo: CampaignPhoto; file: ScreenFile; title: string; desc: string; icon: string }> = [
  { photo: "hero", file: "screens/semester.webp", title: "학습부담 감소", desc: "개인별 수업 일정 안내", icon: "▤" },
  { photo: "online", file: "screens/safety.webp", title: "취득 과정 점검", desc: "학습설계 안전검사", icon: "✓" },
  { photo: "practice", file: "screens/practice-map.webp", title: "실습기관 안내", desc: "거주지와 일정 고려", icon: "⌖" },
];

export function BrandConsultationHero({ onConsultation }: { onConsultation?: () => void }) {
  const slides = useCampaignSlides(heroScenes.length);
  const consult = onConsultation
    ? <button className="cl-next-button cl-campaign-cta" type="button" onClick={onConsultation}>내 취득 과정 상담하기 <span aria-hidden="true">→</span></button>
    : <a className="cl-next-button cl-campaign-cta" href="/consultation">내 취득 과정 상담하기 <span aria-hidden="true">→</span></a>;
  return <header className="cl-next-hero cl-campaign-hero">
    <div className="cl-next-masthead">
      <a href="/employment-center"><img src={campaignRoot + "brand-logo.webp"} alt="" width={46} height={44}/>사회복지 통합지원센터</a>
      {onConsultation ? <button type="button" onClick={onConsultation}>상담 신청</button> : <a className="cl-campaign-nav-cta" href="/consultation">상담 신청</a>}
    </div>
    <div className="cl-campaign-hero-layout">
      <div className="cl-next-hero-copy">
        <p className="cl-next-eyebrow">차세대 통합 학습관리 시스템</p>
        <h1>학습은 더 편하게,<br/><em>자격증은 최단기간으로.</em></h1>
        <p className="cl-next-lead">사회복지사 2급, 시작부터 자격증 신청까지.<br/>내 모든 과정을 한눈에 확인하는 학습관리.</p>
        <p className="cl-next-note">개인별 학력 및 이수내역에 따른 취득 과정 설계</p>
      </div>
      <div className="cl-campaign-hero-slider" role="region" aria-roledescription="슬라이더" aria-label="학습관리 주요 특징">
        <div className="cl-campaign-hero-track cl-campaign-snap" ref={slides.viewport} onScroll={slides.sync} tabIndex={0}
          onKeyDown={e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); slides.go(e.key === "ArrowLeft" ? -1 : 1); } }}>
          {heroScenes.map((scene, index) => <div className="cl-campaign-hero-visual" key={scene.photo} aria-label={scene.title}>
            <CampaignPhoto photo={scene.photo} alt={scene.title + " 관련 중장년 학습자 연출 이미지"} eager={index === 0} />
            <div className="cl-campaign-hero-device"><PreviewImage file={scene.file} eager={index === 0}/></div>
            <div className="cl-campaign-hero-caption">{scene.title}<small>{scene.desc}</small></div>
          </div>)}
        </div>
        <div className="cl-campaign-hero-controls">
          <button type="button" onClick={() => slides.go(-1)} disabled={slides.active === 0} aria-label="이전 사진">← 이전</button>
          <span aria-live="polite">{slides.active+1} / {heroScenes.length}</span>
          <div className="cl-campaign-dots" aria-label="사진 선택">
            {heroScenes.map((scene,index) => <button type="button" key={scene.photo} onClick={() => slides.select(index)} aria-label={scene.title} aria-current={slides.active === index ? "true" : undefined}><span/></button>)}
          </div>
          <button type="button" onClick={() => slides.go(1)} disabled={slides.active === heroScenes.length-1} aria-label="다음 사진">다음 →</button>
        </div>
      </div>
    </div>
    <div className="cl-campaign-benefits" aria-label="통합 학습관리의 주요 특징">
      {heroScenes.map((scene,index)=>
        <button type="button" key={scene.title} aria-pressed={slides.active === index} onClick={() => slides.select(index)}>
          <span aria-hidden="true">{scene.icon}</span><strong>{scene.title}</strong><small>{scene.desc}</small>
        </button>
      )}
    </div>
    <figure className="cl-next-film">
      <video src="/videos/welfareon-brand-final.mp4" poster={campaignRoot + "brand-video-poster.webp"} playsInline controls preload="metadata"
        aria-label="사회복지 통합지원센터 공식 브랜드 소개 영상">
        영상 재생을 지원하지 않는 브라우저입니다.
        <a href="/videos/welfareon-brand-final.mp4">브랜드 영상 열기</a>
      </video>
      <figcaption>학습자의 불편함에서 시작된 혁신 <span>51초 브랜드 영상</span></figcaption>
    </figure>
    <div className="cl-campaign-hero-actions">{consult}<a className="cl-campaign-more" href="#welfareon-innovation">무엇이 달라졌나요? ↓</a></div>
  </header>;
}

function InnovationCarousel({ onOpen, onPreview }: {
  onOpen: (kind: SupportModal) => void;
  onPreview: (file: PreviewFile) => void;
}) {
  const count = innovationChanges.length;
  const { active, viewport, select, sync, go } = useCampaignSlides(count);
  return <div className="cl-campaign-carousel" role="region" aria-roledescription="슬라이더" aria-label="학습관리 다섯 가지 변화">
    <div className="cl-campaign-slider-bar">
      <span>좌우로 넘겨서 확인하세요</span>
      <div className="cl-campaign-slider-arrows">
        <button type="button" onClick={() => go(-1)} disabled={active === 0} aria-label="이전 기능">←</button>
        <strong aria-live="polite">{active+1} / {count}</strong>
        <button type="button" onClick={() => go(1)} disabled={active === count-1} aria-label="다음 기능">→</button>
      </div>
    </div>
    <div ref={viewport} className="cl-campaign-slide-wrap cl-campaign-snap" onScroll={sync} tabIndex={0}
      onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); go(e.key === "ArrowLeft" ? -1 : 1); } }}>
      {innovationChanges.map((item,index) => <article className="cl-campaign-slide" key={item.title} aria-label={`${index+1}/${count} ${item.title}`}>
        <div className="cl-campaign-slide-title">
          <h3>{item.title}</h3>
          <p>{item.before}</p>
        </div>
        <div className="cl-campaign-slide-visual">
          <CampaignPhoto photo={item.photo} alt={item.title + " 관련 연출 이미지"}/>
          <button type="button" className="cl-campaign-device" onClick={() => onPreview(item.file)} aria-label={item.title + " 실제 화면 확대"}>
            <PreviewImage file={item.file}/><span>실제 화면 확대 ↗</span>
          </button>
        </div>
        <div className="cl-campaign-slide-copy">
          <strong>{item.after}</strong><p>{item.detail}</p>
          <ul className="cl-campaign-highlights">{item.highlights.map(point => <li key={point}>{point}</li>)}</ul>
          <button type="button" className="cl-next-button" onClick={() => onOpen(item.modal)}>{item.action} <span aria-hidden="true">→</span></button>
        </div>
      </article>)}
    </div>
    <div className="cl-campaign-controls">
      <button type="button" onClick={() => go(-1)} disabled={active === 0} aria-label="이전 기능">← 이전</button>
      <div className="cl-campaign-dots" aria-label="기능 선택">
        {innovationChanges.map((entry, index) => <button type="button" key={entry.title} onClick={() => select(index)} aria-label={entry.title} aria-current={index === active ? "true" : undefined}><span /></button>)}
      </div>
      <button type="button" onClick={() => go(1)} disabled={active === count-1} aria-label="다음 기능">다음 →</button>
    </div>
    <p className="cl-campaign-count" aria-live="polite">{active + 1} / {count} · {innovationChanges[active]?.title}</p>
    <div className="cl-campaign-selectors" aria-label="모든 기능">
      {innovationChanges.map((entry,index) => <button type="button" key={entry.title} aria-pressed={active === index} onClick={() => { select(index); viewport.current?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" }); }}>
        <CampaignPhoto photo={entry.photo} alt=""/>
        <span>{entry.title}</span>
      </button>)}
    </div>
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
    <div className="cl-next-story">
      <section className="cl-next-section" data-reveal>
        <div className="cl-next-heading">
          <h2>자격증은 같아도,<br/>학습관리에는 차이가 있습니다.</h2>
          <p>사회복지사 2급은 보건복지부 소관 국가자격증으로 동일한 법정 자격요건을 충족해야 합니다.</p>
        </div>
        <div className="cl-campaign-qualification">
          <div><strong>전문학사 이상</strong><span aria-hidden="true">+</span><strong>사회복지 관련 17과목</strong></div>
          <p>전문대학 졸업 이상의 학력 · 이론 16과목 + 실습 1과목</p>
        </div>
        <p className="cl-next-note cl-next-center">2020년 이후 개정법 적용 대상자 기준. 기존 이수내역 및 적용 기준에 따라 달라질 수 있습니다.</p>
        <div className="cl-campaign-qual-grid">
          {([
            ["online","이론수업","온라인으로 필요한 이론과목을 이수합니다."],
            ["seminar","대면 실습세미나","수업을 듣는 곳 · 실습교육원에서 교수님의 지도와 실습 관련 수업을 받습니다."],
            ["practice","기관실습 160시간","현장 실무를 경험하는 곳 · 선정된 사회복지 실습기관에서 진행합니다."],
            ["admin","행정절차","학습자등록, 학점인정신청, 학위신청(해당자), 자격증 신청 일정을 확인합니다."],
          ] as const).map(([photo,title,desc]) => <article key={photo}>
            <CampaignPhoto photo={photo} alt={title + " 연출 이미지"}/>
            <div><h3>{title}</h3><p>{desc}</p></div>
          </article>)}
        </div>
        <div className="cl-campaign-seminar-note"><strong>대면세미나와 현장실습은 서로 다릅니다.</strong><p>대면세미나는 실습교육원에서 수업을 듣는 과정, 현장실습은 지정된 기관에서 실무를 경험하는 과정입니다.</p></div>
        <div className="cl-next-flow">
          {["이론수업","현장실습","행정절차","자격증 신청"].map((label,i)=><div key={label}><span>{label}</span>{i<3&&<b aria-hidden="true">→</b>}</div>)}
        </div>
        <p className="cl-next-center">필요한 이론수업, 실습, 행정절차를 완료한 후 한국사회복지사협회를 통해 자격증 발급을 신청합니다.</p>

      </section>
      <section className="cl-next-section cl-next-soft" data-reveal>
        <div className="cl-next-heading"><h2>수강료는 비교할 수 있지만,<br/>관리의 수준은 어떻게 확인하시나요?</h2><p>학습담당자의 관리 역량은 학습과 취득 일정에 큰 영향을 미칩니다. 하지만 등록 전에는 실제로 어떤 관리를 받을지 알기 어렵습니다.</p></div>
        <div className="cl-campaign-safety">
          <div className="cl-campaign-safety-photo">
            <CampaignPhoto photo="admin" alt="학습 일정을 수기로 확인하는 연출 이미지"/>
            <div><span>기존 관리 방식</span><strong>직접 확인하기<br/>어려웠던 내 일정</strong></div>
          </div>
          <div className="cl-next-message">
          <h3>1~2년이라는 소중한 시간.</h3>
          <p>담당자를 믿고 진행해야 한다면, 최소한의 안전장치는 있어야 하지 않을까요?</p>
          <strong>학습자가 직접 관리할 필요는 없습니다.<br/>하지만 필요할 때 직접 확인할 수는 있어야 합니다.</strong>
          <p className="cl-next-note">취득기간은 개인별 학력, 이수내역, 일정에 따라 달라집니다.</p>
          </div>
        </div>
      </section>
      <section className="cl-next-section cl-next-dark" data-reveal>
        <div className="cl-next-heading"><p className="cl-next-eyebrow">차세대 통합 학습관리 시스템</p><h2>“잘 관리해 주겠지”에서<br/><em>“잘 관리해 주고 있네”로.</em></h2><p>전문 학습담당자의 세심한 관리에 시스템이라는 안전장치를 더했습니다.</p></div>
        <div className="cl-campaign-system-proof">
          <CampaignPhoto photo="online" alt="집에서 온라인 학습을 진행하는 연출 이미지"/>
          <button className="cl-campaign-device" type="button" onClick={()=>setPreviewFile("screens/safety.webp")} aria-label="학습설계 안전검사 실제 화면 확대"><PreviewImage file="screens/safety.webp"/><span>안전검사 실제 화면 확대 ↗</span></button>
        </div>
        <div className="cl-next-principles">
          <article><strong>담당자는 관리하고</strong><p>개인별 학습설계와 일정을 세심하게 챙깁니다.</p></article>
          <article><strong>시스템은 검증하고</strong><p>입력된 학습설계의 요건과 누락·중복 여부를 점검합니다.</p></article>
          <article><strong>학습자는 직접 확인합니다</strong><p>시작부터 마지막까지 자신의 취득 과정을 확인합니다.</p></article>
        </div>
      </section>
      <section id="welfareon-innovation" className="cl-next-section cl-next-changes" data-reveal>
        <div className="cl-next-heading"><h2>무엇이 달라졌을까요?</h2><p>학습자의 불편함에서 시작된 다섯 가지 변화.<br/>원하는 기능을 선택해 실제 관리 방법을 확인하세요.</p></div>
        <InnovationCarousel onOpen={kind=>void openModal(kind)} onPreview={setPreviewFile}/>
        <p className="cl-next-note">신청 예상일은 정상 이수 및 행정절차 완료를 전제로 합니다. 검사 결과는 입력 및 확인된 자료를 기준으로 하며 최종 자격요건 확인이 필요합니다. 실습 배정은 기관 모집과 일정에 따라 달라집니다.</p>
      </section>
      <section className="cl-next-section cl-next-soft" data-reveal>
        <div className="cl-next-heading"><h2>더 많은 학습자보다,<br/>한 분 한 분을 더 세심하게.</h2><p>많은 인원을 동시에 관리하면 개인별 과정을 꼼꼼히 확인하기 어려워질 수 있습니다. 관리 품질을 위해 기수별 모집 정원을 제한합니다.</p></div>
        <div className="cl-next-cohort cl-campaign-cohort"><div><CampaignPhoto photo="cohort" alt="중장년 학습자 모임 연출 이미지"/><div className="cl-campaign-cohort-number"><span>기수별 관리 정원</span><strong>30<small>명</small></strong></div></div><div><h3>등록 학습자에게 전체 관리 서비스를 제공합니다.</h3><ul>{["개인별 학습설계 및 수업 일정 관리","학사관리시스템과 학습설계 안전검사","실습교육원·기관 배정 지원","행정절차 및 자격증 신청 안내","사회복지 분야 채용정보"].map(t=><li key={t}>{t}</li>)}</ul><p>별도의 관리비용 없이 제공됩니다.</p><small>정원 마감 시 다음 개강반으로 안내합니다.</small></div></div>
      </section>
      <section className="cl-next-section cl-next-dark" data-reveal>
        <div className="cl-next-heading"><h2>관리를 잘한다는 말보다,<br/>직접 확인할 수 있는 관리.</h2><p>등록 전 실제 서비스 화면과 관리 방식을 확인하고 결정하세요.</p></div>
        <div className="cl-next-trial"><strong>24시간 무료 체험</strong><p>최초 체험 시작 후 24시간 동안 조회용 테스트 계정으로 확인할 수 있습니다.</p><button type="button" className="cl-next-button" onClick={()=>void openModal("portal")}>학사관리시스템 체험하기 <span aria-hidden="true">→</span></button></div>
      </section>
      <section className="cl-next-section" data-reveal>
        <div className="cl-next-heading"><h2>어떤 부분이 궁금하신가요?</h2></div>
        <div className="cl-next-faq">{innovationFaq.map(item=><details key={item.question}><summary>{item.question}</summary><div><p>{item.answer}</p>{item.modal ? <button className="cl-next-link" type="button" onClick={()=>void openModal(item.modal!)}>{item.action} →</button> : onConsultation ? <button className="cl-next-link" type="button" onClick={onConsultation}>{item.action} →</button> : <a className="cl-next-link" href="/consultation">{item.action} →</a>}</div></details>)}</div>
      </section>
      <section className="cl-next-section cl-next-soft" data-reveal>
        <div className="cl-next-heading"><h2>안전한 등록은 직접 확인하는 것부터.</h2><p>평가인정 교육원과 수강과목을 확인하고 교육원 공식 홈페이지에서 직접 결제하세요. 담당자의 개인계좌로 입금하지 않습니다.</p></div>
        <div className="cl-next-safe-links"><a className="cl-next-link" href={cbInstitution} target="_blank" rel="noopener noreferrer">평가인정 교육원 확인 ↗</a><a className="cl-next-link" href="https://www.welfare.net/lic" target="_blank" rel="noopener noreferrer">한국사회복지사협회 자격관리센터 ↗</a></div>
      </section>
      <section className="cl-next-section cl-next-dark cl-next-final" data-reveal>
        <div className="cl-next-heading"><h2>학습자의 불편함에서<br/>시작된 혁신.</h2><p>사회복지 통합지원센터<br/>나에게 필요한 과목과 취득 과정부터 확인해 보세요.</p></div>
        {onConsultation ? <button className="cl-next-button" type="button" onClick={onConsultation}>개인별 취득 과정 안내받기 →</button> : <a className="cl-next-button" href="/consultation">개인별 취득 과정 안내받기 →</a>}
        <p className="cl-next-note">상담 신청은 교육과정 등록과 별개입니다. 인물 사진은 이해를 돕기 위한 AI 연출 이미지입니다.</p>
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
  const [showFixed, setShowFixed] = useState(false);
  useEffect(() => {
    if (resultMode) { setShowFixed(false); return; }
    const update = () => setShowFixed(Boolean(form.current && form.current.getBoundingClientRect().top > window.innerHeight - 100));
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
      <section><BrandConsultationHero onConsultation={jump} /></section>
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
    {!resultMode && showFixed && <div className="cl-fixed"><button className="cl-button" type="button" onClick={jump}>상담 신청하기 →</button></div>}
  </div>;
}
