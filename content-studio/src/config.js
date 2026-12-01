export const categories=['사회복지사 2급','사회복지 통합지원센터','사회복지 학사관리시스템','EduCanvas CRM','학점은행제 피해 예방'];
export const link='https://welfareon.kr';
export const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function required(name){const v=process.env[name];if(!v)throw new Error(`Missing ${name}`);return v;}

// Public capture only; never reuse a logged-in browser session.
export const captureHosts = ['welfareon.kr','www.welfareon.kr','edu-crm-five.vercel.app'];
export const captureCenter = 'https://welfareon.kr/employment-center';
export function captureAllowed(value) {
  const u = new URL(value);
  return u.protocol === 'https:' && captureHosts.includes(u.hostname) && !u.username && !u.password && !u.port;
}
