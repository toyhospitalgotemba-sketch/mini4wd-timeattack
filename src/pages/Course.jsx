import { useState } from 'react';
import { useApp } from '../store.jsx';
import { PageHead } from '../components/ui.jsx';
import { QrImage } from './EventDetail.jsx';
import { COURSE_LENGTH, COURSE_PAGE_NAME, COURSE_PAGE_URL } from '../lib/config.js';
import { COURSE_IMAGE } from '../lib/courseImage.js';

/** 今日のコース（田村さんのコース全体図・QR・アプリ内ページ表示） */
export default function Course() {
  const { liveEvent: ev } = useApp();
  const [showPage, setShowPage] = useState(false);
  const url = ev?.course_url || COURSE_PAGE_URL;
  const name = ev?.course_name || COURSE_PAGE_NAME;
  const img = ev?.course_image_url || (!ev?.course_url ? COURSE_IMAGE : null);
  return (
    <>
      <PageHead title="コース" back="/" />
      <div className="label">{name}{!ev?.course_url && <span className="hint" style={{ marginLeft: 10 }}>{COURSE_LENGTH}</span>}</div>
      {!url && !img && <p className="hint">コースのURL未設定</p>}
      {(url || img) && (
        <div className="course-phone-frame">
          {showPage && url
            ? <iframe title="コース" src={url} loading="lazy" referrerPolicy="no-referrer" />
            : img
              ? <img src={img} alt="コース全体図" />
              : <iframe title="コース" src={url} loading="lazy" referrerPolicy="no-referrer" />}
        </div>
      )}
      {url && (showPage
        ? <button type="button" className="btn blue big" onClick={() => setShowPage(false)}>‹ コース図に もどる</button>
        : <button type="button" className="btn blue big" onClick={() => setShowPage(true)}>ページを開く</button>)}
      {url && (
        <div className="card" style={{ alignItems: 'center', textAlign: 'center' }}>
          <QrImage text={url} size={180} />
          <div className="hint">QRを よみとると スマホで このコースが開くよ</div>
          <a href={url} target="_blank" rel="noreferrer" style={{ color: 'var(--blue)', fontWeight: 800 }}>新しいタブで開く ↗</a>
        </div>
      )}
    </>
  );
}
