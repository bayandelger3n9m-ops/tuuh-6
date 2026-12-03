// 🤝 Ангийн хамтын зорилго. Багш долоо хоногийн зорилго тавина; сурагч зөвхөн ангийн НИЙТ дүнг харна.
import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { METRICS, goalFor, goalTitle, weekStart } from '../lib/goals.js';
import { classLabel } from '../lib/sections.js';
import { Empty } from './ui.jsx';

// Зорилгуудыг ахицын хамт ачаална. err === 'setup' бол Supabase дээр SQL ажиллуулаагүй.
function useGoals(grade, filter = () => true) {
  const [goals, setGoals] = useState(null);
  const [err, setErr] = useState('');
  const load = async () => {
    try {
      const list = (await api.listGoals({ grade, week: weekStart() })).filter(filter);
      const done = await Promise.all(list.map((g) => api.goalProgress(g).catch(() => null)));
      setGoals(list.map((g, i) => ({ ...g, progress: done[i] })));
      setErr('');
    } catch (e) {
      setGoals([]);
      setErr(e.message);
    }
  };
  useEffect(() => {
    load();
  }, [grade]); // eslint-disable-line react-hooks/exhaustive-deps
  return { goals, err, reload: load };
}

function GoalBar({ g }) {
  const m = METRICS[g.metric] || {};
  const n = g.progress ?? 0;
  const pctDone = Math.min(100, Math.round((n * 100) / g.target));
  const reached = n >= g.target;
  return (
    <div className={`goal ${reached ? 'reached' : ''}`}>
      <div className="goal-head">
        <span><span aria-hidden="true">{m.icon}</span> {m.name}: <b>{goalTitle(g)}</b></span>
        <b className="goal-num">{g.progress == null ? '—' : `${n}/${g.target}`} 🎯</b>
      </div>
      <div className="goal-bar" role="progressbar" aria-valuenow={pctDone} aria-valuemin={0} aria-valuemax={100} aria-label={`${m.name}: ${n}/${g.target}`}>
        <div style={{ width: `${pctDone}%` }} />
      </div>
      {reached ? (
        <p className="goal-reward m0">🎉 Зорилго биелсэн!{g.reward && <> Шагнал: <b>{g.reward}</b></>}</p>
      ) : (
        g.reward && <p className="muted small m0">🎁 Шагнал: {g.reward}</p>
      )}
    </div>
  );
}

// Сурагчийн нүүр хуудас: "🤝 Манай анги: 18/30 🎯". SQL ажиллуулаагүй эсвэл зорилго байхгүй бол юу ч харуулахгүй.
export function StudentGoals({ user }) {
  const { goals } = useGoals(user.grade, (g) => goalFor(g, user));
  if (!goals?.length) return null;
  return (
    <section className="card class-goals">
      <h2 className="m0">🤝 Манай анги: энэ долоо хоногийн зорилго</h2>
      {goals.map((g) => <GoalBar key={g.id} g={g} />)}
      <p className="muted small m0">Бүгдээрээ хамтдаа хийнэ. Таны хийсэн хичээл, тест бүр ангийн дүнд нэмэгдэнэ!</p>
    </section>
  );
}

// Багшийн самбар: "🎯 Ангийн зорилго"
export function TeacherGoals({ grade, sections }) {
  const { goals, err, reload } = useGoals(grade);
  const [f, setF] = useState({ section: '', metric: 'lesson', target: 30, reward: '' });
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState('');

  async function add(e) {
    e.preventDefault();
    const target = Number(f.target);
    if (!Number.isInteger(target) || target < 1) return setFormErr('Зорилгын тоог 1-ээс их бүхэл тоогоор оруулна уу.');
    setBusy(true);
    setFormErr('');
    try {
      await api.addGoal({ grade, section: f.section || null, metric: f.metric, target, reward: f.reward.trim() || null, week_start: weekStart() });
      setF({ ...f, reward: '' });
      await reload();
    } catch (e2) {
      setFormErr(e2.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(g) {
    if (!confirm(`"${METRICS[g.metric]?.name}: ${goalTitle(g)}" зорилгыг устгах уу?`)) return;
    await api.deleteGoal(g.id);
    reload();
  }

  return (
    <div className="grid2">
      <section className="card">
        <h2>🎯 Шинэ зорилго (энэ долоо хоног)</h2>
        <p className="muted small">Сурагчид зөвхөн ангийн нийт дүнг харна. Хэн хэдийг хийсэн нь харагдахгүй.</p>
        <form className="form" onSubmit={add}>
          <div className="row2">
            <label>Юу хийх вэ?
              <select value={f.metric} onChange={(e) => setF({ ...f, metric: e.target.value })}>
                {Object.entries(METRICS).map(([k, m]) => <option key={k} value={k}>{m.icon} {m.name}</option>)}
              </select>
            </label>
            <label>Хэдийг?
              <input type="number" min="1" max="100000" inputMode="numeric" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} />
            </label>
          </div>
          <label>Бүлэг
            <select value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })}>
              <option value="">Бүх бүлэг</option>
              {sections.map((s) => <option key={s} value={s}>{classLabel(grade, s)}</option>)}
            </select>
          </label>
          <label>Шагнал (заавал биш)
            <input value={f.reward} onChange={(e) => setF({ ...f, reward: e.target.value })} maxLength={120} placeholder="Жишээ: Баасан гарагт түүхийн кино үзнэ" />
          </label>
          <button className="primary" disabled={busy}>{busy ? 'Хадгалж байна…' : 'Зорилго тавих'}</button>
          {formErr && <p className="error">{formErr}</p>}
        </form>
      </section>
      <section className="card">
        <h2>Энэ долоо хоногийн зорилгууд</h2>
        {err && <p className="error">{err}</p>}
        {goals == null ? <p className="muted">Ачаалж байна…</p> : goals.length === 0 ? (
          !err && <Empty>Энэ долоо хоногт зорилго тавиагүй байна.</Empty>
        ) : (
          <div className="stack">
            {goals.map((g) => (
              <div key={g.id} className="goal-admin">
                <div className="muted small">{g.section ? classLabel(grade, g.section) : 'Бүх бүлэг'}</div>
                <GoalBar g={g} />
                <button className="ghost small" onClick={() => remove(g)}>Устгах</button>
              </div>
            ))}
          </div>
        )}
        <p className="muted small">Долоо хоног Даваа гарагаас эхэлнэ. Дараагийн долоо хоногт шинэ зорилго тавина.</p>
      </section>
    </div>
  );
}
