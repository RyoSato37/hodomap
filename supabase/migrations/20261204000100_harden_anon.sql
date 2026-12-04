-- ログインしていない人（anon）からは、表にも関数にも一切触れないようにする（RLSに加えた二重の守り）
revoke all on public.maps, public.nodes, public.tags, public.map_tags, public.map_list from anon;
revoke execute on function public.create_map(text) from public, anon;
grant execute on function public.create_map(text) to authenticated;
