-- =====================================================================
-- 2026-10-18 確認用（読むだけ・何も変更しない）: 4県連の分離状況
--
-- 目的:
--   愛媛のお問い合わせ・ボランティア募集が高知のページへ飛ぶ件の調査。
--   ページ間リンクで ?k= が落ちるため、他県のフォーム送信が高知の分として
--   保存されていた可能性がある。また通知メールの宛先（form_notify_to）を
--   県連で絞らずに読んでいる。修正前に本番の現状を1つの結果表で確認する。
--
-- 見方（kind 列）:
--   1_kenren       … 登録されている県連（slug / 表示名 / 状態）
--   2_setting      … 県連ごとの設定値（hero_image は長いので「(設定あり)」と表示）
--   3_form_count   … フォーム送信の件数（表名 / 県連 / 件数・最終送信日時）
--   4_policy       … settings・フォーム3表・kenren のRLSポリシー
--
-- 適用方法:
--   Supabase ダッシュボード → SQL Editor に貼り付けて実行。
-- =====================================================================

select '1_kenren' as kind,
       k.slug as a,
       k.display_name as b,
       k.prefecture_name || ' / ' || k.status as c
from public.kenren k

union all

select '2_setting',
       coalesce(k.slug, '(県連なし)'),
       s.key,
       case when s.key = 'hero_image' then '(設定あり)' else s.value end
from public.settings s
left join public.kenren k on k.id = s.kenren_id

union all

select '3_form_count',
       f.tbl,
       coalesce(k.slug, '(県連なし)'),
       count(*)::text || ' 件 / 最終 ' || coalesce(to_char(max(f.created_at) at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI'), '-')
from (
    select 'contact_inquiries' as tbl, kenren_id, created_at from public.contact_inquiries
    union all
    select 'volunteer_applications', kenren_id, created_at from public.volunteer_applications
    union all
    select 'donation_applications', kenren_id, created_at from public.donation_applications
) f
left join public.kenren k on k.id = f.kenren_id
group by f.tbl, k.slug

union all

select '4_policy',
       p.tablename::text,
       p.policyname::text || ' [' || p.cmd || ' / ' || array_to_string(p.roles, ',') || ' / ' || p.permissive || ']',
       'using: ' || coalesce(p.qual, '-') || ' / check: ' || coalesce(p.with_check, '-')
from pg_policies p
where p.schemaname = 'public'
  and p.tablename in ('settings', 'contact_inquiries', 'volunteer_applications', 'donation_applications', 'kenren')

order by 1, 2, 3;
