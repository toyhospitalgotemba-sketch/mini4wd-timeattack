import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Avatar, PinPad } from '../components/ui.jsx';
import { MAIN_LOGO, HOSPITAL_LOGO } from '../lib/logoImage.js';
import { unlockAdmin } from '../lib/adminSession.js';

export default function Login() {
  const { players, api, isDemo } = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [who, setWho] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [adminOpen,setAdminOpen]=useState(false);
  const list = players.filter((p) => !p.is_guest && !p.hidden);

  const submit = async (pin) => {
    setBusy(true); setErr('');
    try { await api.signIn(who.name, pin); nav(loc.state?.from || '/', { replace: true }); }
    catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="auth login-page">
      <img className="main-logo" src={MAIN_LOGO} alt="ミニ四駆とコースのロゴ" />
      <p className="hint" style={{ textAlign: 'center' }}>じぶんの なまえを えらんで、4けたの ばんごう</p>
      <div className="login-names">
        {list.map((p) => (
          <button key={p.id} type="button" onClick={() => { setWho(p); setErr(''); }}
            style={{ height: 84, borderRadius: 12, border: `3px solid ${who?.id === p.id ? 'var(--blue)' : 'var(--line)'}`, background: who?.id === p.id ? '#e6edff' : 'var(--card)', color: 'inherit', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontWeight: 800, fontSize: 17 }}>
            <Avatar name={p.name} size={36} />{p.name}
          </button>
        ))}
      </div>
      {who && (
        <div className="card" style={{ alignItems: 'stretch' }}>
          <div className="label" style={{ textAlign: 'center' }}>{who.name} の ばんごう</div>
          <PinPad key={who.id} onComplete={submit} error={err} disabled={busy} />
        </div>
      )}
      {isDemo && <p className="hint" style={{ textAlign: 'center' }}>デモモードの ばんごうは どの人も <b>1234</b> です。</p>}
      <Link to="/signup" className="btn blue big">＋ あたらしく とうろく</Link>
      <p className="hint" style={{ textAlign: 'center' }}><Link to="/rules" style={{ color: 'var(--blue)', fontWeight: 800 }}>ミニ四駆の ルール</Link></p>
      {adminOpen && (<div className="card admin-pin-card" style={{alignItems:"stretch"}}><button type="button" className="dialog-close" onClick={()=>setAdminOpen(false)} aria-label="とじる">×</button><div className="label" style={{textAlign:"center"}}>管理者の ばんごう</div><PinPad key="admin" onComplete={async (pin)=>{ if(await unlockAdmin(pin)){ nav("/organizer"); } else setErr("ばんごうが ちがうよ"); }} error={err} /></div>)}
      <div className="powered-by">
        <button type="button" aria-label="管理者" onClick={()=>setAdminOpen(true)} style={{fontSize:16,background:"none",border:"none",opacity:0.45,padding:4}}>⚙️</button><span>Powered by 御殿場おもちゃ病院</span>
        <img src={HOSPITAL_LOGO} alt="" width="28" height="28" />
      </div>
    </div>
  );
}
