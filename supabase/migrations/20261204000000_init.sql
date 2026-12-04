-- ほどマップ 初期スキーマ（詳細設計書 6章）

-- ========== 表・制約・索引 ==========
create table public.maps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  type text not null
    check (type in ('radial', 'logic_tree', 'why_tree', 'three_split')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index maps_user_id_idx on public.maps (user_id);

create table public.nodes (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps(id) on delete cascade,
  parent_id uuid,
  is_root boolean not null default false,
  content text not null default '' check (char_length(content) <= 1000),
  x double precision,
  y double precision,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 親は同じマップの中だけ（複合外部キー）
  constraint nodes_map_id_id_key unique (map_id, id),
  constraint nodes_parent_fk foreign key (map_id, parent_id)
    references public.nodes (map_id, id) on delete cascade,
  -- 自分自身を親にしない（複合外部キーだけでは防げない）
  constraint nodes_not_self_parent check (parent_id is null or parent_id <> id),
  -- 真ん中は親を持たない
  constraint nodes_root_no_parent check (not (is_root and parent_id is not null)),
  -- 浮いたノード（親なし・真ん中でない）は位置が必須
  constraint nodes_floating_has_position check (
    parent_id is not null or is_root or (x is not null and y is not null)
  )
);
-- 真ん中は1マップに1つだけ
create unique index nodes_one_root_per_map on public.nodes (map_id) where is_root;
create index nodes_map_parent_idx on public.nodes (map_id, parent_id);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  created_at timestamptz not null default now(),
  constraint tags_user_name_key unique (user_id, name)
);

create table public.map_tags (
  map_id uuid not null references public.maps(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (map_id, tag_id)
);
create index map_tags_tag_id_idx on public.map_tags (tag_id);

-- ========== 更新日時のトリガー ==========
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger maps_set_updated_at before update on public.maps
  for each row execute function public.set_updated_at();
create trigger nodes_set_updated_at before update on public.nodes
  for each row execute function public.set_updated_at();

-- ノードが変わったらマップのupdated_atも今にする
create function public.touch_map_from_node() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.maps set updated_at = now()
  where id = coalesce(new.map_id, old.map_id);
  return null;
end;
$$;
create trigger nodes_touch_map after insert or update or delete on public.nodes
  for each row execute function public.touch_map_from_node();

-- ========== 上限のトリガー（要件定義書 7章） ==========
create function public.check_map_limits() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.maps where user_id = new.user_id) >= 10000 then
    raise exception 'LIMIT_MAPS';
  end if;
  if (select count(*) from public.maps
      where user_id = new.user_id and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'LIMIT_MAP_RATE';
  end if;
  return new;
end;
$$;
create trigger maps_limits before insert on public.maps
  for each row execute function public.check_map_limits();

create function public.check_node_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.nodes where map_id = new.map_id) >= 5000 then
    raise exception 'LIMIT_NODES';
  end if;
  return new;
end;
$$;
create trigger nodes_limit before insert on public.nodes
  for each row execute function public.check_node_limit();

create function public.check_tag_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.tags where user_id = new.user_id) >= 200 then
    raise exception 'LIMIT_TAGS';
  end if;
  return new;
end;
$$;
create trigger tags_limit before insert on public.tags
  for each row execute function public.check_tag_limit();

create function public.check_map_tag_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.map_tags where map_id = new.map_id) >= 20 then
    raise exception 'LIMIT_MAP_TAGS';
  end if;
  return new;
end;
$$;
create trigger map_tags_limit before insert on public.map_tags
  for each row execute function public.check_map_tag_limit();

-- ========== RLS（基本設計書 3章） ==========
alter table public.maps enable row level security;
alter table public.nodes enable row level security;
alter table public.tags enable row level security;
alter table public.map_tags enable row level security;

create policy maps_select on public.maps for select to authenticated
  using ((select auth.uid()) = user_id);
create policy maps_insert on public.maps for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy maps_update on public.maps for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy maps_delete on public.maps for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy tags_select on public.tags for select to authenticated
  using ((select auth.uid()) = user_id);
create policy tags_insert on public.tags for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy tags_update on public.tags for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy tags_delete on public.tags for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy nodes_all on public.nodes for all to authenticated
  using (exists (select 1 from public.maps m
                 where m.id = nodes.map_id and m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.maps m
                      where m.id = nodes.map_id and m.user_id = (select auth.uid())));

create policy map_tags_select on public.map_tags for select to authenticated
  using (exists (select 1 from public.maps m
                 where m.id = map_tags.map_id and m.user_id = (select auth.uid())));
create policy map_tags_insert on public.map_tags for insert to authenticated
  with check (
    exists (select 1 from public.maps m
            where m.id = map_tags.map_id and m.user_id = (select auth.uid()))
    and exists (select 1 from public.tags t
                where t.id = map_tags.tag_id and t.user_id = (select auth.uid()))
  );
create policy map_tags_delete on public.map_tags for delete to authenticated
  using (exists (select 1 from public.maps m
                 where m.id = map_tags.map_id and m.user_id = (select auth.uid())));

-- ========== マップ作成の関数 ==========
create function public.create_map(p_type text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_map_id uuid;
  v_root_id uuid;
begin
  insert into public.maps (type) values (p_type) returning id into v_map_id;
  insert into public.nodes (map_id, is_root) values (v_map_id, true)
    returning id into v_root_id;
  if p_type = 'three_split' then
    insert into public.nodes (map_id, parent_id, content, sort_order) values
      (v_map_id, v_root_id, '事実', 0),
      (v_map_id, v_root_id, '気持ち', 1),
      (v_map_id, v_root_id, 'やること', 2);
  end if;
  return v_map_id;
end;
$$;

-- ========== 一覧用のビュー ==========
create view public.map_list with (security_invoker = true) as
select m.id, m.type, m.created_at, m.updated_at, m.deleted_at,
       n.content as root_content
from public.maps m
left join public.nodes n on n.map_id = m.id and n.is_root;

-- 30日後の完全削除（Supabase Cron）は管理画面でpg_cronを有効にしてから別途登録する:
-- select cron.schedule('purge-trash', '0 18 * * *',
--   $$ delete from public.maps where deleted_at < now() - interval '30 days' $$);
