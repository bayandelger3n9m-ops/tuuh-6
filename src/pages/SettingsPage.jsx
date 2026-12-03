// Тохиргоо: миний мэдээлэл (зураг, нэр), өнгө ба хэв маяг, нууц үг солих. Амжилт сайтынхтай ижил.
import { useState } from 'react';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { PRESETS, DEFAULT_THEME, applyTheme } from '../lib/theme.js';
import { classLabel } from '../lib/sections.js';
import { GRADES } from '../content/index.js';
import { Avatar } from '../components/ui.jsx';
import { Link } from 'react-router-dom';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const [theme, setTheme] = useState({ ...DEFAULT_THEME, ...(user.theme || {}) });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const change = (patch) => {
    const t = { ...theme, ...patch };
    setTheme(t);
    applyTheme(t);
    setMsg('');
    setErr('');
  };
  async function saveTheme() {
    try {
      // Зөвхөн харагдах байдлын талбаруудыг шинэчилнэ (weekendOff гэх мэт бусад тохиргоо хэвээр үлдэнэ)
      const { primary, mode, font } = theme;
      setUser(await api.updateMyProfile({ theme: { ...(user.theme || {}), primary, mode, font } }));
      setMsg('Хадгаллаа ✓');
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <div className="stack narrow">
      <h1>⚙️ Тохиргоо</h1>
      <MyInfo />
      <section className="card">
        <h2>Өнгө, хэв маяг</h2>
        <div className="swatches">
          {PRESETS.map((p) => (
            <button key={p.primary} className={`swatch ${theme.primary === p.primary ? 'on' : ''}`} style={{ background: p.primary }} onClick={() => change({ primary: p.primary })} title={p.name} aria-label={p.name} />
          ))}
          <label className="swatch custom" title="Өөрийн өнгө">
            <input type="color" value={theme.primary} onChange={(e) => change({ primary: e.target.value })} aria-label="Өөрийн өнгө" />
            ✎
          </label>
        </div>
        <div className="row2">
          <label>
            Горим
            <select value={theme.mode} onChange={(e) => change({ mode: e.target.value })}>
              <option value="auto">Төхөөрөмжийн дагуу</option>
              <option value="light">Цайвар</option>
              <option value="dark">Бараан</option>
            </select>
          </label>
          <label>
            Үсгийн хэмжээ
            <select value={theme.font} onChange={(e) => change({ font: e.target.value })}>
              <option value="sm">Жижиг</option>
              <option value="md">Дунд</option>
              <option value="lg">Том</option>
            </select>
          </label>
        </div>
        <div className="row-btns">
          <button className="primary" onClick={saveTheme}>Хадгалах</button>
          <button onClick={() => change(DEFAULT_THEME)}>Анхны тохиргоо</button>
          {msg && <span className="muted">{msg}</span>}
        </div>
        {err && <p className="error">{err}</p>}
      </section>
      {user.role !== 'teacher' && <StreakCard />}
      <PasswordCard />
    </div>
  );
}

function StreakCard() {
  const { user, setUser } = useAuth();
  const on = user.theme?.weekendOff ?? true;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function toggle(v) {
    setBusy(true);
    setErr('');
    try {
      setUser(await api.updateMyProfile({ theme: { ...(user.theme || {}), weekendOff: v } }));
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card">
      <h2>🔥 Өдөр дараалан</h2>
      <label className="check-row">
        <input type="checkbox" checked={on} disabled={busy} onChange={(e) => toggle(e.target.checked)} />
        <span>
          Амралтын өдрүүдийг (Бя, Ня) тоолохгүй
          <span className="muted small d-block">Асаалттай үед Бямба, Ням гарагт хичээллээгүй ч цуваа тасрахгүй. Хичээлсэн бол нэмэгдэнэ.</span>
        </span>
      </label>
      <p className="muted small m0">🛡️ Долоо хоног бүр нэг өдөр алгасахад хамгаалалт автоматаар ажиллаж, цуваа тасрахгүй.</p>
      {err && <p className="error">{err}</p>}
    </section>
  );
}

// Зургийг төвөөс нь дөрвөлжин тайрч 256px JPEG болгоно (жижиг, хурдан ачаалагдана)
async function squareJpeg(file, size = 256) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error('Зургийг уншиж чадсангүй. JPG эсвэл PNG зураг сонгоно уу.'));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function MyInfo() {
  const { user, setUser } = useAuth();
  const teacher = user.role === 'teacher';
  // Анги нэг л байгаа (6) тул багшийн "Заадаг анги"-г сонгох шаардлагагүй; анги нэмэгдвэл гарч ирнэ.
  const gradeEditable = teacher && GRADES.length > 1;
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const startEdit = () => {
    setForm({ last_name: user.last_name || '', first_name: user.first_name || '', grade: user.grade });
    setErr('');
    setMsg('');
    setEdit(true);
  };

  async function save(e) {
    e.preventDefault();
    const last_name = form.last_name.trim();
    const first_name = form.first_name.trim();
    if (!last_name || !first_name) return setErr('Овог, нэрээ бөглөнө үү.');
    setBusy('save');
    setErr('');
    try {
      setUser(await api.updateMyProfile({ last_name, first_name, ...(gradeEditable ? { grade: Number(form.grade) } : {}) }));
      setEdit(false);
      setMsg('Мэдээлэл хадгалагдлаа ✓');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy('');
    }
  }

  async function pickPhoto(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setErr('Зөвхөн зураг сонгоно уу.');
    setBusy('photo');
    setErr('');
    setMsg('');
    try {
      setUser(await api.uploadAvatar(await squareJpeg(file)));
      setMsg('Зураг солигдлоо ✓');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy('');
    }
  }

  async function removePhoto() {
    if (!confirm('Профайл зургаа устгах уу?')) return;
    setBusy('photo');
    setErr('');
    setMsg('');
    try {
      setUser(await api.removeAvatar());
      setMsg('Зураг устгагдлаа');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy('');
    }
  }

  const loginLabel = user.username?.includes('@') ? 'Имэйл' : /^\d{8}$/.test(user.username) ? 'Утасны дугаар' : 'Нэвтрэх нэр';
  const classText = teacher
    ? `${user.grade}-р анги`
    : GRADES.includes(user.grade) ? classLabel(user.grade, user.section) : '6-р ангиа дүүргэсэн';

  return (
    <section className="card stack">
      <h2>Миний мэдээлэл</h2>
      <div className="profile-head">
        <Avatar user={user} size={88} />
        <div>
          <b>{user.last_name} {user.first_name}</b>
          {!teacher ? (
            <div className="row-btns">
              <Link className="btn" to="/me#avatar">🙂 Аватар солих</Link>
            </div>
          ) : (
          <div className="row-btns">
            <label className={`btn ${busy ? 'disabled' : ''}`}>
              {busy === 'photo' ? 'Хадгалж байна…' : user.avatar_url ? 'Зураг солих' : 'Зураг оруулах'}
              <input
                type="file"
                accept="image/*"
                hidden
                disabled={!!busy}
                onChange={(e) => {
                  pickPhoto(e.target.files[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {user.avatar_url && (
              <button className="ghost" onClick={removePhoto} disabled={!!busy}>Зураг устгах</button>
            )}
          </div>
          )}
        </div>
      </div>

      {edit ? (
        <form className="form" onSubmit={save}>
          <div className="row2">
            <label>
              Овог
              <input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} maxLength={40} />
            </label>
            <label>
              Нэр
              <input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} maxLength={40} />
            </label>
          </div>
          {gradeEditable && (
            <label>
              Заадаг анги
              <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
                {GRADES.map((g) => (
                  <option key={g} value={g}>{g}-р анги</option>
                ))}
              </select>
            </label>
          )}
          <div className="row-btns">
            <button className="primary" disabled={busy === 'save'}>{busy === 'save' ? 'Хадгалж байна…' : 'Хадгалах'}</button>
            <button type="button" onClick={() => setEdit(false)}>Болих</button>
          </div>
        </form>
      ) : (
        <>
          <dl className="kv">
            <dt>Овог, нэр</dt><dd>{user.last_name} {user.first_name}</dd>
            <dt>{loginLabel}</dt><dd>{user.username}</dd>
            <dt>{teacher ? 'Заадаг анги' : 'Анги, бүлэг'}</dt><dd>{classText}</dd>
          </dl>
          <div className="row-btns">
            <button onClick={startEdit}>✎ Мэдээлэл засах</button>
          </div>
        </>
      )}
      {err && <p className="error">{err}</p>}
      {msg && <p className="muted">{msg}</p>}
      <p className="muted small">
        {teacher
          ? 'Утасны дугаар (нэвтрэх нэр) өөрчлөгдөхгүй.'
          : 'Утасны дугаар, анги, бүлэг буруу бол багшдаа хандана уу. Багш самбарын "Сурагчид" хэсгээс засна.'}
      </p>
    </section>
  );
}

function PasswordCard() {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function save(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (pw !== pw2) return setErr('Хоёр нууц үг таарахгүй байна.');
    setBusy(true);
    try {
      await api.updatePassword(pw);
      setPw('');
      setPw2('');
      setMsg('Нууц үг солигдлоо ✓ Дараагийн удаа шинэ нууц үгээрээ нэвтэрнэ.');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>Нууц үг солих</h2>
      <form className="form" onSubmit={save}>
        <div className="row2">
          <label>
            Шинэ нууц үг
            <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </label>
          <label>
            Дахин оруулах
            <input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </label>
        </div>
        <div className="row-btns">
          <button className="primary" disabled={busy || !pw}>{busy ? 'Хадгалж байна…' : 'Нууц үг солих'}</button>
        </div>
        {err && <p className="error">{err}</p>}
        {msg && <p className="muted">{msg}</p>}
      </form>
    </section>
  );
}
