// 🔁 Давтлага: өдрийн давтлага (5 асуулт, spaced repetition) ба алдааны дэвтэр.
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { findTopic } from '../content/index.js';
import { compactDetails, grade as gradeAnswers } from '../lib/quiz.js';
import { PTS, newBadges, streakInfo, totalPoints } from '../lib/score.js';
import { REVIEW_COUNT, dailySet, dueCount, fixSet, notebook, reviewDoneToday, reviewStreak, reviewTopicId } from '../lib/review.js';
import { saveAttempt, useMyAttempts } from '../lib/useAttempts.js';
import McqGame from '../components/games/McqGame.jsx';

const withTopic = (qs) => qs.map((q) => ({ ...q, topicTitle: findTopic(q.topicId)?.title }));

export default function ReviewPage() {
  const { user, questions: custom } = useAuth();
  const { rows, setRows } = useMyAttempts();
  const [mode, setMode] = useState(null); // null | 'review' | 'fix'
  const [set, setSet] = useState([]);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const started = useRef(Date.now());

  const grade = user.grade;
  const book = useMemo(() => (rows ? notebook(rows, grade, custom) : []), [rows, grade, custom]);
  if (rows == null) return <div className="center muted">Ачаалж байна…</div>;

  const doneToday = reviewDoneToday(rows);
  const streak = reviewStreak(rows);
  const todays = rows.find((r) => r.kind === 'review' && r.topic_id === reviewTopicId());

  function start(m) {
    const qs = m === 'review' ? dailySet(rows, grade, custom) : fixSet(book);
    setSet(withTopic(qs));
    setMode(m);
    setResult(null);
    setErr('');
    started.current = Date.now();
    window.scrollTo(0, 0);
  }

  async function finish(answers) {
    const { score, total, details } = gradeAnswers(set, answers);
    const st = streakInfo(details.map((d) => d.correct));
    const review = mode === 'review';
    const points = review ? score * PTS.correct + PTS.review : 0;
    const row = {
      kind: mode,
      grade,
      topic_id: review ? reviewTopicId() : 'fix',
      title: review ? 'Өдрийн давтлага' : 'Алдааны дэвтэр',
      score,
      total,
      points,
      streak: st.best,
      duration_sec: Math.round((Date.now() - started.current) / 1000),
      answers: compactDetails(details),
      assignment_id: null,
    };
    setSaving(true);
    setErr('');
    try {
      const saved = await saveAttempt(user, row);
      const after = saved.preview ? rows : [...rows, saved];
      setRows(after);
      setResult({
        ...row,
        details,
        left: notebook(after, grade, custom).length,
        tomorrow: dueCount(after, grade, custom),
        total_points: totalPoints(after),
        badges: saved.preview ? [] : newBadges(rows, after),
        pending: saved.pending,
      });
    } catch (e) {
      setErr('Хадгалж чадсангүй: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  function back() {
    setMode(null);
    setResult(null);
    window.scrollTo(0, 0);
  }

  // ---- Тоглож байх үед ----
  if (mode && !result) {
    return (
      <div className="stack narrow">
        <button className="back linkish" onClick={back}>← Давтлага</button>
        <h1>{mode === 'review' ? '🔁 Өдрийн давтлага' : '📕 Алдаагаа засъя'}</h1>
        <section className="card">
          <McqGame questions={set} onFinish={finish} gentle />
          {saving && <p className="muted">Хадгалж байна…</p>}
          {err && <p className="error">{err}</p>}
        </section>
      </div>
    );
  }

  // ---- Дууссаны дараа ----
  if (result) return <Done r={result} onBack={back} onFix={() => start('fix')} />;

  // ---- Нүүр ----
  const byTopic = {};
  for (const q of book) byTopic[q.topicId] = (byTopic[q.topicId] || 0) + 1;

  return (
    <div className="stack narrow kid-page">
      <h1>🔁 Давтлага</h1>
      <p className="muted m0">Өдөр бүр бага багаар давтвал мэдлэг мартагдахгүй, бат бөх болно.</p>

      <section className="card review-box">
        <div className="review-head">
          <span className="review-icon" aria-hidden="true">📅</span>
          <div>
            <h2 className="m0">Өдрийн давтлага</h2>
            <p className="muted m0">Өдөр бүр {REVIEW_COUNT} асуулт · өмнө үзсэн хичээлүүдээс</p>
          </div>
        </div>
        {streak > 0 && <p className="m0 streak-days">🔥 {streak} өдөр дараалан давтлаа!</p>}
        {doneToday ? (
          <div className="review-done">
            <div className="result-mood">Өнөөдрийн давтлага дууслаа! 🎉</div>
            {todays && <p className="m0">{todays.total} асуултаас <b>{todays.score}</b> нь зөв · <span className="points-chip">+{todays.points} оноо</span></p>}
            <p className="muted m0">Маргааш дахин уулзъя! {dueCount(rows, grade, custom) > 0 && `Маргааш ${Math.min(dueCount(rows, grade, custom), REVIEW_COUNT)} асуулт хүлээж байна.`}</p>
          </div>
        ) : (
          <DailyStart rows={rows} grade={grade} custom={custom} onStart={() => start('review')} />
        )}
      </section>

      <section className="card review-box">
        <div className="review-head">
          <span className="review-icon" aria-hidden="true">📕</span>
          <div>
            <h2 className="m0">Алдааны дэвтэр</h2>
            <p className="muted m0">Буруу хариулсан асуултууд энд цугларна. Зөв хариулбал дэвтрээс арилна.</p>
          </div>
        </div>
        {book.length === 0 ? (
          <div className="review-done">
            <div className="result-mood">Алдаа алга! 🌟</div>
            <p className="muted m0">Тест өгөхөд буруу хариулсан асуулт энд автоматаар орно.</p>
          </div>
        ) : (
          <>
            <div className="mistake-count">
              <b>{book.length}</b>
              <span>алдаа үлдлээ</span>
            </div>
            <ul className="mistake-topics">
              {Object.entries(byTopic).map(([id, n]) => (
                <li key={id}>
                  <span>{findTopic(id)?.emoji} {findTopic(id)?.title || 'Багшийн асуулт'}</span>
                  <b>{n}</b>
                </li>
              ))}
            </ul>
            <button className="primary huge" onClick={() => start('fix')}>
              ✏️ Алдаагаа засах{book.length > 10 ? ' (10 асуулт)' : ''}
            </button>
          </>
        )}
      </section>
    </div>
  );
}

function DailyStart({ rows, grade, custom, onStart }) {
  // Асуулт байгаа эсэхийг шалгахад л ашиглана (эхлэх үед дахин сонгоно)
  const n = useMemo(() => dailySet(rows, grade, custom).length, [rows, grade, custom]);
  if (n === 0) {
    return (
      <div className="review-done">
        <p className="m0">Давтах асуулт хараахан алга. Эхлээд хичээл уншиж, тест өгөөрэй! 📖</p>
        <Link className="btn primary huge" to="/">Хичээл рүү очих →</Link>
      </div>
    );
  }
  return (
    <>
      <p className="m0">Өнөөдөр <b>{n} асуулт</b> таныг хүлээж байна. Дуусгавал <b>+{PTS.review}</b> урамшууллын оноо!</p>
      <button className="primary huge" onClick={onStart}>▶ Давтлага эхлэх</button>
    </>
  );
}

function Done({ r, onBack, onFix }) {
  const review = r.kind === 'review';
  const wrong = r.details.filter((d) => !d.correct);
  const fixed = r.score;
  return (
    <div className="stack narrow kid-page">
      <section className="card result">
        <div className="result-mood">
          {review ? 'Өнөөдрийн давтлага дууслаа! 🎉' : fixed > 0 ? `${fixed} алдаа заслаа! 💪` : 'Дахиад оролдоод үзье! 💪'}
        </div>
        <div className="score-big">{r.score}<small>/{r.total}</small></div>
        <p className="m0">{r.total} асуултаас {r.score} нь зөв</p>
        {review && (
          <div className="points-earned">
            <span className="points-chip">+{r.points} оноо</span>
            <span className="muted small">Нийт: {r.total_points} оноо</span>
          </div>
        )}
        <p className="m0">
          {r.left === 0 ? 'Алдааны дэвтэр хоосон боллоо! 🌟' : <>Алдааны дэвтэрт <b>{r.left}</b> алдаа үлдлээ.</>}
        </p>
        {review && <p className="muted small m0">Маргааш дахин уулзъя! 👋</p>}
        {r.pending && <p className="muted small">Сүлжээ тасарсан тул түр хадгаллаа. Холболт сэргэхэд автоматаар илгээнэ.</p>}
        <div className="row-btns">
          <button className="primary big" onClick={onBack}>← Давтлага руу буцах</button>
          {r.left > 0 && <button className="big" onClick={onFix}>✏️ Алдаагаа засах</button>}
        </div>
      </section>

      {r.badges.length > 0 && (
        <section className="card celebrate">
          <h2>🎉 Шинэ тэмдэг авлаа!</h2>
          <div className="badges">
            {r.badges.map((b) => (
              <div key={b.id} className="badge got pop">
                <span className="badge-icon">{b.icon}</span>
                <span className="badge-name">{b.name}</span>
                <span className="muted small">{b.rule}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {wrong.length > 0 && (
        <section className="card">
          <h2>Эдгээрийг санаарай 💡</h2>
          <p className="muted small m0">
            {review ? 'Эдгээр асуулт алдааны дэвтэрт орлоо.' : 'Эдгээр асуулт алдааны дэвтэрт хэвээр үлдлээ.'} Дараа дахин асуухад заавал санаарай!
          </p>
          {wrong.map((d, i) => (
            <div key={i} className="review hint">
              <p className="m0"><b>{d.q}</b></p>
              <p className="m0">Зөв хариулт: <span className="right-t">{d.options[d.answer]}</span></p>
              {d.e && <p className="explain">{d.e}</p>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
