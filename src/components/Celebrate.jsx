// Баярын мөч: зэрэг ахихад дэлгэц дүүрэн цонх, тэмдэг нээгдэхэд жижиг мэдэгдэл (toast).
// Сурагчийн бүх хуудсанд ажиллана: оролдлого хадгалагдах бүрт зэрэг, тэмдгийг шалгаж,
// өмнө харуулаагүй бол нэг л удаа харуулна (localStorage-д тэмдэглэнэ).
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../lib/auth.jsx';
import { ATTEMPTS_EVENT, useMyAttempts } from '../lib/useAttempts.js';
import { LEVELS, earnedBadges, levelOf, totalPoints } from '../lib/score.js';
import { celebrated, saveCelebrated } from '../lib/progress.js';
import { confetti } from '../lib/confetti.js';

const TOAST_MS = 4500;

export default function Celebrate() {
  const { user } = useAuth();
  const { rows, reload } = useMyAttempts();
  const [level, setLevel] = useState(null); // шинэ зэрэг (LEVELS-ийн мөр)
  const [toasts, setToasts] = useState([]);
  const btn = useRef(null);
  const overlay = useRef(null);

  useEffect(() => {
    window.addEventListener(ATTEMPTS_EVENT, reload);
    return () => window.removeEventListener(ATTEMPTS_EVENT, reload);
  }, [reload]);

  useEffect(() => {
    if (!rows) return;
    const lv = levelOf(totalPoints(rows)).index;
    const ids = earnedBadges(rows).map((b) => b.id);
    const st = celebrated(user.id);
    // Анх удаа (эсвэл шинэ төхөөрөмж): одоогийн төлөвийг эхлэл болгоно — өмнөх амжилтын баярыг бөөнөөр нь гаргахгүй.
    if (!st) return saveCelebrated(user.id, { level: lv, badges: ids });
    const fresh = ids.filter((id) => !st.badges.includes(id));
    if (lv <= st.level && !fresh.length) return;
    saveCelebrated(user.id, { level: Math.max(lv, st.level), badges: [...new Set([...st.badges, ...ids])] });
    if (lv > st.level) setLevel(LEVELS[lv]);
    if (fresh.length) {
      const items = earnedBadges(rows).filter((b) => fresh.includes(b.id)).map((b) => ({ ...b, key: `${b.id}-${Date.now()}` }));
      setToasts((t) => [...t, ...items]);
      for (const it of items) setTimeout(() => setToasts((t) => t.filter((x) => x.key !== it.key)), TOAST_MS);
    }
  }, [rows, user.id]);

  useEffect(() => {
    if (!level) return;
    btn.current?.focus();
    confetti(140, overlay.current); // цонхны ард бууна — бичгийг халхлахгүй
    const onKey = (e) => e.key === 'Escape' && setLevel(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [level]);

  return (
    <>
      {level && (
        <div ref={overlay} className="levelup" role="dialog" aria-modal="true" aria-labelledby="levelup-title" onClick={(e) => e.target === e.currentTarget && setLevel(null)}>
          <div className="levelup-box">
            <p className="levelup-kicker">Шинэ зэрэг!</p>
            <div className="levelup-icon" aria-hidden="true">{level.icon}</div>
            <h2 id="levelup-title">{level.icon} Та {level.name} боллоо!</h2>
            <p className="muted m0">Ингээд л үргэлжлүүлээрэй, түүхийн нууц улам олон хүлээж байна.</p>
            <button ref={btn} className="primary big-btn" onClick={() => setLevel(null)}>Үргэлжлүүлэх</button>
          </div>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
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
