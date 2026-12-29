import ConsultationForm, { type PreStudyConsultation } from "@/components/ConsultationForm";
import ConsultationPage from "@/pages/ConsultationPage";
import WelfareDevelopmentStoryPage from "@/pages/WelfareDevelopmentStoryPage";
import FreeEducationPage from "@/components/FreeEducationPage";
import { useEffect, useMemo, useRef, useState } from "react";
import PrivateCertificateSupportDialog from "@/components/PrivateCertificateSupportDialog";
import SocialWelfareNewsSection from "@/components/SocialWelfareNewsSection";
import SocialWelfarePressSection from "@/components/SocialWelfarePressSection";
import SocialWelfareReviewSection from "@/components/SocialWelfareReviewSection";
import SocialWelfareLinksSection from "@/components/SocialWelfareLinksSection";
import SocialWelfareSocialLinks from "@/components/SocialWelfareSocialLinks";
import AcquisitionPreparationTools from "@/components/AcquisitionPreparationTools";
import { trpc } from "@/lib/trpc";
import EmploymentKakaoMap, {
  type EmploymentMapJob,
} from "@/components/EmploymentKakaoMap";

import PracticeKakaoMap, {
  loadKakao as loadPracticeKakao,
} from "@/components/PracticeKakaoMap";
import WelfareAnonymousQuestions from "@/components/WelfareAnonymousQuestions";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Clock3,
  ExternalLink,
  LocateFixed,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
  Home,
  Wallet,
  GraduationCap,
  FileText,
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  BookOpen,
  ShieldCheck,
  MessageCircle,
     MapPinned,
    HeartHandshake,
  Calculator,
  Sparkles,
} from "lucide-react";


const BANNER = "/images/employment/practice-banner.png";
const PRACTICE_BANNER =
  "/images/employment-center/a_clean_banner_style_image_matching_the_style_left.png";
const PRACTICE_URL = "https://narangedu.liveklass.com/classes/257714";
const COMPANY_IMAGE = "/images/employment/company-default.png";
const HERO_BANNER =
  "/images/employment-center/social-welfare-hero-bg.png";
const JOBS_HERO_BANNER =
  "/images/employment-center/employment-hero-worker.png";

const CENTER_LOGO =
  "/images/employment-center/social-welfare-logo.png";
const CENTER_SYMBOL = "/images/employment-center/social-welfare-symbol-only.png";
const SESSION_KEY = "withone-employment-session";

const EMPLOYMENT_REPORT_NUMBER =
  "J1205020260016(서울북부 제2026-16호)";

const WAGE_ARREARS_URL =
  "https://www.moel.go.kr/info/defaulter/defaulterList.do";
const SUPPORT_PORTAL_SLUG = "with-one";

const SUPPORT_PORTAL_TOKEN_KEY =
  `student_portal_token:${SUPPORT_PORTAL_SLUG}`;

function readSupportPortalToken(): string {
  try {
    return (
      window.localStorage.getItem(
        SUPPORT_PORTAL_TOKEN_KEY
      ) || ""
    );
  } catch {
    return "";
  }
}

const TRIAL_DEVICE_STORAGE_KEY =
  "student_portal_trial_device:with-one";

function getEmploymentTrialDeviceToken(): string {
  const saved = window.localStorage.getItem(
    TRIAL_DEVICE_STORAGE_KEY
  );

  if (saved && /^[a-f0-9]{64}$/i.test(saved)) {
    return saved;
  }

  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);

  const token = Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");

  window.localStorage.setItem(
    TRIAL_DEVICE_STORAGE_KEY,
    token
  );

  return token;
}

const STUDENT_PORTAL_URL = "https://edu-crm-five.vercel.app/portal/with-one";
type Job = EmploymentMapJob & {
  employmentType?: string;
  registeredAt?: string;
  closesAt?: string;
  detailUrl?: string;
  occupationCode?: string;
  distanceKm?: number;

  source?: "work24" | "alio" | "welfare" | "nara";

  qualification?:
    | "preparing"
    | "certified"
    | "unknown";

  institution?:
    | "welfare"
    | "public"
    | "unknown";

  qualificationText?: string;
  dutyText?: string;
};

function readSession(): {token:string; expiresAt:number}|null {
  try { const data=JSON.parse(sessionStorage.getItem(SESSION_KEY)||"null"); return data?.token && data.expiresAt>Date.now()?data:null; } catch { return null; }
}
function shortDate(value?: string) { if (!value) return "미정"; const s=String(value); return s.length===8 && /^\d{8}$/.test(s)?`${s.slice(0,4)}.${s.slice(4,6)}.${s.slice(6,8)}`:s; }

type Section =
  | "home"
  | "jobs"
  | "funds"
  | "certificate"
    | "practice"
  | "practiceSupport"
  | "resume"
  | "consultation"
  | "compare"
  | "volunteer"
    | "salary"
  | "careerTest"
    | "benefits"
  | "freeEducation";
const SECTION_LABEL: Record<Section,string> = {
  home: "사회복지 통합지원센터", jobs: "일자리 찾기", funds: "지원금 찾기",
  certificate: "자격증 신청 예상일", practice: "실습기관 찾기", resume: "이력서·자기소개서",
  practiceSupport: "실습 배정 신청",
consultation: "사회복지사 2급 상담 신청",
  compare: "학습관리 서비스 비교",
    volunteer: "봉사활동 찾기",
  salary: "급여·호봉 정보",
  careerTest: "사회복지사 진로·성향 테스트",
benefits: "자격증 활용백과",
freeEducation: "무료 직무교육 찾기",
};
const CERTIFICATE_CARD = {
  key: "certificate" as const,
  icon: CalendarDays,
  title: "자격증 신청 예상일",
  sub: "내 상황에 맞춰 확인",
  tint: "bg-indigo-50 text-indigo-600",
};

const MAIN_CARDS = [
  {
    key: "freeEducation" as Section,
    icon: GraduationCap,
    title: "무료 직무교육 찾기",
    sub: "사회복지 관련 무료 교육정보",
    tint: "bg-blue-50 text-blue-600",
  },
    {
    key: "practiceSupport" as Section,
    icon: MapPinned,
    title: "실습 배정 신청",
    sub: "실습교육원·실습기관 배정",
    tint: "bg-teal-50 text-teal-600",
  },
  {
    key: "consultation" as Section,
    icon: MessageCircle,
    title: "무료 상담 신청하기",
    sub: "사회복지사 2급 취득 상담",
    tint: "bg-rose-50 text-rose-600",
  },
  {
    key: "benefits" as Section,
    icon: BookOpen,
    title: "자격증 활용백과",
    sub: "추가 자격·교육 단축·창업",
    tint: "bg-indigo-50 text-indigo-600",
  },
  {
    key: "funds" as Section,
    icon: Wallet,
    title: "지원금 찾기",
    sub: "관련 지원제도 확인",
    tint: "bg-amber-50 text-amber-600",
  },
  {
    key: "salary" as Section,
    icon: Calculator,
    title: "급여·호봉 정보",
    sub: "급여표 및 예상 월급 확인",
    tint: "bg-emerald-50 text-emerald-600",
  },
  {
    key: "volunteer" as Section,
    icon: HeartHandshake,
    title: "봉사활동 찾기",
    sub: "나에게 맞는 봉사활동",
    tint: "bg-rose-50 text-rose-600",
  },
];

const STUDENT_CARDS = [
  {
    key: "practice" as Section,
    icon: MapPinned,
    title: "실습기관 찾기",
    sub: "실습기관 조회 및 배정 지원",
    tint: "bg-teal-50 text-teal-600",
  },
  {
    key: "jobs" as Section,
    icon: BriefcaseBusiness,
    title: "일자리 찾기",
    sub: "내 주변 사회복지 채용정보",
    tint: "bg-blue-50 text-blue-600",
  },
  {
    key: "academic" as const,
    icon: ShieldCheck,
    title: "학사관리시스템",
    sub: "개인별 학사일정 및 취득요건",
    tint: "bg-blue-50 text-blue-600",
  },
  {
    key: "privateCertificate" as const,
    icon: GraduationCap,
    title: "취업 연계 자격증",
    sub: "사회복지사 2급 + 추가 자격증",
    tint: "bg-amber-50 text-amber-600",
  },
  {
    key: "resume" as Section,
    icon: FileText,
    title: "이력서·자기소개서",
    sub: "서비스 준비 중입니다",
    tint: "bg-purple-50 text-purple-600",
  },
];

const CARDS = [
  ...MAIN_CARDS,
  CERTIFICATE_CARD,
  ...STUDENT_CARDS.filter(
    (card): card is typeof card & { key: Section } =>
      card.key !== "academic" &&
      card.key !== "privateCertificate"
  ),
  {
    key: "careerTest" as Section,
    icon: Sparkles,
    title: "진로·성향 테스트",
    sub: "나에게 맞는 사회복지 분야",
    tint: "bg-violet-50 text-violet-600",
  },
];

const todayKorea = () => new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
function SectionShell({children}: {children:React.ReactNode}) { return <div className="space-y-4 px-4 pb-24 pt-5">{children}</div>; }
function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-700">{label}</span>{children}</label>; }
const inputStyle="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-blue-500";


function CertificateWizard({ dateOnly = false }: { dateOnly?: boolean } = {}) {
    type Education =
    | "중졸"
    | "고졸"
    | "중퇴"
    | "2년제"
    | "3년제"
    | "4년제"
    | "대학원";

  type StudyStatus =
    | "none"
    | "yes"
    | "unknown";

  type CreditStatus =
    | "none"
    | "known"
    | "unknown";

  type CompletedSubject = {
    subjectName: string;
    completionYear: number | null;
  };

  const [step, setStep] = useState(0);

const [consultationOpen, setConsultationOpen] =
  useState(false);

const [preStudyPlan, setPreStudyPlan] =
  useState<PreStudyConsultation | null>(null);

  const [education, setEducation] =
    useState<Education | "">("");

  const [previousStudy, setPreviousStudy] =
    useState<StudyStatus>("none");

  const [completedSubjects, setCompletedSubjects] =
    useState<CompletedSubject[]>([]);

  const [hasOtherSubjects, setHasOtherSubjects] =
    useState(false);

  const [creditStatus, setCreditStatus] =
    useState<CreditStatus>("none");

  const [existingCredits, setExistingCredits] =
    useState({
      major: 0,
      liberal: 0,
      general: 0,
    });

  type CertificateAcquisitionPeriod =
  | "before"
  | "after"
  | "unknown";

const [certificateStatus, setCertificateStatus] =
  useState<"none" | "yes" | "unknown">("none");

const [certificateSearch, setCertificateSearch] =
  useState("");

const [certificates, setCertificates] = useState<
  {
    id: string;
    name: string;
    acquisitionPeriod: CertificateAcquisitionPeriod;
  }[]
>([]);
  const certificateQuery = trpc.socialWorkerGuide.searchCertificates.useQuery(
    {query: certificateSearch.trim()}, {enabled: step === 4 && certificateSearch.trim().length > 0, retry:false}
  );
  const [startDate, setStartDate] =
    useState(todayKorea);

  const isHighSchool =
    education === "고졸" ||
    education === "중퇴";

  const subjectQuery =
    trpc.socialWorkerGuide.getSubjectOptions.useQuery(
      undefined,
      {
        enabled: step === 2,
        retry: false,
        refetchOnWindowFocus: false,
      }
    );

const selectedSubjectCredits = completedSubjects.reduce(
  (sum, subject) => {
    const matched = [
      ...(subjectQuery.data?.requiredSubjects ?? []),
      ...(subjectQuery.data?.electiveSubjects ?? []),
    ].find(s => s.subjectName === subject.subjectName);

    return sum + (matched?.credits ?? 0);
  },
  0
);

const additionalCreditTotal =
  creditStatus === "known"
    ? existingCredits.major +
      existingCredits.liberal +
      existingCredits.general
    : 0;

const totalExistingCredits =
  selectedSubjectCredits + additionalCreditTotal;

  const calculation =
    trpc.socialWorkerGuide.calculatePersonal.useMutation();

  const result = calculation.data;

  const educationOptions: {
    value: Education;
    label: string;
  }[] = [
    {
      value: "중졸",
      label: "중학교 졸업 이하",
    },
    {
      value: "고졸",
      label: "고등학교 졸업 (검정고시 포함)",
    },
    {
      value: "2년제",
      label: "2년제 전문대학 졸업",
    },
    {
      value: "3년제",
      label: "3년제 전문대학 졸업",
    },
    {
      value: "4년제",
      label: "4년제 대학교 졸업",
    },
    {
      value: "대학원",
      label: "대학원 졸업",
    },
    {
      value: "중퇴",
      label: "대학교 중퇴",
    },
  ];

  const titles = [
    "최종학력을 선택해 주세요",
    "사회복지사 2급 관련 과목을 수강하신 적이 있으실까요?",
    isHighSchool
  ? "기존 이수과목 및 보유학점을 확인해 주세요"
  : "이수하신 과목을 선택해 주세요",
    "학점인정 가능한 자격증을 보유하고 계신가요?",
    "보유 자격증을 등록해 주세요",
    "언제부터 시작하실 예정인가요?",
    "자격증 신청 예상일",
  ];

    const optionClass =
    "flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4 text-left text-sm font-bold text-slate-900 transition-colors hover:border-blue-500 hover:bg-blue-50";

  const nextButtonClass =
    "w-full rounded-xl bg-blue-600 py-3.5 text-sm font-bold text-white disabled:opacity-40";

  const selectEducation = (value: Education) => {
    setEducation(value);
    setPreviousStudy("none");
    setCompletedSubjects([]);
    setHasOtherSubjects(false);
    setCreditStatus("none");

    setExistingCredits({
      major: 0,
      liberal: 0,
      general: 0,
    });

    setCertificateStatus("none"); setCertificates([]); setCertificateSearch("");
    calculation.reset();

    setStep(value === "중졸" ? 0 : 1);
  };

  const selectPreviousStudy = (
    value: StudyStatus
  ) => {
    setPreviousStudy(value);
    setCompletedSubjects([]);
    setHasOtherSubjects(false);

    if (value === "yes" || isHighSchool) {
      setStep(2);
    } else {
      setStep(5);
    }
  };

  const toggleSubject = (subjectName: string) => {
    setCompletedSubjects(prev =>
      prev.some(s => s.subjectName === subjectName)
        ? prev.filter(s => s.subjectName !== subjectName)
        : [
            ...prev,
            {
              subjectName,
              completionYear: null,
            },
          ]
    );
  };

  const updateCompletionYear = (
    subjectName: string,
    year: number | null
  ) => {
    setCompletedSubjects(prev =>
      prev.map(subject =>
        subject.subjectName === subjectName
          ? {
              ...subject,
              completionYear: year,
            }
          : subject
      )
    );
  };

  const goBack = () => {
    if (step === 6) { calculation.reset(); setStep(5); }
    else if (step === 5) setStep(isHighSchool ? (certificateStatus === "yes" ? 4 : 3) : previousStudy === "yes" ? 2 : 1);
    else if (step === 4) setStep(3);
    else if (step === 3) setStep(2);
    else setStep(prev => Math.max(0, prev - 1));
  };

  const calculatePersonal = () => {
    if (!education || education === "중졸") return;

    calculation.reset();

    setStep(6);

    calculation.mutate({
      startDate,
      finalEducation: education,
      previousStudy,
      completedSubjects,
      creditStatus: isHighSchool
        ? creditStatus
        : "none",
      existingCredits:
        isHighSchool && creditStatus === "known"
          ? existingCredits
          : {
              major: 0,
              liberal: 0,
              general: 0,
            },
      hasOtherSubjects,
      creditInputMode: isHighSchool ? "additional" : "inclusive",
      certificateStatus:
  isHighSchool
    ? certificateStatus
    : "none",

certificates:
  isHighSchool && certificateStatus === "yes"
    ? certificates.map(c => ({
        id: c.id,
        acquisitionPeriod: c.acquisitionPeriod,
      }))
    : [],
    });
  };

  const needsDocumentReview =
    previousStudy === "unknown" ||
    creditStatus === "unknown" ||
    hasOtherSubjects ||
    completedSubjects.some(
      subject => subject.completionYear === null
    ) ||
    (isHighSchool && certificateStatus !== "none") ||
    Boolean(result?.requiresReview);

const buildPreStudyPlan = (): PreStudyConsultation | null => {
  if (!result || !education || education === "중졸") {
    return null;
  }

  const educationLabel =
    educationOptions.find(
      item => item.value === education
    )?.label ?? education;

  const lawLabel =
    result.lawVersion === "old"
      ? "구법"
      : result.lawVersion === "current"
        ? "신법"
        : "확인 필요";

  const previousStudyLabel =
    previousStudy === "yes"
      ? "있음"
      : previousStudy === "unknown"
        ? "잘 모르겠음"
        : "없음";

  const applicationDate =
    result.success &&
    result.expectedApplicationYear &&
    result.expectedApplicationMonth
      ? `${result.expectedApplicationYear}년 ${result.expectedApplicationMonth}월`
      : "개별 확인 필요";

  const subjects =
    completedSubjects.map(subject =>
      `${subject.subjectName}(${
        subject.completionYear ?? "연도 미확인"
      })`
    ).join(", ");

  const creditSummary =
    creditStatus === "known"
      ? `전공 ${existingCredits.major}, 교양 ${existingCredits.liberal}, 일반 ${existingCredits.general}학점`
      : creditStatus === "unknown"
        ? "잘 모르겠음"
        : "없음";

  const semesterSummary =
    result.semesters.map(semester =>
      `${semester.semesterLabel}: ${semester.startDate}~${semester.endDate} (${semester.subjectCount}과목)`
    ).join("\n");

  const planNotes = [
    "[사회복지통합지원센터 사전 학습설계]",
    `시작 예정일: ${startDate}`,
    `적용 기준: ${lawLabel}`,
    `기존 이수 여부: ${previousStudyLabel}`,
    `이수과목: ${subjects || "선택 없음"}`,

    ...(hasOtherSubjects
      ? ["기타 이수과목 있음"]
      : []),

    ...(isHighSchool
      ? [`추가 보유학점(선택 과목 제외): ${creditSummary}`, `자격증 보유 여부: ${certificateStatus}`, 
...certificates
  .filter(() => certificateStatus === "yes")
  .map(c =>
    `보유 자격증: ${c.name} / 취득 시기: ${
      c.acquisitionPeriod === "before"
        ? "2009년 3월 이전"
        : c.acquisitionPeriod === "after"
          ? "2009년 3월 이후"
          : "확인 필요"
    }`
  ),
 `자격증 추가 인정: ${result.certificateAnalysis?.applied?.name ?? "없음"} (${result.certificateAnalysis?.credits ?? 0}학점)`]
      : []),

...(isHighSchool && result.degreeRequirements
  ? [
      "",
      "[전문학사 학위요건 분석]",

      `전공학점: ${
        result.degreeRequirements.currentMajorCredits ?? "확인 필요"
      } / ${
        result.degreeRequirements.requiredMajorCredits
      }학점`,

      `교양학점: ${
        result.degreeRequirements.currentLiberalCredits ?? "확인 필요"
      } / ${
        result.degreeRequirements.requiredLiberalCredits
      }학점`,

      `일반학점: ${
        result.degreeRequirements.currentGeneralCredits ?? "확인 필요"
      }학점`,

      `자격증 추가 예상학점: ${
        result.certificateAnalysis?.general ?? 0
      }학점`,

      `총 보유 예상학점: ${
        result.degreeRequirements.currentTotalCredits ?? "확인 필요"
      } / ${
        result.degreeRequirements.requiredTotalCredits
      }학점`,
    ]
  : []),

...(isHighSchool &&
    certificateStatus === "yes" &&
    result.certificateAnalysis
  ? [
      "",
      "[자격증 인정학점 상세]",

      ...result.certificateAnalysis.candidates.map(c =>
        `${c.name}: ${c.credits}학점 / ${
          c.id === result.certificateAnalysis?.applied?.id
            ? "예상학점 반영"
            : "미반영"
        }`
      ),

      "※ 자격증 인정조건 및 증빙서류 확인 필요",
      "",
    ]
  : []),

    `인정 예상과목: ${result.completedSubjectCount}과목`,
    `남은 사회복지 과목: ${result.qualificationRemainingSubjectCount ?? "확인 필요"}`,
    `전체 남은 과목: ${result.remainingSubjectCount ?? "확인 필요"}`,
    `예상 학기: ${result.semesterCount ?? "확인 필요"}`,
    `자격증 신청 예상일: ${applicationDate}`,

    ...(semesterSummary
      ? ["[학기별 일정]", semesterSummary]
      : []),

    ...(needsDocumentReview
      ? ["※ 성적증명서 및 이수내역 확인 필요"]
      : []),

    "※ 회원 입력 기준 예상 설계",
  ].join("\n");

  return {
  finalEducation: educationLabel,
  notes: planNotes,
};
};

const openStudyConsultation = () => {
  const plan = buildPreStudyPlan();

  if (!plan) return;

  setPreStudyPlan(plan);
  setConsultationOpen(true);
};

const inlinePreStudyPlan =
  step === 6 ? buildPreStudyPlan() : null;

const renderRequirementProgress = (
  label: string,
  current: number | null,
  required: number | null,
  unit: string,
  remaining?: number | null,
) => {
  const known =
    current != null &&
    required != null &&
    required > 0;

  const percent = known
    ? Math.min(100, Math.max(0, current / required * 100))
    : 0;

  const missing =
    remaining ??
    (known ? Math.max(0, required - current) : null);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
        <span className="font-bold text-slate-700">
          {label}
        </span>

        <span className="font-black text-blue-700">
          {current ?? "확인 필요"} / {required ?? "확인 필요"}{unit}
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-blue-600 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>

      <p className="text-xs text-slate-500">
        {missing == null
          ? "추가 확인 필요"
          : missing === 0
            ? "해당 수량 기준 충족"
            : `추가 필요: ${missing}${unit}`}
      </p>
    </div>
  );
};

  const renderDocumentGuide = () => (
    <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-black text-amber-900">
        기존 이수내역을 확인해 주세요!
      </p>

      <p className="text-xs leading-6 text-slate-700">
        기존에 이수한 학점이나 과목에 따라
        자격증 취득 기간이 단축될 수 있습니다.
        정확한 학습설계를 위해 성적증명서를
        미리 준비해 주세요.
      </p>

      <div className="rounded-xl bg-white p-3">
        <p className="text-sm font-bold">
          대학교에서 수강하신 경우
        </p>

        <p className="mt-2 text-xs leading-6 text-slate-600">
          카카오톡 → 더보기 → 지갑 →
          전자증명서 → 대학교 성적증명서
        </p>

        <p className="mt-1 text-xs text-slate-500">
          전자증명서 발급 지원 대학에 한하며,
          미지원 대학은 해당 대학에서 발급해 주세요.
        </p>
      </div>

      <div className="rounded-xl bg-white p-3">
        <p className="text-sm font-bold">
          학점은행제로 수강하신 경우
        </p>

        <p className="mt-2 text-xs leading-6 text-slate-600">
          국가평생교육진흥원 학점은행제 홈페이지
          로그인 → MY학적부 → 인정학점 및
          미신청학점내역 확인
        </p>

        <a
          href="https://www.cb.or.kr/"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 block rounded-xl bg-slate-100 p-3 text-center text-xs font-bold text-blue-700"
        >
          국가평생교육진흥원 학점은행제 바로가기
        </a>
      </div>
    </div>
  );

  const renderSubjectOptions = (
    title: string,
    subjects: {
      subjectName: string;
      credits: number;
    }[]
  ) => (
    <div className="space-y-2">
      <h3 className="text-sm font-black text-slate-900">
        {title}
      </h3>

      {subjects.map(subject => {
        const selected = completedSubjects.find(
          item => item.subjectName === subject.subjectName
        );

        return (
          <div
            key={subject.subjectName}
            className={`rounded-xl border p-3 ${
              selected
                ? "border-blue-500 bg-blue-50"
                : "border-slate-200 bg-white"
            }`}
          >
            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
              <input
                type="checkbox"
                checked={Boolean(selected)}
                onChange={() =>
                  toggleSubject(subject.subjectName)
                }
                className="h-4 w-4 accent-blue-600"
              />

              <span className="flex-1">
                {subject.subjectName}
              </span>

              <span className="text-xs text-slate-500">
                {subject.credits}학점
              </span>
            </label>

            {selected && (
              <div className="mt-3">
                <select
                  className={inputStyle}
                  value={selected.completionYear ?? ""}
                  onChange={e =>
                    updateCompletionYear(
                      subject.subjectName,
                      e.target.value
                        ? Number(e.target.value)
                        : null
                    )
                  }
                >
                  <option value="">
                    이수연도 선택 / 잘 모르겠어요
                  </option>

                  {Array.from(
                    {
                      length:
                        new Date().getFullYear() - 1949,
                    },
                    (_, index) =>
                      new Date().getFullYear() - index
                  ).map(year => (
                    <option key={year} value={year}>
                      {year}년
                      {year < 2020
                        ? " (2020년 이전)"
                        : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

    return (
    <SectionShell>

      {/* 최초 안내 */}
      {step === 0 && (
        <div className="space-y-3 rounded-2xl border border-blue-100 bg-white p-4">
          <div className="flex items-center gap-2 text-blue-700">
            <ShieldCheck size={19} />

            <span className="text-sm font-black">
              자격증 신청 예상일 안내
            </span>
          </div>

          <p className="text-sm font-bold text-slate-900">
            수업 종료일과 자격증 신청 예상일은 다릅니다.
          </p>

          <p className="text-xs leading-6 text-slate-600">
            최종학력, 기존 이수과목 및 보유학점을
            바탕으로 이론수업, 현장실습, 행정절차를
            모두 포함한 자격증 신청 예상일을 계산합니다.
          </p>
        </div>
      )}

      {/* 진행 단계 */}
      <div className="rounded-2xl bg-blue-50 p-4">
        <p className="text-xs font-bold text-blue-600">
          {step === 6
            ? "개인별 계산 결과"
            : "나에게 맞는 취득 일정 확인"}
        </p>

        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-blue-100">
          <div
            className="h-full bg-blue-600 transition-all"
            style={{
              width: `${((step + 1) / 7) * 100}%`,
            }}
          />
        </div>

        <h2 className="mt-3 text-lg font-black text-slate-900">
          {titles[step]}
        </h2>
      </div>

      {/* 최종학력 */}
      {step === 0 && (
        <div className="grid gap-2">
          {educationOptions.map(item => (
            <button
              key={item.value}
              type="button"
              onClick={() =>
                selectEducation(item.value)
              }
              className={`${optionClass} ${
                education === item.value
                  ? "border-blue-500 bg-blue-50"
                  : ""
              }`}
            >
              {item.label}

              <ChevronRight
                size={18}
                className="text-slate-400"
              />
            </button>
          ))}

          {education === "중졸" && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-black text-amber-900">
                고등학교 졸업 이상의 학력이 필요합니다.
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-700">
                사회복지사 2급은 전문학사 이상의
                학력과 필수 교과목 이수가 필요한
                국가자격증입니다.
                중학교 졸업 이하인 경우 고등학교
                졸업학력 검정고시를 먼저 취득하신 후
                학점은행제 대학과정을 진행하실 수 있습니다.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 기존 사회복지 과목 수강 여부 */}
      {step === 1 && (
        <div className="space-y-3">
          <p className="rounded-xl bg-white p-4 text-xs leading-6 text-slate-600">
            대학교 또는 학점은행제에서
            사회복지사 2급 관련 과목을 수강하셨다면
            기존 이수과목을 인정받아 수강과목과
            취득 기간을 줄일 수 있습니다.
          </p>

          <button
            type="button"
            className={optionClass}
            onClick={() => selectPreviousStudy("yes")}
          >
            네, 수강한 적이 있어요
            <ChevronRight size={18} />
          </button>

          <button
            type="button"
            className={optionClass}
            onClick={() => selectPreviousStudy("none")}
          >
            아니요, 처음 시작해요
            <ChevronRight size={18} />
          </button>

          <button
            type="button"
            className={optionClass}
            onClick={() => selectPreviousStudy("unknown")}
          >
            잘 모르겠어요
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {/* 기존 이수과목 선택 */}
      {step === 2 && (
        <div className="space-y-4">

          {previousStudy === "yes" && <>
          <div className="sticky top-0 z-10 rounded-xl border border-blue-100 bg-blue-50 p-3">
            <p className="text-sm font-bold text-blue-800">
              선택한 과목: {completedSubjects.length}과목
            </p>

            <p className="mt-1 text-xs text-slate-600">
              이수한 과목을 모두 선택하고
              과목별 이수연도를 입력해 주세요.
            </p>
          </div>

          {subjectQuery.isLoading && (
            <p className="p-4 text-sm text-slate-500">
              과목 목록을 불러오고 있습니다...
            </p>
          )}

          {subjectQuery.isError && (
            <div className="rounded-xl bg-red-50 p-4">
              <p className="text-sm text-red-700">
                과목 목록을 불러오지 못했습니다.
              </p>

              <button
                type="button"
                onClick={() => subjectQuery.refetch()}
                className="mt-2 text-sm font-bold text-red-700"
              >
                다시 불러오기
              </button>
            </div>
          )}

          {subjectQuery.data && (
            <>
              {renderSubjectOptions(
                "사회복지사 2급 필수과목",
                subjectQuery.data.requiredSubjects
              )}

              {renderSubjectOptions(
                "사회복지사 2급 선택과목",
                subjectQuery.data.electiveSubjects
              )}
            </>
          )}

          <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm font-bold">
            <input
              type="checkbox"
              checked={hasOtherSubjects}
              onChange={e =>
                setHasOtherSubjects(e.target.checked)
              }
              className="h-4 w-4 accent-blue-600"
            />

            기타 과목 / 목록에 없는 과목
          </label>

          <button
            type="button"
            className={optionClass}
            onClick={() =>
              selectPreviousStudy("unknown")
            }
          >
            어떤 과목을 들었는지 잘 모르겠어요
          </button>

          </>}
      {/* 고졸 및 중퇴자 보유학점 */}
      {isHighSchool && (
        <div className="space-y-3">

          <p className="rounded-xl bg-white p-4 text-xs leading-6 text-slate-600">
            대학교 또는 학점은행제에서 취득한
            학점이 있다면 사회복지 전문학사
            학위과정에 활용할 수 있습니다.
          </p>

          <button
            type="button"
            className={`${optionClass} ${
  creditStatus === "known"
    ? "border-blue-500 bg-blue-50"
    : ""
}`}
            onClick={() => {
              setCreditStatus("known");
            }}
          >
            네, 보유학점이 있어요
            <ChevronRight size={18} />
          </button>

          <button
            type="button"
            className={`${optionClass} ${
  creditStatus === "none"
    ? "border-blue-500 bg-blue-50"
    : ""
}`}
            onClick={() => {
              setCreditStatus("none");
              setExistingCredits({major:0,liberal:0,general:0});
            }}
          >
            아니요, 없어요
            <ChevronRight size={18} />
          </button>

          <button
            type="button"
           className={`${optionClass} ${
  creditStatus === "unknown"
    ? "border-blue-500 bg-blue-50"
    : ""
}`}
            onClick={() => {
              setCreditStatus("unknown");
              setExistingCredits({major:0,liberal:0,general:0});
            }}
          >
            잘 모르겠어요
            <ChevronRight size={18} />
          </button>

          {creditStatus === "known" && (
            <div className="space-y-3 rounded-2xl border border-blue-100 bg-white p-4">

              <h3 className="text-sm font-black">
                보유학점 입력
              </h3>

              <p className="text-xs leading-6 text-slate-600">
                사회복지 전문학사 과정에서 인정 가능한
                전공·교양·일반 학점을 입력해 주세요.
                위에서 선택한 사회복지 과목과
보유 자격증으로 인정받은 학점은 제외하고
나머지 학점만 입력해 주세요.
자격증 학점은 다음 단계에서 자동으로 계산됩니다.
              </p>

              {([
                ["major", "전공학점"],
                ["liberal", "교양학점"],
                ["general", "일반학점"],
              ] as const).map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    type="number"
                    min={0}
                    max={140}
                    step={1}
                    className={inputStyle}
                    value={existingCredits[key]}
                    onChange={e =>
                      setExistingCredits(prev => ({
                        ...prev,
                        [key]: Math.max(
                          0,
                          Math.min(
                            140,
                            Math.floor(
                              Number(e.target.value) || 0
                            )
                          )
                        ),
                      }))
                    }
                  />
                </Field>
              ))}

              <p className="text-xs leading-5 text-amber-700">
                이전 대학의 전공학점이 사회복지 전공으로
                모두 인정되는 것은 아닙니다.
                정확한 학점 구분을 모르신다면
                잘 모르겠어요를 선택해 주세요.
              </p>
            </div>
          )}
        </div>
      )}

{isHighSchool && (
  <div className="space-y-3 rounded-2xl border border-blue-100 bg-white p-4">
    <h3 className="text-sm font-black text-slate-900">
      현재 보유 예상학점
    </h3>

    <div className="grid grid-cols-3 gap-2">
      {([
        ["major", "추가 전공"],
        ["liberal", "추가 교양"],
        ["general", "추가 일반"],
      ] as const).map(([key, label]) => (
        <div
          key={key}
          className="rounded-xl bg-slate-50 p-3 text-center"
        >
          <p className="text-xs text-slate-500">
            {label}
          </p>
          <p className="mt-1 text-lg font-black text-slate-900">
            {creditStatus === "known"
              ? existingCredits[key]
              : 0}학점
          </p>
        </div>
      ))}
    </div>

    <div className="flex justify-between text-sm">
      <span className="text-slate-600">
        선택한 사회복지 과목
      </span>
      <strong>{selectedSubjectCredits}학점</strong>
    </div>

    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
      <span className="text-sm font-bold">
        총 보유 예상학점
      </span>
      <strong className="text-xl text-blue-700">
        {totalExistingCredits}학점
      </strong>
    </div>

    <p className="text-xs leading-5 text-slate-500">
      선택 과목의 최종 학습구분은 서버에서
      판정하며, 자격증 학점은 다음 단계에서
      추가 반영됩니다.
    </p>

    {creditStatus === "unknown" && (
      <p className="text-xs text-amber-700">
        확인되지 않은 보유학점은 합계에서
        제외되었습니다.
      </p>
    )}
  </div>
)}

          <button
            type="button"
            className={nextButtonClass}
            disabled={previousStudy === "yes" && completedSubjects.length === 0 && !hasOtherSubjects}
            onClick={() => setStep(isHighSchool ? 3 : 5)}
          >
            선택 완료
          </button>
        </div>
      )}

{/* 자격증 보유 여부 */}
{step === 3 && isHighSchool && (
  <div className="space-y-3">

    <p className="rounded-xl bg-white p-4 text-xs leading-6 text-slate-600">
      보유하신 자격증으로 전문학사 학위에 필요한
      학점을 인정받을 수 있습니다.
      보유 자격증 중 가장 높은 비전공 인정 예상학점을
      자동으로 반영합니다.
    </p>

    {([
      ["yes", "네, 보유하고 있어요"],
      ["none", "아니요, 없어요"],
      ["unknown", "잘 모르겠어요"],
    ] as const).map(([value, label]) => (
      <button
        key={value}
        type="button"
        className={optionClass}
        onClick={() => {
          setCertificateStatus(value);

          if (value !== "yes") {
            setCertificates([]);
            setCertificateSearch("");
          }

          setStep(value === "yes" ? 4 : 5);
        }}
      >
        {label}
        <ChevronRight size={18} />
      </button>
    ))}
  </div>
)}

{/* 보유 자격증 등록 */}
{step === 4 && isHighSchool && (
  <div className="space-y-3">

    <p className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800">
      보유하신 자격증을 모두 등록해 주세요.
      정확한 취득일을 기억하지 않으셔도 됩니다.
    </p>

    <Field label="자격증 이름 검색">
      <input
        className={inputStyle}
        maxLength={100}
        value={certificateSearch}
        onChange={e =>
          setCertificateSearch(e.target.value)
        }
        placeholder="예: 용접기능장, 컴활"
      />
    </Field>

    {certificateQuery.isFetching && (
      <p className="text-xs text-slate-500">
        검색 중...
      </p>
    )}

    {certificateQuery.isError && (
      <p className="text-xs text-red-600">
        검색에 실패했습니다. 다시 검색해 주세요.
      </p>
    )}

    {certificateSearch.trim() &&
      !certificateQuery.isFetching &&
      certificateQuery.data?.length === 0 && (
        <p className="text-xs text-slate-500">
          검색 결과가 없습니다.
          자격증 명칭을 다시 확인해 주세요.
        </p>
      )}

    {certificateSearch.trim() &&
      certificateQuery.data?.map(c => (
        <button
          key={c.id}
          type="button"
          className={optionClass}
          disabled={
            certificates.length >= 20 ||
            certificates.some(v => v.id === c.id)
          }
          onClick={() => {
            setCertificates(prev => [
              ...prev,
              {
                id: c.id,
                name: c.name,
                acquisitionPeriod: "unknown",
              },
            ]);

            setCertificateSearch("");
          }}
        >
          <span>
            {c.name}

            <span className="mt-1 block text-xs font-normal text-slate-500">
              현행 기준{" "}
              {c.credits ?? "확인 필요"}학점
            </span>
          </span>

          <span className="text-blue-600">
            추가
          </span>
        </button>
      ))}

    {certificates.map(c => (
      <div
        key={c.id}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <strong className="text-sm text-slate-900">
            {c.name}
          </strong>

          <button
            type="button"
            className="text-xs font-bold text-slate-500"
            onClick={() =>
              setCertificates(prev =>
                prev.filter(v => v.id !== c.id)
              )
            }
          >
            삭제
          </button>
        </div>

        <p className="text-xs font-bold text-slate-600">
          자격증 취득 시기
        </p>

        <div className="space-y-2">
          {([
            ["before", "2009년 3월 이전"],
            ["after", "2009년 3월 이후 (3월 포함)"],
            ["unknown", "잘 모르겠어요"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={c.acquisitionPeriod === value}
              className={`w-full rounded-xl border px-3 py-3 text-left text-xs font-bold transition-colors ${
                c.acquisitionPeriod === value
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
              onClick={() =>
                setCertificates(prev =>
                  prev.map(v =>
                    v.id === c.id
                      ? {
                          ...v,
                          acquisitionPeriod: value,
                        }
                      : v
                  )
                )
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    ))}

    <p className="text-xs leading-5 text-slate-500">
      등록한 자격증 중 가장 높은 비전공 인정 예상학점을
      자동 반영합니다.
      취득 시기를 모르는 경우 현행 기준으로 계산하며,
      실제 인정 여부는 증빙서류 확인 후 확정됩니다.
    </p>

    <button
      type="button"
      className={nextButtonClass}
      disabled={!certificates.length}
      onClick={() => setStep(5)}
    >
      등록 완료
    </button>

    <button
      type="button"
      className={optionClass}
      onClick={() => {
        setCertificateStatus("unknown");
        setCertificates([]);
        setCertificateSearch("");
        setStep(5);
      }}
    >
      자격증 정보가 정확하지 않아요
    </button>

  </div>
)}      


      {/* 시작 예정일 */}
      {step === 5 && (
        <div className="space-y-4">

          {needsDocumentReview &&
            renderDocumentGuide()}

          <Field label="학습 시작 예정일">
            <input
              type="date"
              className={inputStyle}
              value={startDate}
              onChange={e =>
                setStartDate(e.target.value)
              }
            />
          </Field>

          <p className="text-xs leading-5 text-slate-500">
            선택한 날짜는 최단 일정 계산 기준일이며
            실제 교육원 개강일과 다를 수 있습니다.
          </p>

          <button
            type="button"
            className={nextButtonClass}
            disabled={
              !/^\d{4}-\d{2}-\d{2}$/.test(startDate)
            }
            onClick={calculatePersonal}
          >
            자격증 신청 예상일 확인하기
          </button>
        </div>
      )}

      {/* 개인별 계산 결과 */}
      {step === 6 && (
        <div className="space-y-4">

          {calculation.isPending && (
            <div className="rounded-2xl bg-white p-8 text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />

              <p className="mt-4 text-sm font-bold">
                개인별 학습설계를 분석하고 있습니다.
              </p>

              <p className="mt-2 text-xs text-slate-500">
                이수과목, 학위요건, 학기별 일정 및
                행정절차를 계산하고 있습니다.
              </p>
            </div>
          )}

          {calculation.isError && (
            <div className="rounded-xl bg-red-50 p-4">
              <p className="text-sm font-bold text-red-700">
                예상일 계산에 실패했습니다.
              </p>

              <p className="mt-2 text-xs text-red-600">
                입력하신 과목과 학점을 다시 확인해 주세요.
              </p>

              <button
                type="button"
                className="mt-3 text-sm font-bold text-red-700"
                onClick={goBack}
              >
                이전 단계로 돌아가기
              </button>
            </div>
          )}

          {result && dateOnly && (
            <div className="rounded-2xl border border-blue-100 bg-white p-5 text-center">
              <h3 className="text-sm font-bold text-slate-700">사회복지사 2급 자격증 신청 예상일</h3>
              <p className="mt-3 text-3xl font-black text-blue-700">
                {result.success && result.expectedApplicationYear && result.expectedApplicationMonth
                  ? `${result.expectedApplicationYear}년 ${result.expectedApplicationMonth}월`
                  : "개별 학습설계 필요"}
              </p>
              <p className="mt-3 text-xs leading-6 text-slate-500">
                정상적인 이론수업·현장실습·행정절차 완료를 전제로 계산한 예상일입니다. 실제 신청 시기는 달라질 수 있습니다.
              </p>
            </div>
          )}
          {result && !dateOnly && (
            <>
              <div className="rounded-2xl border border-blue-100 bg-white p-5">

                <p className="text-xs font-bold text-blue-600">
                  한국사회복지사협회 기준
                </p>

                <h3 className="mt-2 text-sm font-bold">
                  사회복지사 2급 자격증 신청 예상일
                </h3>

                <p className="mt-3 text-3xl font-black text-blue-700">
                  {result.success &&
                  result.expectedApplicationYear &&
                  result.expectedApplicationMonth
                    ? `${result.expectedApplicationYear}년 ${result.expectedApplicationMonth}월`
                    : "개별 학습설계 필요"}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  이론수업 · 현장실습 · 행정절차 포함
                </p>

                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">

                  {[
                    [
                      "최종학력",
                      educationOptions.find(
                        item => item.value === education
                      )?.label ?? education,
                    ],
                    [
                      "적용 기준",
                      result.lawVersion === "old"
                        ? "2020년 이전 구법"
                        : result.lawVersion === "current"
                          ? "2020년 이후 신법"
                          : "별도 확인 필요",
                    ],
                    [
                      "기존 이수과목",
                      `${result.completedSubjectCount}과목`,
                    ],
                    [
                      "남은 사회복지 과목",
                      result.qualificationRemainingSubjectCount !== null
                        ? `${result.qualificationRemainingSubjectCount}과목`
                        : "확인 필요",
                    ],
                    [
                      "전체 남은 수강과목",
                      result.remainingSubjectCount !== null
                        ? `${result.remainingSubjectCount}과목`
                        : "확인 필요",
                    ],
                    [
                      "예상 수강학기",
                      result.semesterCount !== null
                        ? `${result.semesterCount}학기`
                        : "확인 필요",
                    ],
                    [
                      "학위 취득",
                      result.requiresDegree
                        ? "사회복지 전문학사 과정 포함"
                        : "기존 학위 활용",
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="text-slate-500">
                        {label}
                      </span>

                      <span className="text-right font-bold text-slate-900">
                        {value}
                      </span>
                    </div>
                  ))}

                </div>

                {!result.lawConfirmed && (
                  <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                    기존 과목의 이수연도 및 인정 여부에
                    따라 적용 법규가 달라질 수 있습니다.
                  </p>
                )}
              </div>

{/* 개인별 취득요건 분석 */}
<div className="space-y-4 rounded-2xl border border-blue-100 bg-white p-4 sm:p-5">

  <div className="flex items-center gap-2 text-slate-900">
    <ShieldCheck
      size={20}
      className="text-blue-600"
    />

    <h3 className="text-base font-black">
      나의 취득요건 분석
    </h3>
  </div>

  {/* 고졸 및 대학 중퇴자 학위요건 */}
  {isHighSchool && (
    <div className="space-y-4 rounded-xl border border-slate-100 p-3">

      <h4 className="text-sm font-black text-slate-900">
        전문학사 학위요건
      </h4>

      {result.degreeRequirements ? (
        <>
          {renderRequirementProgress(
            "전공학점",
            result.degreeRequirements.currentMajorCredits,
            result.degreeRequirements.requiredMajorCredits,
            "학점",
            result.degreeRequirements.remainingMajorCredits
          )}

          {renderRequirementProgress(
            "교양학점",
            result.degreeRequirements.currentLiberalCredits,
            result.degreeRequirements.requiredLiberalCredits,
            "학점",
            result.degreeRequirements.remainingLiberalCredits
          )}

          {/* 일반학점 */}
<div className="space-y-3">

  <div className="flex items-center justify-between gap-2 text-sm">
    <span className="font-bold text-slate-700">
      일반학점
    </span>

    <strong className="text-blue-700">
      {result.degreeRequirements.currentGeneralCredits
        ?? "확인 필요"}학점
    </strong>
  </div>

  {/* 자격증 인정학점 통합 분석 */}
  {certificateStatus === "yes" &&
    result.certificateAnalysis && (
      <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3">

        <h5 className="text-xs font-black text-slate-800">
          자격증 인정학점 분석
        </h5>

        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-600">
            기존 일반학점
          </span>

          <strong className="text-slate-900">
            {result.degreeRequirements.currentGeneralCredits == null
              ? "확인 필요"
              : `${Math.max(
                  0,
                  result.degreeRequirements.currentGeneralCredits -
                    result.certificateAnalysis.general
                )}학점`}
          </strong>
        </div>

        {result.certificateAnalysis.applied ? (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-700">
              {result.certificateAnalysis.applied.name}
            </span>

            <strong className="text-sm text-blue-700">
              +{result.certificateAnalysis.general}학점
            </strong>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              자격증 추가 예상학점
            </span>

            <strong className="text-slate-700">
              +0학점
            </strong>
          </div>
        )}

        {result.certificateAnalysis.applied && (
          <p className="text-[11px] leading-5 text-blue-700">
            보유 자격증{" "}
            {result.certificateAnalysis.candidates.length}개 중
            가장 높은 인정 예상학점을 반영했습니다.
          </p>
        )}

        {!result.certificateAnalysis.applied && (
          <p className="text-[11px] leading-5 text-amber-700">
            추가 인정 가능한 자격증 학점을 확인해야 합니다.
          </p>
        )}

        {result.certificateAnalysis.candidates
          .filter(
            c =>
              c.id !==
              result.certificateAnalysis?.applied?.id
          )
          .length > 0 && (
          <div className="space-y-2 border-t border-blue-100 pt-2">

            {result.certificateAnalysis.candidates
              .filter(
                c =>
                  c.id !==
                  result.certificateAnalysis?.applied?.id
              )
              .map((c, i) => (
                <div
                  key={`${c.id}-${i}`}
                  className="flex items-center justify-between gap-2 text-[11px] text-slate-500"
                >
                  <span>{c.name}</span>

                  <span className="shrink-0">
                    {c.credits > 0
                      ? `${c.credits}학점 · 미반영`
                      : "확인 필요"}
                  </span>
                </div>
              ))}
          </div>
        )}
      </div>
    )}
</div>

{/* 총 보유 예상학점 */}
<div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3">
  {renderRequirementProgress(
    "총 보유 예상학점",
    result.degreeRequirements.currentTotalCredits,
    result.degreeRequirements.requiredTotalCredits,
    "학점",
    result.degreeRequirements.remainingTotalCredits
  )}
</div>
        </>
      ) : (
        <p className="text-xs text-slate-500">
          학위요건 분석을 위해 추가 확인이 필요합니다.
        </p>
      )}
    </div>
  )}

  {/* 사회복지사 2급 취득요건 */}
  <div className="space-y-4 rounded-xl border border-slate-100 p-3">

    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="text-sm font-black text-slate-900">
        사회복지사 2급 취득요건
      </h4>

      <span className="text-xs font-bold text-slate-500">
        {result.lawVersion === "old"
          ? "구법"
          : result.lawVersion === "current"
            ? "신법"
            : "법규 확인 필요"}

        {!result.lawConfirmed && result.lawVersion
          ? " (잠정)"
          : ""}
      </span>
    </div>

    {result.qualificationProgress ? (
      <>
        {renderRequirementProgress(
          "필수과목",
          result.qualificationProgress.completedRequiredSubjects,
          result.qualificationProgress.requiredRequiredSubjects,
          "과목"
        )}

        {renderRequirementProgress(
          "선택과목",
          result.qualificationProgress.completedElectiveSubjects,
          result.qualificationProgress.requiredElectiveSubjects,
          "과목"
        )}

        {renderRequirementProgress(
          "전체 자격과목",
          result.qualificationProgress.completedTotalSubjects,
          result.qualificationProgress.requiredTotalSubjects,
          "과목",
          result.qualificationProgress.remainingTotalSubjects
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
          <span className="font-bold text-slate-700">
            현장실습 기준
          </span>

          <strong>
            {result.qualificationProgress.practiceHours == null
              ? "확인 필요"
              : `${result.qualificationProgress.practiceHours}시간`}
          </strong>
        </div>
      </>
    ) : (
      <p className="text-xs text-slate-500">
        자격과목 인정 여부를 추가 확인해야 합니다.
      </p>
    )}
  </div>

  <p className="text-xs leading-5 text-slate-500">
    입력하신 정보를 기준으로 분석한 예상 결과입니다.
    실제 학점 및 과목 인정 여부는 증빙서류 확인 후 확정됩니다.
  </p>
</div>

{/* 예상일 결과 상담 신청 */}
<div className="space-y-3 rounded-2xl border border-blue-100 bg-white p-5">

  <h3 className="text-base font-black text-slate-900">
    나에게 맞는 정확한 학습설계가 필요하신가요?
  </h3>

  <p className="text-xs leading-6 text-slate-600">
    계산 결과를 바탕으로 개인별 취득요건과
    누락 없는 학습설계를 안내해 드립니다.
  </p>

  <button
    type="button"
    onClick={openStudyConsultation}
    className="min-h-[54px] w-full rounded-xl bg-[#2458cc] px-4 py-3 text-[15px] font-bold text-white transition-colors hover:bg-[#1d4bb5]"
  >
    나에게 맞는 취득 과정 안내받기
  </button>

</div>



              {/* 학기별 수강 일정 */}
              {result.semesters.length > 0 && (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">

                  <h3 className="text-sm font-black">
                    학기별 예상 수강일정
                  </h3>

                  {result.semesters.map(
                    (semester, index) => (
                      <div
                        key={`${semester.semesterLabel}-${index}`}
                        className="rounded-xl bg-slate-50 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-bold">
                            {index + 1}번째 수강학기
                          </p>

                          <p className="text-sm font-bold text-blue-700">
                            {semester.subjectCount}과목
                          </p>
                        </div>

                        <p className="mt-1 text-xs text-slate-500">
                          {semester.semesterLabel}
                          {" · "}
                          {semester.credits}학점
                        </p>

                        <p className="mt-2 text-xs font-semibold text-slate-700">
                          {semester.startDate ?? "미정"}
                          {" ~ "}
                          {semester.endDate ?? "미정"}
                        </p>
                      </div>
                    )
                  )}
                </div>
              )}

              {/* 성적증명서 안내 */}
              {needsDocumentReview &&
                renderDocumentGuide()}

              {/* 필수 주의사항 */}
              <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">

                <div className="flex items-center gap-2 text-amber-900">
                  <ShieldCheck size={21} />

                  <h3 className="text-sm font-black">
                    반드시 확인해 주세요!
                  </h3>
                </div>

                <p className="text-sm leading-6 text-slate-700">
                  안내된 예상일은 학점은행제 제도 및
                  한국사회복지사협회 자격증 신청 기준에 따라
                  이론수업, 현장실습, 행정절차 등
                  모든 과정이 누락 없이 정상적으로
                  완료되는 경우를 기준으로 산정한 일정입니다.
                </p>

                <p className="text-sm leading-6 text-slate-700">
                  단순히 교육과정을 시작한다고 해서
                  해당 시기에 자격증 신청이
                  보장되는 것은 아닙니다.
                </p>

                <p className="text-sm leading-6 text-slate-700">
                  학습설계 오류, 과목 누락, 실습 지연,
                  행정절차 미신청 등이 발생하면
                  자격증 신청 시기가 늦어질 수 있습니다.
                </p>

                <p className="text-sm font-black leading-6 text-amber-900">
                  빠른 시작만큼 중요한 것은
                  정확한 학습설계와 누락 없는 학사관리입니다.
                </p>

                <p className="text-xs leading-6 text-slate-600">
                  교육과정을 선택하기 전 본인의 취득요건과
                  전체 학사일정, 학사관리 체계를
                  반드시 확인하시기 바랍니다.
                  실제 개강일과 실습 선이수 조건은
                  별도로 확인해야 합니다.
                </p>
              </div>

              {/* 1급 응시 안내 유지 */}
              {(education === "4년제" ||
                education === "대학원") && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">

                  <p className="text-sm font-bold">
                    사회복지사 1급 국가시험 안내
                  </p>

                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    학사학위 이상 소지자는 사회복지사 2급
                    관련 교과목 이수 및 국가시험 응시요건을
                    충족하면 사회복지사 1급 시험에
                    응시할 수 있습니다.
                    정확한 응시 가능 여부는 해당 연도
                    시행계획을 확인해야 합니다.
                  </p>
                </div>
              )}

             
{/* 사회복지사 2급 취득 가이드 */}
<div className="rounded-2xl border border-slate-200 bg-white p-4">

  <a
    href="/social-worker-guide"
    className="block rounded-xl border border-blue-200 py-3 text-center text-sm font-bold text-blue-700"
  >
    사회복지사 2급 취득 가이드 확인
  </a>

</div>

{/* 학사관리시스템 소개 및 사전 학습설계 상담 */}
{inlinePreStudyPlan && (
  <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200">
    <ConsultationPage
      resultMode
      preStudyPlan={inlinePreStudyPlan}
      pressNames={[]}
    />
  </div>
)}

            </>
          )}
        </div>
      )}

      {/* 이전 질문 */}
      {step > 0 && (
        <button
          type="button"
          onClick={goBack}
          disabled={calculation.isPending}
          className="flex items-center gap-1 text-sm font-semibold text-slate-500 disabled:opacity-40"
        >
          <ChevronLeft size={16} />
          이전 단계
        </button>
      )}

          <Dialog
        open={consultationOpen}
        onOpenChange={setConsultationOpen}
      >
        <DialogContent
  className="!block !gap-0 max-h-[94dvh] w-[calc(100%_-_24px)] max-w-[460px] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[24px] border border-[#5478ad] !bg-[#0c2043] !p-0 !text-white shadow-[0_24px_80px_rgba(0,0,0,0.4)]"
  style={{
    backgroundColor: "#0c2043",
    color: "#ffffff",
    colorScheme: "light",
  }}
>
          <DialogHeader className="sr-only">
            <DialogTitle>
              사회복지사 2급 취득과정 상담
            </DialogTitle>

            <DialogDescription>
              개인별 자격증 신청 예상일을 바탕으로
              정확한 취득과정을 안내합니다.
            </DialogDescription>
          </DialogHeader>

          {consultationOpen && preStudyPlan && (
            <ConsultationForm
              preStudyPlan={preStudyPlan}
              dialogMode
            />
          )}
        </DialogContent>
      </Dialog>

    </SectionShell>
  );
}


function FundServiceDetail({
  serviceId,
  fallback,
}: {
  serviceId: string;
  fallback: any;
}) {
  const detailQuery = trpc.gov24.detail.useQuery(
    { serviceId },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );

  const conditionsQuery = trpc.gov24.conditions.useQuery(
    { serviceId },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );

  const item = detailQuery.data || fallback;

  const getText = (key: string) => {
    const detailValue = String(
      item?.[key] ?? ""
    ).trim();

    const fallbackValue = String(
      fallback?.[key] ?? ""
    ).trim();

    return detailValue || fallbackValue ||
      "공식 상세 안내에서 확인 필요";
  };

  const officialUrl = String(
    item?.상세조회URL ||
    fallback?.상세조회URL ||
    ""
  );

  const validUrl = /^https:\/\//i.test(officialUrl);

  const conditions = conditionsQuery.data || [];

  return (
    <div className="mt-3 space-y-4 border-t border-slate-100 pt-4 text-xs leading-6 text-slate-700">

      {(detailQuery.isLoading ||
        conditionsQuery.isLoading) && (
        <p className="rounded-xl bg-blue-50 p-3 text-blue-700">
          정부24 상세정보와 지원조건을 불러오고 있습니다...
        </p>
      )}

      {detailQuery.isError && (
        <p className="rounded-xl bg-amber-50 p-3 text-amber-800">
          상세정보 조회에 실패하여 목록에 제공된
          정보를 표시합니다.
        </p>
      )}

      {[
        ["지원 대상", "지원대상"],
        ["선정 기준", "선정기준"],
        ["지원 내용 및 금액", "지원내용"],
        ["신청 방법", "신청방법"],
        ["신청 기한", "신청기한"],
        ["담당 기관", "소관기관명"],
      ].map(([label, field]) => (
        <div
          key={field}
          className="rounded-xl bg-slate-50 p-3"
        >
          <p className="font-black text-slate-900">
            {label}
          </p>
          <p className="mt-1 whitespace-pre-wrap">
            {getText(field)}
          </p>
        </div>
      ))}

      <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
        <p className="font-black text-blue-800">
          정부24 지원조건 상세
        </p>

        {conditionsQuery.isError ? (
          <p className="mt-2 text-amber-800">
            지원조건 조회에 실패했습니다.
            공식 안내에서 확인해주세요.
          </p>
        ) : conditionsQuery.isLoading ? (
          <p className="mt-2 text-slate-600">
            지원조건 조회 중...
          </p>
        ) : conditions.length === 0 ? (
          <p className="mt-2 text-slate-600">
            별도로 제공된 지원조건 데이터가 없습니다.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {conditions.map((condition: any, index: number) => {
              const entries = Object.entries(condition)
                .filter(([key, value]) =>
                  key !== "서비스ID" &&
                  value !== null &&
                  value !== undefined &&
                  String(value).trim() !== ""
                );

              return (
                <div
                  key={index}
                  className="rounded-lg bg-white p-3"
                >
                  {entries.map(([key, value]) => (
                    <div key={key} className="mb-2 last:mb-0">
                      <b className="text-slate-800">{key}</b>
                      <p className="whitespace-pre-wrap break-words text-slate-600">
                        {String(value)}
                      </p>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-xl bg-amber-50 p-3 text-amber-900">
        지원대상과 선정기준은 공식 자료를 참고한
        안내입니다. 실제 신청 가능 여부와 지급액은
        담당기관 심사 결과에 따라 달라질 수 있습니다.
      </div>

      {validUrl && (
        <a
          href={officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded-xl bg-blue-600 px-4 py-3 text-center font-bold text-white"
        >
          공식 상세 안내 확인 ↗
        </a>
      )}
    </div>
  );
}

type FundAmountInfo = {
  headline: string;
  period: string;
  note: string;
  evidence: string;
};

function analyzeFundAmount(item: any): FundAmountInfo {
  const content = String(item?.지원내용 ?? "")
    .replace(/\s+/g, " ")
    .trim();

  const unknown: FundAmountInfo = {
    headline: "지원 금액 별도 확인",
    period: "공식 지원내용 확인 필요",
    note: "지원 금액이 명시되지 않았거나 자동 분석이 어려운 사업입니다.",
    evidence: "",
  };

  if (!content) return unknown;

  const amountPattern =
    /(\d[\d,]*(?:\.\d+)?)\s*(억\s*원|만\s*원|천\s*원|원)/g;

  type AmountCandidate = {
    amount: string;
    value: number;
    period: string;
    context: string;
    priority: number;
  };

  const candidates: AmountCandidate[] = [];

  for (const match of content.matchAll(amountPattern)) {
    const raw = match[0];
    const number = Number(match[1].replace(/,/g, ""));
    const unit = match[2].replace(/\s/g, "");

    const multiplier: Record<string, number> = {
      억원: 100000000,
      만원: 10000,
      천원: 1000,
      원: 1,
    };

    const value = number * (multiplier[unit] ?? 1);

    if (!Number.isFinite(value) || value <= 0) {
      continue;
    }

    const index = match.index ?? 0;
    const before = content.slice(Math.max(0, index - 32), index);
    const after = content.slice(index + raw.length, index + raw.length + 32);
    const context = `${before}${raw}${after}`.trim();

    // 지원금이 아닌 비용이나 예시 금액은 자동 표시하지 않음
    if (
      /(?:본인부담|자부담|수강료|등록금|참가비|신청비|수수료|대출금리|소득기준|중위소득|매출액|보증금|임차보증금)/.test(
        context
      )
    ) {
      continue;
    }

    // 명시적 지급 상한이 있는 경우만 최대액으로 인식
    const maximum =
      /(?:최대|상한|한도|최고)\s*(?:월|매월|연|연간|연 최대|총|총액|1인당|인당)?\s*$/.test(
        before
      );

    const month =
  /(?:월|매월|월별)\s*(?:(?:최대|상한|한도|최고)\s*)?$/.test(before);

const year =
  /(?:연|연간|연별)\s*(?:(?:최대|상한|한도|최고)\s*)?$/.test(before);

    const total =
      /(?:총|총액|총 최대|총 지원|일시금|일시 지급)\s*$/.test(
        before
      );

    const monthlyAfter = /^\s*\/\s*월/.test(after);
    const yearlyAfter = /^\s*\/\s*년/.test(after);

    let period = "지급 주기 확인 필요";

    if (month || monthlyAfter) {
      period = "월 기준";
    } else if (year || yearlyAfter) {
      period = "연 기준";
    } else if (total) {
      period = "총액 또는 일시 지급 기준";
    }

    // 지원금 지급과 관련된 표현이 있는 경우만 후보로 채택
    const supportContext =
      /지원|지급|수당|장려금|보조금|급여|바우처|이용권|혜택/.test(
        context
      );

    if (!maximum && !supportContext) {
      continue;
    }

    candidates.push({
      amount: `${match[1]}${unit}`,
      value,
      period,
      context,
      priority: maximum ? 2 : 1,
    });
  }

  if (candidates.length === 0) {
    return unknown;
  }

  // 여러 금액을 합산하거나 서로 다른 지급 주기를 비교하지 않음
  if (candidates.length !== 1) {
    return {
      headline: "지원 금액 상세 확인",
      period: "지급 기준 별도 확인",
      note: "여러 금액 또는 지급 기준이 있어 자동으로 최대 지원액을 확정하지 않았습니다.",
      evidence: "",
    };
  }

  
const selected = candidates[0];
const isMaximum = selected.priority === 2;

return {
  headline: isMaximum
    ? `최대 ${selected.amount}`
    : `지원내용 명시 금액 ${selected.amount}`,
  period: selected.period,
  note: isMaximum
    ? "공개 지원내용에 명시된 상한액입니다. 개인별 지급액은 다를 수 있습니다."
    : "공개 지원내용에서 확인된 금액입니다. 지급액·지급조건 및 실제 수령 가능 여부는 상세 안내를 확인해야 합니다.",
  evidence: selected.context,
};
}


function FundWizard() {
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState("전체");
  const [region, setRegion] = useState("");
  const [district, setDistrict] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [employment, setEmployment] = useState("");
  const [education, setEducation] = useState("");
  const [household, setHousehold] = useState("");
  const [income, setIncome] = useState("");
  const [welfare, setWelfare] = useState("");
  const [special, setSpecial] = useState<string[]>([]);
  const [currentSupport, setCurrentSupport] = useState("");
  const [keyword, setKeyword] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const currentYear = new Date().getFullYear();
  const age = birthYear
    ? currentYear - Number(birthYear)
    : null;

  const searchTerm =
    keyword.trim() ||
    (category === "전체" ? "지원" : category);

  const categoryMap: Record<string,
  "전체" | "취업·구직" | "교육·훈련" | "청년" | "생활·복지"
> = {
  "전체": "전체",
  "취업": "취업·구직",
  "교육": "교육·훈련",
  "청년": "청년",
  "복지": "생활·복지",
};


const fundProfile = {
  region,
  district,
  birthYear,
  employment,
  education,
  household,
  income,
  welfare,
  special,
  currentSupport,
};

const query = trpc.gov24.recommend.useQuery(
  {
    page: 1,
perPage: 10,
    keyword: keyword.trim() || undefined,
    category: categoryMap[category] || "전체",
    profile: fundProfile,
  },
  {
    enabled: step === 10,
    refetchOnWindowFocus: false,
    retry: false,
  }
);

const rankedFunds = query.data?.data ?? [];
const recommendedCount = rankedFunds.length;



  const titles = [
    "어떤 지원을 찾으시나요?",
    "어디에 거주하시나요?",
    "출생연도를 알려주세요",
    "현재 경제활동 상태는?",
    "최종학력은 어떻게 되시나요?",
    "가구원은 몇 명인가요?",
    "월평균 가구소득은 어느 정도인가요?",
    "복지 대상에 해당하시나요?",
    "추가로 해당하는 상황이 있나요?",
    "현재 받고 있는 지원이 있나요?",
    "맞춤 지원제도 검색 결과",
  ];

  const optionClass =
    "flex min-h-12 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-bold text-slate-800 hover:border-amber-400";

  const next = () =>
    setStep(v => Math.min(10, v + 1));

  const choices = (
    options: string[],
    value: string,
    onChoose: (v: string) => void
  ) => (
    <div className="grid gap-2">
      {options.map(v => (
        <button
          key={v}
          type="button"
          className={`${optionClass} ${
            value === v
              ? "border-amber-500 bg-amber-50"
              : ""
          }`}
          onClick={() => {
            onChoose(v);
            next();
          }}
        >
          {v}
          <ChevronRight
            size={17}
            className="text-slate-400"
          />
        </button>
      ))}
    </div>
  );

  const safeUrl = (v: unknown) =>
    typeof v === "string" &&
    /^https:\/\//i.test(v)
      ? v
      : "";

  const details = (item: any, key: string) =>
    String(item?.[key] ?? "").trim();

  const summary = [
    region + (district ? ` ${district}` : ""),
    age !== null ? `${age}세(연도 기준)` : "",
    employment,
    household === "7명 이상"
  ? "7명 이상 가구"
  : `${household}인 가구`,
    welfare,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <SectionShell>
      {/* 진행 단계 */}
      <div className="rounded-2xl bg-amber-50 p-4">
        <p className="text-xs font-bold text-amber-700">
          {step === 10
            ? "검색 결과"
            : `질문 ${step + 1} / 10`}
        </p>

        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-amber-100">
          <div
            className="h-full bg-amber-500 transition-all"
            style={{
              width: `${Math.min(
                100,
                (step + 1) * 10
              )}%`,
            }}
          />
        </div>

        <h2 className="mt-3 text-lg font-black text-slate-900">
          {titles[step]}
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          입력한 정보를 바탕으로 지원사업의 관련성을 비교합니다.
실제 지원 자격은 공식 선정기준을 확인해야 합니다.
        </p>
      </div>

      {/* 1단계: 지원 분야 */}
      {step === 0 &&
        choices(
          ["취업", "교육", "청년", "복지", "전체"],
          category,
          setCategory
        )}

      {/* 2단계: 거주지역 */}
      {step === 1 && (
        <div className="space-y-3">
          <Field label="시·도">
            <select
              className={inputStyle}
              value={region}
              onChange={e => setRegion(e.target.value)}
            >
              <option value="">지역 선택</option>
              {[
                "서울", "경기", "인천", "부산",
                "대구", "대전", "광주", "울산",
                "세종", "강원", "충북", "충남",
                "전북", "전남", "경북", "경남",
                "제주",
              ].map(v => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </Field>

          <Field label="시·군·구 (선택)">
            <input
              className={inputStyle}
              value={district}
              onChange={e => setDistrict(e.target.value)}
              placeholder="예: 도봉구"
            />
          </Field>

          <button
            type="button"
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white disabled:opacity-40"
            disabled={!region}
            onClick={next}
          >
            다음
          </button>
        </div>
      )}

      {/* 3단계: 출생연도 */}
      {step === 2 && (
        <div className="space-y-3">
          <Field label="출생연도">
            <input
              className={inputStyle}
              type="number"
              min="1900"
              max={currentYear}
              value={birthYear}
              onChange={e => setBirthYear(e.target.value)}
              placeholder="예: 1997"
            />
          </Field>

          <p className="text-xs text-slate-500">
            정확한 만 나이는 생일에 따라 달라질 수 있어요.
            최종 자격은 공식 안내를 확인해주세요.
          </p>

          <button
            type="button"
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white disabled:opacity-40"
            disabled={
              !/^\d{4}$/.test(birthYear) ||
              Number(birthYear) < 1900 ||
              Number(birthYear) > currentYear
            }
            onClick={next}
          >
            다음
          </button>
        </div>
      )}

      {/* 4단계: 경제활동 */}
      {step === 3 &&
        choices(
          [
            "구직 중·실업",
            "재직 중",
            "프리랜서",
            "자영업",
            "학생·취업준비",
            "경력단절·재취업",
            "기타",
          ],
          employment,
          setEmployment
        )}

      {/* 5단계: 최종학력 */}
      {step === 4 &&
        choices(
          [
            "고졸 이하",
            "전문대 졸업",
            "대학교 졸업",
            "대학원 졸업",
            "대학교 재학·휴학·중퇴",
            "기타",
          ],
          education,
          setEducation
        )}

      {/* 6단계: 가구원 수 */}
      {step === 5 &&
        choices(
          ["1", "2", "3", "4", "5", "6", "7명 이상"],
          household,
          setHousehold
        )}

      {/* 7단계: 가구소득 */}
      {step === 6 &&
        choices(
          [
            "100만원 미만",
            "100~199만원",
            "200~299만원",
            "300~399만원",
            "400~499만원",
            "500~699만원",
            "700만원 이상",
            "잘 모르겠어요",
          ],
          income,
          setIncome
        )}

      {/* 8단계: 복지 대상 */}
      {step === 7 &&
        choices(
          [
            "기초생활수급자",
            "차상위계층",
            "한부모가족 지원대상",
            "해당 없음",
            "잘 모르겠어요",
          ],
          welfare,
          setWelfare
        )}

      {/* 9단계: 추가 조건 */}
      {step === 8 && (
        <div className="space-y-3">
          <p className="text-xs text-slate-500">
            해당하는 항목을 모두 선택하세요.
            없으면 바로 다음으로 진행하세요.
          </p>

          {[
            "장애인",
            "국가보훈대상",
            "장기실업",
            "경력단절",
            "다자녀",
            "무주택",
            "기타",
          ].map(v => (
            <label
              key={v}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold"
            >
              <input
                type="checkbox"
                checked={special.includes(v)}
                onChange={e =>
                  setSpecial(p =>
                    e.target.checked
                      ? [...p, v]
                      : p.filter(x => x !== v)
                  )
                }
              />
              {v}
            </label>
          ))}

          <button
            type="button"
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white"
            onClick={next}
          >
            다음
          </button>
        </div>
      )}

      {/* 10단계: 기존 지원 */}
      {step === 9 &&
        choices(
          [
            "현재 지원받는 제도 없음",
            "국민취업지원제도",
            "국민내일배움카드",
            "기타 지원제도 이용 중",
            "잘 모르겠어요",
          ],
          currentSupport,
          setCurrentSupport
        )}

      {/* 지원금 검색 결과 */}
      {step === 10 && (
        <div className="space-y-3">

{query.isSuccess && (
  <div className="rounded-2xl border border-blue-100 bg-white p-4">
    <p className="text-xs font-bold text-slate-500">
      정부24 지원사업 검색 결과
    </p>

    <p className="mt-2 text-2xl font-black text-slate-900">
      {recommendedCount}건
    </p>

    <p className="mt-2 text-xs leading-5 text-slate-600">
     입력하신 거주지역과 개인 조건을 기준으로
관련성이 높은 지원사업을 최대 10건 선별했습니다.
실제 지원 가능 여부는 공식 공고를 확인해 주세요.
    </p>

    <p className="mt-1 text-xs text-amber-700">
      추천 순위는 공개 자료의 키워드 관련성 기준입니다.
실제 신청 자격, 소득 기준, 제외 조건 및 지급액은
공식 공고와 담당기관 심사를 통해 확인해야 합니다.
    </p>
  </div>
)}

          <div className="rounded-xl bg-white p-4 text-xs leading-6 text-slate-700">
            <b className="text-slate-900">
              입력한 검색 조건
            </b>

            <p>{summary}</p>

            <p>
              가구소득: {income} · 학력: {education} ·
              기존 지원: {currentSupport}
            </p>

            {special.length > 0 && (
              <p>
                추가 조건: {special.join(", ")}
              </p>
            )}

            <p className="mt-2 text-amber-700">
              아래 목록은 검색 결과에 포함된 지원사업을
입력 조건과 비교하여 정렬한 참고 목록입니다.
              입력 조건만으로 수급 자격이 확정되지 않으며,
              지역·연령·소득·중복 수급 조건은
              상세 심사가 필요합니다.
            </p>
          </div>

          <Field label="지원사업 검색어">
            <input
              className={inputStyle}
              value={keyword}
              onChange={e => {
  setKeyword(e.target.value);
  setExpanded(null);
}}
              placeholder={`현재 검색어: ${searchTerm}`}
            />
          </Field>

          {query.isLoading && (
            <p className="text-sm text-slate-600">
              정부 지원사업을 검색하고 있습니다...
            </p>
          )}

          {query.isError && (
            <p className="text-sm text-red-600">
              지원사업 조회에 실패했습니다.
              잠시 후 다시 시도해주세요.
            </p>
          )}

          
{rankedFunds.map(({ item, match, applicationPeriod }) => {
  const id = String(item.서비스ID);
  const open = expanded === id;
  const amountInfo = analyzeFundAmount(item);

  return (

              <article
                key={id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                
<div className="space-y-2">
  <p
  className={`text-xs font-black ${
    match.status === "related"
      ? "text-blue-700"
      : "text-amber-700"
  }`}
>
  {match.status === "related"
    ? "입력 조건과 관련성 높음"
    : "지원 조건 추가 확인 필요"}
</p>

  {match.matched.length > 0 && (
    <div className="rounded-xl bg-blue-50 p-3">
      <p className="text-xs font-bold text-blue-800">
        일치하는 관련 문구
      </p>

      {match.matched.map((message, index) => (
        <p
          key={index}
          className="mt-1 text-xs leading-5 text-blue-700"
        >
          • {message}
        </p>
      ))}
    </div>
  )}

  {match.warnings.length > 0 && (
    <div className="rounded-xl bg-amber-50 p-3">
      <p className="text-xs font-bold text-amber-800">
        추가 확인할 조건
      </p>

      {match.warnings.map((message, index) => (
        <p
          key={index}
          className="mt-1 text-xs leading-5 text-amber-800"
        >
          • {message}
        </p>
      ))}
    </div>
  )}
</div>


                <h3 className="mt-1 text-base font-black text-slate-900">
                  {item.서비스명}
                </h3>


<div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
  <div className="flex flex-wrap items-center justify-between gap-2">
    <p className="text-xs font-bold text-slate-700">
      신청기간 안내
    </p>

    <span
      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
        applicationPeriod.status === "within_period"
          ? "bg-green-100 text-green-800"
          : applicationPeriod.status === "upcoming"
            ? "bg-blue-100 text-blue-800"
            : applicationPeriod.status === "ended"
              ? "bg-slate-200 text-slate-700"
              : applicationPeriod.status === "ongoing"
                ? "bg-teal-100 text-teal-800"
                : "bg-amber-100 text-amber-800"
      }`}
    >
      {applicationPeriod.label}
    </span>
  </div>

  {applicationPeriod.startDate &&
    applicationPeriod.endDate && (
      <p className="mt-2 text-sm font-bold text-slate-900">
        {applicationPeriod.startDate}
        {" ~ "}
        {applicationPeriod.endDate}
      </p>
    )}

  <p className="mt-2 text-xs leading-5 text-slate-600">
    {applicationPeriod.description}
  </p>

  {applicationPeriod.originalText && (
    <div className="mt-3 border-t border-slate-200 pt-3">
      <p className="text-xs font-bold text-slate-700">
        정부24 신청기한 원문
      </p>

      <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
        {applicationPeriod.originalText}
      </p>
    </div>
  )}
</div>


                
<div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
  <p className="text-xs font-bold text-blue-700">
    공개 지원내용 기준
  </p>

  <p className="mt-2 text-xl font-black text-blue-900">
    {amountInfo.headline}
  </p>

  <p className="mt-1 text-xs font-semibold text-blue-700">
    {amountInfo.period}
  </p>

  <p className="mt-2 text-xs leading-5 text-slate-600">
    {amountInfo.note}
  </p>

  {amountInfo.evidence && (
    <div className="mt-3 border-t border-blue-100 pt-3">
      <p className="text-xs font-bold text-slate-700">
        금액 확인 근거
      </p>
      <p className="mt-1 text-xs leading-5 text-slate-600">
        {amountInfo.evidence}
      </p>
    </div>
  )}
</div>


                <p className="mt-2 text-xs leading-5 text-slate-600">
                  {details(item, "서비스목적요약") ||
                    details(item, "지원내용") ||
                    "지원내용 확인 필요"}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  {details(item, "소관기관명") ||
                    "담당기관 확인 필요"}
                </p>

                <button
                  type="button"
                  className="mt-3 flex w-full items-center justify-center rounded-xl border border-blue-200 py-3 text-sm font-bold text-blue-700"
                  onClick={() =>
                    setExpanded(open ? null : id)
                  }
                >
                  {open
                    ? "상세 안내 접기"
                    : "지원 조건·신청 방법 자세히 보기"}
                </button>

                
{open && (
  <FundServiceDetail
    serviceId={id}
    fallback={item}
  />
)}

              </article>
            );
          })}

          {!query.isLoading &&
            !query.isError &&
            query.data?.data?.length === 0 && (
              <p className="rounded-xl bg-white p-4 text-sm">
                검색 결과가 없습니다.
                검색어를 변경해보세요.
              </p>
            )}

          <p className="text-xs leading-5 text-slate-500">
            공개 API의 목록 검색 결과는 개인별
            자격 심사 결과가 아닙니다.
            지원금액은 사업별 공고와 최신 기준에 따라
            변경될 수 있습니다.
          </p>
        </div>
      )}

      {/* 이전 단계 */}
      {step > 0 && (
        <button
          type="button"
          onClick={() => {
            setExpanded(null);
            setStep(v => v - 1);
          }}
          className="flex items-center gap-1 text-sm font-semibold text-slate-500"
        >
          <ChevronLeft size={16} />
          이전 단계
        </button>
      )}
    </SectionShell>
  );
}

function ResumeEditor(){
 const [person,setPerson]=useState("");const [experience,setExperience]=useState("");const [motivation,setMotivation]=useState("");
 const draft=`이름: ${person}\n\n경험 및 강점\n${experience}\n\n지원동기 및 입사 후 포부\n${motivation}`;
 return <SectionShell><div className="rounded-xl bg-purple-50 p-4 text-sm text-slate-700">휴대폰에서 기본 내용을 작성하고 복사할 수 있습니다. 내용은 서버에 저장되지 않으며 화면을 닫으면 사라집니다.</div><Field label="이름"><input className={inputStyle} value={person} onChange={e=>setPerson(e.target.value)}/></Field><Field label="경험 및 강점"><textarea className={inputStyle} rows={5} value={experience} onChange={e=>setExperience(e.target.value)} placeholder="실습, 봉사, 직무 경험 등을 입력해 주세요"/></Field><Field label="지원동기 및 포부"><textarea className={inputStyle} rows={5} value={motivation} onChange={e=>setMotivation(e.target.value)}/></Field><button onClick={()=>navigator.clipboard.writeText(draft).then(()=>alert("작성 내용을 복사했습니다.")).catch(()=>alert("복사에 실패했습니다."))} className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white">작성 내용 복사하기</button></SectionShell>;
}

type PracticePublicItem = {
  id: string;
  name: string;
  address: string;
  price: string;
  lat?: number | null;
  lng?: number | null;
};

function PracticePage({
  portalToken,
  loggedIn,
  onPortalLogin,
}: {
  portalToken: string;
  loggedIn: boolean;
  onPortalLogin: (token: string) => void;
}) {

const [practiceView, setPracticeView] =
  useState<"map" | "list">("map");

const [selectedPracticeId, setSelectedPracticeId] =
  useState<string | null>(null);

const [address, setAddress] = useState("");
  const [origin, setOrigin] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const [loginOpen, setLoginOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loginError, setLoginError] = useState("");

  const login = trpc.studentPortal.login.useMutation();

  const preview =
    trpc.employmentCenter.publicPracticePreview.useQuery(
      undefined,
      { retry: false }
    );

  const all = trpc.employmentCenter.practiceNearby.useQuery(
    { token: portalToken },
    {
      enabled: loggedIn && !!portalToken,
      retry: false,
    }
  );

  const requireLogin = () => {
    if (!loggedIn) {
      setLoginOpen(true);
      return false;
    }
    return true;
  };

  const priceText = (price: string | number | null | undefined) => {
  if (price === null || price === undefined || String(price).trim() === "") {
    return "정보 없음";
  }

  const raw = String(price).trim();
  const numeric = raw.replace(/[,\s원₩]/g, "");

  if (/^\d+(\.\d+)?$/.test(numeric)) {
    return `${Number(numeric).toLocaleString("ko-KR")}원`;
  }

  return raw;
};

  const results = useMemo(() => {
    const rows = (all.data || []) as PracticePublicItem[];

    if (!origin) return [];

    const rad = (v: number) => (v * Math.PI) / 180;

    return rows
      .map(item => {
        const lat = item.lat;
        const lng = item.lng;

        if (
          lat == null ||
          lng == null ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lng)
        ) {
          return { ...item, km: null as number | null };
        }

        const a =
          Math.sin(rad(lat - origin.lat) / 2) ** 2 +
          Math.cos(rad(origin.lat)) *
            Math.cos(rad(lat)) *
            Math.sin(rad(lng - origin.lng) / 2) ** 2;

        const km =
          6371 *
          2 *
          Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return { ...item, km };
      })
      .filter(
        (item): item is typeof item & { km: number } =>
          item.km !== null
      )
      .sort((a, b) => a.km - b.km)
      .slice(0, 30);
  }, [all.data, origin]);

const missingCoordinateCount = useMemo(() => {
  const rows = (all.data || []) as PracticePublicItem[];

  return rows.filter(item =>
    item.lat == null ||
    item.lng == null ||
    !Number.isFinite(item.lat) ||
    !Number.isFinite(item.lng) ||
    item.lat < 33 ||
    item.lat > 39 ||
    item.lng < 124 ||
    item.lng > 132
  ).length;
}, [all.data]);

 

  
const searchAddress = async (e: React.FormEvent) => {
  e.preventDefault();

  if (!requireLogin()) return;
  if (!address.trim()) return;

  try {
    const kakao = await loadPracticeKakao();

    if (
      !kakao.maps.services?.Geocoder ||
      !kakao.maps.services?.Places
    ) {
      alert("카카오 주소 검색 서비스를 사용할 수 없습니다.");
      return;
    }

    const apply = (lat: number, lng: number) => {
      setOrigin({ lat, lng });
      setSelectedPracticeId(null);
      setPracticeView("map");
    };

    new kakao.maps.services.Geocoder().addressSearch(
      address.trim(),
      (items: any[], status: string) => {
        if (
          status === kakao.maps.services.Status.OK &&
          items?.length
        ) {
          apply(Number(items[0].y), Number(items[0].x));
          return;
        }

        new kakao.maps.services.Places().keywordSearch(
          address.trim(),
          (places: any[], placeStatus: string) => {
            if (
              placeStatus === kakao.maps.services.Status.OK &&
              places?.length
            ) {
              apply(
                Number(places[0].y),
                Number(places[0].x)
              );
            } else {
              alert("입력하신 주소를 찾지 못했습니다.");
            }
          }
        );
      }
    );
  } catch (error: any) {
    alert(
      error?.message ||
      "카카오 주소 검색 서비스를 불러오지 못했습니다."
    );
  }
};


  const useGps = () => {
    if (!requireLogin()) return;

    navigator.geolocation.getCurrentPosition(
      position => {
        setOrigin({
  lat: position.coords.latitude,
  lng: position.coords.longitude,
});

setSelectedPracticeId(null);
setPracticeView("map");
      },
      () => {
        alert("현재 위치를 확인할 수 없습니다.");
      },
      { timeout: 10000 }
    );
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");

    const digits = phone.replace(/\D/g, "");

    if (
      name.trim().length < 2 ||
      digits.length < 10 ||
      digits.length > 11
    ) {
      setLoginError("이름과 휴대폰 번호를 확인해주세요.");
      return;
    }

    try {
      const res = await login.mutateAsync({
        slug: SUPPORT_PORTAL_SLUG,
        clientName: name.trim(),
        phone: digits,
        deviceToken: getEmploymentTrialDeviceToken(),
      });

      if (!res.success || !res.token) {
        setLoginError("등록 학습자 정보를 확인하지 못했습니다.");
        return;
      }

      localStorage.setItem(
        SUPPORT_PORTAL_TOKEN_KEY,
        res.token
      );

      onPortalLogin(res.token);
      setLoginOpen(false);
    } catch (err: any) {
      setLoginError(
        err?.message || "로그인 중 오류가 발생했습니다."
      );
    }
  };

  
  const visibleInstitutions =
    loggedIn && origin ? results : (preview.data || []);

  const isNearby = loggedIn && !!origin;

  return (
    <SectionShell>
      {/* 1. 실습기관 찾기 전용 이미지 배너 */}
<div className="overflow-hidden rounded-2xl bg-[#effaf6]">
  <img
    src={PRACTICE_BANNER}
    alt="실습기관 찾기"
    className="block h-auto w-full"
  />
</div>

      {/* 2. 등록 학습자 로그인 안내 */}
      <div className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-[#f4faf8] px-3 py-3">
        <ShieldCheck
          size={24}
          className="shrink-0 text-emerald-700"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-extrabold text-slate-900">
            등록 학습자 전용 서비스입니다.
          </p>
          <p className="mt-0.5 text-[10px] leading-4 text-slate-500">
            {loggedIn
              ? "로그인되었습니다. 주소를 검색해 가까운 기관을 확인하세요."
              : "로그인하시면 지도 검색과 전체 기관 목록을 이용할 수 있습니다."}
          </p>
        </div>

        {!loggedIn && (
          <button
            type="button"
            onClick={() => setLoginOpen(true)}
            className="shrink-0 rounded-lg bg-emerald-700 px-3.5 py-2 text-[12px] font-bold text-white"
          >
            로그인
          </button>
        )}
      </div>

      {/* 3. 주소 검색 */}
      <form
        onSubmit={searchAddress}
        className="flex items-center gap-2"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3">
          <MapPin
            size={15}
            className="shrink-0 text-slate-400"
          />
          <input
            value={address}
            onChange={e => setAddress(e.target.value)}
            onFocus={() => {
              if (!loggedIn) setLoginOpen(true);
            }}
            placeholder="주소 입력 (예: 서울 도봉구 방학동)"
            className="h-11 min-w-0 flex-1 bg-transparent text-[11px] outline-none placeholder:text-slate-400"
          />
        </div>

        <button
          type="submit"
          aria-label="주소 검색"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white"
        >
          <Search size={19} />
        </button>

        <button
          type="button"
          onClick={useGps}
          className="flex h-11 shrink-0 items-center gap-1 rounded-xl border border-emerald-200 bg-white px-2.5 text-[11px] font-bold text-emerald-800"
        >
          <LocateFixed size={15} />
          현재 위치
        </button>
      </form>

      {/* 4. 지도 영역 */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-[#e9f1ed]">
        <div className="absolute right-3 top-3 z-10 flex rounded-full bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => {
              if (requireLogin()) setPracticeView("map");
            }}
            className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${
              practiceView === "map"
                ? "bg-emerald-700 text-white"
                : "text-slate-600"
            }`}
          >
            지도
          </button>

          <button
            type="button"
            onClick={() => {
              if (requireLogin()) setPracticeView("list");
            }}
            className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${
              practiceView === "list"
                ? "bg-emerald-700 text-white"
                : "text-slate-600"
            }`}
          >
            목록
          </button>
        </div>

        {loggedIn && origin && practiceView === "map" ? (
  <PracticeKakaoMap
    institutions={results}
    referencePoint={origin}
    selectedId={selectedPracticeId}
    onSelectInstitution={(institution) => {
      setSelectedPracticeId(String(institution.id));
    }}
    className="h-[220px] w-full"
  />
        ) : loggedIn && origin && practiceView === "list" ? (
          <div className="flex h-[220px] flex-col items-center justify-center px-6 text-center text-sm text-slate-600">
            <MapPin
              className="mb-2 text-emerald-700"
              size={26}
            />
            아래에서 가까운 기관 {results.length}곳을 확인하세요.
          </div>
        ) : (
          <div className="flex h-[220px] flex-col items-center justify-center px-6 text-center">
            <MapPinned
              size={32}
              className="text-emerald-700"
            />

            <p className="mt-3 text-sm font-bold text-slate-800">
              내 주변 실습기관 지도
            </p>

            <p className="mt-1 text-[11px] leading-5 text-slate-500">
              {loggedIn
                ? "주소를 검색하거나 현재 위치를 선택해주세요."
                : "로그인 후 지도와 거리순 검색을 이용할 수 있습니다."}
            </p>

            {!loggedIn && (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="mt-3 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
              >
                로그인하고 지도 보기
              </button>
            )}
          </div>
        )}
      </div>

      {/* 5. 실습기관 목록 */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-black text-slate-900">
          {isNearby
            ? `가까운 실습기관 ${results.length}개`
            : "전국 실습기관 미리보기"}
        </h3>

        <span className="text-[11px] font-semibold text-slate-500">
          {isNearby ? "직선거리순" : "지역별 최대 8개"}
        </span>
      </div>

      {(isNearby ? all.isLoading : preview.isLoading) && (
        <p className="text-xs text-slate-500">
          기관 목록을 불러오는 중입니다.
        </p>
      )}

      {(isNearby ? all.isError : preview.isError) && (
        <p className="text-xs text-red-600">
          기관 목록을 불러오지 못했습니다.
        </p>
      )}

      <div className="space-y-2">
        {visibleInstitutions.map((item: any) => (
  <article
    key={item.id}
    role="button"
    tabIndex={0}
    onClick={() => {
      if (!requireLogin()) return;

      if (item.lat == null || item.lng == null) {
        alert("이 기관의 지도 좌표가 등록되어 있지 않습니다.");
        return;
      }

      if (!origin) {
        alert("먼저 주소를 검색하거나 현재 위치를 선택해주세요.");
        return;
      }

      setSelectedPracticeId(String(item.id));
      setPracticeView("map");
    }}
    onKeyDown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.currentTarget.click();
      }
    }}
    className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm"
  >
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
  <img
    src={COMPANY_IMAGE}
    alt="실습기관 대표 이미지"
    className="h-full w-full object-cover"
    loading="lazy"
  />
</div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-extrabold text-slate-900">
                {item.name}
              </p>

              <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-500">
                <MapPin
                  size={11}
                  className="shrink-0"
                />
                {item.address}
              </p>

              <p className="mt-1 text-[11px] font-semibold text-slate-700">
                실습비 {priceText(item.price)}
              </p>
            </div>

            <div className="shrink-0 text-right">
              {item.km != null && (
                <p className="text-[12px] font-black text-emerald-700">
                  약 {item.km.toFixed(1)}km
                </p>
              )}
              <ChevronRight
                size={17}
                className="ml-auto mt-2 text-slate-400"
              />
            </div>
          </article>
        ))}
      </div>

      {isNearby &&
        !all.isLoading &&
        !all.isError &&
        results.length === 0 && (
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            거리 계산이 가능한 기관을 찾지 못했습니다.
          </p>
        )}

      {isNearby && missingCoordinateCount > 0 && (
        <p className="text-[11px] text-slate-500">
          위치정보가 없는 일부 기관은 거리순 결과에서 제외됩니다.
        </p>
      )}

      {/* 6. 실습이 어려운 이유 */}
      <div className="rounded-2xl border border-emerald-100 bg-[#f3faf7] p-4">
        <h3 className="text-[14px] font-black text-slate-900">
          실습기관을 직접 구하기 어려운 이유
        </h3>

        <div className="mt-3 space-y-2 text-[11px] leading-5 text-slate-700">
          <p>
            ✓ 신법 적용 대상자는 실습교육원의 대면 세미나 참석이 필요합니다.
          </p>
          <p>
            ✓ 가까운 실습교육원이 없어 다른 광역시로 이동해야 할 수도 있습니다.
          </p>
          <p>
            ✓ 실습 인정기간, 지도자 수용 인원, 모집 여부와 평일·주말 일정까지 맞아야 합니다.
          </p>
        </div>
      </div>

      {/* 7. 실습배정지원센터 */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-4">
        <h3 className="text-[15px] font-black text-slate-900">
          실습배정지원센터
        </h3>

        <p className="mt-2 text-[12px] leading-6 text-slate-600">
          단순히 거리만 가까운 곳이 아니라,
          학습자의 거주지·실습 가능 일정·대면 세미나·
          기관 모집 여부를 함께 확인합니다.
          <strong className="text-emerald-800">
            {" "}조건에 맞는 곳 중 최대한 가까운 실습교육원과
            실습기관을 찾아 배정을 지원합니다.
          </strong>
        </p>

        <p className="mt-2 text-[10px] leading-4 text-slate-500">
          ※ 등록 학습자 전용이며, 실제 배정은 기관의 모집 및
          수용 가능 여부에 따라 달라집니다.
        </p>

        <a
          href="/portal/with-one"
          className="mt-4 block rounded-xl bg-emerald-700 px-4 py-3 text-center text-[12px] font-bold text-white"
        >
          학사관리시스템에서 실습배정 신청하기
        </a>

        <a
          href="/social-worker-guide"
          className="mt-3 block text-center text-[11px] font-bold text-emerald-700"
        >
          사회복지사 2급 취득가이드 확인
        </a>
      </div>


      
{loginOpen && (
  <div
    className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 px-4 py-5 backdrop-blur-[3px]"
    onClick={() => setLoginOpen(false)}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="실습기관 찾기 회원 로그인"
      className="max-h-[90dvh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <ShieldCheck size={25} />
        </div>

        <button
          type="button"
          onClick={() => setLoginOpen(false)}
          aria-label="닫기"
          className="rounded-full bg-slate-100 p-2 text-slate-500"
        >
          <X size={19} />
        </button>
      </div>

      <h2 className="mt-4 text-[20px] font-black text-slate-900">
        등록회원은 무료로 이용할 수 있어요!
      </h2>

      <p className="mt-2 break-keep text-[12px] leading-5 text-slate-500">
        로그인하시면 전국 실습기관 목록과 실습비용,
        내 주변 기관까지 확인하실 수 있습니다.
      </p>

      <div className="mt-4 space-y-3 rounded-2xl bg-emerald-50 p-4">
        {[
          "전국 실습기관 목록 무료 열람",
          "기관별 실습비용 및 주소 확인",
          "지도 기반 내 주변 실습기관 찾기",
          "거리순 정렬 및 지역·주소 검색",
        ].map((item) => (
          <div key={item} className="flex items-center gap-2.5">
            <ShieldCheck
              size={17}
              className="shrink-0 text-emerald-700"
            />
            <span className="text-[12px] font-semibold text-slate-700">
              {item}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-5 border-t border-slate-100 pt-5">
        <h3 className="text-[14px] font-extrabold text-slate-900">
          이미 등록회원이신가요?
        </h3>

        <p className="mt-1 text-[11px] text-slate-500">
          등록하신 이름과 휴대폰 번호를 입력해주세요.
        </p>

        <form onSubmit={submitLogin} className="mt-3 space-y-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="이름"
            autoComplete="name"
            required
            className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-[13px] outline-none focus:border-emerald-600"
          />

          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="휴대폰 번호"
            inputMode="tel"
            autoComplete="tel"
            required
            className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-[13px] outline-none focus:border-emerald-600"
          />

          {loginError && (
            <p role="alert" className="text-[12px] text-red-600">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            disabled={login.isPending}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-[14px] font-extrabold text-white disabled:opacity-50"
          >
            {login.isPending ? "로그인 확인 중..." : "등록회원 로그인"}
            <ArrowRight size={16} />
          </button>
        </form>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-5">
        <h3 className="text-center text-[13px] font-extrabold text-slate-900">
          사회복지사 2급을 처음 알아보시나요?
        </h3>

        <a
          href="/social-worker-guide"
          className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 text-[12px] font-bold text-emerald-800"
        >
          사회복지사 2급 취득 가이드
          <ArrowRight size={15} />
        </a>

        <a
          href="/consultation"
          className="mt-2 flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-100 text-[12px] font-bold text-slate-700"
        >
          사회복지사 2급 상담 신청
          <ArrowRight size={15} />
        </a>
      </div>
    </div>
  </div>
)}
    </SectionShell>
  );
}

function ComparePage(){return <SectionShell><p className="text-sm text-slate-600">학습관리 서비스를 선택할 때 확인해야 할 항목입니다. 특정 기관의 실제 제공 여부는 상담 전에 확인하세요.</p>{[["학사일정","개인별 수업·실습·행정 일정 확인"],["과목 누락 예방","필수·선택 과목 및 기존 이수내역 검토"],["실습 준비","선이수 요건·실습기관·실습 예정월 확인"],["행정절차","학습자등록·학점인정·학위신청 안내"],["자격증 신청","예상 신청시기와 협회 신청절차 확인"],["학생 포털","학생이 직접 진행상황을 조회할 수 있는지"]].map(([a,b])=><div key={a} className="rounded-xl border bg-white p-4"><p className="font-bold">{a}</p><p className="mt-1 text-xs text-slate-500">{b}</p></div>)}</SectionShell>}
export default function EmploymentCenterPage(){

  const freeEducationStatus =
    trpc.employmentCenter.freeEducationStatus.useQuery(
      undefined,
      {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 60_000,
      }
    );

  const educationEnabled =
    freeEducationStatus.data?.enabled === true;

  const [privacyOpen, setPrivacyOpen] = useState(false);
const isConsultationEmbed = (() => {
  const params = new URLSearchParams(window.location.search);

  return (
    params.get("section") === "consultation" &&
    params.get("embed") === "1"
  );
})();

const [portalToken, setPortalToken] = useState(
  readSupportPortalToken
);

const [
  privateCertificateOpen,
  setPrivateCertificateOpen,
] = useState(false);

const portalMeQuery =
  trpc.studentPortal.me.useQuery(
    { token: portalToken },
    {
      enabled: Boolean(portalToken),
      retry: false,
      refetchOnWindowFocus: true,
      refetchInterval: 60_000,
    }
  );

const isPortalLoggedIn =
  portalMeQuery.data?.authenticated === true;
useEffect(() => {
  const syncPortalToken = () => {
    setPortalToken(readSupportPortalToken());
  };

  window.addEventListener("storage", syncPortalToken);
  window.addEventListener("pageshow", syncPortalToken);

  return () => {
    window.removeEventListener("storage", syncPortalToken);
    window.removeEventListener("pageshow", syncPortalToken);
  };
}, []);
 const [section, setSection] = useState<Section>(() => {
  const params = new URLSearchParams(window.location.search);
  const requested = params.get("section");

  if (requested === "consultation") {
    return "consultation";
  }

  if (requested === "certificate") {
    return "certificate";
  }

  return "home";
});
 const [menu,setMenu]=useState(false);
 const [session,setSession]=useState<{token:string;expiresAt:number}|null>(()=>readSession());
 useEffect(()=>{const onPop=()=>setSection("home");window.addEventListener("popstate",onPop);return()=>window.removeEventListener("popstate",onPop)},[]);
 const go = (next: Section) => {
  if (next === "consultation") { window.location.href = "/consultation"; return; }
  if (next === "resume") return;

  if (next === "practiceSupport") {
    window.location.href = "/practice-support";
    return;
  }

  if (next === "volunteer") {
    window.location.href = "/volunteer";
    return;
  }

   if (next === "salary") {
    window.location.href = "/salary-calculator";
    return;
  }

  if (next === "careerTest") {
    window.location.href = "/career-test";
    return;
  }
if (next === "benefits") {
  window.location.href = "/social-worker-benefits";
  return;
}

  setSection(next);
  setMenu(false);
  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
};
const portalLogout =
  trpc.studentPortal.logout.useMutation();

const signout = async () => {
  const token = readSupportPortalToken();

  if (token) {
    try {
      await portalLogout.mutateAsync({ token });
    } catch {
      alert("서버 로그아웃에 실패했습니다. 잠시 후 다시 시도해주세요.");
      return;
    }

    localStorage.removeItem(SUPPORT_PORTAL_TOKEN_KEY);
    setPortalToken("");
  }

  sessionStorage.removeItem(SESSION_KEY);
  setSession(null);
  go("home");
};

if (isConsultationEmbed) {
  return (
    <div className="min-h-screen bg-[#080b08] text-white">
      <div className="mx-auto max-w-[560px]">
        <ConsultationForm />
      </div>
    </div>
  );
}

// Shared support dialogs. Do not include the consultation form in the date-only result.
const supportParams = new URLSearchParams(window.location.search);
const supportSection = supportParams.get("section");
const supportEmbed = supportParams.get("embed") === "1" &&
  (supportSection === "certificate" || supportSection === "practice" || supportSection === "jobs");

if (supportEmbed) {
  const closeSupport = () => {
    if (window.parent !== window) window.parent.postMessage("welfare-support-close", window.location.origin);
    else window.location.href = "/consultation";
  };
  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <div className="mx-auto max-w-[560px]">
        {supportSection === "certificate" && <CertificateWizard dateOnly />}
        {supportSection === "practice" && <PracticePage
          portalToken={isPortalLoggedIn ? portalToken : ""}
          loggedIn={isPortalLoggedIn}
          onPortalLogin={setPortalToken}
        />}
        {supportSection === "jobs" && <LegacyEmploymentJobs
          portalToken={isPortalLoggedIn ? portalToken : ""}
          onPortalLogin={setPortalToken}
          onSessionChange={setSession}
          onBack={closeSupport}
        />}
      </div>
    </div>
  );
}

 if (section === "consultation") return <ConsultationPage />;

if (
  new URLSearchParams(window.location.search).get("section") ===
  "development-story"
) {
  return <WelfareDevelopmentStoryPage />;
}

if (
  new URLSearchParams(window.location.search).get("section") ===
  "anonymous-questions"
) {
  return (
    <div className="min-h-screen bg-[#f1f5fb] text-slate-900">

      <div className="mx-auto flex min-h-screen max-w-[560px] flex-col bg-[#f8fafc] shadow-sm">

        {/* 커뮤니티 페이지 헤더 */}
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">

          <a
            href="/employment-center"
            aria-label="홈으로 돌아가기"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"
          >
            <ArrowLeft size={20} />
          </a>

          <div className="min-w-0">
            <p className="text-[11px] font-bold text-blue-600">
              사회복지 통합지원센터
            </p>

            <h1 className="text-sm font-black text-slate-900">
              익명 커뮤니티
            </h1>
          </div>

        </header>

        {/* 익명 질문 및 답변 */}
        <main className="flex-1 px-4 pb-10">
          <WelfareAnonymousQuestions />
        </main>

        <footer className="border-t border-slate-200 px-4 py-6 text-center">
          <p className="text-xs font-bold text-slate-500">
            사회복지 통합지원센터
          </p>
        </footer>

      </div>
    </div>
  );
}

 return <div className="min-h-screen bg-[#f1f5fb] text-slate-900"><div className="mx-auto flex min-h-screen max-w-[560px] flex-col bg-[#f8fafc] shadow-[0_0_40px_rgba(18,48,88,.08)]">
 <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 px-4 py-3 backdrop-blur"><div className="flex items-center justify-between gap-2"><button onClick={()=>section==="home"?setMenu(v=>!v):go("home")} className="flex min-w-0 items-center gap-2 text-left">

<span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-50">
  {section === "home" ? (
    <img
      src={CENTER_SYMBOL}
      alt="사회복지 통합지원센터"
      className="h-full w-full object-contain"
    />
  ) : (
    <ArrowLeft size={19} className="text-blue-700" />
  )}
</span>

<span className="min-w-0"><span className="block truncate text-[11px] font-bold text-blue-600">사회복지 통합지원센터</span><span className="block truncate text-sm font-black">{section==="home"?"나에게 필요한 정보를 한눈에":SECTION_LABEL[section]}</span></span></button><div className="flex shrink-0 items-center gap-2"><a href="/portal/with-one" className="rounded-lg bg-blue-50 px-2.5 py-2 text-[11px] font-bold text-blue-700">학사관리시스템</a><button onClick={()=>setMenu(v=>!v)} className="rounded-lg border p-2" aria-label="메뉴"><SlidersHorizontal size={17}/></button></div></div>
{menu && (
  <nav className="flex flex-col gap-1 border-t border-slate-100 bg-white px-4 py-3">
 {CARDS.filter(
  c => c.key !== "freeEducation" || educationEnabled
).map((c) => (
  <button
    key={c.key}
    type="button"
    disabled={c.key === "resume"}
    onClick={() => go(c.key)}
    className={`rounded-lg px-3 py-2 text-left text-xs font-bold ${
      c.key === "resume"
        ? "cursor-not-allowed text-slate-400"
        : "hover:bg-white"
    }`}
  >
    {c.title}
  </button>
))}
<a
  className="rounded-lg px-3 py-2 text-xs font-bold"
  href="/social-worker-guide?tab=guide"
>
  사회복지사 2급 취득 가이드
</a>

<a
  className="rounded-lg px-3 py-2 text-left text-xs font-bold"
  href="/social-worker-guide?tab=service"
>
  학습관리 비교
</a>
<a
  href="/portal/with-one"
  className="rounded-lg px-3 py-2 text-xs font-bold"
>
  {isPortalLoggedIn
    ? "학사관리시스템으로 이동"
    : "학사관리시스템 로그인"}
</a>
{(isPortalLoggedIn || session) && (
  <button
    type="button"
    onClick={signout}
    disabled={portalLogout.isPending}
    className="rounded-lg px-3 py-2 text-left text-xs font-bold text-red-600 disabled:opacity-50"
  >
    {portalLogout.isPending ? "로그아웃 중..." : "로그아웃"}
  </button>
)}
  </nav>
)}
</header>
 
{section === "home" && (
  <main className="px-4 pb-6">

    {/* 메인 배너 */}
    <section
      className="relative mt-4 overflow-hidden rounded-[22px] bg-gradient-to-br from-[#123f87] to-[#0869d8] px-5 py-6 text-white"
      style={{
        backgroundImage: `url("${HERO_BANNER}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className="relative z-10 max-w-[78%]">
        <p className="text-[10px] font-bold tracking-wide text-blue-100">
          SOCIAL WELFARE SUPPORT
        </p>

        <h1 className="mt-3 text-[21px] font-black leading-[1.35] tracking-tight">
          사회복지 정보부터
          <br />
          취업 준비까지 한곳에서
        </h1>

        <p className="mt-3 text-[11px] leading-[1.7] text-blue-100">
          일자리, 실습, 지원제도, 자격증 신청시기를
          쉽고 빠르게 확인하세요.
        </p>
      </div>

      <div className="relative z-10 mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => go("certificate")}
          className="rounded-full bg-white px-4 py-2.5 text-[11px] font-extrabold text-blue-700 shadow-sm"
        >
          자격증 예상일 확인
        </button>

        <button
          type="button"
          onClick={() => go("jobs")}
          className="rounded-full border border-white/25 bg-blue-950/30 px-4 py-2.5 text-[11px] font-bold text-white"
        >
          내 주변 일자리
        </button>
      </div>
    </section>

    {/* 사회복지 알아보기 */}
<section className="mt-7">
  <h2 className="mb-3 flex items-center gap-2 text-[17px] font-black text-slate-900">
    <span className="h-5 w-1 rounded-full bg-blue-600" />
    사회복지 알아보기
  </h2>

  <div className="space-y-2.5">

  <button
    type="button"
    data-support-consultation="true"
    onClick={() => go("consultation")}
    className="group flex min-h-[96px] w-full items-center gap-3 rounded-[17px] bg-gradient-to-br from-[#164b9c] to-[#0869d8] px-4 py-4 text-left text-white shadow-md transition-all hover:brightness-110 active:scale-[0.99]"
  >
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-white/15">
      <MessageCircle size={25} />
    </span>

    <span className="min-w-0 flex-1">
      <span className="block text-[13px] font-semibold text-blue-100">
        사회복지사 2급
      </span>

      <span className="mt-0.5 block text-[19px] font-black !text-white">
        무료 상담 신청하기
      </span>

      <span className="mt-1 block text-[11px] text-blue-100">
        나에게 맞는 취득 과정과 학습일정 안내
      </span>
    </span>

    <ChevronRight
      size={20}
      className="shrink-0 text-white"
    />
  </button>

    {[
      {
        href: "/intro",
        icon: BookOpen,
        title: "사회복지사, 어떤 직업일까요?",
        sub: "직업 소개 · 자격요건 · 취업분야 · 급여",
        tint: "bg-blue-100 text-blue-600",
      },
      {
        href: "/career-test",
        icon: Sparkles,
        title: "진로·성향 테스트",
        sub: "나에게 맞는 사회복지 분야 알아보기",
        tint: "bg-violet-100 text-violet-600",
      },
      {
        ...CERTIFICATE_CARD,
        href: "/employment-center?section=certificate",
      },
    ].map(item => (
      <a
        key={item.href}
        href={item.href}
        className="group flex min-h-[86px] items-center gap-3 rounded-[17px] border border-slate-200 bg-white px-4 py-3 shadow-[0_3px_12px_rgba(15,43,83,0.035)]"
      >
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${item.tint}`}
        >
          <item.icon size={23} />
        </span>

        <span className="min-w-0 flex-1">
          <b className="block text-[13px] font-extrabold text-slate-900">
            {item.title}
          </b>

          <span className="mt-1 block text-[11px] text-slate-500">
            {item.sub}
          </span>
        </span>

        <ChevronRight
          size={16}
          className="shrink-0 text-slate-400"
        />
      </a>
    ))}
  </div>
</section>

{/* 익명 커뮤니티 바로가기 */}
<a
  href="/employment-center?section=anonymous-questions"
  className="mt-5 flex items-center gap-3 rounded-[18px] bg-gradient-to-r from-[#123f87] to-[#0869d8] px-4 py-5 text-white shadow-md transition hover:brightness-105"
>
  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
    <MessageCircle size={25} />
  </span>

  <span className="min-w-0 flex-1">
    <strong className="block text-[17px] font-black !text-white">
      무엇이든 물어보세요
    </strong>

    <span className="mt-1 block text-[11px] leading-5 text-blue-100">
      회원가입 없이 자유롭게 익명 질문하기
    </span>
  </span>

  <ChevronRight
    size={20}
    className="shrink-0 text-white"
  />
</a>

{/* 주요 서비스 및 등록자 지원 서비스 */}
{[
  {
    title: "주요 서비스",
    label: "무료 이용",
    cards: MAIN_CARDS.filter(
  c =>
    c.key !== "consultation" &&
    (c.key !== "freeEducation" || educationEnabled)
),
  },
  {
    title: "등록자 지원 서비스",
    label: "등록자 전용",
    cards: STUDENT_CARDS,
  },
].map(group => (
  <section key={group.title} className="mt-8">
    <div className="mb-3 flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-[17px] font-black text-slate-900">
        <span className="h-5 w-1 rounded-full bg-blue-600" />
        {group.title}
      </h2>

      <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700">
        {group.label}
      </span>
    </div>

    <div className="grid grid-cols-2 gap-2.5">
      {group.cards.map(c => {
        const disabled = c.key === "resume";

        return (
          <button
            key={c.key}
            type="button"
            disabled={disabled}
            data-support-consultation={
              c.key === "consultation"
                ? "true"
                : undefined
            }
            onClick={() => {
              if (c.key === "academic") {
                window.location.href =
                  "/portal/with-one";
                return;
              }

              if (c.key === "privateCertificate") {
  setPrivateCertificateOpen(true);
  return;
}

if (c.key === "resume") {
  return;
}

go(c.key);
            }}
            className={`group flex min-h-[91px] items-center gap-2 rounded-[17px] border border-slate-200/80 bg-white px-3 py-3 text-left shadow-[0_3px_12px_rgba(15,43,83,0.035)] transition-all ${
              disabled
                ? "cursor-not-allowed opacity-60"
                : "hover:border-blue-200 hover:shadow-md active:scale-[0.99]"
            } ${
              c.key === "resume"
                ? "col-span-2"
                : ""
            }`}
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] ${c.tint}`}
            >
              <c.icon size={21} strokeWidth={2} />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block break-keep text-[12px] font-extrabold leading-[1.35] text-slate-900">
                {c.title}
              </span>

              <span className="mt-1 block break-keep text-[10px] leading-[1.35] text-slate-500">
                {c.sub}
              </span>
            </span>

            <ChevronRight
              size={14}
              className="shrink-0 text-slate-400"
            />
          </button>
        );
      })}
    </div>
  </section>
))}

    {/* 취득 준비 가이드 */}
    <section className="mt-8">
      <h2 className="mb-3 flex items-center gap-2 text-[17px] font-black text-slate-900">
        <span className="h-5 w-1 rounded-full bg-blue-600" />
        취득 준비 가이드
      </h2>

      <div className="space-y-2.5">

        <a
          href="/social-worker-guide"
          className="group flex min-h-[86px] items-center gap-3 overflow-hidden rounded-[17px] border border-blue-100 bg-gradient-to-r from-white via-white to-blue-50 px-4 py-3 shadow-[0_3px_12px_rgba(15,43,83,0.035)]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-blue-100 text-blue-600">
            <BookOpen size={23} />
          </span>

          <span className="min-w-0 flex-1">
            <b className="block text-[13px] font-extrabold text-slate-900">
              사회복지사 2급 취득 가이드
            </b>

            <small className="mt-1 block text-[11px] leading-4 text-slate-500">
              이론·실습·행정절차·자격증 신청
            </small>
          </span>

          <ChevronRight
            size={18}
            className="shrink-0 text-slate-600"
          />
        </a>

       <a
  href="/social-worker-guide?tab=service"
  className="group flex min-h-[86px] w-full items-center gap-3 overflow-hidden rounded-[17px] border border-cyan-100 bg-gradient-to-r from-white via-white to-cyan-50 px-4 py-3 text-left shadow-[0_3px_12px_rgba(15,43,83,0.035)]"
>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-cyan-100 text-blue-600">
            <ShieldCheck size={23} />
          </span>

          <span className="min-w-0 flex-1">
            <b className="block text-[13px] font-extrabold text-slate-900">
              학습관리 서비스 비교
            </b>

            <small className="mt-1 block text-[11px] leading-4 text-slate-500">
              일정·과목·실습·행정 관리 항목
            </small>
          </span>

                    <ChevronRight
            size={18}
            className="shrink-0 text-slate-600"
          />
                                </a>

        <AcquisitionPreparationTools />

      </div>
    </section>

        {/* 사회복지 최신 소식 */}
    <SocialWelfareNewsSection />

    {/* 사회복지통합지원센터 언론보도 */}
    <SocialWelfarePressSection />

    {/* 등록자 후기 */}
<SocialWelfareReviewSection />

{/* 사회복지 관련 기관 바로가기 */}
<SocialWelfareLinksSection />

</main>
)}

<PrivateCertificateSupportDialog
  open={privateCertificateOpen}
  onOpenChange={setPrivateCertificateOpen}
  portalToken={isPortalLoggedIn ? portalToken : ""}
  onPortalLogin={(token) => {
    localStorage.setItem(
      SUPPORT_PORTAL_TOKEN_KEY,
      token
    );

    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    setPortalToken(token);
  }}
  getDeviceToken={getEmploymentTrialDeviceToken}
/>

{section === "jobs" && (
  <LegacyEmploymentJobs
    portalToken={isPortalLoggedIn ? portalToken : ""}
    onPortalLogin={setPortalToken}
    onSessionChange={setSession}
    onBack={() => go("home")}
  />
)}
 {section==="funds"&&<FundWizard/>}

{section === "freeEducation" && (
  <FreeEducationPage />
)}
 {section === "certificate" && (
  <CertificateWizard />
)}
 {section === "practice" && (
  <PracticePage
    portalToken={isPortalLoggedIn ? portalToken : ""}
    loggedIn={isPortalLoggedIn}
    onPortalLogin={setPortalToken}
  />
)}
 {section==="resume"&&<ResumeEditor/>}

 {section==="compare"&&<ComparePage/>}
{/* 통합지원센터 푸터 */}
<footer className="mt-auto border-t border-slate-200 bg-[#f8fafc] px-4 pt-4 pb-24">

  {/* 가로 3단 구성 */}
  <div className="grid grid-cols-[1.35fr_1fr_1.1fr] gap-2">

   {/* 왼쪽: 센터 로고 */}
<div className="flex min-w-0 items-start pr-2">
  <img
    src={CENTER_LOGO}
    alt="사회복지 통합지원센터"
    className="h-auto w-full max-w-[160px] object-contain"
  />
</div>

    {/* 가운데: 서비스 */}
    <div className="min-w-0 border-l border-slate-200 pl-3">
      <h4 className="mb-2 text-[10px] font-extrabold text-slate-900">
        서비스
      </h4>

      <div className="flex flex-col items-start gap-1">
        {[
          { label: "자격증 신청 예상일", key: "certificate" },
          { label: "일자리 찾기", key: "jobs" },
          { label: "실습기관 찾기", key: "practice" },
          { label: "지원금 찾기", key: "funds" },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => go(item.key as Section)}
            className="text-left text-[9px] leading-[1.4] text-slate-600 hover:text-blue-600"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>

    {/* 오른쪽: 문의사항 */}
    <div className="min-w-0 border-l border-slate-200 pl-3">
      <h4 className="mb-2 text-[10px] font-extrabold text-slate-900">
        문의사항
      </h4>

      <a
        href="tel:01093117148"
        className="flex items-center gap-1 text-[11px] font-black text-blue-600"
      >
        <span className="shrink-0">☎</span>
        <span>010-9311-7148</span>
      </a>

      <p className="mt-1 text-[9px] leading-[1.5] text-slate-500">
  이재준 (개발·운영 담당)
</p>

<a
  href="/employment-center?section=development-story"
  className="mt-3 flex items-center gap-1 break-keep rounded-md bg-blue-50 px-2 py-2 text-[10px] font-bold leading-4 text-blue-700 transition hover:bg-blue-100"
>
  사회복지 통합지원센터 개발 이야기
  <ChevronRight size={12} className="shrink-0" />
</a>
    </div>
  </div>
{/* 상담 및 SNS 채널 */}
<SocialWelfareSocialLinks />

    {/* 직업정보제공사업 신고정보 및 정책 */}
  <div className="mt-4 space-y-3 border-t border-slate-200 py-4">

    {/* 직업정보제공사업 신고번호 */}
    <div className="space-y-1">
      <p className="text-[11px] font-bold text-slate-700">
        직업정보제공사업 신고번호
      </p>

      <p className="break-words text-[11px] leading-5 text-slate-600">
        {EMPLOYMENT_REPORT_NUMBER}
      </p>
    </div>

    {/* 개인정보처리방침 및 체불사업주 명단 */}
    <div className="flex flex-wrap items-center gap-2">

      <button
        type="button"
        onClick={() => setPrivacyOpen(true)}
        className="text-[11px] font-bold text-slate-700 hover:text-blue-600"
      >
        개인정보처리방침
      </button>

      <span className="text-[10px] text-slate-300">
        |
      </span>

      <a
        href={WAGE_ARREARS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-blue-600"
      >
        체불사업주 명단 조회
        <ExternalLink size={11} />
      </a>

    </div>

    {/* 저작권 */}
    <p className="text-[9px] text-slate-400">
      © 2026 사회복지 통합지원센터. All rights reserved.
    </p>

  </div>

</footer>
<Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
  <DialogContent
    className="max-h-[88dvh] w-[calc(100%-24px)] max-w-[640px] overflow-y-auto rounded-2xl p-0"
  >
    <DialogHeader className="border-b border-slate-200 px-6 pb-5 pt-6">
      <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
        <ShieldCheck size={24} className="text-blue-600" />
      </div>

      <DialogTitle className="text-xl font-black text-slate-900">
        개인정보처리방침
      </DialogTitle>

      <DialogDescription className="text-xs leading-5 text-slate-500">
        사회복지 통합지원센터 개인정보 보호 및 처리에 관한 정책
      </DialogDescription>

      <p className="pt-2 text-[11px] text-slate-400">
        시행일 : 2026년 12월 17일
      </p>
    </DialogHeader>

    <div className="space-y-6 px-6 py-5 text-[13px] leading-6 text-slate-600">

      {/* 개인정보처리방침 소개 */}
      <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
        <p className="font-bold text-slate-900">
          이용자의 소중한 개인정보를 보호합니다.
        </p>

        <p className="mt-2 text-xs leading-6">
          위드원교육(이하 "회사")은 사회복지 통합지원센터를
          운영함에 있어 이용자의 개인정보를 중요하게 생각하며,
          「개인정보 보호법」 및 관련 법령에 따라
          개인정보를 적법하게 처리하고 보호하기 위해
          본 개인정보처리방침을 수립합니다.
        </p>
      </div>

      {/* 제1조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제1조. 개인정보의 처리 목적
        </h3>

        <p>
          회사는 다음의 목적을 위하여 개인정보를 처리합니다.
          처리한 개인정보는 해당 목적 이외의 용도로 이용하지
          않으며, 이용 목적이 변경되는 경우 관련 법령에 따른
          필요한 조치를 이행합니다.
        </p>

        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>기존 등록 회원 확인 및 서비스 이용 권한 관리</li>
          <li>학습자별 학사관리 및 교육과정 관련 정보 제공</li>
          <li>사회복지 관련 채용정보 및 실습기관 정보 제공</li>
          <li>자격증 취득 상담 및 개인별 학습설계 지원</li>
          <li>이용자 문의 및 민원 처리</li>
          <li>서비스 부정 이용 방지 및 시스템 운영 관리</li>
        </ol>
      </section>

      {/* 제2조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제2조. 처리하는 개인정보의 항목
        </h3>

        <p>
          회사는 서비스 제공에 필요한 개인정보를
          처리 목적에 따라 최소한의 범위에서 이용합니다.
        </p>

        <div className="mt-3 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200">

          {[
            [
              "회원 확인",
              "성명, 휴대전화번호",
            ],
            [
              "학습관리 및 상담",
              "성명, 연락처, 최종학력, 학습 관련 정보 및 상담 신청 내용",
            ],
            [
              "자격증 취득 일정 분석",
              "최종학력, 기존 이수과목, 보유학점, 보유 자격증 및 학습 시작 예정일",
            ],
            [
              "채용정보 및 실습기관 검색",
              "이용자가 입력한 검색 주소 또는 지역 정보",
            ],
            [
              "현재 위치 검색",
              "이용자가 위치 접근을 허용한 경우 현재 위치 좌표",
            ],
            [
              "서비스 이용 및 인증",
              "로그인 인증 토큰, 세션 정보, 체험 서비스 식별정보",
            ],
          ].map(([label, value]) => (
            <div
              key={label}
              className="grid grid-cols-[100px_1fr] text-xs"
            >
              <div className="bg-slate-50 p-3 font-bold text-slate-700">
                {label}
              </div>

              <div className="p-3 leading-5">
                {value}
              </div>
            </div>
          ))}

        </div>

        <p className="mt-3">
          본 서비스의 기존 등록 회원 확인 과정에서는
          별도의 아이디 및 비밀번호를 생성하지 않으며,
          기존에 등록된 회원 정보와 이용자가 입력한 정보를
          대조하여 서비스 이용 권한을 확인합니다.
        </p>
      </section>

      {/* 제3조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제3조. 개인정보의 처리 및 보유기간
        </h3>

        <p>
          회사는 관련 법령에 따른 개인정보 보유기간 또는
          개인정보 수집 시 이용자에게 안내한 보유기간 내에서
          개인정보를 처리하고 보유합니다.
        </p>

        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            회원 확인 및 학습관리 정보:
            회원 관리 및 교육서비스 제공에 필요한 기간
          </li>
          <li>
            상담 및 문의 정보:
            상담 처리 및 후속 안내에 필요한 기간
          </li>
          <li>
            서비스 인증 정보:
            해당 인증정보의 유효기간 및 서비스 운영에
            필요한 기간
          </li>
        </ol>

        <p className="mt-2">
          처리 목적이 달성되거나 보유기간이 종료된 경우에는
          지체 없이 개인정보를 파기합니다. 다만 관계 법령에
          따라 보존할 필요가 있는 경우에는 해당 법령에서
          정한 기간 동안 별도로 보관합니다.
        </p>
      </section>

      {/* 제4조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제4조. 개인정보의 제3자 제공
        </h3>

        <p>
          회사는 이용자의 개인정보를 처리 목적의 범위
          내에서 이용하며, 이용자의 동의 또는 관련 법령에
          따른 적법한 근거 없이 개인정보를 제3자에게
          제공하지 않습니다.
        </p>

        <p className="mt-2">
          개인정보의 제3자 제공이 필요한 경우에는
          제공받는 자, 제공 목적, 제공 항목 및 보유기간 등
          관련 법령에서 요구하는 사항을 안내하고
          필요한 절차를 이행합니다.
        </p>
      </section>

      {/* 제5조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제5조. 개인정보 처리업무의 위탁 및 국외이전
        </h3>

        <p>
          회사는 서비스 운영, 시스템 유지보수 및 데이터
          관리 등을 위하여 필요한 경우 개인정보
          처리업무를 외부 전문업체에 위탁할 수 있습니다.
        </p>

        <p className="mt-2">
          개인정보 처리업무를 위탁하는 경우 관련 법령에
          따라 수탁자 및 위탁업무의 내용을 공개하고,
          개인정보가 안전하게 처리되도록 관리·감독합니다.
        </p>

        <p className="mt-2">
          개인정보가 국외로 이전되는 경우에는 관련 법령에
          따른 적법한 이전 근거를 확보하고 이전 국가,
          이전받는 자, 이전 항목, 목적 및 보유기간 등
          필요한 사항을 안내합니다.
        </p>
      </section>

      {/* 제6조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제6조. 개인정보의 파기 절차 및 방법
        </h3>

        <p>
          회사는 개인정보 보유기간이 경과하거나 처리
          목적이 달성되어 개인정보가 불필요하게 된 경우
          지체 없이 해당 개인정보를 파기합니다.
        </p>

        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            전자적 파일 형태의 개인정보는 복구 및 재생이
            불가능한 방법으로 삭제합니다.
          </li>
          <li>
            종이 문서 형태의 개인정보는 분쇄 또는 소각
            등의 방법으로 파기합니다.
          </li>
          <li>
            법령에 따른 보존 의무가 있는 정보는 다른
            개인정보와 분리하여 관리합니다.
          </li>
        </ol>
      </section>

      {/* 제7조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제7조. 정보주체의 권리·의무 및 행사방법
        </h3>

        <p>
          이용자는 회사에 대하여 관련 법령에서 정하는
          개인정보 보호에 관한 권리를 행사할 수 있습니다.
        </p>

        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>개인정보 열람 요구</li>
          <li>개인정보 정정 및 삭제 요구</li>
          <li>개인정보 처리정지 요구</li>
          <li>개인정보 수집·이용 동의 철회</li>
        </ol>

        <p className="mt-2">
          권리 행사는 개인정보 보호 담당자에게 전화,
          서면 등의 방법으로 요청할 수 있으며, 회사는
          관련 법령에 따라 필요한 조치를 이행합니다.
          대리인을 통한 권리 행사도 관련 법령에서 정한
          절차에 따라 가능합니다.
        </p>
      </section>

      {/* 제8조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제8조. 개인정보의 안전성 확보조치
        </h3>

        <p>
          회사는 개인정보의 분실, 도난, 유출, 위조,
          변조 또는 훼손을 방지하기 위하여 관련 법령에
          따른 안전성 확보조치를 이행합니다.
        </p>

        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>개인정보 접근 권한의 관리 및 제한</li>
          <li>개인정보의 안전한 저장 및 전송을 위한 보호조치</li>
          <li>서비스 인증정보 및 시스템 접근 관리</li>
          <li>개인정보 취급 업무에 대한 관리적 보호조치</li>
          <li>시스템 보안 점검 및 침해사고 예방조치</li>
        </ol>
      </section>

      {/* 제9조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제9조. 브라우저 저장정보의 이용 및 거부
        </h3>

        <p>
          회사는 회원 인증 상태 유지, 서비스 이용 권한
          확인 및 체험 서비스 관리를 위해 브라우저의
          로컬 스토리지(Local Storage)와 세션 스토리지
          (Session Storage)를 이용합니다.
        </p>

        <p className="mt-2">
          이용자는 브라우저 설정을 통해 해당 저장정보를
          삭제하거나 저장을 제한할 수 있습니다.
          다만 저장정보를 삭제하거나 차단하는 경우
          로그인 유지 및 일부 회원 전용 서비스 이용에
          제한이 발생할 수 있습니다.
        </p>
      </section>

      {/* 제10조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제10조. 위치정보 및 외부 서비스 이용
        </h3>

        <p>
          본 서비스는 이용자가 원하는 지역의 채용정보
          및 실습기관 정보를 조회할 수 있도록 지도 기반
          검색 기능을 제공합니다.
        </p>

        <p className="mt-2">
          현재 위치를 이용하는 기능은 이용자가 브라우저의
          위치 접근 권한을 허용한 경우에 작동합니다.
          이용자는 브라우저 또는 기기 설정을 통해
          위치 접근 권한을 변경하거나 철회할 수 있습니다.
        </p>

        <p className="mt-2">
          본 서비스에서 제공하는 외부 홈페이지로 이동하는
          경우에는 해당 홈페이지의 개인정보처리방침이
          적용될 수 있습니다.
        </p>
      </section>

      {/* 제11조 */}
      <section>
        <h3 className="mb-3 font-black text-slate-900">
          제11조. 개인정보 보호 담당자 및 문의처
        </h3>

        <p className="mb-3">
          회사는 개인정보 처리와 관련한 이용자의 문의,
          권리 행사 및 불만 처리를 위하여 다음과 같이
          개인정보 보호 담당자 및 문의처를 안내합니다.
        </p>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">

          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100">
              <ShieldCheck
                size={22}
                className="text-blue-700"
              />
            </div>

            <div>
              <p className="text-sm font-black text-slate-900">
                개인정보 보호 담당자
              </p>
              <p className="text-[11px] text-slate-500">
                Privacy Contact
              </p>
            </div>
          </div>

          <dl className="space-y-2.5 text-xs">

            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">
                개인정보처리자
              </dt>
              <dd className="font-bold text-slate-900">
                위드원교육
              </dd>
            </div>

            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">
                담당자
              </dt>
              <dd className="font-bold text-slate-900">
                이재준 팀장
              </dd>
            </div>

            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">
                담당 업무
              </dt>
              <dd className="text-right font-bold text-slate-900">
                시스템 개발·운영 및 개인정보 관리
              </dd>
            </div>

            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">
                연락처
              </dt>
              <dd>
                <a
                  href="tel:01093117148"
                  className="font-bold text-blue-700 hover:underline"
                >
                  010-9311-7148
                </a>
              </dd>
            </div>

          </dl>

          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="text-[11px] leading-5 text-slate-500">
              개인정보의 열람, 정정, 삭제, 처리정지 및
              기타 개인정보 보호 관련 문의는 위 담당자를
              통해 요청하실 수 있습니다.
            </p>
          </div>

        </div>
      </section>

      {/* 제12조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제12조. 개인정보 침해에 대한 구제방법
        </h3>

        <p>
          이용자는 개인정보 침해로 인한 상담 및 피해구제,
          분쟁조정 등을 아래 기관에 신청할 수 있습니다.
        </p>

        <div className="mt-3 space-y-2">

          {[
            {
              name: "개인정보침해 신고센터",
              phone: "국번 없이 118",
              url: "https://privacy.kisa.or.kr",
            },
            {
              name: "개인정보 분쟁조정위원회",
              phone: "1833-6972",
              url: "https://www.kopico.go.kr",
            },
            {
              name: "대검찰청",
              phone: "국번 없이 1301",
              url: "https://www.spo.go.kr",
            },
            {
              name: "경찰청",
              phone: "국번 없이 182",
              url: "https://ecrm.police.go.kr",
            },
          ].map(item => (
            <a
              key={item.name}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 hover:bg-slate-50"
            >
              <div>
                <p className="text-xs font-bold text-slate-800">
                  {item.name}
                </p>

                <p className="mt-0.5 text-[11px] text-slate-500">
                  {item.phone}
                </p>
              </div>

              <ExternalLink
                size={14}
                className="text-slate-400"
              />
            </a>
          ))}

        </div>
      </section>

      {/* 제13조 */}
      <section>
        <h3 className="mb-2 font-black text-slate-900">
          제13조. 개인정보처리방침의 변경
        </h3>

        <p>
          본 개인정보처리방침은 관련 법령, 서비스 운영
          정책 및 개인정보 처리 환경의 변경에 따라
          수정될 수 있습니다.
        </p>

        <p className="mt-2">
          개인정보처리방침이 변경되는 경우에는 변경 내용과
          시행일을 홈페이지를 통해 공개합니다.
        </p>

        <div className="mt-3 rounded-xl bg-slate-100 p-3 text-xs">
          <p>공고일자 : 2026년 12월 17일</p>
          <p>시행일자 : 2026년 12월 17일</p>
        </div>
      </section>

      <div className="border-t border-slate-200 pt-4 text-center">
        <p className="text-xs font-bold text-slate-700">
          위드원교육
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          사회복지 통합지원센터
        </p>
      </div>

    </div>

    <div className="sticky bottom-0 border-t border-slate-200 bg-white px-6 py-4">
      <button
        type="button"
        onClick={() => setPrivacyOpen(false)}
        className="w-full rounded-xl bg-blue-600 py-3.5 text-sm font-bold text-white transition-colors hover:bg-blue-700"
      >
        확인
      </button>
    </div>

  </DialogContent>
</Dialog>
 {section!=="home"&&<div className="fixed bottom-4 left-1/2 z-30 flex w-[min(92%,520px)] -translate-x-1/2 justify-between rounded-2xl border bg-white p-2 shadow-xl"><button onClick={()=>go("home")} className="flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold"><Home size={16}/> 통합지원센터 홈</button><a href="/social-worker-guide" className="flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700"><BookOpen size={15}/> 취득 가이드</a></div>}
 
</div></div>;
}


type EmploymentQualification = "all" | "preparing" | "certified";
type EmploymentInstitution = "all" | "welfare" | "public";
function recruitmentSource(job: Job) {
  if (job.source === "alio") return "잡알리오";
  if (job.source === "welfare") return "사회복지시설정보시스템";
  if (job.source === "nara") return "나라일터";

  return "고용24";
}
function EmploymentFilters({ qualification, institution, onQualification, onInstitution }: {
  qualification: EmploymentQualification; institution: EmploymentInstitution;
  onQualification: (value: EmploymentQualification) => void;
  onInstitution: (value: EmploymentInstitution) => void;
}) {
  return <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
    <div><p className="mb-2 text-xs font-bold text-slate-700">자격증 보유 여부</p>
    <div className="flex flex-wrap gap-1.5">
      {([["all","전체"],["preparing","미소지·취득 준비 중"],["certified","2급 보유"]] as const).map(([v,label]) => <button key={v} type="button" aria-pressed={qualification===v} onClick={()=>onQualification(v)} className={`rounded-full border px-3 py-2 text-xs font-bold ${qualification===v?"border-blue-600 bg-blue-50 text-blue-700":"border-slate-200 text-slate-600"}`}>{label}</button>)}
    </div></div>
    <div><p className="mb-2 text-xs font-bold text-slate-700">기관 구분</p>
    <div className="flex flex-wrap gap-1.5">
      {([["all","전체"],["welfare","사회복지시설"],["public","공공기관"]] as const).map(([v,label]) => <button key={v} type="button" aria-pressed={institution===v} onClick={()=>onInstitution(v)} className={`rounded-full border px-3 py-2 text-xs font-bold ${institution===v?"border-blue-600 bg-blue-50 text-blue-700":"border-slate-200 text-slate-600"}`}>{label}</button>)}
    </div></div>
    {qualification==="preparing" && <p className="text-[11px] leading-5 text-slate-500">등록 사회복지시설의 보조업무 중 자격증 불필요 문구가 확인된 공고만 표시합니다. 실제 지원조건은 원문을 확인하세요.</p>}
  </div>;
}
function PublicEmploymentJobs({
  onLogin,
  activeToken = "",
  referencePoint = null,
  onSearchAddress,
  onCurrentLocation,
  onSelectJob,
  nearbyJobs = [],
  nearbyLoading = false,
  nearbyPreparing = false,
}: {
  onLogin: () => void;
  activeToken?: string;
  referencePoint?: { lat: number; lng: number } | null;
  onSearchAddress?: (address: string) => void;
  onCurrentLocation?: () => void;
  onSelectJob?: (job: Job) => void;
  nearbyJobs?: Job[];
  nearbyLoading?: boolean;
  nearbyPreparing?: boolean;
}) {
    const [page, setPage] = useState(1);
  const [qualification,setQualification] = useState<EmploymentQualification>("all");
  const [institution,setInstitution] = useState<EmploymentInstitution>("all");
  const [bannerFailed, setBannerFailed] = useState(false);

  const isLoggedIn = Boolean(activeToken);

  const [draftAddress, setDraftAddress] = useState("");

  const [sortBy, setSortBy] = useState<
    "latest" | "distance" | "deadline"
  >("latest");

  const jobsQuery =
    trpc.employmentCenter.unifiedLatestJobs.useQuery(
      { page, size: 10, qualification, institution },
      {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 60_000,
        refetchInterval: (query) =>
          query.state.data?.refreshing ? 10000 : false,
      }
    );

    const jobs = jobsQuery.data?.jobs ?? [];
  const total = jobsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 10));

    const displayedJobs = useMemo(() => {
    const result: Job[] =
      sortBy === "distance" && isLoggedIn
        ? [...nearbyJobs]
        : [...jobs];


    const getDateValue = (value?: string | null) => {
      if (!value) return null;

      const normalized = String(value).replace(/\D/g, "");

      if (normalized.length < 8) return null;

      const timestamp = new Date(
        `${normalized.slice(0, 4)}-${normalized.slice(4, 6)}-${normalized.slice(6, 8)}T00:00:00`
      ).getTime();

      return Number.isFinite(timestamp) ? timestamp : null;
    };

    if (sortBy === "deadline") {
      result.sort((a, b) => {
        const aDate = getDateValue(a.closesAt);
        const bDate = getDateValue(b.closesAt);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const aValue =
          aDate !== null && aDate >= today.getTime()
            ? aDate
            : Number.POSITIVE_INFINITY;

        const bValue =
          bDate !== null && bDate >= today.getTime()
            ? bDate
            : Number.POSITIVE_INFINITY;

        return aValue - bValue;
      });
    }

        if (sortBy === "distance" && isLoggedIn) {
      result.sort(
        (a, b) =>
          (a.distanceKm ?? Infinity) -
          (b.distanceKm ?? Infinity)
      );
    }

    return result;
  }, [jobs, nearbyJobs, sortBy, isLoggedIn]);

  return (
    <div className="min-h-screen bg-[#f7f9fd] px-4 pb-28 pt-5 text-slate-900">

{/* 일자리 찾기 배너 */}
<div className="overflow-hidden rounded-[22px]">
  <img
    src={JOBS_HERO_BANNER}
    alt="사회복지 일자리 찾기"
    className="block h-auto w-full"
  />
</div>



      {/* 주소 검색 */}
      <div className="mt-5">
        <p className="mb-2 text-[13px] font-bold">
          지역·주소 검색
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onLogin}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3.5 text-left"
          >
            <MapPin size={18} className="shrink-0 text-blue-600" />
            <span className="truncate text-[13px] text-slate-400">
              지역·주소 입력 (예: 서울 도봉구)
            </span>
          </button>

          <button
            type="button"
            onClick={onLogin}
            aria-label="주소 검색"
            className="rounded-xl bg-blue-600 px-3.5 text-white"
          >
            <Search size={19} />
          </button>

          <button
            type="button"
            onClick={onLogin}
            aria-label="내 위치 검색"
            className="rounded-xl border border-slate-200 bg-white px-3.5 text-blue-600"
          >
            <LocateFixed size={19} />
          </button>
        </div>
      </div>

      {/* 비로그인 지도 안내 */}
      <div className="mt-4 rounded-[20px] border border-blue-100 bg-white px-5 py-6 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50">
          <MapPinned size={25} className="text-blue-600" />
        </div>

        <h2 className="mt-3 text-[16px] font-black">
          내 주변 일자리를 지도에서 확인하세요
        </h2>

        <p className="mt-2 text-[12px] leading-5 text-slate-500">
          지도, 지역 검색, 내 위치, 정렬 변경,
          <br />
          채용공고 상세정보는 로그인 후 이용할 수 있습니다.
        </p>

        <button
          type="button"
          onClick={onLogin}
          className="mt-5 w-full rounded-xl bg-blue-600 py-3.5 text-[14px] font-bold text-white"
        >
          로그인하고 이용하기
        </button>
      </div>

      {/* 전국 채용공고 */}
      <section className="mt-7">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-bold text-blue-600">
              사회복지 분야 채용정보
            </p>
            <h2 className="mt-1 text-[19px] font-black">
              전국 채용공고
            </h2>
            <p className="mt-1 text-[12px] text-slate-500">
              {jobsQuery.isSuccess
                ? `전체 ${total.toLocaleString()}건`
                : "채용정보 조회 중"}
            </p>
          </div>

          
<div className="flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
  <button
    type="button"
    onClick={() => setSortBy("latest")}
    className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-[10px] font-bold ${
      sortBy === "latest"
        ? "bg-blue-50 text-blue-600"
        : "text-slate-500"
    }`}
  >
    <CalendarDays size={12} />
    등록일순
  </button>

  <button
    type="button"
    onClick={onLogin}
    className="flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-[10px] font-bold text-slate-500"
  >
    <MapPin size={12} />
    거리순
  </button>

  <button
    type="button"
    onClick={onLogin}
    className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-[10px] font-bold ${
      sortBy === "deadline"
        ? "bg-blue-50 text-blue-600"
        : "text-slate-500"
    }`}
  >
    <Clock3 size={12} />
    마감임박순
  </button>
</div>

        </div>

        {jobsQuery.data?.enabled && <EmploymentFilters qualification={qualification} institution={institution}
          onQualification={v=>{setQualification(v);setPage(1);if(v==="preparing")setInstitution("welfare");}}
          onInstitution={v=>{setInstitution(v);setPage(1);if(v==="public"&&qualification==="preparing")setQualification("all");}}/>}
        {jobsQuery.data && !jobsQuery.data.complete && <p className="mt-3 text-xs text-amber-700">일부 출처 조회가 지연되었거나 수집 범위가 제한되어 있습니다.</p>}
        {jobsQuery.isLoading && (
          <div className="mt-5 rounded-xl bg-white p-8 text-center text-sm text-slate-500">
            채용공고를 불러오고 있습니다...
          </div>
        )}

        {jobsQuery.isError && (
          <div className="mt-5 rounded-xl border bg-white p-5 text-center">
            <p className="text-sm text-red-600">
              채용공고를 불러오지 못했습니다.
            </p>
            <button
              type="button"
              onClick={() => jobsQuery.refetch()}
              className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white"
            >
              다시 시도
            </button>
          </div>
        )}

        {jobsQuery.isSuccess && jobs.length === 0 && (
          <p className="mt-5 rounded-xl bg-white p-8 text-center text-sm text-slate-500">
            표시할 채용공고가 없습니다.
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
  {displayedJobs.map((job) => (
            <button
              key={job.id}
              type="button"
              onClick={onLogin}
              className="rounded-[18px] border border-slate-100 bg-white p-4 text-left shadow-[0_4px_16px_rgba(18,48,88,.04)] transition-colors active:bg-blue-50"
            >
              <p className="truncate text-[12px] font-bold text-blue-600">
                {job.company || "기관명 확인 필요"}
              </p>

              <p className="mt-1 text-[10px] text-slate-500">{recruitmentSource(job)}</p>
              <h3 className="mt-1.5 line-clamp-2 min-h-[36px] text-[12px] font-extrabold leading-[18px]">
                {job.title}
              </h3>

             <p className="mt-2 text-[11px] font-bold text-slate-800">
                {job.salary || "급여 정보 확인"}
              </p>

              <div className="mt-3 flex items-start gap-1 text-[12px] text-slate-500">
                <MapPin size={14} className="mt-0.5 shrink-0" />
                <span className="line-clamp-1">
                  {job.address || "근무지 확인 필요"}
                </span>
              </div>

              
<div className="mt-3 border-t border-slate-100 pt-2.5">
  <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500">
    <span className="flex items-center gap-1">
      <MapPin size={11} />
      거리 미정
    </span>

    <span className="truncate">
      {job.employmentType || "고용형태 미정"}
    </span>
  </div>

  <div className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-500">
    <Clock3 size={11} />
    {shortDate(job.closesAt)} 마감
  </div>
</div>

            </button>
          ))}
        </div>

        {/* 페이지 이동 */}
        {jobsQuery.isSuccess && totalPages > 1 && (
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => setPage((v) => Math.max(1, v - 1))}
              className="rounded-lg border bg-white px-4 py-2 text-xs font-bold disabled:opacity-40"
            >
              이전
            </button>

            <span className="text-[12px] font-bold text-slate-600">
              {page} / {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
              className="rounded-lg border bg-white px-4 py-2 text-xs font-bold disabled:opacity-40"
            >
              다음
            </button>
          </div>
        )}
      </section>

      {/* 기존 실무교육 배너 */}
      <a
        href={PRACTICE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-8 block overflow-hidden rounded-2xl bg-[#e9f3ff]"
      >
        {!bannerFailed ? (
          <img
            src={BANNER}
            alt="사회복지 실무교육 안내"
            className="w-full object-cover"
            onError={() => setBannerFailed(true)}
          />
        ) : (
          <div className="p-5">
            <p className="text-xs font-bold text-blue-600">
              사회복지 실무교육 안내
            </p>
            <p className="mt-2 text-lg font-black">
              실무교육 자세히 보기
            </p>
          </div>
        )}
      </a>

      <p className="mt-5 text-center text-[11px] leading-5 text-slate-400">
        채용정보 출처: 고용24{jobsQuery.data?.enabled ? " · 잡알리오 · 나라일터 · 사회복지시설정보시스템" : ""}
        <br />
        실제 자격요건과 마감 여부는 원문에서 확인해주세요.
      </p>
    </div>
  );
}


function LegacyEmploymentJobs({
  portalToken,
  onPortalLogin,
  onSessionChange,
  onBack,
}: {
  portalToken: string;
  onPortalLogin: (token: string) => void;
  onSessionChange: (
    session: { token: string; expiresAt: number } | null
  ) => void;
  onBack: () => void;
}) {
  const [session,setSession]=useState<{token:string;expiresAt:number}|null>(()=>readSession());
const activeToken = portalToken || session?.token || "";
    const [name,setName]=useState("");
  const [phone,setPhone]=useState("");
  const [showLogin,setShowLogin]=useState(false);
  const [loginError,setLoginError]=useState("");
  const [keyword,setKeyword]=useState("");
  const [qualification,setQualification]=useState<EmploymentQualification>("all");
  const [institution,setInstitution]=useState<EmploymentInstitution>("all");
  const [draftKeyword,setDraftKeyword]=useState("");
  const [draftAddress,setDraftAddress]=useState("");
  const [referencePoint,setReferencePoint]=useState<{lat:number;lng:number}|null>(null);
// 주소 검색과 GPS 요청의 순서를 관리
const locationRequestRef = useRef(0);
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const [selectedRegion,setSelectedRegion]=useState<{region:string;jobIds:string[]}|null>(null);
  const [showDetail,setShowDetail]=useState(false);
  const [showList,setShowList]=useState(true);
  const [bannerFailed,setBannerFailed]=useState(false);
  const [imageFailed,setImageFailed]=useState(false);
  const verify = trpc.studentPortal.login.useMutation();
 const jobsQuery = trpc.employmentCenter.unifiedNearbyJobs.useQuery(
  {
    token: activeToken,
    lat: referencePoint?.lat ?? 37.5665,
    lng: referencePoint?.lng ?? 126.978,
    qualification, institution,
  },
  {
    enabled: !!activeToken && !!referencePoint,
    refetchOnWindowFocus: false,
    retry: false,
    refetchInterval: (query) =>
  query.state.data?.preparing
    ? 3000
    : query.state.data?.refreshing
      ? 10000
      : false,
  }
);
  const jobs = useMemo<Job[]>(() => {
  if (!referencePoint || !jobsQuery.data) return [];

    return (jobsQuery.data.jobs || []) as Job[];
}, [jobsQuery.data, referencePoint]);
  const unlocatedJobs: Job[] = jobsQuery.data?.unlocatedJobs || [];
  const regionalJobs=useMemo<Job[]>(()=>jobsQuery.data?.regionalJobs||[],[jobsQuery.data?.regionalJobs]);
  const selected = [...jobs,...regionalJobs,...unlocatedJobs].find(j=>j.id===selectedId)||null;
  const isWork24Selected = !!selected && (!selected.source || selected.source==="work24");
  const detailQuery =
  trpc.employmentCenter.jobDetail.useQuery(
    {
      token: activeToken,
      wantedAuthNo: selectedId || "",
    },
    {
      enabled:
        Boolean(activeToken) &&
        Boolean(selectedId) && isWork24Selected &&
        showDetail,
      retry: false,
      refetchOnWindowFocus: false,
        }
  );

const {filtered,regionalFiltered,mapJobs}=useMemo(()=>{
  const q=keyword.trim().toLowerCase();
  const match=(job:Job)=>!q||`${job.company} ${job.title} ${job.address}`.toLowerCase().includes(q);
  const exact=jobs.filter(match);
  const regional=regionalJobs.filter(match);
  return {filtered:exact,regionalFiltered:regional,mapJobs:[...exact,...regional]};
},[jobs,regionalJobs,keyword]);
  const total = jobsQuery.data?.total ?? 0;
const displayedCount = filtered.length;
const nearbyCount = jobs.length;

  useEffect(() => {
  if (!session) return;

  const ms = session.expiresAt - Date.now();

  if (ms <= 0) {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    onSessionChange(null);
    return;
  }

  const timer = window.setTimeout(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    onSessionChange(null);
  }, ms);

  return () => window.clearTimeout(timer);
}, [session, onSessionChange]);
  
async function login(e: React.FormEvent) {
  e.preventDefault();
  setLoginError("");

  const digits = phone.replace(/\D/g, "");

  if (
    name.trim().length < 2 ||
    digits.length < 10 ||
    digits.length > 11
  ) {
    setLoginError(
      "이름과 휴대폰 번호를 정확히 입력해주세요."
    );
    return;
  }

  try {
    const deviceToken =
      getEmploymentTrialDeviceToken();

    const res = await verify.mutateAsync({
      slug: SUPPORT_PORTAL_SLUG,
      clientName: name.trim(),
      phone: digits,
      deviceToken,
    });

    if (!res.success || !res.token) {
      setLoginError(
        "등록회원 정보를 확인하지 못했습니다."
      );
      return;
    }

    // 학생일정포털과 공통으로 사용하는 토큰 저장
    window.localStorage.setItem(
      SUPPORT_PORTAL_TOKEN_KEY,
      res.token
    );

    // 이전 취업정보센터 세션 정리
    window.sessionStorage.removeItem(
      SESSION_KEY
    );

    setSession(null);
    onSessionChange(null);

    // 통합지원센터 전체에 로그인 상태 반영
    onPortalLogin(res.token);

    // 기존 채용공고 상세 화면 초기화
    setSelectedId(null);
    setShowDetail(false);

  } catch (err: any) {
    setLoginError(
      err?.message ||
      "회원 확인 중 오류가 발생했습니다."
    );
    }
}  

  function selectJob(job:EmploymentMapJob){setSelectedRegion(null);setSelectedId(String(job.id));setShowDetail(true);setShowList(true);}
  function searchPlace(e: React.FormEvent) {
  e.preventDefault();


  const address = draftAddress.trim();
  if (!address) return;

  // 이전 주소 검색 및 GPS 요청 무효화
  const requestId = ++locationRequestRef.current;

  const kakao = window.kakao;

  if (!kakao?.maps?.services) {
    alert("지도를 준비하고 있습니다. 잠시 후 다시 검색해주세요.");
    return;
  }

  const applyLocation = (lat: number, lng: number) => {
    // 최신 검색 요청만 반영
    if (requestId !== locationRequestRef.current) return;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      alert("검색한 위치의 좌표를 확인할 수 없습니다.");
      return;
    }
    setReferencePoint({ lat, lng });
    setSelectedId(null);
    setShowDetail(false);
  };

  const geocoder = new kakao.maps.services.Geocoder();

  geocoder.addressSearch(
    address,
    (results: any[], status: string) => {
      if (requestId !== locationRequestRef.current) return;

      if (
        status === kakao.maps.services.Status.OK &&
        results?.length
      ) {
        applyLocation(
          Number(results[0].y),
          Number(results[0].x)
        );
        return;
      }

      const places = new kakao.maps.services.Places();

      places.keywordSearch(
        address,
        (items: any[], placeStatus: string) => {
          if (requestId !== locationRequestRef.current) return;

          if (
            placeStatus === kakao.maps.services.Status.OK &&
            items?.length
          ) {
            applyLocation(
              Number(items[0].y),
              Number(items[0].x)
            );
          } else {
            alert("검색한 지역을 찾을 수 없습니다.");
          }
        }
      );
    }
  );
}

  function findCurrentLocation() {
  const requestId = ++locationRequestRef.current;

  if (!navigator.geolocation) {
    alert("위치 서비스를 사용할 수 없습니다.");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      if (requestId !== locationRequestRef.current) return;

      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        alert("현재 위치의 좌표를 확인할 수 없습니다.");
        return;
      }

      setReferencePoint({ lat, lng });
      setDraftAddress("");
      setSelectedId(null);
      setShowDetail(false);
    },
    () => {
      if (requestId !== locationRequestRef.current) return;

      alert(
        "현재 위치를 확인할 수 없습니다. 주소를 직접 입력해주세요."
      );
    },
    {
      enableHighAccuracy: false,
      timeout: 10000,
    }
  );
}

       
if (!activeToken) {
  return (
    <>
      {/* 기존 비로그인 채용공고 화면 유지 */}
      <PublicEmploymentJobs
        onLogin={() => setShowLogin(true)}
      />

      {/* 등록회원 로그인 팝업 */}
      {showLogin && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 px-4 py-5 backdrop-blur-[3px]"
          onClick={() => setShowLogin(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="등록회원 로그인"
            className="max-h-[90dvh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 상단 */}
            <div className="flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <ShieldCheck size={25} />
              </div>

              <button
                type="button"
                onClick={() => setShowLogin(false)}
                aria-label="닫기"
                className="rounded-full bg-slate-100 p-2 text-slate-500"
              >
                <X size={19} />
              </button>
            </div>

            <h2 className="mt-4 text-[20px] font-black tracking-tight text-slate-900">
              등록회원은 무료로 이용할 수 있어요!
            </h2>

            <p className="mt-2 break-keep text-[12px] leading-5 text-slate-500">
              로그인하시면 채용공고 상세정보부터
              내 주변 일자리까지 확인하실 수 있습니다.
            </p>

            {/* 제공 기능 */}
            <div className="mt-4 space-y-3 rounded-2xl bg-[#f3f7ff] p-4">
              {[
                "채용공고 상세정보 무료 열람",
                "지도 기반 내 주변 일자리 확인",
                "거리순 정렬 및 지역·주소 검색",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2.5"
                >
                  <ShieldCheck
                    size={17}
                    className="shrink-0 text-blue-600"
                  />
                  <span className="text-[12px] font-semibold text-slate-700">
                    {item}
                  </span>
                </div>
              ))}
            </div>

            {/* 등록회원 로그인 */}
            <div className="mt-5 border-t border-slate-100 pt-5">
              <h3 className="text-[14px] font-extrabold text-slate-900">
                이미 등록회원이신가요?
              </h3>

              <p className="mt-1 text-[11px] text-slate-500">
                등록하신 이름과 휴대폰 번호를 입력해주세요.
              </p>

              <form onSubmit={login} className="mt-3 space-y-2.5">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="이름"
                  autoComplete="name"
                  required
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-[13px] outline-none focus:border-blue-500"
                />

                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="휴대폰 번호"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-[13px] outline-none focus:border-blue-500"
                />

                {loginError && (
                  <p role="alert" className="text-[12px] text-red-600">
                    {loginError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={verify.isPending}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0967f6] text-[14px] font-extrabold text-white disabled:opacity-50"
                >
                  {verify.isPending
                    ? "로그인 확인 중..."
                    : "등록회원 로그인"}
                  <ArrowRight size={16} />
                </button>
              </form>
            </div>

            {/* 취득 가이드와 상담 */}
            <div className="mt-5 border-t border-slate-100 pt-5">
              <h3 className="text-center text-[13px] font-extrabold text-slate-900">
                사회복지사 2급을 처음 알아보시나요?
              </h3>

              <a
                href="/social-worker-guide"
                className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 text-[12px] font-bold text-blue-700"
              >
                사회복지사 2급 취득 가이드
                <ArrowRight size={15} />
              </a>

              <button
                type="button"
                onClick={() => {
                  setShowLogin(false);
                  onBack();
                  window.setTimeout(() => {
                    document
                      .querySelector<HTMLButtonElement>(
                        '[data-support-consultation]'
                      )
                      ?.click();
                  }, 0);
                }}
                className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-100 text-[12px] font-bold text-slate-700"
              >
                사회복지사 2급 상담 신청
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}


  return <div className="min-h-screen bg-[#edf3fa] text-slate-900">
    <div className="relative mx-auto flex min-h-screen max-w-[560px] flex-col bg-white shadow-[0_0_40px_rgba(18,48,88,.09)]">
     



{/* 로그인 후 일자리 찾기 배너 */}
<div className="px-4 pt-4">
  <div className="overflow-hidden rounded-[22px]">
    <img
      src={JOBS_HERO_BANNER}
      alt="사회복지 일자리 찾기"
      className="block h-auto w-full"
    />
  </div>
</div>
 
<header className="z-20 bg-white px-5 pb-4 pt-2">

  {/* 체불사업주 명단 확인 안내 */}
  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">

    <div className="flex items-center gap-2">
      <ShieldCheck
        size={16}
        className="shrink-0 text-blue-600"
      />

      <p className="text-xs font-bold text-slate-800">
        안전한 구직활동 안내
      </p>
    </div>

    <p className="mt-1.5 text-[11px] leading-5 text-slate-600">
      입사 지원 전 채용기업이 체불사업주 명단에
      포함되어 있는지 확인해 주세요.
    </p>

    <a
      href={WAGE_ARREARS_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline"
    >
      체불사업주 명단 조회
      <ExternalLink size={12} />
    </a>

  </div>

        <form onSubmit={searchPlace} className="mt-5 flex gap-2"><div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5"><MapPin size={19} className="shrink-0 text-blue-600"/><input value={draftAddress} onChange={e=>setDraftAddress(e.target.value)} placeholder="지역·주소 검색 (예: 서울 노원구)" className="min-w-0 flex-1 bg-transparent py-3.5 text-sm outline-none"/></div><button className="rounded-2xl bg-[#0967f6] px-4 text-sm font-bold text-white">검색</button><button type="button" onClick={findCurrentLocation} aria-label="현재 위치" className="rounded-2xl border border-slate-200 px-3 text-blue-600"><LocateFixed size={20}/></button></form>
        {jobsQuery.data?.enabled && <EmploymentFilters qualification={qualification} institution={institution}
          onQualification={v=>{setQualification(v);if(v==="preparing")setInstitution("welfare");setShowDetail(false);setSelectedId(null);}}
          onInstitution={v=>{setInstitution(v);if(v==="public"&&qualification==="preparing")setQualification("all");setShowDetail(false);setSelectedId(null);}}/>}
      </header>

      <div className="relative h-[42vh] min-h-[280px] max-h-[470px] bg-slate-100">
        <EmploymentKakaoMap
  jobs={mapJobs}
    selectedId={selectedId}
  referencePoint={referencePoint}
  onSelectJob={selectJob}
  onSelectRegion={(region,jobIds)=>{setShowDetail(false);setSelectedId(null);setSelectedRegion({region,jobIds});}}
  className="h-full w-full"
/>


<div className="pointer-events-none absolute left-4 top-16 z-10 space-y-2 rounded-xl bg-white/95 px-3 py-2.5 text-[11px] font-semibold text-slate-700 shadow-md">
  <div className="flex items-center gap-2">
    <span className="h-2.5 w-2.5 rounded-full bg-[#0967F6]" />
    사회복지시설
    </div>
  <div className="flex items-center gap-2">
    <span className="h-2.5 w-2.5 rounded-full bg-[#7C3AED]" />
    공공기관 (지역 마커 포함)
  </div>
  <div className="flex items-center gap-2">
    <span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" />
    일자리
      </div>
</div>
        <div className="pointer-events-none absolute left-4 top-4 rounded-full bg-white/95 px-3 py-2 text-xs font-extrabold text-blue-700 shadow-md">지도에 표시된 공고 {mapJobs.filter(
  job => (job.latitude != null && job.longitude != null) || !!job.regionLocations?.length
).length}건</div>
        <button onClick={()=>setShowList(v=>!v)} className="absolute bottom-4 right-4 flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-black text-blue-700 shadow-lg"><SlidersHorizontal size={16}/>{showList?"목록 접기":"공고 목록 보기"}</button>
      </div>
      {showList&&<section className="relative z-10 -mt-3 flex-1 rounded-t-[28px] bg-white px-4 pb-12 pt-5 shadow-[0_-8px_30px_rgba(14,41,80,.08)]">
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200"/>
        <div className="flex items-end justify-between"><div><p className="text-xs font-bold text-blue-600">사회복지 분야 채용정보</p><h2 className="mt-1 text-[21px] font-black">
  가까운 채용공고{" "}
  <span className="text-blue-600">
    {nearbyCount}건
  </span>
</h2></div><div className="text-right">
  <p className="text-[11px] text-slate-400">
    출처별 공고 표시
  </p>
  <p className="mt-1 text-[11px] text-slate-400">
        전체 공고 {total.toLocaleString()}건
  </p>
</div></div>
        <form onSubmit={e=>{e.preventDefault();setKeyword(draftKeyword)}} className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3"><Search size={18} className="text-slate-400"/><input value={draftKeyword} onChange={e=>setDraftKeyword(e.target.value)} placeholder="회사명 또는 공고명 검색" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"/><button className="text-xs font-extrabold text-blue-600">검색</button></form>
        <div className="mt-3 flex items-center justify-between">
  <span className="text-xs font-bold text-blue-600">
    거리순으로 표시 중
  </span>
  <span className="text-[11px] text-slate-400">
    가까운 공고 {displayedCount}건
  </span>
</div>
        {jobsQuery.data && (!jobsQuery.data.complete || jobsQuery.data.failures.length>0) && <p className="mt-3 text-xs text-amber-700">일부 공고의 수집 또는 좌표 확인이 완료되지 않았습니다.</p>}
        {!referencePoint && (
  <p className="py-8 text-center text-sm text-slate-500">
    상단에서 주소를 검색하거나 현재 위치를 선택해주세요.
  </p>
)}

{referencePoint && jobsQuery.isLoading && (
  <p className="py-8 text-center text-sm text-slate-500">
    채용공고를 조회하고 있습니다...
  </p>
)}

{jobsQuery.data?.preparing && (
  <p>
    주변 채용공고를 검색하고 있습니다.
    검색된 공고부터 순서대로 표시됩니다.
  </p>
)}
{jobsQuery.isError && (
  <div className="py-8 text-center">
    <p className="text-sm text-red-600">
      채용공고를 불러오지 못했습니다.
    </p>

    <p className="mt-2 text-xs text-slate-500">
      {jobsQuery.error.message}
    </p>

    <button
      type="button"
      onClick={() => jobsQuery.refetch()}
      className="mt-3 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white"
    >
      다시 시도
    </button>
  </div>
)}

        {referencePoint &&
!jobsQuery.isLoading &&
!jobsQuery.isError &&
!jobsQuery.data?.preparing &&
!jobsQuery.data?.refreshing &&
filtered.length === 0 &&
regionalFiltered.length === 0 &&
unlocatedJobs.length === 0 && <p className="py-12 text-center text-sm text-slate-500">
  {total === 0 ? "검색 조건에 맞는 채용공고가 없습니다." : "현재 지도에 표시 가능한 채용공고가 없습니다."}
</p>}
        {jobsQuery.data?.refreshing && <p className="mt-3 text-xs text-blue-700">다른 출처의 채용공고를 수집 중입니다. 조회되는 공고부터 표시합니다.</p>}
        {jobs.some(job=>job.source==="welfare") && <p className="mt-3 text-xs text-slate-500">사회복지시설 출처 공고는 등록된 시설 주소 기준으로 표시됩니다. 실제 근무지는 원문을 확인하세요.</p>}
        <div className="mt-4 space-y-3">{filtered.map(job=>{
          const distance = job.distanceKm ?? null;
          return <button key={job.id} onClick={()=>selectJob(job)} className={`flex w-full gap-3 rounded-2xl border p-3.5 text-left transition-colors ${selectedId===job.id?"border-blue-400 bg-blue-50":"border-slate-100 bg-white shadow-[0_4px_16px_rgba(18,48,88,.05)]"}`}>
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-blue-50">{!imageFailed?<img src={COMPANY_IMAGE} alt="공통 복지시설 이미지" className="h-full w-full object-cover" onError={()=>setImageFailed(true)}/>:<div className="flex h-full w-full items-center justify-center text-blue-500"><BriefcaseBusiness size={26}/></div>}</div>
                        <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-blue-600">{job.company||"회사명 미표기"} · {recruitmentSource(job)}</p><h3 className="mt-1 line-clamp-2 text-[14px] font-extrabold leading-snug">{job.title}</h3><p className="mt-2 flex items-start gap-1 text-xs text-slate-500"><MapPin size={13} className="mt-0.5 shrink-0"/><span className="line-clamp-1">{job.address||"근무지 확인 필요"}{distance!==null?` · ${distance.toFixed(1)}km`:""}</span></p><div className="mt-2 flex items-center justify-between gap-1"><span className="line-clamp-1 text-xs font-extrabold text-slate-800">{job.salary||"급여 정보 확인"}</span><span className="shrink-0 text-[11px] text-slate-400">{shortDate(job.closesAt)} 마감</span></div></div>
          </button>;
        })}</div>
        {regionalFiltered.length>0&&<div className="mt-6">
          <h3 className="text-sm font-black text-violet-700">공공기관 지역 공고 {regionalFiltered.length}건</h3>
          <p className="mt-1 text-xs text-slate-500">공고에서 제공한 지역 기준이며 거리순에 포함되지 않습니다. 정확한 근무지는 원문에서 확인하세요.</p>
          <div className="mt-3 space-y-2">{regionalFiltered.map(job=><button key={job.id} type="button" onClick={()=>selectJob(job)} className="block w-full rounded-xl border border-violet-100 bg-white p-3 text-left">
            <p className="text-xs font-bold text-violet-700">{job.company} · {recruitmentSource(job)}</p>
            <p className="mt-1 text-sm font-bold">{job.title}</p>
            <p className="mt-1 text-xs text-slate-500">{job.address||"공고 지역 확인"} · {shortDate(job.closesAt)} 마감</p>
          </button>)}</div>
        </div>}
        {unlocatedJobs.length>0 && <div className="mt-6">
                    <h3 className="text-sm font-black">전국 공고 · 위치 확인 필요</h3>
          <p className="mt-1 text-xs text-slate-500">주소 또는 좌표를 확인 중이거나 근무지역만 제공된 공고입니다. 최대 30건을 표시하며 실제 근무지는 원문을 확인하세요.</p>
          <div className="mt-3 space-y-2">{unlocatedJobs.filter(j=>!keyword || (j.company+" "+j.title+" "+j.address).includes(keyword)).map(job=><button key={job.id} type="button" onClick={()=>selectJob(job)} className="block w-full rounded-xl border border-slate-200 bg-white p-3 text-left"><p className="text-xs font-bold text-blue-600">{job.company} · {recruitmentSource(job)}</p><p className="mt-1 text-sm font-bold">{job.title}</p><p className="mt-1 text-xs text-slate-500">{job.address||"근무지 원문 확인"} · {shortDate(job.closesAt)} 마감</p></button>)}</div>
        </div>}
        <a
  href={PRACTICE_URL}
  target="_blank"
  rel="noopener noreferrer"
  aria-label="나랑에듀 사회복지사 실무교육 자세히 보기"
  className="mt-8 block overflow-hidden rounded-2xl bg-[#e9f3ff] transition-transform hover:scale-[1.01]"
>
  {!bannerFailed ? (
    <img
      src={BANNER}
      alt="사회복지사 실무교육 자세히 보기"
      className="w-full object-cover"
      onError={() => setBannerFailed(true)}
    />
  ) : (
    <div className="p-5">
      <p className="text-xs font-bold text-blue-600">
  사회복지 실무교육 안내
</p>
      <p className="mt-1 text-lg font-black">
        사회복지 실무교육 자세히 보기 →
      </p>
    </div>
  )}
</a>
        <p className="mt-5 text-center text-[11px] leading-5 text-slate-400">채용공고는 각 공식 출처 제공 정보이며, 실제 채용 조건과 마감 여부는 해당 공고에서 확인해주세요. 주소 변환이 불가능한 공고는 지도에 표시되지 않을 수 있습니다.</p>
      </section>}
      {selectedRegion&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45" onClick={()=>setSelectedRegion(null)}>
        <div role="dialog" aria-modal="true" aria-label="지역별 공공기관 공고" onClick={e=>e.stopPropagation()} className="max-h-[80vh] w-full max-w-[560px] overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="text-lg font-black text-violet-700">{selectedRegion.region}</h2><p className="mt-1 text-xs text-slate-500">공공기관 지역 공고 · 실제 근무지 원문 확인</p></div>
            <button type="button" onClick={()=>setSelectedRegion(null)} aria-label="닫기" className="rounded-full bg-slate-100 p-2"><X size={20}/></button>
          </div>
          <div className="mt-4 space-y-2">{regionalFiltered.filter(job=>selectedRegion.jobIds.includes(String(job.id))).map(job=><button key={job.id} type="button" onClick={()=>selectJob(job)} className="block w-full rounded-xl border border-violet-100 p-3 text-left">
            <p className="text-xs font-bold text-violet-700">{job.company}</p><p className="mt-1 text-sm font-bold">{job.title}</p><p className="mt-1 text-xs text-slate-500">{shortDate(job.closesAt)} 마감 · {recruitmentSource(job)}</p>
          </button>)}</div>
        </div>
      </div>}
      {showDetail&&selected&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45" onClick={()=>setShowDetail(false)}><div role="dialog" aria-modal="true" aria-label="채용공고 상세정보" onClick={e=>e.stopPropagation()} className="max-h-[82vh] w-full max-w-[560px] overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-2xl"><div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200"/><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-bold text-blue-600">{selected.company}</p><h2 className="mt-2 text-xl font-black leading-snug">{selected.title}</h2></div><button onClick={()=>setShowDetail(false)} aria-label="닫기" className="rounded-full bg-slate-100 p-2"><X size={20}/></button></div><div className="mt-5 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm"><p className="flex gap-2"><MapPin size={18} className="shrink-0 text-blue-600"/>{selected.source==="welfare"?"시설 주소: ":(selected.source==="alio"||selected.source==="nara")?"공고 제공 지역: ":""}{selected.address||"근무지 정보 없음"}</p>{(selected.source==="alio"||selected.source==="nara")&&<p className="text-xs text-violet-700">지역 마커는 실제 근무지 위치가 아닙니다. 정확한 근무지는 공고 원문에서 확인하세요.</p>}<p className="flex gap-2"><BriefcaseBusiness size={18} className="shrink-0 text-blue-600"/>{selected.salary||"급여 확인 필요"}</p><p className="flex gap-2"><Clock3 size={18} className="shrink-0 text-blue-600"/>마감일 {shortDate(selected.closesAt)}</p>{selected.employmentType&&<p className="text-slate-600">고용형태: {selected.employmentType}</p>}</div><p className="mt-5 text-sm font-bold">공고 상세정보</p>{!isWork24Selected&&<div className="mt-3 space-y-3 text-sm text-slate-600"><p>출처: {recruitmentSource(selected)}</p>{selected.qualificationText&&<p className="whitespace-pre-wrap">응시자격: {selected.qualificationText}</p>}{selected.dutyText&&<p className="whitespace-pre-wrap">담당업무: {selected.dutyText}</p>}</div>}{isWork24Selected&&detailQuery.isLoading&&<p className="mt-2 text-sm text-slate-500">상세정보를 확인하는 중...</p>}{isWork24Selected&&detailQuery.isError&&<p className="mt-2 text-xs text-slate-500">상세정보를 불러오지 못했습니다. 고용24 원문에서 확인해주세요.</p>}{isWork24Selected&&detailQuery.isSuccess&&<p className="mt-2 text-xs text-slate-500">고용24 상세공고를 조회했습니다. 자세한 지원조건과 모집내용은 원문에서 확인해주세요.</p>}<a href={selected.detailUrl||(selected.source==="alio"?"https://job.alio.go.kr/":selected.source==="welfare"?"https://www.w4c.go.kr/":"https://www.work24.go.kr/")} target="_blank" rel="noopener noreferrer" className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0967f6] px-5 py-4 text-sm font-black text-white">{recruitmentSource(selected)} {selected.detailUrl?"공고 확인하기":"홈페이지에서 검색하기"} <ExternalLink size={17}/></a></div></div>}
    </div>
  </div>;
}

