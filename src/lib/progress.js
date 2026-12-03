// Сурагчийн сэдэл: "Одоо юу хийх вэ?", хичээлийн картын явц, од, нэг удаа харуулах баяр.
// Картын явц болон харуулсан баярыг тухайн хөтөч дээр (localStorage) хадгална. Supabase өөрчлөх шаардлагагүй.
import { allTopics, topicGames } from '../content/index.js';
import { PTS, bestByTopic } from './score.js';
import { dailySet, reviewDoneToday } from './review.js';

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || null;
  } catch {
    return null;
  }
};
const write = (key, v) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* хувийн горим гэх мэт — хадгалахгүй ч асуудалгүй */
  }
};

// ---------- Хичээлийн картын явц: { topicId: { at: одоогийн карт, seen: үзсэн картын тоо, t: цаг } } ----------
const cardsKey = (uid) => `tuuh6-cards:${uid}`;
export const cardProgress = (uid) => read(cardsKey(uid)) || {};
export function saveCardPos(uid, topicId, at) {
  const all = cardProgress(uid);
  const prev = all[topicId];
  all[topicId] = { at, seen: Math.max(prev?.seen || 0, at + 1), t: Date.now() };
  write(cardsKey(uid), all);
}
export function clearCardPos(uid, topicId) {
  const all = cardProgress(uid);
  if (!(topicId in all)) return;
  delete all[topicId];
  write(cardsKey(uid), all);
}

// ---------- Од: 100% → 3, 70%+ → 2, тоглосон → 1, тоглоогүй → 0 ----------
export function starsOf(pct) {
  if (pct == null) return 0;
  if (pct >= 100) return 3;
  if (pct >= 70) return 2;
  return 1;
}
// Хичээлийг уншиж, бүх тоглоомыг тоглосон уу
export const topicDone = (b = {}, games = []) => !!b.lesson && games.every((k) => b[k] != null);

// ---------- "Одоо юу хийх вэ?" ----------
// Буцаах: { kind, icon, title, sub, to }
export function nextStep({ rows, grade, custom = [], uid, active = true }) {
  const topics = allTopics(6);
  if (!topics.length) return null;
  const best = bestByTopic(rows);
  const cards = cardProgress(uid);

  // а) Өнөөдрийн давтлага
  if (active && !reviewDoneToday(rows)) {
    const n = dailySet(rows, grade, custom).length;
    if (n > 0) return { kind: 'review', icon: '🔁', title: `Өнөөдрийн давтлага (${n} асуулт)`, sub: 'Өдөр бүр давтвал мартахгүй!', to: '/review' };
  }

  // б) Эхлүүлсэн боловч дуусаагүй хичээл (хамгийн сүүлд үзсэн нь)
  const started = topics
    .filter((t) => cards[t.id] && !best[t.id]?.lesson)
    .sort((a, b) => cards[b.id].t - cards[a.id].t)[0];
  if (started) {
    const n = started.cards.length;
    const seen = Math.min(cards[started.id].seen, n);
    return { kind: 'continue', icon: '▶', title: `Үргэлжлүүлэх: ${started.title}`, sub: `${seen}/${n} карт уншсан`, to: `/topic/${started.id}` };
  }

  // Шинэ сурагч: юу ч хийгээгүй
  const first = topics[0];
  if (!rows.some((r) => topics.some((t) => t.id === r.topic_id))) {
    return { kind: 'welcome', icon: '👋', title: 'Эхний хичээлээсээ эхэлцгээе!', sub: `${first.emoji} ${first.title}`, to: `/topic/${first.id}` };
  }

  // в) Дараагийн уншаагүй хичээл
  const unread = topics.find((t) => !best[t.id]?.lesson);
  if (unread) {
    return { kind: 'start', icon: '▶', title: `Эхлэх: ${unread.title}`, sub: `${unread.emoji} ${unread.cards.length} карт · +${PTS.lesson} оноо`, to: `/topic/${unread.id}` };
  }

  // Бүгдийг уншсан: хамгийн цөөн одтой хичээлээ сайжруулна
  let pick = null;
  let min = Infinity;
  for (const t of topics) {
    const games = topicGames(t, custom);
    if (!games.length) continue;
    const s = games.reduce((sum, k) => sum + starsOf(best[t.id]?.[k]), 0);
    const max = games.length * 3;
    if (s < max && s / max < min) {
      min = s / max;
      pick = t;
    }
  }
  if (pick) return { kind: 'stars', icon: '⭐', title: `Од цуглуулъя: ${pick.title}`, sub: 'Тоглоомуудаа ⭐⭐⭐ болгоорой', to: `/topic/${pick.id}` };
  return { kind: 'done', icon: '🏆', title: 'Бүх хичээлээ төгс дуусгалаа!', sub: 'Давтлагаа өдөр бүр хийгээрэй', to: '/me' };
}

// ---------- Нэг удаа харуулах баяр: { level: индекс, badges: [id] } ----------
const celebKey = (uid) => `tuuh6-celebrated:${uid}`;
export const celebrated = (uid) => read(celebKey(uid));
export const saveCelebrated = (uid, v) => write(celebKey(uid), v);

// ---------- 🏺 Миний музей: картуудыг уншиж, сонгох тестэд 70%+ авбал олдвор нээгдэнэ ----------
export const ARTIFACT_PCT = 70;
export function artifactUnlocked(b = {}, games = []) {
  if (!b.lesson) return false;
  return games.includes('mcq') ? (b.mcq ?? -1) >= ARTIFACT_PCT : true;
}
// [{ topic, artifact, unlocked }] — хичээлийн дарааллаар
export function museum(rows, custom = []) {
  const best = bestByTopic(rows);
  return allTopics(6)
    .filter((t) => t.artifact)
    .map((t) => ({ topic: t, artifact: t.artifact, unlocked: artifactUnlocked(best[t.id], topicGames(t, custom)) }));
}
