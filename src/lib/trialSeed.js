// 🧪 Туршилтын горим (tuuh-6.vercel.app/demo): бэлэн бүртгэл ба жишээ сурагчдын өгөгдөл.
// Бүх сурагч, оноо ЗОХИОМОЛ, зөвхөн тухайн хөтөчид (localStorage) хадгалагдана, жинхэнэ сангаас тусдаа.
// Огноо нь өнөөдрөөс тоологдоно. Энэ файл зөвхөн туршилтын горимд ачаалагдана.
import { allTopics } from '../content/index.js';
import { gamePoints, PTS, streakInfo } from './score.js';
import { computeGoal, weekStart } from './goals.js';
import { REVIEW_COUNT, dayKey } from './review.js';
import { TRIAL_PASSWORD as DEMO_PASSWORD } from './api.js';

const DEMO_TEACHER = '99000000';

// Mulberry32: жижиг, тогтмол үртэй санамсаргүй тоо
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [овог, нэр, бүлэг, чадвар (0–1), хэдэн сэдэв үзсэн, идэвхтэй өдрүүд (өнөөдрөөс хойш -N), аватар]
const STUDENTS = [
  ['Туршилт', 'Сурагч', '1', 0.8, 2, [-3, -2, -1], null],
  ['Бат-Эрдэнэ', 'Номин', '1', 0.95, 9, [-12, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0], 'scribe'],
  ['Ганболд', 'Тэмүүлэн', '1', 0.72, 6, [-11, -9, -7, -6, -4, -2, -1], 'rider'],
  ['Энхтайван', 'Анужин', '1', 0.55, 2, [-12, -10, -7, -6], 'hunter'],
  ['Мөнхбат', 'Билгүүн', '2', 0.85, 5, [-9, -8, -6, -3, -1, 0], 'archaeologist'],
  ['Сүхбаатар', 'Марал', '2', 0.9, 8, [-13, -11, -10, -8, -7, -5, -4, -3, -2, -1], 'scientist'],
  ['Ганзориг', 'Хулан', '2', 0.62, 4, [-8, -5, -3, -2, 0], null],
  ['Батсүх', 'Тэлмүүн', '2', 0.45, 1, [-6], 'hunter'],
];

export function seedTrial(now = new Date()) {
  const r = rng(20261203);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const topics = allTopics(6);
  let n = 0;
  const id = (p) => `${p}-${++n}`;

  // off хоногийн өмнөх өдрийн 15–20 цаг; өнөөдөр бол 2 цагийн өмнө. slot бүр +10 минут (дараалал хадгалагдана).
  const dayBase = (off) => {
    const d = new Date(now);
    if (off === 0) {
      const midnight = new Date(now);
      midnight.setHours(0, 1, 0, 0);
      return new Date(Math.max(midnight.getTime(), now.getTime() - 2 * 3600000));
    }
    d.setDate(d.getDate() + off);
    d.setHours(15 + Math.floor(r() * 5), Math.floor(r() * 50), 0, 0);
    return d;
  };
  const at = (off, slot = 0, base = dayBase(off)) => new Date(Math.min(base.getTime() + slot * 600000, now.getTime() - 60000)).toISOString();
  const otherIdx = (len, right) => (right + 1 + Math.floor(r() * (len - 1))) % len;

  const teacherId = 'demo-teacher';
  const users = [{ id: teacherId, username: DEMO_TEACHER, password: DEMO_PASSWORD }];
  const profiles = [
    { id: teacherId, username: DEMO_TEACHER, role: 'teacher', last_name: 'Туршилт', first_name: 'Багш', grade: 6, section: null, theme: null, login_count: 1, last_seen: now.toISOString(), created_at: at(-14) },
  ];
  const attempts = [];

  // Багшийн даалгаврууд
  const asgCreated = (off) => {
    const d = new Date(now);
    d.setDate(d.getDate() + off);
    d.setHours(9, 0, 0, 0);
    return d.toISOString();
  };
  const due = (off) => {
    const d = new Date(now);
    d.setDate(d.getDate() + off);
    return dayKey(d);
  };
  const t2 = topics[1] || topics[0];
  const t3 = topics[3] || topics[0];
  const assignments = [
    { id: 'demo-asg-1', grade: 6, section: null, topic_id: t2.id, kind: 'mcq', title: `${t2.title} — сонгох тест`, due_date: due(3), created_by: teacherId, created_at: asgCreated(-3) },
    { id: 'demo-asg-2', grade: 6, section: '2', topic_id: t3.id, kind: 'lesson', title: `${t3.title} — хичээл унших`, due_date: due(1), created_by: teacherId, created_at: asgCreated(-2) },
  ];
  const asgFor = (topicId, kind, section, created) =>
    assignments.find((a) => a.topic_id === topicId && a.kind === kind && (!a.section || a.section === section) && created >= a.created_at);

  const mcq = (t, skill) =>
    t.questions.slice(0, 8).map((q, i) => {
      const ok = r() < skill;
      const qid = `${t.id}#${i}`;
      if (ok) return { qid, topicId: t.id, correct: true };
      return { qid, topicId: t.id, q: q.q, options: q.o, answer: q.a, chosen: otherIdx(q.o.length, q.a), correct: false, e: q.e || '' };
    });
  const match = (t, skill) =>
    t.match.pairs.slice(0, 6).map((p, i, all) => {
      const ok = r() < Math.min(1, skill + 0.1);
      const qid = `${t.id}#match${i}`;
      return ok ? { qid, topicId: t.id, correct: true } : { qid, topicId: t.id, correct: false, q: p.l, chosenText: all[otherIdx(all.length, i)].r, answerText: p.r };
    });
  const order = (t, skill) =>
    t.order.items.map((text, i, all) => {
      const ok = r() < Math.min(1, skill + 0.05);
      const qid = `${t.id}#order${i}`;
      return ok ? { qid, topicId: t.id, correct: true } : { qid, topicId: t.id, correct: false, q: `${i + 1}-р байр`, chosenText: all[otherIdx(all.length, i)], answerText: text };
    });
  const mcq1Wrong = (t, i) => {
    const q = t.questions[i];
    return { qid: `${t.id}#${i}`, topicId: t.id, q: q.q, options: q.o, answer: q.a, chosen: otherIdx(q.o.length, q.a), correct: false, e: q.e || '' };
  };
  const NAMES = { mcq: 'Сонгох тест', match: 'Холбох тоглоом', order: 'Он цагийн дараалал' };

  STUDENTS.forEach(([lastName, first, section, skill, count, days, avatar], k) => {
    const sid = k === 0 ? 'demo-student' : id('demo-s');
    const username = k === 0 ? '99000606' : String(99002000 + k);
    users.push({ id: sid, username, password: DEMO_PASSWORD });

    // Хийх үйлдлүүд: сэдэв бүрт хичээл → тест → (холбох) → (дараалал)
    const acts = [];
    topics.slice(0, count).forEach((t, i) => {
      acts.push({ kind: 'lesson', t });
      if (t.questions?.length && !(k === 0 && i === count - 1)) acts.push({ kind: 'mcq', t });
      if (t.match?.pairs?.length >= 2 && r() < 0.75 && !(k === 0 && i > 0)) acts.push({ kind: 'match', t });
      if (t.order?.items?.length >= 2 && r() < 0.6 && k !== 0) acts.push({ kind: 'order', t });
      if (r() < 0.35 && skill < 0.9 && k !== 0) acts.push({ kind: 'mcq', t, retry: true });
    });

    const mine = [];
    const studied = new Set();
    days.forEach((off, di) => {
      const from = Math.floor((di * acts.length) / days.length);
      const to = Math.floor(((di + 1) * acts.length) / days.length);
      let slot = 0;
      const base = dayBase(off);
      for (const a of acts.slice(from, to)) {
        const created = at(off, slot++, base);
        const { t, kind } = a;
        studied.add(t.id);
        if (kind === 'lesson') {
          const asg = asgFor(t.id, 'lesson', section, created);
          mine.push({ kind, grade: 6, topic_id: t.id, title: t.title, score: 0, total: 0, points: PTS.lesson + (asg ? PTS.assignment : 0), streak: 0, duration_sec: null, answers: [], assignment_id: asg?.id || null, created_at: created });
          continue;
        }
        const ans = kind === 'mcq' ? mcq(t, Math.min(0.98, skill + (a.retry ? 0.15 : 0))) : kind === 'match' ? match(t, skill) : order(t, skill);
        // Туршилтын сурагч эхний сэдвийн олдворыг (70%+) заавал нээсэн байна, гэхдээ 1 алдаа үлдээнэ
        if (k === 0 && kind === 'mcq') ans.forEach((d, i) => { ans[i] = i === 2 ? mcq1Wrong(t, i) : { qid: d.qid, topicId: t.id, correct: true }; });
        const res = ans.map((d) => d.correct);
        const score = res.filter(Boolean).length;
        const st = kind === 'mcq' ? streakInfo(res) : { bonus: 0, best: 0 };
        const asg = asgFor(t.id, kind, section, created);
        mine.push({
          kind, grade: 6, topic_id: t.id, title: `${t.title} — ${NAMES[kind]}`, score, total: res.length,
          points: gamePoints({ score, total: res.length, streakBonus: st.bonus, assignment: !!asg }),
          streak: st.best, duration_sec: 60 + Math.floor(r() * 240), answers: ans, assignment_id: asg?.id || null, created_at: created,
        });
      }
      // Өдрийн давтлага: 3 дахь идэвхтэй өдрөөс хойш хааяа (туршилтын сурагч өөрөө хийж үзнэ)
      if (k !== 0 && di >= 2 && studied.size && r() < 0.6) {
        const created = at(off, slot++, base);
        const qs = [...studied].flatMap((tid) => {
          const t = topics.find((x) => x.id === tid);
          return t.questions.map((q, i) => ({ q, i, t }));
        });
        const ans = Array.from({ length: Math.min(REVIEW_COUNT, qs.length) }, () => {
          const { q, i, t } = pick(qs);
          const qid = `${t.id}#${i}`;
          return r() < skill ? { qid, topicId: t.id, correct: true } : { qid, topicId: t.id, q: q.q, options: q.o, answer: q.a, chosen: otherIdx(q.o.length, q.a), correct: false, e: q.e || '' };
        });
        const score = ans.filter((d) => d.correct).length;
        mine.push({ kind: 'review', grade: 6, topic_id: `review:${dayKey(created)}`, title: 'Өдрийн давтлага', score, total: ans.length, points: score * PTS.correct + PTS.review, streak: streakInfo(ans.map((d) => d.correct)).best, duration_sec: 90 + Math.floor(r() * 120), answers: ans, assignment_id: null, created_at: created });
      }
    });

    for (const a of mine) attempts.push({ ...a, id: id('demo-a'), user_id: sid });
    const last = mine.reduce((m, a) => (a.created_at > m ? a.created_at : m), at(days[0]));
    profiles.push({
      id: sid, username, role: 'student', last_name: lastName, first_name: first, grade: 6, section,
      theme: avatar ? { avatar } : null, login_count: days.length + Math.floor(r() * 4), last_seen: last, created_at: at(days[0] - 1),
    });
  });

  // Багшийн нэмсэн асуулт (жишээ)
  const t1 = topics[0];
  const questions = [
    { id: 'demo-q-1', grade: 6, topic_id: t1.id, q: 'Өтцигийн цогцос олон мянган жил юуны дор хадгалагдсан бэ?', o: ['Цас, мөсөн дор', 'Элсэн дор', 'Усан дор', 'Модон авсанд'], a: 0, e: 'Альпийн нуруун дээр цас, мөсөн дор хадгалагдсан.', created_by: teacherId, created_at: at(-10) },
  ];

  // Энэ долоо хоногийн ангийн зорилго: нэг нь ~65%, нөгөө нь бараг биелсэн
  const week = weekStart(now);
  const goals = [];
  const ga = { id: 'demo-goal-1', grade: 6, section: null, metric: 'lesson', reward: 'Баасан гарагт түүхийн богино кино үзнэ', week_start: week, created_by: teacherId, created_at: asgCreated(-1) };
  ga.target = Math.max(5, Math.ceil(computeGoal({ ...ga, target: 1 }, attempts, profiles) / 0.65 / 5) * 5);
  goals.push(ga);
  const gb = { id: 'demo-goal-2', grade: 6, section: '1', metric: 'points', reward: 'Хичээлийн эхэнд 5 минут түүхийн таавар', week_start: week, created_by: teacherId, created_at: asgCreated(-1) };
  gb.target = Math.max(100, Math.ceil((computeGoal({ ...gb, target: 1 }, attempts, profiles) + 60) / 50) * 50);
  goals.push(gb);

  return { users, profiles, attempts, questions, assignments, goals, session: null, trialSeeded: now.toISOString() };
}
