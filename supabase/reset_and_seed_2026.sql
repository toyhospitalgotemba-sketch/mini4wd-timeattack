-- ミニ四駆タイムアタック 初期化＋2026年度の開催登録
-- Supabase の SQL Editor に丸ごと貼り付けて1回だけ実行してください。
-- テストの名前・マシン・写真・タイム・参加情報をすべて消し、
-- 2026年度（2026年4月〜2027年3月）の開催11件だけを入れ直します。
-- ※音楽（tracks）と設定（app_settings）は消しません。

begin;

-- 記録・参加・マシン・名前をすべて消す
delete from public.attempts;
delete from public.event_rsvps;
delete from public.machines;
delete from public.players;

-- アプリ用のログインアカウントも消す（同じ名前で新しく登録し直せるように）
delete from auth.users where email like '%@mini4wd-app.example.com';

-- アップロードされた写真を消す（音楽ファイルは残す）
delete from storage.objects
 where bucket_id = 'app-images'
   and name not like 'music/%';

-- 開催を入れ直す（既に入っている分も消してから入れ直すので、何度実行しても同じになります）
delete from public.events;

insert into public.events (event_date, time_text, place, course_name) values
  ('2026-05-03', '9:00〜11:30',  '富士見原集会所', ''),
  ('2026-05-31', '9:00〜11:30',  '富士見原集会所', ''),
  ('2026-07-05', '9:00〜11:30',  '富士見原集会所', ''),
  ('2026-08-02', '9:00〜11:30',  '富士見原集会所', ''),
  ('2026-08-30', '9:00〜11:30',  '富士見原集会所', ''),
  ('2026-10-04', '9:00〜11:30',  '富士見原集会所', ''),
  ('2026-11-01', '9:00〜11:30',  '富士見原集会所', ''),
  ('2026-11-28', '10:00〜14:00', '御殿場市民交流センターふじざくら', '富士スピードウェイ'),
  ('2026-11-29', '9:00〜11:30',  '富士見原集会所', ''),
  ('2027-01-31', '9:00〜11:30',  '富士見原集会所', ''),
  ('2027-03-07', '9:00〜11:30',  '富士見原集会所', '');

commit;

-- 確認用（実行後に件数が表示されます）
select
  (select count(*) from public.players)     as players,
  (select count(*) from public.machines)    as machines,
  (select count(*) from public.attempts)    as attempts,
  (select count(*) from public.event_rsvps) as rsvps,
  (select count(*) from public.events)      as events;
