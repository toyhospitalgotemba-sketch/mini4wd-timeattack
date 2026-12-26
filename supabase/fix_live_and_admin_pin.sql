create extension if not exists pgcrypto;

-- 開催中を切り替える命令に条件を付ける
create or replace function public.set_live_event(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.events
     set is_live = false
   where id <> p_id;

  update public.events
     set is_live = true
   where id = p_id;
end;
$$;

grant execute on function public.set_live_event(uuid) to anon, authenticated;

-- 主催者の番号を、ほかの端末でも同じになる形で保存する
create table if not exists public.app_settings (
  key text primary key,
  value text not null
);

alter table public.app_settings enable row level security;

insert into public.app_settings (key, value)
values ('admin_pin_hash', '$6$901ab66c070d10b4$fhce7.DcA9jYLaW.fbFssPPIrEXxQOx5p5YMg.jAq2n7PjuFec7T0XshzSdaSK9YcM9AlL9Hwyhnsax.VZwwO1')
on conflict (key) do nothing;

create or replace function public.verify_admin_pin(p_pin text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.app_settings
     where key = 'admin_pin_hash'
       and value = crypt(p_pin, value)
  );
$$;

create or replace function public.change_admin_pin(p_current text, p_new text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_new !~ '^[0-9]{4}$' then
    return false;
  end if;

  update public.app_settings
     set value = crypt(p_new, gen_salt('bf'))
   where key = 'admin_pin_hash'
     and value = crypt(p_current, value);

  return found;
end;
$$;

grant execute on function public.verify_admin_pin(text) to anon, authenticated;
grant execute on function public.change_admin_pin(text, text) to anon, authenticated;

select 'ok' as result;
