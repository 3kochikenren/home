-- =====================================================================
-- 2026-10-18 是正: settings の key 単独一意制約（settings_key_key）を外す
--
-- 背景:
--   settings は元々 id が主キー、key に UNIQUE（settings_key_key）が付いた
--   単一県連用のテーブルだった。20260911_04 で (kenren_id, key) の一意制約
--   settings_kenren_key_unique を追加したが、04 は「key が主キー」という
--   誤った前提だったため、key 単独の UNIQUE が外されずに残った。
--   その結果、ある県連（例: 高知）が登録済みの設定名を別の県連（例: 愛媛）が
--   新規保存すると duplicate key エラーで拒否されていた。
--
-- 内容:
--   settings_key_key だけを外す。(kenren_id, key) の一意制約は残すので、
--   同じ県連内での二重登録は引き続き防がれる。RLS・GRANT には触れない。
--
-- 安全性:
--   何度実行しても同じ結果になる（冪等）。
--   (kenren_id, key) の一意制約が無い場合は何も外さずにエラーで止める
--   （設定名の重複を防ぐ仕組みが一時的にでも無くなるのを避けるため）。
--
-- 適用方法:
--   supabase/checks/20261018_settings_constraints_check.sql で現状を確認した後、
--   Supabase ダッシュボード → SQL Editor に貼り付けて実行。
-- =====================================================================

do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.settings'::regclass
          and conname = 'settings_kenren_key_unique'
    ) then
        raise exception 'settings_kenren_key_unique が見つからないため中止しました（先に 20260911_04 の適用状況を確認してください）';
    end if;

    if exists (
        select 1 from pg_constraint
        where conrelid = 'public.settings'::regclass
          and conname = 'settings_key_key'
    ) then
        alter table public.settings drop constraint settings_key_key;
    elsif exists (
        select 1 from pg_indexes
        where schemaname = 'public'
          and tablename = 'settings'
          and indexname = 'settings_key_key'
    ) then
        drop index public.settings_key_key;
    end if;
end $$;
