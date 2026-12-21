import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { PageHead, PhotoPicker, PinPad } from '../components/ui.jsx';

export default function Signup() {
  const { api, players } = useApp();
  const MARKS=['⭐','🏁','🚗','🐻','🐶','🐱','🐰','🦁','🐼','🦊','🐸','🐢','🦋','🌸','🍀','⚡','🔥','🌈','🍎','🎈'];
  const [mark,setMark]=useState('');
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [pin1, setPin1] = useState('');
  const [machine, setMachine] = useState('');
  const [photo, setPhoto] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const confirmPin = async (pin) => {
    if (pin !== pin1) { setErr('さいしょの ばんごうと ちがうよ。もういちど'); setStep(2); setPin1(''); return; }
    setErr(''); setBusy(true);
    try { await api.signUp(mark ? name.trim()+mark : name.trim(), pin); setStep(4); }
    catch (e) { setErr(e.message); setStep(1); }
    finally { setBusy(false); }
  };
  const finish = async (skip) => {
    setBusy(true);
    try {
      if (!skip && machine.trim()) {
        await api.act(async (b) => {
          const id = await b.currentPlayerId();
          const url = photo ? await b.uploadImage(photo, 'machines') : null;
          return b.createMachine({ ownerId: id, name: machine.trim(), photoUrl: url });
        });
      }
      nav('/', { replace: true });
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="auth">
      <PageHead title="はじめての とうろく" back="/login" />
      {err && <div className="err">{err}</div>}
      {step === 1 && (
        <>
          <div className="col"><label className="label" htmlFor="nm">なまえ</label>
            <input id="nm" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={12} placeholder="たろう" /></div>
          {players.some(p=>p.name===name.trim()) && (<><p className="hint">おなじ なまえが あるよ。マークを えらんでね。</p><div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:8}}>{MARKS.map(m=><button key={m} type="button" onClick={()=>setMark(m)} style={{fontSize:28,padding:10,borderRadius:12,border:`3px solid ${mark===m?'var(--blue)':'var(--line)'}`,background:mark===m?'#e6edff':'var(--card)'}}>{m}</button>)}</div></>)}
          <p className="hint">ともだちが さきに なまえを つくっていたら、そのまま ひきつげるよ。</p>
          <button type="button" className="btn big" disabled={!name.trim() || (players.some(p=>p.name===name.trim()) && !mark)} onClick={() => { setErr(''); setStep(2); }}>つぎへ</button>
        </>
      )}
      {step === 2 && (
        <div className="card"><div className="label" style={{ textAlign: 'center' }}>4けたの ばんごうを きめよう</div>
          <PinPad key="p1" onComplete={(p) => { setPin1(p); setErr(''); setStep(3); }} /></div>
      )}
      {step === 3 && (
        <div className="card"><div className="label" style={{ textAlign: 'center' }}>もういちど おなじ ばんごう</div>
          <PinPad key="p2" onComplete={confirmPin} disabled={busy} /></div>
      )}
      {step === 4 && (
        <>
          <p className="label">1だいめの マシン（あとからでも OK）</p>
          <div className="col"><label className="label" htmlFor="mn">マシンの なまえ</label>
            <input id="mn" className="field" value={machine} onChange={(e) => setMachine(e.target.value)} placeholder="ブルースパーク" /></div>
          <PhotoPicker value={photo} onChange={setPhoto} />
          <button type="button" className="btn big" disabled={busy} onClick={() => finish(false)}>とうろくする！</button>
          <button type="button" className="btn line" disabled={busy} onClick={() => finish(true)}>あとで</button>
        </>
      )}
      <p className="hint" style={{ textAlign: 'center' }}>もう とうろくずみ？ <Link to="/login" style={{ color: '#1e50d2', fontWeight: 800 }}>ログイン</Link></p>
    </div>
  );
}