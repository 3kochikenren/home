-- =====================================================================
-- 2026-10-18 確認用（読むだけ・何も変更しない）: settings テーブルの一意制約の現状
--
-- 目的:
--   愛媛県連のサイト設定保存で
--     duplicate key value violates unique constraint "settings_key_key"
--   が出た件の確認。key 単独の一意制約（マルチテナント化前の名残）が
--   残っているか、(kenren_id, key) の一意制約が付いているか、
--   重複データ・県連未設定の行が無いかを1つの結果表で見る。
--
-- 見方（kind 列）:
--   constraint   … settings に付いている制約（UNIQUE / PRIMARY KEY 等）
--   index        … settings に付いているインデックス
--   duplicate    … 同じ県連・同じ設定名の行が2行以上（0行が正常）
--   null_kenren  … 県連が空の行（0行が正常）
--
-- 適用方法:
--   Supabase ダッシュボード → SQL Editor に貼り付けて実行。
-- =====================================================================

select 'constraint' as kind,
       c.conname::text as name,
       pg_get_constraintdef(c.oid) as detail
from pg_constraint c
where c.conrelid = 'public.settings'::regclass

union all

select 'index',
       i.indexname::text,
       i.indexdef
from pg_indexes i
where i.schemaname = 'public'
  and i.tablename = 'settings'

union all

select 'duplicate',
       coalesce(s.kenren_id::text, '(null)') || ' / ' || s.key,
       count(*)::text || ' 行'
from public.settings s
group by s.kenren_id, s.key
having count(*) > 1

union all

select 'null_kenren',
       s.key,
       s.id::text
from public.settings s
where s.kenren_id is null

order by 1, 2;
