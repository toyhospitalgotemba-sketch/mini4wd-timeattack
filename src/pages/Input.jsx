import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Dialog, ModeToggle, useToast } from '../components/ui.jsx';
import { digitsToDisplay, digitsToMs, formatDateShort } from '../lib/format.js';
import { runsInEvent } from '../lib/scoring.js';

const ls = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

export default function Input() {
  const { me, players, machines, attempts, liveEvent: ev, api, tx, byPlayer } = useApp();
  const [toast, say] = useToast();
  const [who, setWho] = useState(me.id);
  const [machineId, setMachineId] = useState(null);
  const [buf, setBuf] = useState('');
  const [recent, setRecent] = useState(() => ls.get('m4wd-recent-' + me.id, []));
  const [sheet, setSheet] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [confirm, setConfirm] = useState(null); // 'time' | 'out'
  const [busy, setBusy] = useState(false);

  const visible = [me.id, ...recent.filter((id) => id !== me.id && byPlayer[id])];
  const pool = players.filter((p) => !visible.includes(p.id) && !p.hidden);
  const myMachines = useMemo(() => machines.filter((m) => m.owner_id === who), [machines, who]);

  // 選んだ人のマシンを自動で決める（この開催で最後に使った → 前回使った → 最初の1台）
  const attemptsRef = useRef(attempts);
  attemptsRef.current = attempts;
  useEffect(() => {
    if (!myMachines.length) { setMachineId(null); return; }
    const last = [...attemptsRef.current].reverse().find((a) => a.event_id === ev?.id && a.player_id === who && a.machine_id && myMachines.some((m) => m.id === a.machine_id));
    const saved = ls.get('m4wd-machine-' + who, null);
    setMachineId(last?.machine_id || (myMachines.some((m) => m.id === saved) ? saved : myMachines[0].id));
  }, [who, myMachines.length, ev?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (id) => {
    setWho(id);
    if (id !== me.id) {
      const next = [id, ...recent.filter((x) => x !== id)];
      setRecent(next); ls.set('m4wd-recent-' + me.id, next);
    }
    setSheet(false); setAdding(false);
  };
  const press = (d) => setBuf((b) => (b + d).slice(0, 5));

  const record = async (kind) => {
    setBusy(true);
    try {
      const out = kind === 'out';
      const ms = out ? null : digitsToMs(buf);
      await api.act((b) => b.addAttempt({ eventId: ev.id, playerId: who, machineId, timeMs: ms, courseOut: out, enteredBy: me.id }));
      if (machineId) ls.set('m4wd-machine-' + who, machineId);
      say(out ? `${byPlayer[who].name} は コースアウト。走った回数がふえたよ！` : `${byPlayer[who].name} の タイムを きろくしたよ！`);
      setBuf(''); setConfirm(null); setWho(me.id);
    } catch (e) { say('きろくできなかった: ' + e.message); }
    finally { setBusy(false); }
  };
  const request = (kind) => {
    if (kind === 'time') {
      const ms = digitsToMs(buf);
      if (!buf || ms == null) return;
      if (ms < 1000) { say('タイムが みじかすぎるよ'); return; }
    }
    if (who !== me.id) setConfirm(kind); else record(kind);
  };
  const addGuest = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const p = await api.act((b) => b.createGuest(name));
      setNewName(''); choose(p.id);
    } catch (e) { say(e.message); }
  };

  if (!ev) return <><h1 className="title">タイム</h1><p className="hint">かいさいが まだ ないよ。おとなに かいさいを つくってもらってね。</p></>;
  const runs = runsInEvent(attempts, ev.id, who);
  const whoName = byPlayer[who]?.name;

  return (
    <div className="input-page">
      <div className="row between" style={{ alignItems: 'flex-start', paddingRight: 52 }}>
        <div className="col" style={{ gap: 2 }}>
          <div className="row" style={{ alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
            <h1 className="title">タイム</h1>
            <div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.2 }}>{formatDateShort(ev.event_date)}</div>
          </div>
          <div className="hint">{ev.course_name || tx('コース みてい', 'コース未定')}</div>
        </div>
        <span className="badge dark" style={{ textAlign: 'center', lineHeight: 1.2, padding: '6px 12px', fontSize: 14 }}>ログイン中<br />{me.name}</span>
      </div>

      <div className="col">
        <div className="label">{tx('だれの タイム？', '誰のタイム？')}</div>
        <div className="row wrap">
          {visible.map((id) => (
            <button key={id} type="button" className={'chip' + (id === who ? ' sel' : '')} onClick={() => choose(id)}>{byPlayer[id].name}{id === me.id ? ' ★' : ''}</button>
          ))}
          <button type="button" className="chip dash" onClick={() => setSheet(true)}>{tx('ほかの人 ＋', 'ほかの人 ＋')}</button>
        </div>
      </div>

      <div className="col">
        <div className="label">{tx('きょうの マシン', '今日のマシン')}{runs > 0 && <span className="hint" style={{ marginLeft: 8 }}>（きょう {runs}かい はしった）</span>}</div>
        {myMachines.length ? (
          <div className="row" style={{ overflowX: 'auto', paddingBottom: 2 }}>
            {myMachines.map((m) => (
              <button key={m.id} type="button" className={'chip m' + (m.id === machineId ? ' sel' : '')} onClick={() => setMachineId(m.id)}>{m.name}</button>
            ))}
          </div>
        ) : (
          <Link to={`/machines/new?owner=${who}`} className="btn line sm">{tx('マシンを とうろく ＋', 'マシンを登録 ＋')}</Link>
        )}
      </div>

      <div className="timebox">
        <div className="num" aria-live="polite">{digitsToDisplay(buf)}<small>びょう</small></div>
      </div>

      <button type="button" className="btn blue big record-btn" disabled={busy || !buf} onClick={() => request('time')}>きろくする</button>

      <div className="keypad input-keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} type="button" className="key" onClick={() => press(d)}>{d}</button>)}
        <button type="button" className="key g" aria-label="ぜんぶけす" onClick={() => setBuf('')}>C</button>
        <button type="button" className="key" onClick={() => press('0')}>0</button>
        <button type="button" className="key g" aria-label="ひとつけす" onClick={() => setBuf((b) => b.slice(0, -1))}>⌫</button>
      </div>

      <button type="button" className="btn out big courseout-btn" disabled={busy || !ev} onClick={() => request('out')}>⚠ コースアウト</button>
      <Link to="/camera" className="btn line big">カメラで はかる（試作）</Link>
      <Link to="/start" className="btn line big">スタート画面（試作）</Link>
      <ModeToggle />

      {sheet && (
        <Dialog bottom onClose={() => { setSheet(false); setAdding(false); }} label="ほかの人をえらぶ">
          <div className="row between"><h2 className="label" style={{ fontSize: 22 }}>ほかの人を えらぶ</h2>
            <button type="button" className="btn line sm" onClick={() => { setSheet(false); setAdding(false); }}>とじる</button></div>
          <div className="row wrap">
            {pool.map((p) => <button key={p.id} type="button" className="chip" onClick={() => choose(p.id)}>{p.name}</button>)}
            {!pool.length && <p className="hint">ほかに だれも いないよ</p>}
          </div>
          {!adding ? (
            <button type="button" className="btn dash" onClick={() => setAdding(true)}>＋ あたらしい なまえを つくる</button>
          ) : (
            <div className="row">
              <input className="field" autoFocus aria-label="あたらしい なまえ" value={newName} maxLength={12} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addGuest()} />
              <button type="button" className="btn blue" onClick={addGuest}>とうろく</button>
            </div>
          )}
        </Dialog>
      )}

      {confirm && (
        <Dialog onClose={() => setConfirm(null)} label="かくにん">
          <h2 style={{ fontSize: 26, lineHeight: 1.3 }}>{whoName} の {confirm === 'out' ? 'きろくを' : 'タイムを'}<br />いれるよ</h2>
          <p style={{ fontSize: 18, lineHeight: 1.5 }} className="muted">ログインしているのは <b style={{ color: '#0f1b3d' }}>{me.name}</b> だよ。<br />ほんとうに いい？</p>
          <div style={{ fontSize: 40, fontWeight: 800, textAlign: 'center' }}>{confirm === 'out' ? 'コースアウト' : digitsToDisplay(buf) + ' びょう'}</div>
          <div className="grid2">
            <button type="button" className="btn line" onClick={() => setConfirm(null)}>やめる</button>
            <button type="button" className="btn blue" disabled={busy} onClick={() => record(confirm)}>いれる</button>
          </div>
        </Dialog>
      )}
      {toast}
    </div>
  );
}
