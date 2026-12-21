import { useEffect, useRef } from "react";
import { SupportServiceOverview } from "@/pages/ConsultationPage";
import "./SocialWorkerAcquisitionGuidePage.css";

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
    <main className="welfare-acquisition-guide cl-page cl-guide-support" ref={guideRef}>
      <section id="guide-overview" className="slide cl-guide-intro">
        <h1 className="cl-sr-only">사회복지사 2급 취득 준비 가이드</h1>
        <img className="cl-support-poster" src="/images/employment-center/consultation/01-main.png" width={1080} height={1350} alt="사회복지사 2급 취득과정, 학습 부담은 줄이고 자격증 취득은 안전하게" fetchPriority="high" />
      </section>
      <SupportServiceOverview />
      <footer className="cl-guide-end"><a href="/employment-center">사회복지 통합지원센터로 돌아가기 →</a></footer>
    </main>
  );
}
