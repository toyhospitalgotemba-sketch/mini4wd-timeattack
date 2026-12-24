import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './store.jsx';
import { BottomNav, ThemeToggle } from './components/ui.jsx';
import Login from './pages/Login.jsx';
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

function Guard({ children }) {
  const { me, loading, meId } = useApp();
  const loc = useLocation();
  if (loading) return <div className="app">
        <ThemeToggle className="theme-fixed" /><p className="hint">よみこみちゅう…</p></div>;
  if (!me && !meId && !(loc.pathname==="/admin" && sessionStorage.getItem("m4wd-admin")==="1")) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (!me && !(loc.pathname==="/admin" && sessionStorage.getItem("m4wd-admin")==="1")) return <div className="app">
        <ThemeToggle className="theme-fixed" /><p className="hint">よみこみちゅう…</p></div>;
  return children;
}

export default function App() {
  const { error, isDemo } = useApp();
  const loc = useLocation();
  const hideNav = ['/login', '/signup', '/display'].includes(loc.pathname);
  if (loc.pathname === '/display') return <Display />;
  return (
    <>
      <div className="app">
        <ThemeToggle className="theme-fixed" />
        {isDemo && <div className="demo">デモモード：このブラウザの中だけに保存されます（Supabase未設定）</div>}
        {error && <div className="err">データを よみこめません: {error}</div>}
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="/" element={<Guard><Home /></Guard>} />
          <Route path="/input" element={<Guard><Input /></Guard>} />
          <Route path="/camera" element={<Guard><CameraTimer /></Guard>} />
          <Route path="/start" element={<Guard><StartSignal /></Guard>} />
          <Route path="/ranking" element={<Guard><Ranking /></Guard>} />
          <Route path="/course" element={<Guard><Course /></Guard>} />
          <Route path="/schedule" element={<Guard><Schedule /></Guard>} />
          <Route path="/events/new" element={<Guard><EventForm /></Guard>} />
          <Route path="/events/:id" element={<Guard><EventDetail /></Guard>} />
          <Route path="/events/:id/edit" element={<Guard><EventForm /></Guard>} />
          <Route path="/machines" element={<Guard><Machines /></Guard>} />
          <Route path="/machines/new" element={<Guard><MachineForm /></Guard>} />
          <Route path="/machines/:id" element={<Guard><MachineDetail /></Guard>} />
          <Route path="/machines/:id/edit" element={<Guard><MachineForm /></Guard>} />
          <Route path="/admin" element={<Guard><Admin /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {!hideNav && <BottomNav />}
    </>
  );
}
