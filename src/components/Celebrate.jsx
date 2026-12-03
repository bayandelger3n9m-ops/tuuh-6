// Баярын мөч: зэрэг ахих, олдвор олоход дэлгэц дүүрэн цонх; тэмдэг нээгдэхэд жижиг мэдэгдэл (toast).
// Сурагчийн бүх хуудсанд ажиллана: оролдлого хадгалагдах бүрт шалгаж,
// өмнө харуулаагүй бол нэг л удаа харуулна (localStorage-д тэмдэглэнэ).
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { ATTEMPTS_EVENT, useMyAttempts } from '../lib/useAttempts.js';
import { LEVELS, earnedBadges, levelOf, totalPoints } from '../lib/score.js';
import { celebrated, museum, saveCelebrated } from '../lib/progress.js';
import { newAvatars } from '../lib/avatars.js';
import { confetti } from '../lib/confetti.js';

const TOAST_MS = 4500;

export default function Celebrate() {
  const { user, questions: custom } = useAuth();
  const { rows, reload } = useMyAttempts();
  const [queue, setQueue] = useState([]); // дэлгэц дүүрэн цонхнууд: { type: 'level', level } | { type: 'artifact', topic, artifact }
  const [toasts, setToasts] = useState([]);
  const btn = useRef(null);
  const overlay = useRef(null);
  const navigate = useNavigate();
  const cur = queue[0];
  const close = () => setQueue((q) => q.slice(1));

  useEffect(() => {
    window.addEventListener(ATTEMPTS_EVENT, reload);
    return () => window.removeEventListener(ATTEMPTS_EVENT, reload);
  }, [reload]);

  useEffect(() => {
    if (!rows) return;
    const lv = levelOf(totalPoints(rows)).index;
    const ids = earnedBadges(rows).map((b) => b.id);
    const found = museum(rows, custom).filter((m) => m.unlocked);
    const arts = found.map((m) => m.topic.id);
    const st = celebrated(user.id);
    // Анх удаа (эсвэл шинэ төхөөрөмж): одоогийн төлөвийг эхлэл болгоно — өмнөх амжилтын баярыг бөөнөөр нь гаргахгүй.
    if (!st) return saveCelebrated(user.id, { level: lv, badges: ids, artifacts: arts });
    // Музей нэмэгдэхээс өмнө эхлэл тавигдсан бол олдворын эхлэлийг одоо тавина.
    const seenArts = st.artifacts || arts;
    const fresh = ids.filter((id) => !st.badges.includes(id));
    const freshArts = found.filter((m) => !seenArts.includes(m.topic.id));
    if (lv <= st.level && !fresh.length && !freshArts.length && st.artifacts) return;
    saveCelebrated(user.id, {
      level: Math.max(lv, st.level),
      badges: [...new Set([...st.badges, ...ids])],
      artifacts: [...new Set([...seenArts, ...arts])],
    });
    const modals = [
      ...(lv > st.level ? [{ type: 'level', key: `level-${lv}`, level: LEVELS[lv], avatars: newAvatars(st.level, lv) }] : []),
      ...freshArts.map((m) => ({ type: 'artifact', key: `art-${m.topic.id}`, topic: m.topic, artifact: m.artifact })),
    ];
    if (modals.length) setQueue((q) => [...q, ...modals]);
    if (fresh.length) {
      const items = earnedBadges(rows).filter((b) => fresh.includes(b.id)).map((b) => ({ ...b, key: `${b.id}-${Date.now()}` }));
      setToasts((t) => [...t, ...items]);
    }
  }, [rows, custom, user.id]);

  // Мэдэгдэл (toast) нь дэлгэц дүүрэн цонх хаагдсаны дараа гарч, TOAST_MS-ийн дараа арилна.
  useEffect(() => {
    if (cur || !toasts.length) return;
    const now = Date.now();
    if (toasts.some((t) => !t.until)) {
      setToasts((ts) => ts.map((t) => (t.until ? t : { ...t, until: now + TOAST_MS })));
      return;
    }
    const next = Math.min(...toasts.map((t) => t.until));
    const id = setTimeout(() => setToasts((ts) => ts.filter((t) => t.until > Date.now())), Math.max(0, next - now) + 20);
    return () => clearTimeout(id);
  }, [cur, toasts]);

  useEffect(() => {
    if (!cur) return;
    btn.current?.focus();
    confetti(140, overlay.current); // цонхны ард бууна — бичгийг халхлахгүй
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cur?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {cur && (
        <div ref={overlay} key={cur.key} className="levelup" role="dialog" aria-modal="true" aria-labelledby="levelup-title" onClick={(e) => e.target === e.currentTarget && close()}>
          {cur.type === 'level' ? (
            <div className="levelup-box">
              <p className="levelup-kicker">Шинэ зэрэг!</p>
              <div className="levelup-icon" aria-hidden="true">{cur.level.icon}</div>
              <h2 id="levelup-title">{cur.level.icon} Та {cur.level.name} боллоо!</h2>
              <p className="muted m0">Ингээд л үргэлжлүүлээрэй, түүхийн нууц улам олон хүлээж байна.</p>
              {cur.avatars?.length > 0 && (
                <p className="new-avatar m0">
                  Шинэ аватар нээгдлээ: <span className="new-avatar-emoji">{cur.avatars.map((a) => a.emoji).join(' ')}</span>
                  <br /><span className="small">({cur.avatars.map((a) => a.name).join(', ')} — "Миний амжилт" хуудаснаас сонгоорой)</span>
                </p>
              )}
              <button ref={btn} className="primary big-btn" onClick={close}>Үргэлжлүүлэх</button>
            </div>
          ) : (
            <div className="levelup-box artifact-box">
              <p className="levelup-kicker">🏺 Та шинэ олдвор оллоо!</p>
              <div className="artifact-glow" aria-hidden="true"><span>{cur.artifact.emoji}</span></div>
              <h2 id="levelup-title">{cur.artifact.name}</h2>
              <p className="m0">{cur.artifact.text}</p>
              <p className="muted small m0">{cur.topic.emoji} {cur.topic.title}</p>
              <div className="row-btns center-btns">
                <button ref={btn} className="primary big-btn" onClick={() => { close(); navigate('/me#museum'); }}>🏺 Музейдээ харах</button>
                <button className="big-btn" onClick={close}>Үргэлжлүүлэх</button>
              </div>
            </div>
          )}
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {!cur && toasts.map((t) => (
          <div key={t.key} className="toast" role="status">
            <span className="toast-icon" aria-hidden="true">{t.icon}</span>
            <span><b>🏅 Шинэ тэмдэг: {t.name}!</b><br /><span className="small">{t.rule}</span></span>
            <button className="ghost toast-x" onClick={() => setToasts((x) => x.filter((y) => y.key !== t.key))} aria-label="Хаах">×</button>
          </div>
        ))}
      </div>
    </>
  );
}
