-- 名前の変更・候補から消すための追加SQL
-- Supabase の SQL Editor に貼り付けて1回実行してください。
-- hidden: true の人はログイン画面・タイム入力の名前候補に出なくなります（過去の記録はそのまま残ります）。
-- login_name: 名前を変えても元の名前でログインできるよう、最初の名前を残します。

alter table public.players add column if not exists hidden boolean not null default false;
alter table public.players add column if not exists login_name text;

-- 自分が作ったゲストの名前も変更・非表示にできるようにする（自分の分は既存ポリシーで可能）
drop policy if exists players_update_created_guest on public.players;
create policy players_update_created_guest on public.players for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());
