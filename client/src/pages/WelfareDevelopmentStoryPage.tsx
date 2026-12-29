import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  CalendarDays,
  ClipboardCheck,
  MapPin,
  BriefcaseBusiness,
  BookOpen,
  HeartHandshake,
  MonitorCheck,
} from "lucide-react";

const PROBLEMS = [
  {
    title: "학습관리의 불투명성",
    description:
      "담당자가 자신의 학습설계를 올바르게 구성했는지, 과목이 누락되지는 않았는지, 일정과 행정절차를 제대로 관리하고 있는지 학습자가 직접 확인하기 어려운 문제입니다.",
  },
  {
    title: "담당자 연락두절 및 관리 공백",
    description:
      "담당자의 퇴사나 연락두절 등으로 앞으로 진행해야 할 학습 일정과 행정절차를 알지 못해 피해를 받는 문제입니다.",
  },
  {
    title: "중복과목 및 필수과목 누락",
    description:
      "잘못된 학습설계로 이미 이수한 과목을 다시 수강하거나 필수과목이 누락되어 추가적인 시간과 비용을 부담하는 문제입니다.",
  },
  {
    title: "담당자의 부정확한 안내",
    description:
      "자격증 취득 요건과 학습과정에 대한 잘못된 안내로 성실하게 교육과정을 진행한 학습자가 불이익을 받는 문제입니다.",
  },
  {
    title: "불충분한 전체 교육과정 안내",
    description:
      "등록 전에 전체 교육과정과 필요한 절차를 충분히 안내받지 못하고, 진행 도중 새로운 과정과 절차를 알게 되는 문제입니다.",
  },
  {
    title: "예상하지 못한 추가 비용과 교육기간",
    description:
      "사전에 안내받지 못한 비용이 발생하거나 학습설계 및 행정절차의 문제로 최초 안내받은 취득 기간이 연장되는 문제입니다.",
  },
  {
    title: "행정절차 및 서류 제출 안내 부족",
    description:
      "학습자등록, 학점인정신청, 학위신청 등 중요한 행정절차를 제때 안내받지 못하거나 서류 제출에 대한 잘못된 안내로 취득이 지연되는 문제입니다.",
  },
  {
    title: "실습 세미나 장소 및 출석 일정 오안내",
    description:
      "대면 세미나 장소와 출석 횟수 등을 정확하게 안내받지 못해 거주지에서 먼 지역까지 이동하며 불필요한 시간과 교통비를 부담하는 문제입니다.",
  },
  {
    title: "실습기관 섭외에 대한 부담",
    description:
      "학습자가 직접 여러 실습기관에 연락하고 복잡한 신청 절차를 알아봐야 하며, 실습기관을 구하지 못해 취득 일정에 어려움을 겪는 문제입니다.",
  },
  {
    title: "실습 선이수 요건 및 인정기간 오안내",
    description:
      "실습에 필요한 선이수 과목과 실습 인정기간에 대한 부정확한 안내로 정상적으로 진행한 실습을 인정받지 못할 수 있는 문제입니다.",
  },
  {
    title: "등록 유치 중심의 상담 방식",
    description:
      "실제 교육과정과 학습자의 상황을 충분히 고려하지 않고, 무조건 쉽고 간단하게 취득할 수 있다고 설명하며 등록을 우선시하는 문제입니다.",
  },
  {
    title: "학습자의 역할에 대한 안내 부족",
    description:
      "담당자가 모든 과정을 대신해 줄 수 있는 것처럼 안내하여 학습자가 직접 수행하고 확인해야 하는 절차를 충분히 인지하지 못하는 문제입니다.",
  },
  {
    title: "등록 전과 등록 이후 달라지는 관리",
    description:
      "등록 전에는 적극적인 상담이 이루어지지만 등록 이후에는 충분한 안내와 지속적인 학습관리를 받기 어려워지는 문제입니다.",
  },
  {
    title: "자격증 취득 이후의 지원 부족",
    description:
      "자격증 취득에만 집중하여 취득 이후의 취업과 진로에 필요한 정보를 충분히 제공받지 못하는 문제입니다.",
  },
];

const SOLUTIONS = [
  {
    icon: MonitorCheck,
    title: "차세대 디지털 학사관리 시스템",
    description:
      "담당자와 학습자가 전체 학습 일정과 진행 상황을 함께 확인할 수 있도록 구축했습니다.",
  },
  {
    icon: ShieldCheck,
    title: "학습설계 안전검사 시스템",
    description:
      "중복과목, 필수과목 누락, 학점 부족 등 학습설계에서 발생할 수 있는 위험요소를 사전에 점검합니다.",
  },
  {
    icon: CalendarDays,
    title: "학생일정포털",
    description:
      "교육과정의 시작부터 자격증 신청까지 개인별 학습 일정과 앞으로 진행해야 할 절차를 확인합니다.",
  },
  {
    icon: ClipboardCheck,
    title: "자격증 신청 예상일 확인 시스템",
    description:
      "수업기간뿐만 아니라 학습자의 상황과 행정절차를 고려한 자격증 신청 예상 시기를 확인합니다.",
  },
  {
    icon: BookOpen,
    title: "행정절차 및 취득 가이드",
    description:
      "학습자등록, 학점인정신청, 학위신청 등 교육과정 전반에 필요한 정보를 한곳에서 안내합니다.",
  },
  {
    icon: MapPin,
    title: "실습배정지원센터",
    description:
      "거주지 기반 실습교육원 및 실습기관 검색, 거리 확인, 실습 일정과 선이수 요건 점검을 지원합니다.",
  },
  {
    icon: BriefcaseBusiness,
    title: "사회복지 분야 취업정보센터",
    description:
      "자격증 취득 이후 지역별 채용정보와 근무 기회를 확인할 수 있도록 지원합니다.",
  },
  {
    icon: HeartHandshake,
    title: "사회복지 통합정보 서비스",
    description:
      "봉사활동, 지원제도, 자격증 활용정보 등 필요한 정보를 하나의 공간에서 확인할 수 있도록 구성했습니다.",
  },
];

export default function WelfareDevelopmentStoryPage() {
  return (
    <div className="min-h-screen bg-[#f1f5fb] text-slate-900">
      <div className="mx-auto max-w-[760px] bg-white shadow-sm">

        {/* 상단 헤더 */}
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur">
          <a
            href="/employment-center"
            aria-label="통합지원센터로 돌아가기"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"
          >
            <ArrowLeft size={20} />
          </a>

          <div>
            <p className="text-[11px] font-bold text-blue-600">
              사회복지 통합지원센터
            </p>
            <p className="text-sm font-extrabold">
              개발 이야기
            </p>
          </div>
        </header>

        {/* 메인 배너 */}
        <section className="bg-gradient-to-br from-[#0b1d3a] via-[#16386b] to-[#205ab1] px-6 py-16 text-white sm:px-10 sm:py-20">

          <img
            src="/images/employment-center/social-welfare-logo.png"
            alt="사회복지 통합지원센터"
            className="mb-8 w-[230px] max-w-full rounded-xl bg-white p-4"
          />

          <h1 className="break-keep text-[29px] font-black leading-[1.45] tracking-tight sm:text-[38px]">
            담당자에게 의존하는
            <br />
            학습관리에서,
            <br />
            <span className="text-sky-300">
              직접 확인할 수 있는
              <br />
              학습관리로.
            </span>
          </h1>

          <p className="mt-6 break-keep text-[15px] leading-8 text-blue-100">
            이제 학습관리도 차세대 디지털 방식으로
            변화해야 합니다.
          </p>

          <div className="mt-8 flex flex-wrap gap-2">
            {[
              "학습관리의 투명성",
              "교육과정의 안전성",
              "학습자의 권익 보호",
            ].map((item) => (
              <span
                key={item}
                className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold"
              >
                {item}
              </span>
            ))}
          </div>
        </section>

        <main className="space-y-14 px-5 py-12 sm:px-10">

          {/* 개발 배경 */}
          <section>
            <p className="font-bold text-blue-600">
              개발의 시작
            </p>

            <h2 className="mt-3 break-keep text-2xl font-black leading-snug">
              왜 학습관리에는
              <br />
              변화가 필요할까요?
            </h2>

            <div className="mt-6 space-y-5 break-keep text-[15px] leading-8 text-slate-600">
              <p>
                기술은 빠르게 발전하고 있지만, 여전히
                학점은행제의 학습관리는 담당자 개인의
                경험과 기억, 수기 관리에 의존하는
                경우가 있습니다.
              </p>

              <p>
                저는 7년간 학습담당자로 근무하며
                수많은 학습자분들을 만났고, 그 과정에서
                기존 교육방식의 문제점과 학습자분들이
                겪는 어려움을 가까이에서 지켜봤습니다.
              </p>

              <p>
                학습자는 1~2년이라는 소중한 시간과
                비용을 투자하면서 담당자를 믿고
                교육과정을 진행합니다.
              </p>

              <p>
                하지만 자신의 교육과정이 올바르게
                설계되었는지, 담당자가 제대로 관리하고
                있는지 직접 확인하기 어려운 경우가
                있습니다.
              </p>
            </div>

            <div className="mt-7 rounded-2xl border-l-4 border-blue-600 bg-blue-50 p-6">
              <p className="break-keep text-lg font-extrabold leading-8 text-blue-950">
                잘 관리되고 있다는 말과
                <br />
                실제로 잘 관리되고 있는지를
                확인할 수 있는 것은 전혀 다른
                문제입니다.
              </p>
            </div>

            <p className="mt-6 break-keep text-[15px] leading-8 text-slate-600">
              이러한 고민이 사회복지 통합지원센터의
              개발 출발점이 되었습니다.
            </p>
          </section>

          {/* 기존 교육방식의 문제점 */}
          <section>
            <p className="text-sm font-bold text-blue-600">
              기존 교육방식
            </p>

            <h2 className="mt-3 break-keep text-2xl font-black">
              개선되어야 할 문제점
            </h2>

            <p className="mt-4 break-keep text-[15px] leading-7 text-slate-600">
              학습자가 자신의 잘못이 아닌 부정확한
              안내와 관리상의 문제로 피해를 받는 일이
              줄어들어야 합니다.
            </p>

            <div className="mt-7 space-y-3">
              {PROBLEMS.map((problem, index) => (
                <article
                  key={problem.title}
                  className={`rounded-2xl border p-5 ${
                    index === 0
                      ? "border-blue-300 bg-blue-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <h3 className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 text-sm font-black ${
                        index === 0
                          ? "text-blue-700"
                          : "text-slate-400"
                      }`}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <span className="break-keep text-[16px] font-extrabold leading-6">
                      {problem.title}
                    </span>
                  </h3>

                  <p className="mt-3 break-keep text-sm leading-7 text-slate-600">
                    {problem.description}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* 해결 방법 */}
          <section>
            <p className="text-sm font-bold text-blue-600">
              개발을 통한 변화
            </p>

            <h2 className="mt-3 break-keep text-2xl font-black leading-snug">
              이러한 문제를 개선하기 위해
              <br />
              직접 개발했습니다.
            </h2>

            <p className="mt-4 break-keep text-[15px] leading-8 text-slate-600">
              담당자 개인에게만 의존하는 학습관리에서
              벗어나, 학습자와 담당자가 함께 확인하고
              점검할 수 있는 새로운 교육환경을
              구축하고자 했습니다.
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {SOLUTIONS.map((solution) => {
                const Icon = solution.icon;

                return (
                  <article
                    key={solution.title}
                    className="rounded-2xl border border-blue-100 bg-slate-50 p-5"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
                      <Icon size={23} />
                    </div>

                    <h3 className="mt-4 break-keep text-base font-extrabold">
                      {solution.title}
                    </h3>

                    <p className="mt-3 break-keep text-sm leading-7 text-slate-600">
                      {solution.description}
                    </p>
                  </article>
                );
              })}
            </div>

            <p className="mt-5 text-xs leading-6 text-slate-500">
              일부 학습관리 및 실습지원 기능은
              등록 학습자를 대상으로 제공됩니다.
            </p>
          </section>

          {/* 상담 및 개발 철학 */}
          <section className="rounded-3xl bg-[#102849] p-7 text-white sm:p-9">
            <p className="text-sm font-bold text-sky-300">
              우리의 개발 철학
            </p>

            <h2 className="mt-4 break-keep text-2xl font-black leading-relaxed">
              쉽다고 말하는 것보다,
              <br />
              어렵지 않게 진행할 수 있는
              <br />
              환경이 중요합니다.
            </h2>

            <div className="mt-6 space-y-5 break-keep text-[15px] leading-8 text-blue-100">
              <p>
                저는 자격증 취득 과정을 무조건 쉽다고
                설명하는 것이 올바른 상담이라고
                생각하지 않습니다.
              </p>

              <p>
                학습자는 교육과정을 시작하기 전에
                앞으로 무엇을 해야 하는지, 어느 정도의
                시간과 비용이 필요한지, 어떤 지원을
                받을 수 있는지 충분히 알 수 있어야
                합니다.
              </p>

              <p>
                학습담당자의 역할은 단순히 수강 등록을
                유도하거나 학습자의 모든 과정을
                대신하는 것이 아니라, 학습자가 자신의
                교육과정을 올바르게 이해하고 끝까지
                마칠 수 있도록 돕는 것이라고
                생각합니다.
              </p>

              <p>
                담당자가 관리하고 학습자도 직접 확인할
                수 있는 체계적인 교육환경.
              </p>

              <p className="font-extrabold text-white">
                그것이 제가 생각하는 차세대
                학습관리입니다.
              </p>
            </div>
          </section>

          {/* 학습자와 함께 만든 포털 */}
          <section>
            <p className="text-sm font-bold text-blue-600">
              학습자와 함께 만든 변화
            </p>

            <h2 className="mt-3 break-keep text-[26px] font-black leading-snug">
              제가 개발했지만,
              <br />
              <span className="text-blue-600">
                학습자분들과 함께 만든
                <br />
                포털입니다.
              </span>
            </h2>

            <div className="mt-7 space-y-5 break-keep text-[15px] leading-8 text-slate-600">
              <p>
                사회복지 통합지원센터는 단순히
                개발자 개인의 아이디어에서 시작된
                서비스가 아닙니다.
              </p>

              <p>
                그동안 저와 함께해 온 학습자분들이
                기존 교육방식에서 느꼈던 불편함과
                문제점, 개선이 필요하다고 말씀해
                주셨던 부분들을 하나의 공간에 담아
                만들어낸 통합지원 포털입니다.
              </p>

              <p>
                복잡한 행정절차, 확인하기 어려운
                학습 일정, 실습에 대한 걱정,
                자격증 취득 이후의 취업 고민까지.
              </p>

              <p>
                학습자분들의 목소리 하나하나가
                새로운 기능을 개발하는 이유가
                되었습니다.
              </p>

              <p>
                개발은 제가 직접 진행했지만,
                이 서비스의 방향을 만들어주신 분들은
                바로 학습자분들입니다.
              </p>
            </div>

            <div className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-6">
              <p className="break-keep text-xl font-black leading-9 text-blue-950">
                사회복지 통합지원센터는
                <br />
                저희 학습자분들을 위해
                <br />
                만들어진 공간입니다.
              </p>
            </div>
          </section>

          {/* 마지막 메시지 */}
          <section className="border-t border-slate-200 pt-10">
            <div className="space-y-5 break-keep text-[15px] leading-8 text-slate-600">
              <p>
                학습자의 소중한 시간과 비용이
                잘못된 안내와 관리로 인해
                낭비되지 않는 교육환경.
              </p>

              <p>
                담당자를 믿는 것에서 그치지 않고,
                믿을 수 있는 이유를 직접 확인할 수
                있는 교육환경.
              </p>

              <p className="text-lg font-extrabold text-slate-900">
                그것이 사회복지 통합지원센터가
                만들어가고자 하는 변화입니다.
              </p>

              <p>
                앞으로도 학습자분들의 목소리에
                귀 기울이며 더욱 투명하고 안전한
                교육환경을 만들어가겠습니다.
              </p>
            </div>

            <div className="mt-10 border-t border-slate-100 pt-6 text-right">
              <p className="text-sm text-slate-500">
                사회복지 통합지원센터
              </p>
              <p className="mt-1 text-lg font-black">
                이재준
              </p>
              <p className="mt-1 text-xs text-slate-500">
                개발·운영 담당
              </p>
            </div>

            <a
              href="/employment-center"
              className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 py-4 text-sm font-extrabold text-white transition hover:bg-blue-700"
            >
              사회복지 통합지원센터 둘러보기
              <ArrowRight size={17} />
            </a>
          </section>

        </main>

        <footer className="border-t border-slate-200 bg-slate-50 px-5 py-6 text-center">
          <p className="text-xs font-bold text-slate-500">
            사회복지 통합지원센터
          </p>
          <p className="mt-2 text-xs text-slate-400">
            학습자가 중심이 되는 새로운 학습관리
          </p>
        </footer>
      </div>
    </div>
  );
}