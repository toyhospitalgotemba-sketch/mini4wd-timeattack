import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { PageHead, PhotoPicker } from '../components/ui.jsx';
import { PART_LABELS, canEditMachine } from './MachineDetail.jsx';

export default function MachineForm() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { byMachine, byPlayer, me, api, tx } = useApp();
  const ex = id ? byMachine[id] : null;
  const ownerId = ex?.owner_id || sp.get('owner') || me.id;
  const owner = byPlayer[ownerId];
  const [name, setName] = useState(ex?.name || '');
  const [photo, setPhoto] = useState(ex?.photo_url || null);
  const [parts, setParts] = useState(ex?.parts || {});
  const [comment, setComment] = useState(ex?.comment || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (ex && !canEditMachine(me, owner)) return <><PageHead title="マシン" back="" /><p className="hint">じぶんの マシンだけ へんしゅう できるよ</p></>;

  const save = async () => {
    setBusy(true); setErr('');
    try {
      const m = await api.act(async (b) => {
        let url = photo;
        if (photo instanceof Blob) url = await b.uploadImage(photo, 'machines');
        const body = { name: name.trim(), photoUrl: url || null, parts, comment };
        return ex ? b.updateMachine(ex.id, body) : b.createMachine({ ownerId, ...body });
      });
      nav(`/machines/${m.id}`, { replace: true });
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm('このマシンを消します。記録は残ります。いいですか？')) return;
    await api.act((b) => b.deleteMachine(ex.id)); nav('/machines', { replace: true });
  };
  return (
    <>
      <PageHead title={ex ? tx('マシンを なおす', 'マシンを編集') : tx('あたらしい マシン', '新しいマシン')} back="" />
      {owner && ownerId !== me.id && <p className="hint">{owner.name} の マシンを とうろくします</p>}
      <div className="col"><label className="label" htmlFor="mn">{tx('マシンの なまえ', 'マシンの名前')}</label><input id="mn" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="ブルースパーク" /></div>
      <PhotoPicker value={photo} onChange={setPhoto} label={tx('しゃしんを とる', '写真を撮る・選ぶ')} />
      <div className="card"><div className="label" style={{ fontSize: 15 }}>{tx('パーツ（かいても かかなくても OK）', 'パーツ（任意）')}</div>
        {PART_LABELS.map(([k, l]) => (
          <div className="col" key={k} style={{ gap: 4 }}><label className="hint" htmlFor={'p' + k}>{l}</label>
            <input id={'p' + k} className="field sm" value={parts[k] || ''} onChange={(e) => setParts({ ...parts, [k]: e.target.value })} /></div>
        ))}</div>
      <div className="col"><label className="label" style={{ fontSize: 15 }} htmlFor="cm">{tx('ひとこと', 'ひとこと')}</label><textarea id="cm" className="field" value={comment} onChange={(e) => setComment(e.target.value)} /></div>
      {err && <div className="err">{err}</div>}
      <button type="button" className="btn big" disabled={busy || !name.trim()} onClick={save}>{tx('とうろくする！', '保存')}</button>
      {ex && <button type="button" className="btn out sm" onClick={remove}>{tx('このマシンを けす', 'このマシンを削除')}</button>}
    </>
  );
}
