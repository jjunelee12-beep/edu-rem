import { useEffect, useRef, useState } from "react";
import ConsultationForm from "@/components/ConsultationForm";
import SocialWelfarePressSection from "@/components/SocialWelfarePressSection";
import "@/styles/consultation.css";

const base = "/images/consultation/";
const checks = ["필수·선택과목 누락", "기존 이수과목 중복", "자격 및 학위요건", "학점·학기 제한", "실습 선이수 요건"];
export default function ConsultationPage() {
  const root = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLElement>(null);
  const [showFixed, setShowFixed] = useState(false);
  useEffect(() => {
    const update = () => {
      const target = form.current;
      if (target) setShowFixed(target.getBoundingClientRect().top > window.innerHeight - 100);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);
  const jump = () => form.current?.scrollIntoView({behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  useEffect(() => {
    const el = root.current;
    if (!el || !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add("cl-visible"); observer.unobserve(entry.target); }
    }), {threshold: 0.12});
    el.querySelectorAll("[data-reveal]").forEach(node => observer.observe(node));
    el.classList.add("cl-motion");
    return () => {observer.disconnect(); el.classList.remove("cl-motion");};
  }, []);
  return <div className="cl-page" ref={root}>
    <header className="cl-header"><a href="/employment-center"><img src={base+"social-welfare-logo.png"} alt="사회복지 통합지원센터" /></a></header>
    <section className="cl-section cl-hero">
      <div data-reveal><span className="cl-kicker">사회복지사 2급 안전설계 시스템</span><h1>사회복지사 2급,<br/>이제는 <em>안전하게</em><br/>준비하세요.</h1><p>수업부터 실습, 행정절차, 자격증 신청까지.<br/>내 취득과정을 직접 확인할 수 있도록.</p></div>
      <img className="cl-hero-img" src={base+"consultation-hero.png"} alt="노트북으로 학습일정을 확인하는 여성" />
      <button className="cl-button" onClick={jump}>나에게 맞는 취득과정 상담받기 →</button>
    </section>
    <section className="cl-section"><div data-reveal><span className="cl-kicker">WHY IT MATTERS</span><h2>담당자만 믿고 시작하기엔<br/>확인할 것이 많습니다.</h2><p>담당자 연락 두절, 과목 안내 오류, 중복 수강 등 취득과정에서 발생할 수 있는 문제를 미리 확인하세요.</p></div><img data-reveal className="cl-image" src={base+"service-damage-cases.png"} alt="학습관리 피해사례 참고 이미지" loading="lazy"/><p className="cl-small">피해사례 참고 자료 · 개인별 상황에 따라 다를 수 있습니다.</p></section>
    <section className="cl-section cl-pale"><div data-reveal><h2>복잡한 학점은행제,<br/>혼자 확인하기 어려우니까.</h2><p>일과 육아를 병행하면서 과목과 학점, 실습 및 행정 일정을 모두 확인하기란 쉽지 않습니다.</p></div><div className="cl-photos"><figure data-reveal><img src={base+"working-woman.png"} alt="직장 생활" loading="lazy"/><figcaption>직장과 학습 병행</figcaption></figure><figure data-reveal><img src={base+"parenting-woman.png"} alt="육아 중인 여성" loading="lazy"/><figcaption>육아와 학습 병행</figcaption></figure></div><h3 data-reveal>그래서 학사관리시스템을 만들었습니다.</h3></section>
    <section className="cl-section cl-dark"><div data-reveal><span className="cl-kicker">ACADEMIC MANAGEMENT</span><h2>담당자는 관리하고.<br/>시스템은 검증하고.<br/><em>학습자는 직접 확인합니다.</em></h2></div><div className="cl-panel" data-reveal><span className="cl-small">학습설계 안전검사 · 화면 예시</span><h3>과목 및 자격요건 검사</h3>{checks.map((x,i)=><div className="cl-check" key={x} style={{transitionDelay:`${i*110}ms`}}><span>{x}</span><b>✓</b></div>)}<div className="cl-ok">✓ 현재 확인된 설계 이상 없음</div><small>검사 결과는 입력 및 확인된 자료를 기준으로 합니다.</small></div></section>
    <section className="cl-section cl-pale"><div data-reveal><h2>내 학습일정이<br/>한눈에 보이도록.</h2><p>수업 종료일과 자격증 신청 가능일은 다릅니다. 남은 절차까지 함께 확인하세요.</p></div><div className="cl-phone" data-reveal><div className="cl-phone-top">학사관리시스템 <span>●</span></div><small>자격증 신청 예상일 · 예시</small><strong className="cl-date">2027년 10월</strong><div className="cl-progress-label">전체 진행률 <b>33%</b></div><div className="cl-progress"><i/></div><div className="cl-tabs">{["마이업무","실습","행정절차","커뮤니티"].map(x=><span key={x}>{x}</span>)}</div><div className="cl-mini"><b>과목 이수 현황</b><p>필수 4 / 10 · 선택 3 / 7</p><p>전체 7 / 17과목</p></div><small>이해를 돕기 위한 예시 화면입니다.</small></div></section>
    <section className="cl-section"><div data-reveal><h2>실습부터 행정절차까지<br/>놓치지 않도록.</h2></div><div className="cl-panel cl-light" data-reveal><h3>사회복지현장실습</h3><p>실습 예정월 · 2027년 6월 (예시)</p><div className="cl-steps">{["신청 전","접수","배정 중","배정 완료"].map((x,i)=><span key={x} className={i===1?"active":""}>{x}</span>)}</div><p>현장실습 160시간 · 선이수 요건 확인</p><small>실습시간 및 요건은 적용 기준에 따라 달라질 수 있습니다.</small></div><div className="cl-panel cl-light" data-reveal><h3>행정절차 관리</h3>{["학습자등록","학점인정신청","학위신청 (해당자)","자격증 신청"].map((x,i)=><div className="cl-check" key={x}><span>{i+1}. {x}</span><b>→</b></div>)}</div></section>
    <section className="cl-section cl-dark"><div data-reveal><h2>교육원마다 수업일정은 달라도<br/>자격증 취득 기준은 같습니다.</h2><p>개인별 학력과 이수내역, 행정절차를 함께 확인해야 정확한 취득과정을 설계할 수 있습니다.</p></div><button className="cl-button" onClick={jump}>내 취득과정 확인하기 →</button></section>
    <section className="cl-section"><div data-reveal><span className="cl-kicker">WELFARE ON</span><h2>사회복지 통합지원센터에서<br/>취득 이후까지 준비하세요.</h2></div>{[["실습기관 찾기","practice-map-mobile.png","지도에서 실습기관 위치 확인"],["일자리 찾기","employment-map-mobile.png","지역별 사회복지 일자리 확인"]].map(([title,img,desc])=><div className="cl-map" data-reveal key={img}><h3>{title}</h3><p>{desc}</p><img src={base+img} alt={title+" 화면 예시"} loading="lazy"/><small>화면 예시 · 상세정보는 등록자 로그인 후 확인</small></div>)}<div className="cl-tabs" data-reveal>{["자격증 신청 예상일","진로·성향 테스트","봉사활동 찾기","복지뉴스"].map(x=><span key={x}>{x}</span>)}</div></section>
    <section className="cl-section cl-pale"><h2 data-reveal>사회복지 통합지원센터 소식</h2><SocialWelfarePressSection /></section>
    <section className="cl-section"><h2 data-reveal>궁금한 점이 있으신가요?</h2>{[["직장이나 육아와 병행할 수 있나요?","개인 일정에 맞춰 학습과 실습 계획을 확인해 드립니다."],["기존에 들었던 과목이 있다면?","이수내역과 적용 기준을 확인해 남은 과목을 안내합니다."],["상담하면 반드시 등록해야 하나요?","아닙니다. 상담 신청은 교육과정 등록과 별개입니다."]].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
    <section ref={form} className="cl-form"><ConsultationForm /></section>
    <footer className="cl-footer"><a href="/employment-center">사회복지 통합지원센터 바로가기</a></footer>
    {showFixed && <div className="cl-fixed"><button className="cl-button" onClick={jump}>무료 상담 신청하기 →</button></div>}
  </div>;
}
