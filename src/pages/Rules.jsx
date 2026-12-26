import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { ModeToggle, PageHead } from '../components/ui.jsx';

const SOURCE = 'https://tamiya.com/japan/mini4wd/regulation.html';

const KID = [
  ['4りんくどうで はしる', 'マシンは ぜんぶの タイヤで はしる 4WD。'],
  ['おおきさと おもさを チェック', 'はば 105mm いか、ながさ 165mm いか、たかさ 70mm いか。おもさは 90g いじょう（でんち・モーター ふくむ）。'],
  ['そっと スタート', 'スイッチを いれて、タイヤを うかせて もつ。あいずで そっと おく。おして スタートは ダメ！'],
  ['コースアウトしたら リタイヤ', 'コースを とびだしたり ひっくりかえったら その ばしょで おしまい。もどれないよ。ボディが はずれても リタイヤ。'],
  ['フェアプレイ', 'ほかの人や コースを きずつける かいぞうは ダメ。ずるを しない、さいごまで たのしく！'],
];

const SPEC = [['最大幅', '105mm以下'], ['全長', '165mm以下'], ['全高', '70mm以下'], ['最低地上高', '1mm以上'], ['最低重量', '90g以上（電池・モーター含む）'], ['タイヤ直径', '22〜35mm'], ['タイヤ幅', '8〜26mm']];
const ADULT = [
  ['改造', ['<b>OK</b>：元の形を残す穴あけ・切断など。タミヤ製部品の追加。', '<b>NG</b>：形を大きく変える改造、自作ボディ・シャーシ、ハンダ付け。', '<b>NG</b>：コース・人・他の車を傷つける形状、グリスが飛び散る改造。', 'ギヤは軽量化の穴あけとベアリング追加のみ可。']],
  ['モーター・電池', ['シャーシごとに使えるモーターが決まっている。', 'モーターの分解・巻き線変更などは不可。', '電池は単3形2本、市販のまま。タミヤ製が基本。ラベルが破れた電池は不可。']],
  ['レース進行', ['<b>スタート</b>：スイッチON、タイヤを空転させた状態で持ち、合図で置く。手で押す発進は不可。', '<b>リタイヤ</b>：コースアウト・転倒・フェンス越え（他レーン進入）・ボディ脱落は、その場でリタイヤ。復帰はできない。', '後続車に追いつかれ、走行を妨げると役員が判断した場合もリタイヤ。', '<b>ゴール</b>：車がゴールラインに届いた瞬間。']],
  ['失格になること', ['他の車・人・コースを傷つける改造。', '車検後に別の改造をして出走する。', '走行妨害、審判の指示に従わない。', 'フライング、手で押してのスタート。', 'その他、フェアプレイに反する行為。']],
  ['2026年の特別ルール', ['ローラーの個数制限なし。', '回転するマスダンパーの取り付け位置の制限なし。']],
];

export default function Rules() {
  const { mode, me } = useApp();
  return (
    <>
      <div style={{ paddingRight: 52 }}>
        <PageHead
          title={mode === 'kid' ? 'ミニ四駆の ルール' : 'ミニ四駆 走行ルール'}
          right={<Link to={me ? '/machines' : '/login'} className="rules-close" aria-label="ルールを閉じる">×</Link>}
        />
      </div>
      {mode === 'kid' ? (
        <div className="col" style={{ gap: 12 }}>
          {KID.map(([t, b], i) => (
            <div key={t} className="card" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 18 }}>
              <span style={{ width: 40, height: 40, flex: 'none', borderRadius: 20, background: '#ffd400', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 800 }}>{i + 1}</span>
              <div className="col" style={{ gap: 4 }}><div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.2 }}>{t}</div><div style={{ fontSize: 17, lineHeight: 1.5 }}>{b}</div></div>
            </div>
          ))}
        </div>
      ) : null}
      <div className="col" style={{ gap: 12 }}>
          <div className="sechead">くわしい ルール（おとなの人も 見てね）</div>
          <div className="card"><div className="label">車検の基本（全シャーシ共通）</div>
            {SPEC.map(([a, b]) => <div key={a} className="kv" style={{ fontSize: 15 }}><span>{a}</span><span>{b}</span></div>)}</div>
          {ADULT.map(([t, items]) => (
            <div key={t} className="card"><div className="label">{t}</div>
              {items.map((h, i) => <div key={i} style={{ fontSize: 15, lineHeight: 1.5 }} dangerouslySetInnerHTML={{ __html: '・' + h }} />)}</div>
          ))}
          <div className="card" style={{ background: '#e6edff', borderColor: '#e6edff' }}>
            <div style={{ fontSize: 14, lineHeight: 1.5 }}>これはタミヤ公認競技会規則の要約です。ジャンプ時の扱いは該当ページに記載がありません。この走行会のルールは主催者が決めます。このアプリの「コースアウト」ボタンは、規則上の「リタイヤ」にあたります。</div>
            <a href={SOURCE} target="_blank" rel="noreferrer" style={{ fontSize: 15, fontWeight: 800, color: '#1e50d2' }}>出典：タミヤ ミニ四駆公認競技会規則</a>
          </div>
        </div>
    </>
  );
}
