// 🔥 Өдөр дараалан хичээллэсэн тоо. Тусдаа хүснэгт хэрэггүй: оролдлогуудын огнооноос тооцно.
// - Тухайн өдөр хичээл уншсан, тоглоом тоглосон, давтлага/алдааны дэвтэр хийсэн бол тэр өдөр тоологдоно.
// - Өнөөдөр хараахан хийгээгүй бол цуваа тасрахгүй (өчигдрөөс тоолно).
// - 🛡️ Хамгаалалт: долоо хоног (Да–Ня) бүрт 1 удаа, хичээллээгүй нэг өдрийг уучилна (тоонд нэмэгдэхгүй).
// - weekendOff: Бя, Ня гарагт хийгээгүй бол тасрахгүй; хийсэн бол урамшуулал болж тоологдоно.
import { dayKey, startOfDay } from './review.js';

const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;
// Долоо хоногийн түлхүүр: тухайн долоо хоногийн Даваа гараг
const weekKey = (d) => dayKey(addDays(d, -((d.getDay() + 6) % 7)));

export function activityStreak(rows, { weekendOff = true, now = new Date() } = {}) {
  const dates = rows.filter((r) => r.created_at && !r.preview).map((r) => new Date(r.created_at));
  const today = startOfDay(now);
  const empty = { count: 0, activeToday: false, shieldUsed: false, shieldDays: [] };
  if (!dates.length) return empty;

  const days = new Set(dates.map((d) => dayKey(d)));
  const first = startOfDay(new Date(Math.min(...dates)));
  const activeToday = days.has(dayKey(today));
  const used = new Set(); // хамгаалалт ашигласан долоо хоногууд
  const shieldDays = [];
  let pending = []; // хамгаалалт — цааш нь хичээллэсэн өдөр олдвол л "ашигласан" болно
  let count = 0;
  let d = activeToday ? today : addDays(today, -1);
  while (d >= first) {
    if (days.has(dayKey(d))) {
      count++;
      for (const p of pending) {
        used.add(weekKey(p));
        shieldDays.push(dayKey(p));
      }
      pending = [];
    } else if (weekendOff && isWeekend(d)) {
      /* амралтын өдөр — алгасна */
    } else if (!used.has(weekKey(d)) && !pending.some((p) => weekKey(p) === weekKey(d))) {
      pending.push(d);
    } else break;
    d = addDays(d, -1);
  }
  if (!count) return { ...empty, activeToday };
  return { count, activeToday, shieldUsed: used.has(weekKey(today)), shieldDays };
}
