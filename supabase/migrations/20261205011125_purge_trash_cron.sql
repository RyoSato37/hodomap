-- ゴミ箱に入って30日を過ぎたマップを、毎日完全に削除する（詳細設計書 6章「30日後の完全削除」）
-- ノードとタグのつなぎは連鎖削除で一緒に消える
create extension if not exists pg_cron with schema pg_catalog;

-- 毎日 18:00 UTC（日本時間 3:00）。同じ名前のジョブがあれば上書きされる
select cron.schedule(
  'purge-trash',
  '0 18 * * *',
  $$ delete from public.maps where deleted_at < now() - interval '30 days' $$
);
