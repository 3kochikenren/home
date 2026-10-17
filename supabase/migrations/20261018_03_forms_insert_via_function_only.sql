-- =====================================================================
-- 2026-10-18 是正: フォーム3表への直接投稿（anon INSERT）を止める
--
-- 背景:
--   フォーム送信は Edge Function「form-notify」経由に一本化した
--   （関数が入力検査をして、サービスロールで保存する）。
--   anon の直接 INSERT（with check true）が残っていると、検査を通らない値や
--   他県連の kenren_id を付けた投稿を REST API で直接入れられてしまう。
--
-- 内容:
--   contact_inquiries / volunteer_applications / donation_applications の
--   anon_insert_* ポリシーを削除し、anon の INSERT 権限を外す。
--   ログイン済み管理者の閲覧・更新・削除ポリシーは触らない。
--
-- 実行の順番（重要）:
--   ① form-notify の新版をデプロイ ② 新しい forms.js を公開（push）
--   ③ 公開サイトから試験送信が成功するのを確認 ④ このSQLを実行
--   ①②より前に実行すると、旧画面からのフォーム送信が保存できなくなる。
--
-- 安全性:
--   何度実行しても同じ結果になる（冪等）。
--
-- 適用方法:
--   Supabase ダッシュボード → SQL Editor に貼り付けて実行。
-- =====================================================================

drop policy if exists anon_insert_contact_inquiries on public.contact_inquiries;
drop policy if exists anon_insert_volunteer_applications on public.volunteer_applications;
drop policy if exists anon_insert_donation_applications on public.donation_applications;

revoke insert on table public.contact_inquiries from anon;
revoke insert on table public.volunteer_applications from anon;
revoke insert on table public.donation_applications from anon;
