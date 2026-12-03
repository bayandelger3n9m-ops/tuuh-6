// 🙂 Миний аватар ("Миний амжилт" хуудсанд). Нээгдээгүй нь 🔒 сүүдэр, ямар зэрэгт нээгдэхийг бичнэ.
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { AVATARS, avatarOf, avatarUnlocked, unlockShort, unlockText } from '../lib/avatars.js';

export default function AvatarPicker({ levelIndex }) {
  const { user, setUser } = useAuth();
  const cur = avatarOf(user);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const ref = useRef(null);
  const open = AVATARS.filter((a) => avatarUnlocked(a, levelIndex)).length;

  // Толгой хэсгийн аватар дээр дарахад (/me#avatar) энэ хэсэг рүү гүйлгэнэ
  useEffect(() => {
    if (window.location.hash === '#avatar') ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  async function pick(a) {
    if (a.id === cur.id || !avatarUnlocked(a, levelIndex)) return;
    setBusy(a.id);
    setErr('');
    try {
      setUser(await api.updateMyProfile({ theme: { ...(user.theme || {}), avatar: a.id } }));
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="card" id="avatar" ref={ref}>
      <h2>🙂 Миний аватар <span className="muted small">({open}/{AVATARS.length} нээгдсэн)</span></h2>
      <p className="muted small m0">Зэрэг ахих тусам шинэ аватар нээгдэнэ (🔒 доор хэдэн оноонд нээгдэхийг бичсэн). Сонгосон аватар чинь нэрийн хажууд харагдана.</p>
      <div className="avatar-grid">
        {AVATARS.map((a) => {
          const ok = avatarUnlocked(a, levelIndex);
          const on = a.id === cur.id;
          return (
            <button
              key={a.id}
              className={`avatar-opt ${ok ? '' : 'locked'} ${on ? 'on' : ''}`}
              onClick={() => pick(a)}
              disabled={!ok || !!busy}
              aria-pressed={on}
              aria-label={ok ? `${a.name}${on ? ' (сонгосон)' : ''}` : `${a.name}: ${unlockText(a)}`}
              title={ok ? a.name : unlockText(a)}
            >
              <span className="avatar-opt-emoji" aria-hidden="true">{a.emoji}</span>
              {!ok && <span className="avatar-opt-lock" aria-hidden="true">🔒</span>}
              <b>{a.name}</b>
              <span className="muted small">{on ? '✓ Сонгосон' : ok ? (busy === a.id ? '…' : 'Сонгох') : unlockShort(a)}</span>
            </button>
          );
        })}
      </div>
      {err && <p className="error">{err}</p>}
    </section>
  );
}
