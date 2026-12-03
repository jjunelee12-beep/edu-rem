import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import "./SocialWorkerAcquisitionGuidePage.css";

const imageRoot = "/images/employment-center/acquisition-guide";
const academicScreens = [
  { title: "학기별 일정", file: "semester-schedule.webp", width: 550, height: 662, alt: "학기별 진행 현황과 자격증 신청 예상월" },
  { title: "설계안전검사", file: "design-safety-check.webp", width: 507, height: 560, alt: "필수·선택 과목 충족 여부" },
  { title: "실습 현황", file: "practicum-status.webp", width: 332, height: 781, alt: "실습 예정월과 배정 진행상태" },
  { title: "신청 예상일", file: "estimated-application-date.webp", width: 554, height: 884, alt: "실습과 행정절차를 포함한 자격증 신청 예상 시기" },
];

function AcademicScreens() {
  const id = useId();
  const [active, setActive] = useState(0);

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const targets: Record<string, number | undefined> = {
      ArrowLeft: (index - 1 + academicScreens.length) % academicScreens.length,
      ArrowRight: (index + 1) % academicScreens.length,
      Home: 0,
      End: academicScreens.length - 1,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  }

  return (
    <section className="capture">
      <div className="capture-head">
        <strong>실제 학사관리 화면</strong>
        <small>등록자 화면 예시</small>
      </div>
      <div className="capture-tabs" role="tablist" aria-label="학사관리 화면">
        {academicScreens.map(({ title }, index) => (
          <button
            key={title}
            id={`${id}-tab-${index}`}
            type="button"
            role="tab"
            aria-selected={active === index}
            aria-controls={`${id}-panel-${index}`}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={event => handleKey(event, index)}
          >
            {title}
          </button>
        ))}
      </div>
      {academicScreens.map(({ file, alt, width, height }, index) => (
        <div
          key={file}
          className="capture-panel"
          id={`${id}-panel-${index}`}
          aria-labelledby={`${id}-tab-${index}`}
          role="tabpanel"
          tabIndex={0}
          hidden={active !== index}
        >
          {active === index && <img src={`${imageRoot}/${file}`} alt={alt} width={width} height={height} decoding="async" />}
        </div>
      ))}
    </section>
  );
}

export default function SocialWorkerAcquisitionGuidePage() {
  const guideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const guide = guideRef.current;
    if (!guide || !window.IntersectionObserver ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("guide-visible");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.07 });

    const sections = guide.querySelectorAll(".slide");
    for (const section of sections) {
      if (section.getBoundingClientRect().top < window.innerHeight) {
        section.classList.add("guide-visible");
      } else {
        observer.observe(section);
      }
    }
    guide.classList.add("guide-motion");
    return () => {
      observer.disconnect();
      guide.classList.remove("guide-motion");
    };
  }, []);

  return (
    <main className="welfare-acquisition-guide" ref={guideRef}>
<section id="guide-overview" className="slide">
<div className="hero"><img src="/images/employment-center/acquisition-guide/01-intro.webp" width={762} height={506} alt="" fetchPriority="high" /><div className="overlay"><div className="guide-brand"><img src="/images/employment-center/social-welfare-symbol-only.png" width={32} height={32} alt="" /><strong>사회복지 통합지원센터</strong></div><span>보건복지부 소관 국가자격</span><h1>사회복지사 2급,<br /><span className="headline-accent">모든 과정을 한눈에.</span></h1><p>수업부터 자격증 신청, 취업 준비까지.</p></div></div><div className="panel"><div className="support"><strong>사회복지사 2급은 어떤 자격인가요?</strong><p>대학이나 학점은행제에서 학력·교과목 요건을 갖춘 뒤, 사회복지사협회를 통해 자격증을 신청해 발급받을 수 있어요.</p></div></div>
</section>
<section id="guide-requirements" className="slide deck-slide">
<div className="hero deck-hero"><div className="overlay"><span>학점은행제 취득 공통 기준</span><h2>교육기관이 달라도<br /><span className="headline-accent">필수 절차는 같아요.</span></h2><p>이론 · 실습 · 행정절차 · 자격증 신청</p></div><img src="/images/employment-center/acquisition-guide/02-four-steps.webp" width={762} height={506} alt="" loading="lazy" decoding="async" /></div><div className="panel"><div className="tiles"><div><b>01　이론 수업</b><small>필요한 교과목 이수</small></div><div><b>02　현장실습</b><small>실습 요건 충족</small></div><div><b>03　행정절차</b><small>학습자등록 · 학점인정 · 학위신청(해당자)</small></div><div><b>04　자격증 신청</b><small>사회복지사협회를 통해 신청</small></div></div><div className="support"><strong>수강할 과목의 평가인정 여부부터 확인하세요.</strong><p>평가인정 과목을 수강하더라도 개인별 설계와 일정 관리 과정에서는 누락이 생길 수 있어요.</p></div></div></section>
<section id="guide-handoff" className="slide deck-slide">
<div className="hero deck-hero"><div className="overlay"><span>대표 피해 유형 01</span><h2>담당자가 그만둔 뒤<br /><span className="headline-accent">연락이 끊겼어요.</span></h2><p>담당자 연락 두절 · 인수인계 공백</p></div><img src="/images/employment-center/acquisition-guide/03-case-handoff.webp" width={762} height={506} alt="" loading="lazy" decoding="async" /></div><div className="panel"><div className="case-story"><div className="case-example"><small>공개 사례 요약 · 학점은행제 편입 준비</small><p>담당자가 그만두고 후임을 소개받았지만, 연락이 원활하지 않아 학습자가 남은 계획을 다시 알아봐야 했어요.</p></div><dl><div><dt>왜 생기나요?</dt><dd>계획이 담당자 개인 엑셀이나 메시지에만 있으면, 갑자기 퇴사하거나 연락이 끊겼을 때 후임이 기록을 확인하기 어려워요.</dd></div><div><dt>어떤 영향이 있나요?</dt><dd>다음 수강 일정을 놓치면 예상 신청 시기가 밀리거나 학습을 중단할 수도 있어요.</dd></div></dl></div></div></section>
<section id="guide-design-error" className="slide deck-slide">
<div className="hero deck-hero"><div className="overlay"><span>대표 피해 유형 02</span><h2>취업 지원까지 했는데<br /><span className="headline-accent">다시 들어야 할 과목이 있었어요.</span></h2><p>학습설계 오류 · 추가 수강</p></div><img src="/images/employment-center/acquisition-guide/04-case-course-design.webp" width={762} height={506} alt="" loading="lazy" decoding="async" /></div><div className="panel"><div className="case-story"><div className="case-example"><small>공개 사례 요약 · 학점은행제 보육교사 과정</small><p>담당자 안내에 따라 일부 과목을 빼고 수강했지만, 학위·자격증 신청 단계에서 기존 과목이 인정되지 않는다는 안내를 받았어요.</p></div><dl><div><dt>왜 생기나요?</dt><dd>담당자가 여러 학습자를 관리하면서 개인별 이수 이력이나 인정 요건을 다시 확인하지 않으면, 누락이 행정절차 단계에서야 드러날 수 있어요.</dd></div><div><dt>어떤 영향이 있나요?</dt><dd>필요한 과목을 추가로 들어야 하면 자격증 신청과 준비해 둔 취업 일정도 다시 잡아야 할 수 있어요.</dd></div></dl></div></div></section>
<section id="guide-application-delay" className="slide deck-slide">
<div className="hero deck-hero"><div className="overlay"><span>대표 피해 유형 03</span><h2>수업은 끝났는데<br /><span className="headline-accent">자격증은 언제 신청하나요?</span></h2><p>신청 시점 혼동 · 필수 절차 안내 누락</p></div><img src="/images/employment-center/acquisition-guide/05-case-application-timing.webp" width={762} height={506} alt="" loading="lazy" decoding="async" /></div><div className="panel"><div className="case-story"><div className="case-example"><small>상황 예시</small><p>처음 안내받은 기간을 자격증까지 걸리는 시간으로 생각했지만, 수강을 시작한 뒤 학점인정과 자격증 신청 시기를 따로 확인하게 되는 경우예요.</p></div><dl><div><dt>왜 생기나요?</dt><dd>수업 기간만 강조하고, 수업이 끝난 뒤 필요한 절차와 신청 예상 시기를 충분히 안내하지 않으면 생길 수 있어요.</dd></div><div><dt>어떤 영향이 있나요?</dt><dd>이미 시간과 비용을 들인 뒤라 일정이 예상보다 길어져도 과정을 바꾸거나 중단하기 어려워요.</dd></div></dl></div></div></section>
<section id="guide-academic" className="slide deck-slide">
<div className="hero deck-hero"><div className="overlay"><span>피해 예방 · 학사관리시스템</span><h2>담당자는 관리하고,<br /><span className="headline-accent">나는 내 과정을 확인해요.</span></h2><p>학습설계 · 수업 일정 · 행정절차 · 신청 예상월</p></div><img src="/images/employment-center/acquisition-guide/06-academic-management.webp" width={762} height={506} alt="" loading="lazy" decoding="async" /></div><div className="panel"><div className="support"><strong>학습계획과 진행 내용을 처음부터 보여드려요.</strong><p>담당자를 믿고 시작하더라도 안내받은 과정이 계획대로 진행되는지 직접 확인할 수 있어야 해요. 설계안전검사와 일정 기록으로 놓치기 쉬운 항목을 점검합니다.</p></div><AcademicScreens /></div></section>
<section id="guide-practicum" className="slide deck-slide">
<div className="hero deck-hero portrait-hero"><div className="overlay"><span>실습배정지원센터</span><h2>실습은 시간만 채우면<br /><span className="headline-accent">끝나는 걸까요?</span></h2><p>나와 교육원, 실습기관의 일정이 맞아야 해요.</p></div><img src="/images/employment-center/acquisition-guide/07-field-practicum.webp" width={848} height={1060} alt="" loading="lazy" decoding="async" /></div>
<div className="panel new-panel">
<div className="match" aria-label="맞춰야 하는 세 가지 일정">
  <div><b>학습자</b><small>가능한 요일·시간</small></div>
  <div><b>실습교육원</b><small>대면 세미나·인정기간</small></div>
  <div><b>실습기관</b><small>현장실습 가능일</small></div>
</div>
<section className="schedule" aria-labelledby="schedule-title">
  <small>일정 예시 · 실제 일정은 교육원별 상이</small>
  <h3 id="schedule-title">3~6월 사회복지현장실습 수강</h3>
  <div className="timeline" aria-label="3월부터 6월까지 수강하고, 4월부터 6월까지의 실습 인정기간에 현장실습을 진행하는 예시">
    <span>3월</span><span>4월</span><span>5월</span><span>6월</span>
    <b className="bar course-bar">전체 교과목 수강기간</b>
    <b className="bar eligibility-bar">실습 인정기간 예시</b>
  </div>
  <div className="schedule-row"><b>대면 세미나</b><p>교육원이 정한 장소에 직접 출석해요. <strong>3회 예시</strong>이며 실제 횟수와 날짜는 수강할 교육원에서 확인해요.</p></div>
  <div className="schedule-row"><b>현장실습</b><p>교육원이 지정한 인정기간 안에 실습기관에서 <strong>160시간</strong>을 이수해요. <small>160시간 적용 대상 기준</small></p></div>
  <div className="time-options" aria-label="160시간 배분 예시">
    <div>하루 4시간 <b>40일</b></div>
    <div>하루 8시간 <b>20일</b></div>
    <div>토·일 각 8시간 <b>10주</b></div>
  </div></section>
<div className="support"><strong>실습 일정이 맞는 곳을 함께 찾아요.</strong><p>거주지와 가능한 요일을 기준으로 실습교육원과 실습기관을 확인하고 배정을 지원해요.</p></div>
</div>
</section>
<section id="guide-career" className="slide deck-slide">
<div className="hero deck-hero portrait-hero"><div className="overlay"><span>사회복지 통합지원센터</span><h2>자격증을 준비하며<br /><span className="headline-accent">일할 곳도 미리 봐요!</span></h2><p>사회복지사 일자리부터 취업 연계 자격증까지</p></div><img src="/images/employment-center/acquisition-guide/08-career-preparation.webp" width={848} height={1060} alt="" loading="lazy" decoding="async" /></div>
<div className="panel new-panel"><div className="career-grid">
  <div><span className="feature-icon pay-icon" aria-hidden="true">₩</span><b>급여·호봉 정보</b><small>희망 분야의 급여 기준</small></div>
  <div><span className="feature-icon book-icon" aria-hidden="true"></span><b>자격증 활용백과</b><small>자격을 활용할 수 있는 분야</small></div>
  <div><span className="feature-icon search-icon" aria-hidden="true"></span><b>일자리 찾기</b><small>지역별 사회복지사 채용공고</small></div>
  <div><span className="feature-icon cert-icon" aria-hidden="true">✓</span><b>취업 연계 자격증</b><small>희망 분야와 함께 준비할 자격</small></div>
</div></div></section>
<section id="guide-press" className="slide deck-slide">
<div className="hero deck-hero portrait-hero"><div className="overlay"><span>위드웨이브 · 언론보도</span><h2>한 분의 일정도<br /><span className="headline-accent">놓치지 않도록.</span></h2><p>설계안전검사 기반 학사관리시스템</p></div><img src="/images/employment-center/acquisition-guide/09-withwave-press.webp" width={848} height={1060} alt="" loading="lazy" decoding="async" /></div>
<div className="panel new-panel"><div className="press press-feature">
<small>스타트업타임스 · 2026.11.09</small>
<strong>위드웨이브, 학생일정포털 개발…<br />학점은행제 피해 예방 나선다</strong>
</div>
<div className="support"><strong>학습설계는 시스템으로 점검해요.</strong><p>필요한 과목과 이수 요건을 확인하고, 회원님도 내 일정과 다음 절차를 직접 볼 수 있어요.</p></div></div></section>
<section id="guide-start" className="slide deck-slide">
<div className="hero deck-hero"><div className="overlay"><span>일과 육아를 병행하며 준비하는 분께</span><h2>다시 일하고 싶은 날,<br /><span className="headline-accent">무엇부터 시작하시겠어요?</span></h2><p>같은 날, 무엇을 준비해뒀는지에 따라 할 수 있는 일이 달라져요.</p></div><img src="/images/employment-center/acquisition-guide/10-prepare-before-returning-to-work.webp" width={850} height={567} alt="" loading="lazy" decoding="async" /></div>
<div className="panel"><div className="future-grid"><div><small>그날부터 준비한다면</small><strong>“자격증부터<br />알아볼까?”</strong><p>그때부터 수업과 실습 일정을 알아봐요.</p></div><div><small>미리 준비해뒀다면</small><strong>“어디에서<br />일해볼까?”</strong><p>자격을 갖췄다면 관심 있는 곳에 지원할 수 있어요.</p></div></div>
<div className="support"><strong>실무 경력도 일한 때부터 쌓여요.</strong><p>호봉제를 적용하는 일부 시설에서는 인정 경력에 따라 기본급이 달라질 수 있어요.</p></div></div></section>
<section id="guide-quote" className="slide quote-slide">
<figure className="quote-card"><div className="quote-mark" aria-hidden="true">“</div><blockquote>우리는 우리 삶의 시인이 되고자 한다.<br />무엇보다 가장 작고 일상적인 일에서부터.</blockquote><figcaption><strong>— 니체 —</strong><cite>『즐거운 학문』 299절</cite></figcaption></figure>
</section>
<section id="guide-benefits" className="slide">
<div className="hero"><img src="/images/employment-center/acquisition-guide/12-closing-and-benefits.webp" width={975} height={650} alt="" loading="lazy" decoding="async" /><div className="overlay"><span>사회복지 통합지원센터</span><h2>원하는 취업 시기,<br /><span className="headline-accent">그때부터 거꾸로 계획하세요.</span></h2><p>개강일을 정하기 전에 확인할 일정</p></div></div><div className="panel"><div className="support pledge"><strong>꿈을 위해 시작하신 분들의 기대에 보답하겠습니다.</strong><p>처음 세운 학습계획부터 자격증 신청까지, 놓치는 일이 없도록 과정과 일정을 꼼꼼히 확인하고 관리하겠습니다.</p></div>
<a className="cta closing" href="https://welfareon.kr/employment-center">사회복지 통합지원센터 둘러보기 <span aria-hidden="true">↗</span></a>
<section className="offers" aria-labelledby="offers-title"><h3 id="offers-title">카카오 상품권 혜택</h3><div className="offer-grid">
<div><span className="kakao-icon" aria-hidden="true"><i>TALK</i></span><small>신규 등록 · 선착순 30명</small><strong>1만 원</strong><p>등록을 완료하신 분께<br />카카오 상품권 증정</p></div>
<div><span className="kakao-icon" aria-hidden="true"><i>TALK</i></span><small>지인 추천 · 지인 등록 시</small><strong>1만 원</strong><p>소개해주신 분께<br />카카오 상품권 증정</p></div>
</div></section></div>
</section>
    </main>
  );
}
