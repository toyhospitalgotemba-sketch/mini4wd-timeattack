import { useEffect, useRef } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from './store.jsx';
import { BottomNav, ThemeToggle } from './components/ui.jsx';
import Login, { AdminPin, ParticipantPin } from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Home from './pages/Home.jsx';
import Input from './pages/Input.jsx';
import Schedule from './pages/Schedule.jsx';
import EventDetail from './pages/EventDetail.jsx';
import EventForm from './pages/EventForm.jsx';
import Machines from './pages/Machines.jsx';
import MachineDetail from './pages/MachineDetail.jsx';
import MachineForm from './pages/MachineForm.jsx';
import Rules from './pages/Rules.jsx';
import Admin from './pages/Admin.jsx';
import Display from './pages/Display.jsx';
import Course from './pages/Course.jsx';
import Ranking from './pages/Ranking.jsx';
import CameraTimer from './pages/CameraTimer.jsx';
import StartSignal from './pages/StartSignal.jsx';
import Organizer from './pages/Organizer.jsx';
import { hasAdminSession } from './lib/adminSession.js';

function Loading() {
  return <div className="app"><ThemeToggle className="theme-fixed" /><p className="hint">よみこみちゅう…</p></div>;
}

function Guard({ children }) {
  const { me, loading, meId } = useApp();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!me && !meId) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (!me) return <Loading />;
  return children;
}

// 主催者だけの設定画面。管理者番号を通っていない場合は主催者ページへ戻す。
function OrganizerGuard({ children, needsLogin = false }) {
  const { me, loading, meId } = useApp();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!hasAdminSession()) return <Navigate to="/organizer" state={{ from: loc.pathname }} replace />;
  if (needsLogin && !me && !meId) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (needsLogin && !me) return <Loading />;
  return children;
}

const SWIPE_PAGES = ['/', '/machines', '/input', '/schedule'];

export default function App() {
  const { error, isDemo } = useApp();
  const loc = useLocation();
  const nav = useNavigate();
  const touchRef = useRef(null);
  const onTouchStart = (e) => {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start) return;
    if (loc.pathname === '/ranking') return; // モニター内スワイプはDisplay側で処理
    const idx = SWIPE_PAGES.indexOf(loc.pathname);
    if (idx < 0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const next = dx < 0
      ? SWIPE_PAGES[(idx + 1) % SWIPE_PAGES.length]
      : SWIPE_PAGES[(idx + SWIPE_PAGES.length - 1) % SWIPE_PAGES.length];
    nav(next);
  };
  const isLoginScreen = loc.pathname.startsWith('/login') || ['/signup', '/admin-login'].includes(loc.pathname);
  useEffect(() => {
    document.documentElement.dataset.theme = isLoginScreen ? 'light' : (localStorage.getItem('m4wd-theme') || 'light');
  }, [isLoginScreen, loc.pathname]);
  const hideNav = loc.pathname.startsWith('/login') || ['/signup', '/admin-login', '/display', '/ranking'].includes(loc.pathname);
  const showBottomNav = loc.pathname === '/'
    || loc.pathname.startsWith('/machines')
    || loc.pathname === '/input'
    || loc.pathname === '/schedule'
    || /^\/events\/[^/]+$/.test(loc.pathname);
  if (loc.pathname === '/display') return <Display />;
  return (
    <>
      {!hideNav && (
        <Link to="/" aria-label="ホーム" style={{ position: 'fixed', top: 10, left: 10, zIndex: 60, width: 88, height: 88, borderRadius: 18, overflow: 'hidden', display: 'block', boxShadow: '0 2px 8px rgba(0,0,0,0.25)' }}>
          <img src="/icons/icon-192.png" alt="ホーム" style={{ width: '100%', height: '100%', display: 'block' }} />
        </Link>
      )}
      <div className="app" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={loc.pathname === '/start' ? { maxWidth: 'none', padding: '108px 16px 16px' } : { padding: showBottomNav ? '108px 16px 124px' : '108px 16px 24px' }}>
        {loc.pathname !== '/ranking' && !isLoginScreen && <ThemeToggle className="theme-fixed" />}
        {isDemo && <div className="demo">デモモード：このブラウザの中だけに保存されます（Supabase未設定）</div>}
        {error && <div className="err">データを よみこめません: {error}</div>}
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/login/:playerId" element={<ParticipantPin />} />
          <Route path="/admin-login" element={<AdminPin />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="/" element={<Guard><Home /></Guard>} />
          <Route path="/input" element={<Guard><Input /></Guard>} />
          <Route path="/camera" element={<OrganizerGuard needsLogin><CameraTimer /></OrganizerGuard>} />
          <Route path="/start" element={<OrganizerGuard needsLogin><StartSignal /></OrganizerGuard>} />
          <Route path="/ranking" element={<Display />} />
          <Route path="/course" element={<Guard><Course /></Guard>} />
          <Route path="/schedule" element={<Guard><Schedule /></Guard>} />
          <Route path="/events/new" element={<OrganizerGuard><EventForm /></OrganizerGuard>} />
          <Route path="/events/:id" element={<Guard><EventDetail /></Guard>} />
          <Route path="/events/:id/edit" element={<OrganizerGuard><EventForm /></OrganizerGuard>} />
          <Route path="/machines" element={<Guard><Machines /></Guard>} />
          <Route path="/machines/new" element={<Guard><MachineForm /></Guard>} />
          <Route path="/machines/:id" element={<Guard><MachineDetail /></Guard>} />
          <Route path="/machines/:id/edit" element={<Guard><MachineForm /></Guard>} />
          <Route path="/organizer" element={<Organizer />} />
          <Route path="/admin" element={<OrganizerGuard><Admin /></OrganizerGuard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {showBottomNav && <BottomNav />}
    </>
  );
}
