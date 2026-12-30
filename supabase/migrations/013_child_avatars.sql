-- 无记录表示尚未迁移，空值表示家长主动恢复姓名。
begin;
create table if not exists public.child_avatars (
  child_id uuid primary key references public.children(id) on delete cascade,
  choice text check (octet_length(choice) <= 262144 and
    (choice ~ '^[0-9]{1,4}$' or choice ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$'))
);
alter table public.child_avatars enable row level security;
revoke all on public.child_avatars from public, anon, authenticated;
grant select, insert, update on public.child_avatars to authenticated;
drop policy if exists own_child_avatar on public.child_avatars;
create policy own_child_avatar on public.child_avatars for all to authenticated
  using (exists (select 1 from public.children c where c.id = child_id and c.parent_id = auth.uid()))
  with check (exists (select 1 from public.children c where c.id = child_id and c.parent_id = auth.uid()));
commit;
