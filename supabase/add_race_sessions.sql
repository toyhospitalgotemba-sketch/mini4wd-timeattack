-- スタート画面とカメラ計測画面の連携用テーブル
-- スタート画面で名前を選んで準備すると1行入り、カメラ画面がそれを見て待ち受けに入る
create table if not exists public.race_sessions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid,
  player_id uuid,
  status text not null default 'armed', -- armed | running | done | cancelled
  time_ms integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.race_sessions enable row level security;

drop policy if exists race_sessions_select on public.race_sessions;
create policy race_sessions_select on public.race_sessions for select using (true);

drop policy if exists race_sessions_insert on public.race_sessions;
create policy race_sessions_insert on public.race_sessions for insert with check (true);

drop policy if exists race_sessions_update on public.race_sessions;
create policy race_sessions_update on public.race_sessions for update using (true) with check (true);

grant select, insert, update on public.race_sessions to anon, authenticated;

-- リアルタイム配信を有効化（既に入っていればエラーになるので、その場合は無視してよい）
alter publication supabase_realtime add table public.race_sessions;
