import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Avatar, PinPad } from '../components/ui.jsx';

export default function Login() {
  const { players, api, isDemo } = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [who, setWho] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const list = players.filter((p) => !p.is_guest);

  const submit = async (pin) => {
    setBusy(true); setErr('');
    try { await api.signIn(who.name, pin); nav(loc.state?.from || '/', { replace: true }); }
    catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="auth">
      <div className="col" style={{ gap: 2, textAlign: 'center' }}>
        <h1 className="title">ログイン</h1>
        <p className="hint">じぶんの なまえを えらんで、4けたの ばんごう</p>
      </div>
      <div className="grid3">
        {list.map((p) => (
          <button key={p.id} type="button" onClick={() => { setWho(p); setErr(''); }}
            style={{ height: 84, borderRadius: 18, border: `3px solid ${who?.id === p.id ? '#1e50d2' : '#d6dcf0'}`, background: who?.id === p.id ? '#e6edff' : '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontWeight: 800, fontSize: 17 }}>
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
      {isDemo && <p className="hint">デモモードの ばんごうは どの人も <b>1234</b> です。</p>}
      <p className="hint" style={{ textAlign: 'center' }}>はじめての人は <Link to="/signup" style={{ color: '#1e50d2', fontWeight: 800 }}>あたらしく とうろく</Link></p>
      <p className="hint" style={{ textAlign: 'center' }}><Link to="/rules" style={{ color: '#1e50d2', fontWeight: 800 }}>ミニ四駆の ルール</Link></p>
    </div>
  );
}