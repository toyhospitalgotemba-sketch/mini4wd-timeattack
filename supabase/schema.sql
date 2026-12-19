-- ミニ四駆タイムアタック: Supabase セットアップ用SQL
-- Supabase の SQL Editor に丸ごと貼り付けて実行してください。

create extension if not exists pgcrypto;

-- ───────── テーブル ─────────
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,   -- ログインできる人。ゲストは null
  name text not null unique,
  is_guest boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.machines (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.players(id) on delete cascade,
  name text not null,
  photo_url text,
  parts jsonb not null default '{}'::jsonb,   -- {chassis, motor, tire, roller}
  comment text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  event_date date not null,
  time_text text not null default '',
  place text not null default '',
  course_name text not null default '',
  course_url text,
  course_image_url text,
  is_live boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  machine_id uuid references public.machines(id) on delete set null,
  time_ms integer check (time_ms is null or time_ms > 0),
  course_out boolean not null default false,
  entered_by uuid references public.players(id) on delete set null,   -- 実際に入力した人
  voided boolean not null default false,                               -- 取り消し（記録は残す）
  created_at timestamptz not null default now(),
  check ((course_out and time_ms is null) or (not course_out and time_ms is not null))
);
create index if not exists attempts_event_idx on public.attempts(event_id);
create index if not exists attempts_player_idx on public.attempts(player_id);

create table if not exists public.event_rsvps (
  event_id uuid not null references public.events(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  primary key (event_id, player_id)
);

create table if not exists public.app_settings (
  key text primary key,
  value text not null
);
-- おとなモードに切り替えるときの4けたPIN。あとで変えてください。
insert into public.app_settings(key, value) values ('adult_pin', '1234') on conflict do nothing;

-- ───────── 関数 ─────────
-- ログインした人のプレイヤーを作る。同じ名前のゲストがいれば引き継ぐ。
create or replace function public.claim_or_create_player(p_name text)
returns public.players language plpgsql security definer set search_path = public as $$
declare r public.players;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into r from public.players where user_id = auth.uid();
  if found then return r; end if;
  select * into r from public.players where name = p_name and user_id is null;
  if found then
    update public.players set user_id = auth.uid(), is_guest = false where id = r.id returning * into r;
    return r;
  end if;
  insert into public.players(user_id, name, is_guest, created_by)
  values (auth.uid(), p_name, false, auth.uid()) returning * into r;
  return r;
end $$;

-- 「いま開催中」の開催を1つだけにする
create or replace function public.set_live_event(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.events set is_live = (id = p_id);
$$;

-- ───────── RLS（行レベルセキュリティ） ─────────
alter table public.players enable row level security;
alter table public.machines enable row level security;
alter table public.events enable row level security;
alter table public.attempts enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.app_settings enable row level security;

-- 読むのは誰でもOK（大型モニターはログインなしで表示するため）
create policy players_read on public.players for select using (true);
create policy machines_read on public.machines for select using (true);
create policy events_read on public.events for select using (true);
create policy attempts_read on public.attempts for select using (true);
create policy rsvps_read on public.event_rsvps for select using (true);
create policy settings_read on public.app_settings for select to authenticated using (true);

-- プレイヤー: ゲスト（ログインしない友達）は誰でも作れる。自分の情報は自分だけ変えられる。
create policy players_insert_guest on public.players for insert to authenticated
  with check (is_guest = true and user_id is null and created_by = auth.uid());
create policy players_update_self on public.players for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- マシン: 持ち主（本人、または本人がつくったゲスト）だけ追加・変更・削除できる
create policy machines_insert on public.machines for insert to authenticated with check (
  exists (select 1 from public.players p where p.id = owner_id and (p.user_id = auth.uid() or p.created_by = auth.uid())));
create policy machines_update on public.machines for update to authenticated using (
  exists (select 1 from public.players p where p.id = owner_id and (p.user_id = auth.uid() or p.created_by = auth.uid())));
create policy machines_delete on public.machines for delete to authenticated using (
  exists (select 1 from public.players p where p.id = owner_id and (p.user_id = auth.uid() or p.created_by = auth.uid())));

-- 開催: ログインしていれば追加・変更できる（画面側で「おとなモード」のPINが必要）
create policy events_write on public.events for all to authenticated using (true) with check (true);

-- 記録: ログインしていれば追加できる。取り消し（voided）も更新で行う。削除はできない。
create policy attempts_insert on public.attempts for insert to authenticated with check (true);
create policy attempts_update on public.attempts for update to authenticated using (true) with check (true);

create policy rsvps_write on public.event_rsvps for all to authenticated using (true) with check (true);

-- ───────── 画像の保存場所（Storage） ─────────
insert into storage.buckets (id, name, public) values ('app-images', 'app-images', true) on conflict do nothing;
create policy "app-images read" on storage.objects for select using (bucket_id = 'app-images');
create policy "app-images upload" on storage.objects for insert to authenticated with check (bucket_id = 'app-images');
create policy "app-images update" on storage.objects for update to authenticated using (bucket_id = 'app-images');

-- ───────── リアルタイム（モニターに自動で反映） ─────────
alter publication supabase_realtime add table public.players, public.machines, public.events, public.attempts, public.event_rsvps;
