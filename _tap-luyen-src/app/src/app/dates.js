// Local calendar dates as 'YYYY-MM-DD' strings (no time zones, no daylight-saving surprises).
const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => ymd(new Date());
export function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); }
export function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); }
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);   // b minus a
const WD = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
export function fmtDay(s) { const d = parse(s); return `${WD[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`; }
export function fmtShort(s) { const d = parse(s); return `${d.getDate()}/${d.getMonth() + 1}`; }
