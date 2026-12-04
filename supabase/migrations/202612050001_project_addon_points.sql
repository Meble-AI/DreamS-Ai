begin;

create table if not exists public.project_addon_unlocks (
  user_id uuid not null,
  project_id text not null,
  design_hash text not null check (design_hash ~ '^[a-f0-9]{64}$'),
  addon text not null check (addon in ('estimate', 'workshop')),
  image_hash text check (image_hash ~ '^[a-f0-9]{64}$'),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, project_id, design_hash, addon)
);
alter table public.project_addon_unlocks enable row level security;
revoke all on public.project_addon_unlocks from public, anon, authenticated;
grant select on public.project_addon_unlocks to service_role;

create or replace function public.unlock_project_addon_points(
  p_user_id uuid, p_email text, p_project_id text, p_design_hash text,
  p_addon text, p_image_hash text, p_legacy_estimate boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  balance integer;
  cost integer;
begin
  cost := case p_addon when 'estimate' then 2 when 'workshop' then 4 end;
  if cost is null or p_user_id is null or p_email is null
      or not exists (select 1 from public.projects where id::text = p_project_id and user_email = p_email) then
    return jsonb_build_object('status', 'invalid');
  end if;

  select coalesce(credits, 0) into balance
    from public.profiles where email = lower(p_email) for update;
  if not found then
    return jsonb_build_object('status', 'no_profile');
  end if;

  if exists (select 1 from public.project_addon_unlocks
      where user_id = p_user_id and project_id = p_project_id and design_hash = p_design_hash and addon = p_addon) then
    return jsonb_build_object('status', 'already_unlocked', 'credits', balance);
  end if;

  if p_addon = 'workshop' and not coalesce(p_legacy_estimate, false)
      and not exists (select 1 from public.project_addon_unlocks
        where user_id = p_user_id and project_id = p_project_id and design_hash = p_design_hash and addon = 'estimate') then
    return jsonb_build_object('status', 'needs_estimate', 'credits', balance);
  end if;

  if balance < cost then
    return jsonb_build_object('status', 'insufficient', 'credits', balance);
  end if;

  update public.profiles set credits = balance - cost where email = lower(p_email);
  insert into public.project_addon_unlocks (user_id, project_id, design_hash, addon, image_hash)
    values (p_user_id, p_project_id, p_design_hash, p_addon, p_image_hash);
  return jsonb_build_object('status', 'unlocked', 'credits', balance - cost);
end;
$$;

revoke all on function public.unlock_project_addon_points(uuid, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.unlock_project_addon_points(uuid, text, text, text, text, text, boolean) to service_role;

commit;
