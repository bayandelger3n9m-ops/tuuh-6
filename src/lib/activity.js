// Улирлын дүнгийн "идэвх, гэрийн даалгавар" (дүнгийн 20%, 20 оноо) — долоо хоног, сар, дурын хугацаагаар.
// Бүгдийг сурагчийн оролдлогуудаас (attempts) тооцно. Жинг багш самбараасаа өөрчилж болно.
import { totalPoints } from './score.js';
import { assignmentDone, assignmentFor, weekStart } from './stats.js';
import { dayKey } from './review.js';

export const ACTIVITY_MAX = 20;
// Бүрэлдэхүүн хэсэг бүрийн жин (нийлбэр нь 20 байвал оноо шууд ойлгомжтой)
export const DEFAULT_CFG = {
  assign: 8, // багшийн даалгаврыг хийсэн хувь
  review: 6, // өдрийн давтлага хийсэн өдөр / хичээлийн өдөр (Да–Ба)
  learn: 6, // хичээл, тестээр шинээр нэмэгдсэн оноо / зорилт
  weeklyTarget: 100, // 7 хоногт хичээл, тестээр авах зорилтот оноо (давтлагын оноо орохгүй)
};
export const PARTS = [
  { k: 'assign', name: 'Даалгавар', icon: '📌', rule: 'Тухайн хугацаанд өгсөн (дуусах огноо нь энэ хугацаанд байгаа) даалгаврын хэдэн хувийг хийсэн' },
  { k: 'review', name: 'Өдрийн давтлага', icon: '🔁', rule: 'Хичээлийн өдрүүдийн (Да–Ба) хэдэд нь өдрийн давтлага хийсэн' },
  { k: 'learn', name: 'Хичээл, тест', icon: '📖', rule: 'Хичээл уншиж, тест тоглож шинээр нэмсэн оноо зорилтын хэдэн хувьд хүрсэн' },
];

const CFG_KEY = 'tuuh6-activity-cfg';
export function loadCfg() {
  try {
    return { ...DEFAULT_CFG, ...JSON.parse(localStorage.getItem(CFG_KEY)) };
  } catch {
    return { ...DEFAULT_CFG };
  }
}
export function saveCfg(cfg) {
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  } catch {
    /* */
  }
}

// ---------- Хугацаа ----------
const md = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const parseDay = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// type: 'week' | 'month'; offset: 0 = одоогийн, -1 = өмнөх ...
export function periodOf(type, offset = 0, now = new Date()) {
  if (type === 'week') {
    const start = addDays(weekStart(now), offset * 7);
    const end = addDays(start, 7);
    return { start, end, label: `${md(start)}–${md(addDays(end, -1))}` };
  }
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return { start, end, label: `${start.getFullYear()} оны ${start.getMonth() + 1}-р сар` };
}
export function rangeOf(from, to) {
  const start = parseDay(from);
  const end = addDays(parseDay(to), 1);
  return { start, end, label: `${from} – ${to}` };
}
// Хичээлийн жилийн эхлэл (9-р сарын 1)
export function schoolYearStart(now = new Date()) {
  return new Date(now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1, 8, 1);
}

// [start, end) доторх өнөөдрийг хүртэлх хичээлийн өдөр (Да–Ба)
export function schoolDays(start, end, now = new Date()) {
  const stop = Math.min(end.getTime(), addDays(new Date(now.getFullYear(), now.getMonth(), now.getDate()), 1).getTime());
  let n = 0;
  for (let d = new Date(start); d.getTime() < stop; d = addDays(d, 1)) if (d.getDay() >= 1 && d.getDay() <= 5) n++;
  return n;
}

const t = (r) => new Date(r.created_at).getTime();
const round1 = (x) => Math.round(x * 10) / 10;

// Нэг сурагчийн нэг хугацааны идэвх.
// Тооцох суурьгүй хэсгийн жинг (жишээ нь даалгавар өгөөгүй бол) бусад хэсэгт шилжүүлнэ.
export function activityOf({ rows, assignments = [], student, start, end, cfg = DEFAULT_CFG, now = new Date() }) {
  const s = start.getTime();
  const e = end.getTime();
  const days = schoolDays(start, end, now);

  // 1. Даалгавар: дуусах огноо (байхгүй бол өгсөн огноо) нь энэ хугацаанд байгаа
  const mine = assignments.filter((a) => {
    if (student && !assignmentFor(a, student)) return false;
    const at = a.due_date ? parseDay(a.due_date).getTime() : new Date(a.created_at).getTime();
    return at >= s && at < e && new Date(a.created_at).getTime() < Math.min(e, now.getTime() + 1);
  });
  const assignDone = mine.filter((a) => assignmentDone(a, rows)).length;

  // 2. Өдрийн давтлага хийсэн өдөр
  const reviewDays = new Set(rows.filter((r) => r.kind === 'review' && t(r) >= s && t(r) < e).map((r) => dayKey(r.created_at))).size;

  // 3. Хичээл, тестээр шинээр нэмэгдсэн оноо (давтлагын оноо давхар тоологдохгүй)
  const learnRows = rows.filter((r) => r.kind !== 'review');
  const learnPts = totalPoints(learnRows.filter((r) => t(r) < e)) - totalPoints(learnRows.filter((r) => t(r) < s));
  const target = Math.round((cfg.weeklyTarget * days) / 5);

  const parts = {
    assign: { done: assignDone, of: mine.length, r: mine.length ? assignDone / mine.length : null },
    review: { done: reviewDays, of: days, r: days ? Math.min(1, reviewDays / days) : null },
    learn: { done: learnPts, of: target, r: target > 0 ? Math.min(1, learnPts / target) : null },
  };
  let w = 0;
  let got = 0;
  for (const p of PARTS) {
    const x = parts[p.k];
    const wt = Number(cfg[p.k]) || 0;
    if (x.r == null || wt <= 0) continue;
    w += wt;
    got += x.r * wt;
  }
  return { score: w ? round1((got / w) * ACTIVITY_MAX) : null, parts, days };
}
