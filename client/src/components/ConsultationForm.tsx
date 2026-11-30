import { useId, useState } from "react";
import { trpc } from "@/lib/trpc";
const CENTER_LOGO = "/images/employment-center/social-welfare-logo.png";
const CONSULTATION_TOKEN = (import.meta.env.VITE_SUPPORT_CONSULTATION_TOKEN || "").trim();
export type PreStudyConsultation = {
  finalEducation: string;
  notes: string;
};


export default function ConsultationForm({
  preStudyPlan = null,
  dialogMode = false,
  inlineMode = false,
}: {
  preStudyPlan?: PreStudyConsultation | null;
  dialogMode?: boolean;
  inlineMode?: boolean;
}) {
  const privacyId = useId();
  const [clientName, setClientName] = useState("");
  const [phone, setPhone] = useState("");
  const [finalEducation, setFinalEducation] =
  useState(preStudyPlan?.finalEducation ?? "");

const isPreStudyConsultation =
  Boolean(preStudyPlan);
  const [preferredContactTime, setPreferredContactTime] = useState("");
  const [customTime, setCustomTime] = useState("");
  const [notes, setNotes] = useState("");
  const [agree, setAgree] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
const [privacyExpanded, setPrivacyExpanded] = useState(false);

  const submit = trpc.staffProfile.public.submitConsultation.useMutation();

  const timeOptions = [
  { value: "10~12시", label: "10~12시" },
  { value: "12~14시", label: "12~14시" },
  { value: "14~16시", label: "14~16시" },
  { value: "16~18시", label: "16~18시" },
  { value: "시간 무관", label: "시간 무관" },
  { value: "기타", label: "기타 시간" },
];

  const educationOptions = [
    "고등학교 졸업",
    "전문대 졸업",
    "4년제 대학교 졸업",
    "대학원 졸업",
    "대학교 재학·중퇴",
    "기타",
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const digits = phone.replace(/\D/g, "");
    if (clientName.trim().length < 2 || digits.length < 10 || digits.length > 11) {
      setError("이름과 연락처를 정확히 입력해주세요.");
      return;
    }
    if (!finalEducation) {
      setError("최종학력을 선택해주세요.");
      return;
    }
    if (!agree) {
      setError("개인정보 수집 및 이용 동의가 필요합니다.");
      return;
    }
    if (!CONSULTATION_TOKEN) {
      setError("상담 접수 설정이 아직 완료되지 않았습니다.");
      return;
    }

    const selectedTime =
      preferredContactTime === "기타"
        ? customTime.trim()
        : preferredContactTime;

    const consultationNotes = preStudyPlan
  ? [
      preStudyPlan.notes,
      "",
      "[회원 문의내용]",
      notes.trim() || "작성 안 함",
    ].join("\n")
  : [
      "[사회복지 통합지원센터 유입]",
      `걱정되는 점: ${notes.trim() || "작성 안 함"}`,
    ].join("\n");

    if (isPreStudyConsultation && consultationNotes.length > 10000) {
      setError("학습설계 정보가 접수 가능 길이를 초과했습니다. 담당자에게 문의해 주세요.");
      return;
    }

    try {
      await submit.mutateAsync({
        publicToken: CONSULTATION_TOKEN,
        clientName: clientName.trim(),
        phone: digits,
        finalEducation,
        desiredCourse: "사회복지사 2급",
        preferredContactTime: selectedTime || null,
        notes: isPreStudyConsultation
  ? consultationNotes
  : consultationNotes.slice(0, 500),

isPreStudyConsultation,
      });
      setSubmitted(true);
    } catch (err: any) {
      setError(err?.message || "상담 접수에 실패했습니다.");
    }
  }

const consultationBackground =
  "bg-[radial-gradient(ellipse_at_top_right,#326cc0_0%,transparent_48%),linear-gradient(150deg,#0c2043_0%,#142e61_55%,#091a35_100%)]";

    if (submitted) {
    return (
      <div
  className={`${consultationBackground} px-5 py-12 text-center text-white`}
>
        <img
          src={CENTER_LOGO}
          alt="사회복지 통합지원센터"
          className="mx-auto w-full max-w-[270px] rounded-lg bg-white object-contain p-3"
        />

        <h2 className="mt-8 text-[23px] font-bold text-white">
          상담 신청이 완료되었습니다.
        </h2>

        <p className="mt-4 text-[14px] leading-7 text-[#c5d2e8]">
          남겨주신 내용을 확인한 후
          <br />
          담당자가 연락드리겠습니다.
        </p>
      </div>
    );
  }

  const fieldClass =
  "h-[48px] w-full min-w-0 rounded-[10px] border border-[#d8e3f0] !bg-[#ffffff] px-3 text-[16px] font-medium !text-[#172c48] outline-none placeholder:!text-[#64748b] transition-all focus:border-[#80b9ff] focus:ring-2 focus:ring-[#80b9ff]/30";

  return (
  <div
    className={`${consultationBackground} !text-white ${
  dialogMode || inlineMode
    ? "w-full"
    : `min-h-[calc(100dvh-60px)] px-4 pt-4 ${
        new URLSearchParams(window.location.search)
          .get("embed") === "1"
          ? "pb-5"
          : "pb-24"
      }`
}`}
    style={{
      color: "#ffffff",
      colorScheme: "light",
    }}
  >
    <div
     className={`mx-auto w-full max-w-[460px] ${
  dialogMode || inlineMode
    ? "px-4 pb-5 pt-7"
    : "px-1 pb-4 pt-3"
}`}
    >
        {/* 상단 정식 로고 */}
        <div className="flex justify-center">
  <img
    src={CENTER_LOGO}
    alt="사회복지 통합지원센터"
    className="w-full max-w-[290px] rounded-xl bg-white object-contain px-4 py-3 shadow-[0_8px_25px_rgba(0,0,0,0.12)]"
  />
</div>

        {/* 상담 신청 제목 */}
<div className="mb-5 mt-5 text-center">
  <p className="text-[10px] font-semibold tracking-[0.18em] text-[#a7d5ff]">
    SOCIAL WELFARE CONSULTING
  </p>

  <p className="mt-3 text-[13px] font-medium text-[#d1e3ff]">
    사회복지사 2급 무료 상담
  </p>

  <h2 className="mt-2 text-[27px] font-extrabold leading-[1.35] tracking-[-0.05em] !text-white">
    나에게 맞는
    <br />
    <span className="text-[#a3e1ff]">
      취득 과정
    </span>{" "}
    안내받기
  </h2>

  <p className="mt-3 text-[13px] leading-6 text-[#dce7f7]">
    내 상황에 맞는 취득 과정과 학습일정을
    <br />
    전문 상담사가 안내해 드립니다.
  </p>
</div>

        <form
  onSubmit={handleSubmit}
  className="space-y-4 rounded-[20px] border border-[#49638d] p-4 !text-white shadow-[0_8px_24px_rgba(0,0,0,0.15)] sm:p-5"
  style={{
    background: "linear-gradient(145deg, #263f69 0%, #192f53 100%)",
    color: "#ffffff",
    colorScheme: "light",
  }}
>
          {/* 이름 및 연락처 */}
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0">
              <span className="mb-2 block text-[13px] font-semibold text-white">
                이름
                <span className="ml-1 text-[#a8c5ff]">*</span>
              </span>

              <input
                className={fieldClass}
                value={clientName}
                onChange={e => setClientName(e.target.value)}
                placeholder="이름"
                autoComplete="name"
                maxLength={100}
                required
              />
            </label>

            <label className="min-w-0">
              <span className="mb-2 block text-[13px] font-semibold text-white">
                연락처
                <span className="ml-1 text-[#a8c5ff]">*</span>
              </span>

              <input
                className={fieldClass}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="010-0000-0000"
                required
              />
            </label>
          </div>

          {/* 일반 상담에서만 최종학력 표시 */}
          {!isPreStudyConsultation && (
            <label className="block">
              <span className="mb-2 block text-[13px] font-semibold text-white">
                최종학력
                <span className="ml-1 text-[#a8c5ff]">*</span>
              </span>

              <select
                className={fieldClass}
                value={finalEducation}
                onChange={e =>
                  setFinalEducation(e.target.value)
                }
                required
              >
                <option value="">최종학력 선택</option>

                {educationOptions.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* 희망 상담 시간대 */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[13px] font-semibold text-white">
                희망 상담 시간대
              </span>

              <span className="text-[11px] text-[#a8b8d0]">
                선택사항
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {timeOptions.map(item => {
                const selected =
                  preferredContactTime === item.value;

                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setPreferredContactTime(
                        selected ? "" : item.value
                      )
                    }
                   className={`min-h-[44px] rounded-[10px] border px-1 text-[13px] font-semibold transition-all ${
  selected
    ? "border-[#8dc4ff] shadow-[0_3px_12px_rgba(36,85,200,0.35)]"
    : "border-[#627da6] hover:border-[#a3c8ff]"
}`}
style={{
  background: selected
    ? "linear-gradient(135deg, #408de9, #2455c8)"
    : "#304c76",
  color: "#ffffff",
}}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {preferredContactTime === "기타" && (
              <input
                className={`${fieldClass} mt-2`}
                value={customTime}
                onChange={e =>
                  setCustomTime(e.target.value)
                }
                placeholder="희망하시는 시간을 입력해주세요."
                maxLength={80}
              />
            )}
          </div>

          {/* 문의내용 */}
          <label className="block">
            <span className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold leading-5 text-white">
                진행하시면서 걱정되시거나 궁금하신 점
              </span>

              <span className="shrink-0 text-[11px] text-[#a8b8d0]">
                선택사항
              </span>
            </span>

            <textarea
           className="min-h-[100px] w-full resize-none rounded-[10px] border border-[#d8e3f0] !bg-[#ffffff] p-3.5 text-[16px] leading-6 !text-[#172c48] outline-none placeholder:!text-[#64748b] transition-all focus:border-[#80b9ff] focus:ring-2 focus:ring-[#80b9ff]/30"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              maxLength={350}
              placeholder="직장 병행, 학습 부담, 실습, 취업 등 자유롭게 작성해 주세요."
            />

            <span className="mt-1 block text-right text-[11px] text-[#a8b8d0]">
              {notes.length} / 350
            </span>
          </label>

          {/* 개인정보 동의 */}
<div className="border-t border-[#49638d] pt-4">
  <div className="flex items-center gap-2.5">
    <input
      id={privacyId}
      type="checkbox"
      checked={agree}
      onChange={e => setAgree(e.target.checked)}
      className="h-[18px] w-[18px] shrink-0 cursor-pointer accent-[#397fe9]"
    />

    <label
      htmlFor={privacyId}
      className="min-w-0 flex-1 cursor-pointer text-[13px] font-semibold leading-5 !text-white"
    >
      개인정보 수집·이용 동의 (필수)
    </label>

    <button
      type="button"
      onClick={() =>
        setPrivacyExpanded(v => !v)
      }
      aria-expanded={privacyExpanded}
      className="shrink-0 text-[12px] font-medium underline underline-offset-4"
      style={{
        background: "transparent",
        color: "#d1e3ff",
      }}
    >
      {privacyExpanded ? "접기" : "자세히 보기"}
    </button>
  </div>

            {privacyExpanded && (
              <div className="mt-4 space-y-3 rounded-lg border border-[#344968] bg-[#102341] p-4 text-[12px] leading-6 text-[#c5d2e8]">
                <div>
                  <b className="text-white">
                    개인정보 수집·이용 주체
                  </b>
                  <p>
                    위드원교육 (사회복지 통합지원센터 운영 사업자)
                  </p>
                </div>

                <div>
                  <b className="text-white">
                    수집 항목
                  </b>

                  <p>
                    {isPreStudyConsultation
  ? "이름, 연락처, 최종학력, 상담 희망시간, 문의내용, 기존 이수과목 및 이수연도, 보유학점, 보유 자격증 및 취득 시기, 자격증 인정 예상학점, 학습설계 계산 결과"
  : "이름, 연락처, 최종학력, 상담 희망시간, 문의내용"}
                  </p>
                </div>

                <div>
                  <b className="text-white">
                    수집 및 이용 목적
                  </b>

                  <p>
                    사회복지사 2급 상담 신청 접수 및 상담 안내
                  </p>
                </div>

                <div>
                  <b className="text-white">
                    보유 및 이용 기간
                  </b>

                  <p>수집일로부터 1년</p>
                </div>

                <p className="text-[11px] text-[#a8b8d0]">
                  개인정보 수집 및 이용에 동의하지 않을 권리가 있으며,
                  동의하지 않을 경우 상담 신청이 제한됩니다.
                </p>
              </div>
            )}
          </div>

          {/* 오류 안내 */}
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-400/30 bg-[#392235] p-3 text-[13px] leading-5 text-[#ffc5c5]"
            >
              {error}
            </p>
          )}

          <button
  type="submit"
  disabled={submit.isPending || !agree}
  className="h-[54px] w-full rounded-xl border border-transparent text-[16px] font-bold transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed !opacity-100"
  style={{
    background:
      submit.isPending || !agree
        ? "#3b5073"
        : "linear-gradient(110deg, #397fe9 0%, #2458d3 55%, #214ab7 100%)",
    color:
      submit.isPending || !agree
        ? "#d5dfed"
        : "#ffffff",
    boxShadow:
      submit.isPending || !agree
        ? "none"
        : "0 5px 18px rgba(40,116,235,0.35)",
  }}
>
  {submit.isPending
    ? "상담 접수 중..."
    : "무료 상담 신청하기"}
</button>

          <p className="text-center text-[11px] leading-5 text-[#a8b8d0]">
            상담 신청은 교육과정 등록과 별개입니다.
            <br />
            입력하신 정보는 상담 안내 목적으로 사용됩니다.
          </p>
        </form>
      </div>
    </div>
  );
}


