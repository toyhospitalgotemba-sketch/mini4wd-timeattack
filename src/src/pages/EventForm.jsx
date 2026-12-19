import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { ModeToggle, PageHead, PhotoPicker } from '../components/ui.jsx';
import { decodeQrFromFile } from '../lib/images.js';
import { todayStr } from '../lib/format.js';

export default function EventForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const { byEvent, api, mode } = useApp();
  const ex = id ? byEvent[id] : null;
  const [f, setF] = useState(() => ({
    event_date: ex?.event_date || todayStr(), time_text: ex?.time_text ?? '13:00〜16:00', place: ex?.place || '',
    course_name: ex?.course_name || '', course_url: ex?.course_url || '',
  }));
  const [image, setImage] = useState(ex?.course_image_url || null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const qrRef = useRef(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  if (mode !== 'adult') return <><PageHead title="開催の追加" back="" /><p className="hint">おとなモードで使えます。ホームの「おとな」に切り替えてください。</p><ModeToggle /></>;

  const scan = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    setMsg('QRを読み取り中…');
    try {
      const text = await decodeQrFromFile(file);
      if (text) { setF((s) => ({ ...s, course_url: text })); setMsg('QRを読み取りました。'); }
      else setMsg('QRを読み取れませんでした。もう少し大きく写して、もう一度どうぞ。');
    } catch (err) { setMsg(err.message); }
  };
  const save = async () => {
    setBusy(true);
    try {
      const saved = await api.act(async (b) => {
        let img = image;
        if (image instanceof Blob) img = await b.uploadImage(image, 'courses');
        return b.saveEvent({ ...(ex ? { id: ex.id } : {}), ...f, course_url: f.course_url.trim() || null, course_image_url: img || null });
      });
      nav(`/events/${saved.id}`, { replace: true });
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm('この開催と、記録もぜんぶ消えます。いいですか？')) return;
    await api.act((b) => b.deleteEvent(ex.id)); nav('/schedule', { replace: true });
  };
  return (
    <>
      <PageHead title={ex ? '開催の編集' : '開催の追加'} back="" />
      <div className="grid2">
        <div className="col"><label className="label" style={{ fontSize: 15 }} htmlFor="d">日付</label><input id="d" type="date" className="field sm" value={f.event_date} onChange={set('event_date')} /></div>
        <div className="col"><label className="label" style={{ fontSize: 15 }} htmlFor="t">時間</label><input id="t" className="field sm" value={f.time_text} onChange={set('time_text')} placeholder="13:00〜16:00" /></div>
      </div>
      <div className="col"><label className="label" style={{ fontSize: 15 }} htmlFor="p">場所</label><input id="p" className="field sm" value={f.place} onChange={set('place')} placeholder="○○サーキット" /></div>
      <div className="col"><label className="label" style={{ fontSize: 15 }} htmlFor="c">コース名</label><input id="c" className="field sm" value={f.course_name} onChange={set('course_name')} placeholder="タムラコース" /></div>
      <div className="col">
        <div className="label" style={{ fontSize: 15 }}>コースの取り込み</div>
        <div className="grid2">
          <button type="button" className="btn blue sm" onClick={() => qrRef.current?.click()}>QRを読み取る（画像）</button>
          <span className="hint" style={{ alignSelf: 'center' }}>QRのスクショか写真を選びます</span>
        </div>
        <input ref={qrRef} type="file" accept="image/*" hidden onChange={scan} />
        <input className="field sm" value={f.course_url} onChange={set('course_url')} placeholder="または コースのURLを貼る https://…" inputMode="url" />
        {msg && <p className="hint">{msg}</p>}
      </div>
      <div className="col">
        <div className="label" style={{ fontSize: 15 }}>コース画像（あれば）</div>
        <PhotoPicker value={image} onChange={setImage} label="画像を選ぶ・撮る" wide />
      </div>
      <button type="button" className="btn big" disabled={busy || !f.event_date} onClick={save}>この内容で保存</button>
      {ex && <button type="button" className="btn out sm" onClick={remove}>この開催を削除</button>}
    </>
  );
}
