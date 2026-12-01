// Pure validation helpers; no credentials or session data.
export const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const BLOG_ID = /^[A-Za-z0-9_-]{1,80}$/;
export const cleanTitle = s => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
export function kst(date = Date.now()) { return new Date(date + 9 * 3600000).toISOString().slice(0, 16); }
export function validatePlan(mode, value, now = Date.now()) {
  if (mode === 'now' && value == null) return {mode:'now'};
  if (mode !== 'reserved' || typeof value !== 'string') throw Error('잘못된 발행 방식입니다.');
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(00|10|20|30|40|50)$/.exec(value);
  if (!m) throw Error('예약 시간을 10분 단위로 지정해 주세요.');
  const time = Date.parse(value + ':00+09:00');
  if (!Number.isFinite(time) || kst(time) !== value || time <= now) throw Error('미래 예약 시간만 지정할 수 있습니다.');
  const [y,mo] = kst(now).split('-').map(Number);
  const gap = Number(m[1]) * 12 + Number(m[2]) - (y * 12 + mo);
  if (gap < 0 || gap > 1) throw Error('이번 달 또는 다음 달의 예약만 지원합니다.');
  return {mode:'reserved',value,year:m[1],month:m[2],day:m[3],hour:m[4],minute:m[5]};
}
export function postUrl(value, blogId) {
  if (typeof value !== 'string' || !BLOG_ID.test(blogId)) return null;
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || !['blog.naver.com','m.blog.naver.com'].includes(u.hostname) || u.port || u.username || u.password) return null;
    const parts = u.pathname.split('/').filter(Boolean);
    let id, no;
    if (parts.length === 2 && /^\d+$/.test(parts[1])) [id,no] = parts;
    else if (['/PostView.naver','/PostView.nhn'].includes(u.pathname)) { id = u.searchParams.get('blogId'); no = u.searchParams.get('logNo'); }
    if (id?.toLowerCase() !== blogId.toLowerCase() || !/^\d{6,20}$/.test(no ?? '')) return null;
    return `https://blog.naver.com/${blogId}/${no}`;
  } catch { return null; }
}
export function matchFeed(items, title, after, now = Date.now()) {
  const matches = items.filter(row => cleanTitle(row.title) === cleanTitle(title));
  if (matches.length !== 1) return null;
  const match = matches[0];
  return Number.isFinite(after) && match.time >= after && match.time <= now + 60000 ? match : null;
}
export function validLoginPage(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && (u.hostname === 'nid.naver.com' || u.hostname.endsWith('.nid.naver.com')) && !u.port; } catch { return false; }
}
