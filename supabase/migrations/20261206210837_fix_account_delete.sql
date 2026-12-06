-- アカウント削除が「permission denied for table maps」で失敗する問題を直す（2026-12-07）
--
-- 何が起きていたか：
--   アカウント削除では、Supabaseの認証の係（supabase_auth_admin）が auth.users の行を消す。
--   連鎖で maps → nodes が消えると、nodes のトリガー touch_map_from_node が動き、
--   「マップの更新日を今にする」ために maps を書き換えようとする。
--   この関数は呼んだ側の権限で動くので、maps を書き換える権限のない認証の係で止められていた。
--   （連鎖で消えたときのトリガーは、外側の削除の終わりにまとめて動くので、
--    「連鎖の途中かどうか」で分けることはできない）
--
-- 直し方：
--   関数を持ち主（postgres）の権限で動かす（security definer）。
--   やることは「ノードが属するマップの更新日を今にする」だけで、どのノードに対して動くかは
--   nodes のRLSで本人のものに限られている。連鎖で消えたときはマップがもう無いので0行になるだけ。
--   search_path は空のまま（関数の中は public.maps と完全な名前で書く）。
create or replace function public.touch_map_from_node()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.maps set updated_at = now()
  where id = coalesce(new.map_id, old.map_id);
  return null;
end;
$$;

-- 画面（API）から直接呼べないようにする。トリガーとして動くのには、この権限はいらない
revoke all on function public.touch_map_from_node() from public, anon, authenticated;
