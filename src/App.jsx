import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, NavLink, Link, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth.jsx';
import { DEMO, resetDemo } from './lib/api.js';
import AuthPage, { NewPasswordPage } from './pages/AuthPage.jsx';
import { classLabel } from './lib/sections.js';
import { GRADES } from './content/index.js';
import { APP_NAME, LOGO } from './brand.js';
import { ATTEMPTS_EVENT, useMyAttempts } from './lib/useAttempts.js';
import { notebook, reviewDoneToday } from './lib/review.js';
import { Avatar } from './components/ui.jsx';
import Celebrate from './components/Celebrate.jsx';

// Шинэ хувилбар байршуулсны дараа хуучин файл олдохгүй бол хуудсыг нэг удаа шинэчилнэ.
const page = (load) =>
  lazy(() =>
    load().catch((e) => {
      if (!sessionStorage.getItem('chunk-reload')) {
        sessionStorage.setItem('chunk-reload', '1');
        window.location.reload();
        return new Promise(() => {});
      }
      throw e;
    })
  );
sessionStorage.removeItem('chunk-reload');
const StudentHome = page(() => import('./pages/StudentHome.jsx'));
const LessonPage = page(() => import('./pages/LessonPage.jsx'));
const PlayPage = page(() => import('./pages/PlayPage.jsx'));
const ProgressPage = page(() => import('./pages/ProgressPage.jsx'));
const TeacherPage = page(() => import('./pages/TeacherPage.jsx'));
const ReviewPage = page(() => import('./pages/ReviewPage.jsx'));
const SettingsPage = page(() => import('./pages/SettingsPage.jsx'));

export { APP_NAME };

function Shell() {
  const { user, signOut, recovery } = useAuth();
  if (recovery) return <NewPasswordPage />;
  if (user === undefined) return <div className="center muted">Ачаалж байна…</div>;
  if (!user) return <AuthPage />;

  const teacher = user.role === 'teacher';
  const active = teacher || GRADES.includes(user.grade);
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="logo" aria-hidden="true">{LOGO}</span>
          <span>
            {APP_NAME} <small>· Цахим хичээл</small>
          </span>
        </Link>
        <nav className="nav">
          {teacher ? (
            <>
              <NavLink to="/" end>Самбар</NavLink>
              <NavLink to="/lessons">Хичээлүүд</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/" end>Хичээл</NavLink>
              {active && <ReviewNavLink />}
              <NavLink to="/me">🏆 Миний амжилт</NavLink>
            </>
          )}
          <NavLink to="/settings">⚙️ Тохиргоо</NavLink>
        </nav>
        <div className="who">
          <Link to={teacher ? '/settings' : '/me#avatar'} title={teacher ? 'Миний мэдээлэл' : 'Аватар солих'}><Avatar user={user} size={32} /></Link>
          <span>
            {user.last_name?.[0]}.{user.first_name}
            <small>{teacher ? ' · багш' : active ? ` · ${classLabel(user.grade, user.section)}` : ' · дүүргэсэн'}</small>
          </span>
          <button className="ghost" onClick={signOut}>Гарах</button>
        </div>
      </header>
      {DEMO && (
        <div className="demo-banner">
          🧪 Туршилтын хувилбар: сурагчид, оноо бүгд зохиомол. Өөрчлөлт зөвхөн энэ хөтөч дээр хадгалагдана.{' '}
          <button type="button" className="link" onClick={() => {
            if (!confirm('Туршилтын бүх өөрчлөлт арилж, жишээ өгөгдөл анхны байдалдаа орно. Үргэлжлүүлэх үү?')) return;
            resetDemo();
            window.location.assign('/');
          }}>↺ Анхны байдалд оруулах</button>
        </div>
      )}
      <main className="main">
        <Suspense fallback={<div className="center muted">Ачаалж байна…</div>}>
          <Routes>
            {teacher ? (
              <>
                <Route path="/" element={<TeacherPage />} />
                <Route path="/lessons" element={<StudentHome />} />
              </>
            ) : (
              <>
                <Route path="/" element={<StudentHome />} />
                <Route path="/me" element={<ProgressPage />} />
                {active && <Route path="/review" element={<ReviewPage />} />}
              </>
            )}
            <Route path="/topic/:topicId" element={<LessonPage />} />
            <Route path="/play/:kind/:topicId" element={<PlayPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </Suspense>
      </main>
      {!teacher && <Celebrate />}
    </div>
  );
}

// Цэсний "🔁 Давтлага": алдааны дэвтэрт хэдэн алдаа байгааг, эсвэл өнөөдрийн давтлага хүлээж буйг харуулна.
function ReviewNavLink() {
  const { user, questions } = useAuth();
  const { rows, reload } = useMyAttempts();
  const { pathname } = useLocation();
  useEffect(() => {
    reload();
  }, [pathname, reload]);
  useEffect(() => {
    window.addEventListener(ATTEMPTS_EVENT, reload);
    return () => window.removeEventListener(ATTEMPTS_EVENT, reload);
  }, [reload]);
  let badge = null;
  if (rows) {
    const n = notebook(rows, user.grade, questions).length;
    badge = n > 0 ? <span className="nav-count" title="Алдааны дэвтэрт үлдсэн алдаа">{n}</span>
      : !reviewDoneToday(rows) ? <span className="nav-dot" title="Өнөөдрийн давтлага хүлээж байна" /> : null;
  }
  return <NavLink to="/review">🔁 Давтлага{badge}</NavLink>;
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
