// Өдрийн давтлага (spaced repetition) ба алдааны дэвтэр.
// Тусдаа хүснэгт хэрэггүй: асуулт бүрийн хариулт attempts.answers-д (qid, correct) хадгалагддаг тул
// хуваарь, алдааг бүх оролдлогын түүхээс тооцно. Энгийн тестэд хариулсан нь ч мөн тоологдоно.
import { allTopics } from '../content/index.js';
import { buildSet, gradePool, shuffle } from './quiz.js';
import { openMistakes } from './stats.js';

export const REVIEW_COUNT = 5; // өдөрт хэдэн асуулт
export const FIX_COUNT = 10; // алдааны дэвтрээс нэг удаад хэдийг засах
// Алхам бүрийн завсар (хоног): буруу → 1; зөв → 3 → 7 → 14 (цаашид 14 хоног тутам)
export const INTERVALS = [1, 3, 7, 14];

export const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
// Хөтчийн цагийн бүсээр (Монгол) ОООО-СС-ӨӨ
export const dayKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const reviewTopicId = (d = new Date()) => `review:${dayKey(d)}`;

const byTime = (rows) => [...rows].sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));

// Асуулт бүрийн хуваарь: qid → { qid, topicId, step, due, wrong }
// - Анх эсвэл буруугийн дараа зөв: 3 хоног. Дараа нь 7, 14.
// - Буруу хариулбал хэзээ ч 1 хоног руу буцна.
// - Хугацаа нь болоогүй үед зөв хариулбал хуваарь өөрчлөгдөхгүй (нэг өдөр олон тоглоод "үсрэхгүй").
export function schedule(rows) {
  const m = new Map();
  for (const a of byTime(rows)) {
    const day = startOfDay(a.created_at || Date.now());
    for (const d of a.answers || []) {
      if (!d.qid) continue;
      const s = m.get(d.qid);
      let step;
      if (!d.correct) step = 0;
      else if (!s) step = 1;
      else if (day >= s.due) step = s.step === 0 ? 1 : Math.min(s.step + 1, INTERVALS.length - 1);
      else continue; // эрт зөв хариулсан — хуваарь хэвээр
      m.set(d.qid, { qid: d.qid, topicId: d.topicId, step, due: addDays(day, INTERVALS[step]), wrong: !d.correct });
    }
  }
  return m;
}

// Сурагчийн үзсэн сэдвүүд: хичээл уншсан эсвэл тоглоом тоглосон
export function studiedTopics(rows, grade = 6) {
  const ids = new Set(allTopics(grade).map((t) => t.id));
  const out = new Set();
  for (const r of rows) {
    if (ids.has(r.topic_id)) out.add(r.topic_id);
    for (const d of r.answers || []) if (ids.has(d.topicId)) out.add(d.topicId);
  }
  return out;
}

// Өнөөдрийн давтлагын асуултууд (бэлтгэсэн, хувилбар нь холилдсон).
// 1) Хугацаа нь болсон асуулт (хамгийн их хоцорсон, буруу нь эхэндээ)
// 2) Дутвал үзсэн сэдвүүдийн хараахан хариулаагүй асуулт (сэдвүүдээс ээлжлэн)
export function dailySet(rows, grade, custom = [], now = new Date()) {
  const pool = new Map(gradePool(grade, custom).map((q) => [q.id, q]));
  const today = startOfDay(now);
  const sch = schedule(rows);
  const due = [...sch.values()]
    .filter((s) => pool.has(s.qid) && s.due <= today)
    .sort((a, b) => a.due - b.due || Number(b.wrong) - Number(a.wrong));
  const picked = due.slice(0, REVIEW_COUNT).map((s) => pool.get(s.qid));

  if (picked.length < REVIEW_COUNT) {
    const topics = studiedTopics(rows, grade);
    const byTopic = {};
    for (const q of shuffle([...pool.values()])) if (topics.has(q.topicId) && !sch.has(q.id)) (byTopic[q.topicId] ||= []).push(q);
    const lists = shuffle(Object.values(byTopic));
    while (picked.length < REVIEW_COUNT && lists.some((l) => l.length)) {
      for (const l of lists) if (l.length && picked.length < REVIEW_COUNT) picked.push(l.shift());
    }
  }
  return buildSet(picked, picked.length);
}

// Маргааш хэдэн асуулт давтах хугацаа нь болох вэ
export function dueCount(rows, grade, custom = [], when = addDays(new Date(), 1)) {
  const pool = new Set(gradePool(grade, custom).map((q) => q.id));
  const day = startOfDay(when);
  let n = 0;
  for (const s of schedule(rows).values()) if (pool.has(s.qid) && s.due <= day) n++;
  return n;
}

export const reviewDoneToday = (rows, now = new Date()) => rows.some((r) => r.kind === 'review' && r.topic_id === reviewTopicId(now));

// Дараалан давтлага хийсэн өдрийн тоо (өнөөдөр хийгээгүй бол өчигдрөөс тоолно)
export function reviewStreak(rows, now = new Date()) {
  const days = new Set(rows.filter((r) => r.kind === 'review').map((r) => r.topic_id));
  let d = startOfDay(now);
  if (!days.has(reviewTopicId(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(reviewTopicId(d))) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

// Алдааны дэвтэр: сүүлийн хариулт нь буруу, одоо ч асуултын санд байгаа сонгох тестийн асуултууд.
// (Холбох, дарааллын тоглоомын алдаа нь тусдаа асуулт биш тул энд орохгүй.)
export function notebook(rows, grade, custom = []) {
  const pool = new Map(gradePool(grade, custom).map((q) => [q.id, q]));
  return openMistakes(rows)
    .filter((d) => pool.has(d.qid))
    .map((d) => ({ ...pool.get(d.qid), at: d.at }));
}

// Дэвтрээс засах асуултууд: хамгийн эртний алдаа эхэндээ
export function fixSet(items) {
  const oldest = [...items].sort((a, b) => (a.at || '').localeCompare(b.at || '')).slice(0, FIX_COUNT);
  return buildSet(oldest, oldest.length);
}
