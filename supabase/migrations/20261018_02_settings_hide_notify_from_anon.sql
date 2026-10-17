-- =====================================================================
-- 2026-10-18 是正: フォーム通知先メールを公開側（anon）から読めなくする
--               ＋ 高知の通知先を登録
--
-- 背景:
--   settings は公開サイト表示のため anon が全行を読める（anon_select_settings
--   using true）。フォーム通知先 form_notify_to を県連ごとに登録すると、
--   そのメールアドレスが誰でも REST API で読めてしまう。
--   通知先は Edge Function（サービスロール）だけが読めばよいので、
--   anon からは通知関係のキーを見えなくする。
--
-- 内容:
--   1. anon 向けに RESTRICTIVE ポリシーを追加し、form_notify_to /
--      form_notify_function_url の行を除外する（既存の anon_select_settings は
--      触らない。RESTRICTIVE は既存の許可ポリシーと AND で効く）
--   2. 高知の form_notify_to に kochi@sanseito.jp を登録（既にあれば変更しない）
--   ログイン済み管理者（自県連）の読み書きは従来どおり。
--
-- 安全性:
--   何度実行しても同じ結果になる（冪等）。
--
-- 適用方法:
--   Supabase ダッシュボード → SQL Editor に貼り付けて実行。
-- =====================================================================

drop policy if exists zz_anon_hide_notify_settings on public.settings;
create policy zz_anon_hide_notify_settings
    on public.settings
    as restrictive
    for select
    to anon
    using (key not in ('form_notify_to', 'form_notify_function_url'));

insert into public.settings (kenren_id, key, value)
select k.id, 'form_notify_to', 'kochi@sanseito.jp'
from public.kenren k
where k.slug = 'kochi'
on conflict (kenren_id, key) do nothing;
