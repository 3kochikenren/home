-- =====================================================================
-- 2026-10-18 確認用（読むだけ・何も変更しない）: 4県連化以降のお問い合わせ
--
-- 目的:
--   ページ間リンクで ?k= が落ちていたため、2026-09-11（4県連化）以降に
--   他県のページから送られたお問い合わせが「高知」として保存された可能性がある。
--   該当期間の送信を一覧し、内容からどの県連宛てだったかを人の目で判断する。
--   （ボランティア・寄付は最終送信が 2026-05-30 で、4県連化より前のため対象外）
--
-- 適用方法:
--   Supabase ダッシュボード → SQL Editor に貼り付けて実行。
--   ※ 個人情報を含む。結果の扱いに注意。
-- =====================================================================

select c.id,
       to_char(c.created_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as sent_at_jst,
       k.slug as saved_as,
       c.name,
       c.subject,
       left(c.message, 120) as message_head,
       c.source_page
from public.contact_inquiries c
left join public.kenren k on k.id = c.kenren_id
where c.created_at >= timestamptz '2026-09-11 00:00:00+09'
order by c.created_at;
