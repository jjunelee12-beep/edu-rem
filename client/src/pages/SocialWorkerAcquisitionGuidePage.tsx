import { BrandConsultationHero, SupportServiceOverview } from "@/pages/ConsultationPage";
import "./SocialWorkerAcquisitionGuidePage.css";

/**
 * The public guide uses the exact same campaign components as /consultation.
 * The guide adds only its own navigation and fixed consultation link.
 */
export default function SocialWorkerAcquisitionGuidePage() {
  return (
    <main className="welfare-acquisition-guide cl-page cl-guide-support cl-brand-page cl-campaign-guide">
      <div id="guide-overview" className="cl-guide-intro">
        <BrandConsultationHero />
      </div>
      <SupportServiceOverview />
      <footer className="cl-guide-end">
        <a href="/employment-center">사회복지 통합지원센터로 돌아가기 →</a>
      </footer>
      <div className="cl-fixed cl-campaign-guide-fixed">
        <a href="/consultation" className="cl-button">상담 신청하기 →</a>
      </div>
    </main>
  );
}
