// 🤝 Ангийн хамтын зорилго: төрөл, долоо хоног, демо горимын тооцоо (Supabase дээр class_goal_progress функц).
import { dayKey } from './review.js';

export const METRICS = {
  lesson: { icon: '📖', name: 'Хичээл дуусгах', unit: 'хичээл' },
  game: { icon: '🎯', name: 'Тест, тоглоом тоглох', unit: 'тоглоом' },
  review: { icon: '🔁', name: 'Өдрийн давтлага хийх', unit: 'давтлага' },
  points: { icon: '⭐', name: 'Оноо цуглуулах', unit: 'оноо' },
};

// Энэ долоо хоногийн Даваа гараг (ОООО-СС-ӨӨ, хөтчийн цагаар)
export function weekStart(now = new Date()) {
  const d = new Date(now);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(d);
}
export const goalTitle = (g) => `${g.target} ${METRICS[g.metric]?.unit || ''}`.trim();
export const goalFor = (g, user) => g.grade === user.grade && (!g.section || g.section === user.section);

// Демо: Supabase-ийн class_goal_progress-тэй ижил дүрмээр тооцно
export function computeGoal(g, attempts, profiles) {
  const ids = new Set(profiles.filter((p) => p.role === 'student' && p.grade === g.grade && (!g.section || p.section === g.section)).map((p) => p.id));
  const start = new Date(`${g.week_start}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const a = attempts.filter((r) => ids.has(r.user_id) && new Date(r.created_at) >= start && new Date(r.created_at) < end);
  if (g.metric === 'lesson') return new Set(a.filter((r) => r.kind === 'lesson').map((r) => `${r.user_id}|${r.topic_id}`)).size;
  if (g.metric === 'game') return a.filter((r) => ['mcq', 'match', 'order'].includes(r.kind)).length;
  if (g.metric === 'review') return new Set(a.filter((r) => r.kind === 'review').map((r) => `${r.user_id}|${dayKey(r.created_at)}`)).size;
  if (g.metric === 'points') return a.reduce((s, r) => s + (r.points || 0), 0);
  return 0;
}
