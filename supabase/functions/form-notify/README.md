# form-notify

公開サイトのフォーム（お問い合わせ・ボランティア・寄付）の受付窓口となる Supabase Edge Function。

## 動き（2026-10-18 改修後）

1. 画面（`forms.js`）から「県連(slug)・フォーム種別・入力値」を受け取る
2. 種別ごとの許可項目・必須・長さ・形式を検査する
3. サービスロールでDBへ保存する（`kenren_id` は関数側で解決して付ける）
4. その県連の `settings.form_notify_to` にだけ通知メールを送る
   - 宛先が未登録の県連は、保存だけして通知しない（他県の宛先へは送らない）
   - 宛先は管理画面「サイト設定」→「フォーム通知先メール」で県連ごとに登録する

画面から宛先を受け取らないので、任意の宛先へメールを送る踏み台にはならない。

## 必要なシークレット

- `RESEND_API_KEY`: Resend の APIキー
- `FORM_NOTIFY_FROM`: 送信元アドレス（Resend で認証済みドメインのもの。未設定なら通知しない）
- `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`: Supabase が自動で設定する

`FORM_NOTIFY_TO`（旧・共通の宛先）は使わない。

## デプロイ

```bash
supabase functions deploy form-notify
```

## 許可するアクセス元

`index.ts` の `ALLOWED_ORIGINS`（本番の GitHub Pages とローカル確認用）。
