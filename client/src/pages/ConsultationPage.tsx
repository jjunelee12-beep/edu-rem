import { useEffect, useRef, useState } from "react";
import ConsultationForm, {
  type PreStudyConsultation,
} from "@/components/ConsultationForm";
import SocialWelfarePressSection from "@/components/SocialWelfarePressSection";
import "@/styles/consultation.css";

const base = "/images/consultation/";
const requirements = [["01","필수·선택과목"],["02","학위 취득요건"],["03","학점·학기 제한"],["04","실습 선이수 조건"],["05","행정절차"],["06","자격증 신청"]];
const checks = [["필수과목 설계","10 / 10"],["선택과목 설계","7 / 7"],["전체 설계과목","17 / 17"],["중복과목 검사","이상 없음"],["학점·학기 제한","충족"]];
const admin = [["학습자등록","학점은행제 학습자로 등록"],["학점인정신청","이수한 과목을 학점으로 인정"],["학위신청 (해당자)","학위 취득요건 및 신청기간 확인"],["자격증 신청","최종 요건 확인 후 협회 신청"]];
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
    {!resultMode && <>
    <section ref={hero} className="cl-hero cl-hero-integrated">
      <h1 className="cl-sr-only">사회복지사 2급, 이제는 안전하게 준비하세요.</h1>
      <img className="cl-hero-img" src={base+"consultation-hero.png"} width={1199} height={1312} alt="사회복지 통합지원센터. 사회복지사 2급 안전설계 시스템. 수업부터 실습, 행정절차, 자격증 신청까지 내 취득과정을 직접 확인할 수 있도록." fetchPriority="high" />
      <div className="cl-hero-action"><button className="cl-button" onClick={jump}>나에게 맞는 취득과정 상담받기 <span>→</span></button><small>개인별 학력과 이수내역에 맞춘 무료 상담</small></div>
    </section>
    <section className="cl-section cl-risk">
      <div className="cl-heading" data-reveal><span className="cl-kicker">01 / 시작 전 확인해야 할 사실</span><h2>열심히 공부했는데<br/><em>자격증을 신청할 수 없다면?</em></h2><p>수업을 성실히 듣더라도 처음 학습설계가 잘못되거나 필요한 절차를 놓치면 취득 일정에 문제가 생길 수 있습니다.</p></div>
      <div className="cl-cases">{[["담당자 연락 두절","학습과정 관리 중단"],["담당자의 과목 안내 실수","자격증 취득 한 학기 지연"],["기존 이수과목 중복 수강","자격요건 미충족"]].map(([a,b],i)=><article className="cl-case" data-reveal={i%2?"right":"left"} key={a}><span className="cl-case-icon">!</span><div><small>{a}</small><strong>{b}</strong></div></article>)}</div>
      <details className="cl-source"><summary>피해사례 참고 이미지 보기</summary><img src={base+"service-damage-cases.png"} alt="학습관리 피해사례 참고 자료" loading="lazy"/></details>
      <div className="cl-bridge" data-reveal>그렇다면 이런 문제는<br/><strong>왜 발생하는 걸까요?</strong><span>↓</span></div>
    </section>
    <section className="cl-section cl-pale">
      <div className="cl-heading" data-reveal><span className="cl-kicker">02 / 복잡한 취득 기준</span><h2>수업만 들으면<br/>자격증이 나오는 것이<br/><em>아닙니다.</em></h2><p>최종학력과 기존 이수내역에 따라 필요한 과목과 학점이 달라지고, 실습과 행정절차까지 충족해야 합니다.</p></div>
      <div className="cl-requirements">{requirements.map(([n,t],i)=><div data-reveal="scale" style={{transitionDelay:`${i%2*90}ms`}} key={n}><small>{n}</small><strong>{t}</strong></div>)}</div>
      <div className="cl-photos"><figure data-reveal="left"><img src={base+"working-woman.png"} alt="직장과 학습을 병행하는 여성" loading="lazy"/><figcaption>직장과 학습 병행</figcaption></figure><figure data-reveal="right"><img src={base+"parenting-woman.png"} alt="육아와 학습을 병행하는 여성" loading="lazy"/><figcaption>육아와 학습 병행</figcaption></figure></div>
      <div className="cl-heading" data-reveal><p>일과 육아를 병행하면서 복잡한 기준을 모두 이해하고 담당자의 안내가 정확한지 직접 검토하기란 쉽지 않습니다.</p><h3>그렇다고 모든 과정을<br/>담당자에게만 의존해야 할까요?</h3></div>
    </section>
    </>}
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
    {!resultMode ? (
    <section className="cl-section cl-pale"><div className="cl-heading" data-reveal><span className="cl-kicker">06 / 센터 소식</span><h2>사회복지 통합지원센터 소식</h2></div><SocialWelfarePressSection /></section>
    ) : pressNames.length > 0 ? (
      <section className="cl-section cl-pale">
        <div className="cl-heading"><span className="cl-kicker">MEDIA COVERAGE</span><h2>언론에 소개된<br/>사회복지 통합지원센터</h2></div>
        <div className="cl-requirements">{pressNames.map(name => <div key={name}><strong>{name}</strong></div>)}</div>
      </section>
    ) : null}
    <section className="cl-section"><div className="cl-heading" data-reveal><span className="cl-kicker">07 / 자주 묻는 질문</span><h2>궁금한 점이 있으신가요?</h2></div><div className="cl-faq">{[["직장이나 육아와 병행할 수 있나요?","개인 일정에 맞춰 학습과 실습 계획을 확인해 드립니다."],["기존에 들었던 과목이 있다면?","이수내역과 적용 기준을 확인해 남은 과목을 안내합니다."],["상담하면 반드시 등록해야 하나요?","아닙니다. 상담 신청은 교육과정 등록과 별개입니다."]].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    <section className="cl-section cl-dark cl-final"><div className="cl-heading" data-reveal><span className="cl-kicker">08 / 나에게 맞는 취득과정</span><h2>막막했던 자격증 준비,<br/><em>정확한 계획부터 시작하세요.</em></h2><p>내 학력에 필요한 과목, 실습 가능 시기, 자격증 신청 예상일까지 확인해 드립니다.</p></div></section>
    <section ref={form} className="cl-form"><ConsultationForm preStudyPlan={preStudyPlan} inlineMode={resultMode} /></section>
    {!resultMode && <footer className="cl-footer"><a href="/employment-center">사회복지 통합지원센터 바로가기 →</a></footer>}
    {!resultMode && showFixed && <div className="cl-fixed"><button className="cl-button" onClick={jump}>무료 상담 신청하기 →</button></div>}
  </div>;
}
