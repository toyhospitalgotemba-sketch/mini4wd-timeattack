import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Avatar, PageHead, PinPad } from '../components/ui.jsx';
import { MAIN_LOGO, HOSPITAL_LOGO } from '../lib/logoImage.js';
import { unlockAdmin } from '../lib/adminSession.js';

export default function Login() {
  const { players, isDemo } = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const list = players.filter((p) => !p.is_guest && !p.hidden);

  return (
    <div className="auth login-page">
      <img className="main-logo" src={MAIN_LOGO} alt="ミニ四駆とコースのロゴ" />
      <p className="hint" style={{ textAlign: 'center' }}>じぶんの なまえを えらんで、4けたの ばんごう</p>
      <div className="login-names">
        {list.map((p) => (
          <button key={p.id} type="button" onClick={() => nav(`/login/${p.id}`, { state: loc.state })}
            style={{ height: 84, borderRadius: 12, border: '3px solid var(--line)', background: 'var(--card)', color: 'inherit', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontWeight: 800, fontSize: 17 }}>
            <Avatar name={p.name} size={36} />{p.name}
          </button>
        ))}
      </div>
      {isDemo && <p className="hint" style={{ textAlign: 'center' }}>デモモードの ばんごうは どの人も <b>1234</b> です。</p>}
      <Link to="/signup" className="btn blue big">＋ あたらしく とうろく</Link>
      <div className="powered-by">
        <button type="button" aria-label="管理者" onClick={() => nav('/admin-login')} style={{ background: 'none', border: 'none', padding: 4, lineHeight: 0 }}>
          <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true">
            <circle cx="24" cy="24" r="21" fill="#20242c" />
            <circle cx="24" cy="24" r="16.5" fill="none" stroke="#596273" strokeWidth="2" strokeDasharray="3 3" />
            <circle cx="24" cy="24" r="12" fill="#d9dee8" />
            <g stroke="#7d8798" strokeWidth="3" strokeLinecap="round">
              <path d="M24 14v20M14 24h20M17 17l14 14M31 17L17 31" />
            </g>
            <circle cx="24" cy="24" r="4" fill="#0057b8" />
            <circle cx="24" cy="24" r="1.6" fill="#fff" />
          </svg>
        </button><span className="powered-text"><span>Powered by</span><span>御殿場おもちゃ病院</span></span>
        <img src={HOSPITAL_LOGO} alt="" width="44" height="44" />
      </div>
    </div>
  );
}

export function ParticipantPin() {
  const { players, api, loading } = useApp();
  const { playerId } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const who = players.find((p) => p.id === playerId);

  const submit = async (pin) => {
    if (!who) return;
    setBusy(true); setErr('');
    try { await api.signIn(who.name, pin); nav(loc.state?.from || '/', { replace: true }); }
    catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="auth pin-page">
      <PageHead title="ばんごう" right={<Link to="/login" state={loc.state} className="rules-close" aria-label="とじる">×</Link>} />
      {loading && !who ? <p className="hint">よみこみちゅう…</p> : who ? (
        <div className="card" style={{ alignItems: 'stretch' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <Avatar name={who.name} size={64} />
            <div className="label" style={{ textAlign: 'center' }}>{who.name} の ばんごう</div>
          </div>
          <PinPad key={who.id} onComplete={submit} error={err} disabled={busy} />
        </div>
      ) : <p className="hint">名前が見つからなかったよ。×で戻ってね。</p>}
    </div>
  );
}

export function AdminPin() {
  const nav = useNavigate();
  const [err, setErr] = useState('');

  return (
    <div className="auth pin-page">
      <PageHead title="管理者の ばんごう" right={<Link to="/login" className="rules-close" aria-label="とじる">×</Link>} />
      <div className="card" style={{ alignItems: 'stretch' }}>
        <PinPad key="admin" onComplete={async (pin) => {
          if (await unlockAdmin(pin)) nav('/organizer');
          else setErr('ばんごうが ちがうよ');
        }} error={err} />
      </div>
    </div>
  );
}
