import { useEffect, useRef } from "react";
import { BrandConsultationHero, SupportServiceOverview } from "@/pages/ConsultationPage";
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
    <main className="welfare-acquisition-guide cl-page cl-guide-support cl-brand-page cl-campaign-guide" ref={guideRef}>
      <section id="guide-overview" className="slide cl-guide-intro">
        <BrandConsultationHero />
      </section>
      <SupportServiceOverview />
      <footer className="cl-guide-end"><a href="/employment-center">사회복지 통합지원센터로 돌아가기 →</a></footer>
      <div className="cl-fixed cl-campaign-guide-fixed"><a href="/consultation" className="cl-button">상담 신청하기 →</a></div>
    </main>
  );
}
