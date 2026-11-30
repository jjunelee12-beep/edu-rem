import catalog from './data/recognizedCertificates.json';

export type CertificateSelection = {
  id: string;
  acquisitionPeriod?: "before" | "after" | "unknown";
  acquiredOn?: string;
  alreadyIncluded?: boolean;
};
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s()·ㆍ-]/g, '').replace(/컴활/g, '컴퓨터활용능력');
const entries = catalog.entries;
// Catalog-based estimates; final eligibility requires document review.
type CatalogEntry = (typeof entries)[number];
function estimatedCredits(
  entry: CatalogEntry,
  item: CertificateSelection
): number {
  const isBefore =
    item.acquisitionPeriod === "before" ||
    (
      !item.acquisitionPeriod &&
      !!item.acquiredOn &&
      item.acquiredOn < "2009-03-01"
    );

  const value = isBefore
    ? entry.oldCredits ?? entry.credits
    : entry.credits;

  return typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0
    ? value
    : 0;
}
export function searchCertificates(query: string) {
  const q = normalize(query);
  if (!q) return [];
  return entries.filter(e => normalize(e.name).includes(q))
    .sort((a,b) => Number(normalize(b.name) === q) - Number(normalize(a.name) === q))
    .slice(0, 50).map(e => ({ ...e, review: true, autoApply: false, hasStandardRule: false }));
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
   const credits = entry
  ? estimatedCredits(entry, item)
  : 0;
    let reason = '';
    if (seen.has(item.id)) reason = '중복 등록';
    else if (!entry) reason = '등록되지 않은 자격증';
    else if (item.alreadyIncluded) reason = '기존 보유학점에 포함';
    else if (
  !item.acquisitionPeriod &&
  item.acquiredOn &&
  !validDate(item.acquiredOn)
)
  reason = "취득일 확인 필요";
else if (
  normalize(entry.name) === normalize("사회복지사 1급")
)
  reason = "전공 연계 자격증 별도 확인 필요";
    else if (!credits) reason = '인정학점 확인 필요';
    seen.add(item.id);
    return { ...item, name: entry?.name ?? item.id, credits: reason ? 0 : credits, reason: reason || "고시 기준 예상학점 · 취득조건 및 유효기간 확인 필요", requiresReview: true };
  });
  const blocked =
  options.existingCertificateSlotUsed === true ||
  items.some(i => i.alreadyIncluded === true);
  const applied = blocked ? undefined : candidates.filter(c => c.credits > 0).sort((a,b) => b.credits-a.credits || a.id.localeCompare(b.id))[0];
  return { candidates, applied, credits: applied?.credits ?? 0, major: 0, liberal: 0, general: applied?.credits ?? 0, requiresReview: items.length > 0, blocked };
}
