-- デモ用レースの準備
-- events と players に is_demo 列を足す。デモの開催・名前は年間ランキングや実際の走行会に出ない
alter table public.events add column if not exists is_demo boolean not null default false;
alter table public.players add column if not exists is_demo boolean not null default false;

-- デモ用レースを1件作る（今日の日付、開催中にする）
insert into public.events (event_date, time_text, place, course_name, is_demo, is_live)
select current_date, '9:00〜11:30', 'デモ', 'デモコース', true, true
where not exists (select 1 from public.events where is_demo);

-- 他の開催の「開催中」を外して、デモだけ開催中にする
update public.events set is_live = false where not is_demo and is_live;
update public.events set is_live = true where is_demo;

select event_date, place, course_name, is_demo, is_live from public.events where is_demo;
