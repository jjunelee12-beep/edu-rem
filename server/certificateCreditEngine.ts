import catalog from './data/recognizedCertificates.json';

export type CertificateSelection = {
  id: string;
  acquiredOn: string;
  alreadyIncluded: boolean;
};
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s()·ㆍ-]/g, '').replace(/컴활/g, '컴퓨터활용능력');
const entries = catalog.entries;
// Explicitly reviewed standard-credit rows only. Other rows remain search-only.
const standardRules: Record<string, { name: string; current: number; old: number }> = {
  '28-39-375': { name: '용접기능장', current: 30, old: 39 },
  '28-38-349': { name: '자동차정비산업기사', current: 16, old: 24 },
  '28-66-815': { name: '컴퓨터활용능력 1급', current: 14, old: 18 },
  '28-66-816': { name: '컴퓨터활용능력 2급', current: 6, old: 8 },
};
export function searchCertificates(query: string) {
  const q = normalize(query);
  if (!q) return [];
  return entries.filter(e => normalize(e.name).includes(q))
    .sort((a,b) => Number(normalize(b.name) === q) - Number(normalize(a.name) === q))
    .slice(0, 50).map(e => ({ ...e, review: true, autoApply: false, hasStandardRule: !!standardRules[e.id] }));
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value && value <= new Date(Date.now()+9*3600000).toISOString().slice(0,10);
}
export function resolveCertificateCredits(items: CertificateSelection[], options: { existingCertificateSlotUsed?: boolean; confirmNotPreviouslyCounted?: boolean } = {}) {
  const seen = new Set<string>();
  const candidates = items.map(item => {
    const entry = entries.find(e => e.id === item.id);
    const rule = standardRules[item.id];
    let reason = '';
    if (seen.has(item.id)) reason = '중복 등록';
    else if (!entry) reason = '등록되지 않은 자격증';
    else if (item.alreadyIncluded) reason = '기존 보유학점에 포함';
    else if (!validDate(item.acquiredOn)) reason = '취득일 확인 필요';
    else if (!rule || entry.name !== rule.name || entry.credits !== rule.current || entry.oldCredits !== rule.old) reason = '공식 인정조건 추가 검토 필요';
    // Historical awards require additional name and eligibility checks.
    else if (item.acquiredOn < '2009-03-01') reason = '구 기준 취득 자격 확인 필요';
    seen.add(item.id);
    return { ...item, name: entry?.name ?? item.id, credits: reason ? 0 : rule.current, reason, requiresReview: !!reason };
  });
  const blocked = options.existingCertificateSlotUsed !== false || options.confirmNotPreviouslyCounted !== true || items.some(i => i.alreadyIncluded);
  const applied = blocked ? undefined : candidates.filter(c => c.credits > 0).sort((a,b) => b.credits-a.credits || a.id.localeCompare(b.id))[0];
  return { candidates, applied, credits: applied?.credits ?? 0, major: 0, liberal: 0, general: applied?.credits ?? 0, requiresReview: items.length > 0, blocked };
}
