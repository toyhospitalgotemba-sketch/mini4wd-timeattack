import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { useApp } from '../store.jsx';
import { Avatar, PageHead, Photo } from '../components/ui.jsx';
import { formatDateLong, todayStr } from '../lib/format.js';

export function QrImage({ text, size = 96 }) {
  const [src, setSrc] = useState('');
  useEffect(() => { if (text) QRCode.toDataURL(text, { margin: 1, width: size * 3, color: { dark: '#0f1b3d', light: '#ffffff' } }).then(setSrc).catch(() => setSrc('')); else setSrc(''); }, [text, size]);
  return src ? <img src={src} alt="コースのQRコード" width={size} height={size} style={{ borderRadius: 8, border: '2px solid #d6dcf0' }} /> : null;
}

export default function EventDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { byEvent, rsvps, byPlayer, me, mode, tx, api } = useApp();
  const ev = byEvent[id];
  if (!ev) return <><PageHead title="かいさい" back="/schedule" /><p className="hint">みつかりません</p></>;
  const going = rsvps.filter((r) => r.event_id === id).map((r) => byPlayer[r.player_id]).filter(Boolean);
  const iGo = going.some((p) => p.id === me.id);
  return (
    <>
      <PageHead title={tx('かいさい じょうほう', '開催情報')} back="/schedule" right={mode === 'adult' ? <Link className="btn sm line" to={`/events/${id}/edit`}>変更</Link> : null} />
      <div className="card">
        <div className="kv"><span>{tx('ひにち', '日付')}</span><span>{formatDateLong(ev.event_date)}</span></div>
        <div className="kv"><span>{tx('じかん', '時間')}</span><span>{ev.time_text || '—'}</span></div>
        <div className="kv"><span>{tx('ばしょ', '場所')}</span><span>{ev.place || '—'}</span></div>
        <div className="kv"><span>コース</span><span>{ev.course_name || tx('みてい', '未定')}</span></div>
      </div>
      {ev.course_image_url && <Photo src={ev.course_image_url} wide />}
      {ev.course_url && (
        <div className="row">
          <a className="btn blue grow" style={{ minHeight: 88, fontSize: 20 }} href={ev.course_url} target="_blank" rel="noreferrer">コースの<br />{tx('リンクを ひらく', 'リンクを開く')}</a>
          <QrImage text={ev.course_url} />
        </div>
      )}
      {!ev.course_url && !ev.course_image_url && <p className="hint">{tx('コースは まだ とうろくされていないよ', 'コースは未登録です')}</p>}
      <div className="col">
        <div className="label" style={{ fontSize: 15 }}>{(ev.event_date < todayStr() || (ev.event_date === todayStr() && new Date().getHours() >= 9)) ? tx('さんか にんずう', '参加人数') : tx('さんか よてい にんずう', '参加予定人数')}　{going.length}{tx('にん', '人')}</div>
        <div className="row wrap" style={{ gap: 6 }}>
          {going.map((p) => <span key={p.id} className="row" style={{ background: '#e6edff', color: '#1e50d2', fontWeight: 800, padding: '4px 12px 4px 4px', borderRadius: 999, gap: 6 }}><Avatar name={p.name} size={24} />{p.name}</span>)}
        </div>
        <button type="button" className={'btn ' + (iGo ? 'gray' : 'line')} onClick={() => api.act((b) => b.toggleRsvp(id, me.id, !iGo))}>{iGo ? tx('さんかを やめる', '参加を取り消す') : tx('さんかする！', '参加する')}</button>
      </div>
      <div className="grid2">
        <Link className="btn line" to={`/display?event=${id}`}>{tx('けっかを みる', '結果を見る')}</Link>
        {ev.is_live
          ? <Link className="btn" to="/input">{tx('タイムを いれる', 'タイム入力')}</Link>
          : mode === 'adult'
            ? <button type="button" className="btn" onClick={async () => { await api.act((b) => b.setLive(id)); nav('/input'); }}>開催を始める</button>
            : <span className="btn gray" aria-disabled="true">まだ はじまってないよ</span>}
      </div>
    </>
  );
}
