-- 音楽機能の追加（SQL Editor で 1回だけ実行）
create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.tracks enable row level security;
drop policy if exists "tracks read" on public.tracks;
drop policy if exists "tracks write" on public.tracks;
create policy "tracks read" on public.tracks for select using (true);
create policy "tracks write" on public.tracks for all to authenticated using (true) with check (true);
grant select on public.tracks to anon, authenticated;
grant insert, update, delete on public.tracks to authenticated;

-- 音楽ファイルを入れる場所（mp3 OK）
drop policy if exists "app-images upload" on storage.objects;
create policy "app-images upload" on storage.objects for insert to authenticated with check (bucket_id = 'app-images');

-- はじめの10曲
insert into public.tracks (title, url, sort)
select v.title, v.url, v.sort from (values
 ('スタートダッシュ','/music/track01.mp3',1),
 ('ストレートフルスロットル','/music/track02.mp3',2),
 ('ハイスピードコーナー','/music/track03.mp3',3),
 ('ターボチャージ','/music/track04.mp3',4),
 ('ジャンプセクション','/music/track05.mp3',5),
 ('ゴールラインへ','/music/track06.mp3',6),
 ('ナイトサーキット','/music/track07.mp3',7),
 ('ライバルバトル','/music/track08.mp3',8),
 ('サンデーレース','/music/track09.mp3',9),
 ('チャンピオンロード','/music/track10.mp3',10)
) as v(title,url,sort)
where not exists (select 1 from public.tracks);
