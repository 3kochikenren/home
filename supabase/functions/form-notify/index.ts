// 公開サイトのフォーム（お問い合わせ・ボランティア・寄付）の受付窓口。
//
// 2026-10-18 改修:
//   旧版は「画面側から受け取った宛先(notifyTo)へメールを送る」作りで、
//   誰でも任意の宛先へメールを送れてしまっていた（踏み台になる）。
//   また宛先を県連で絞らずに読んでいたため、4県連で通知を分けられなかった。
//   新版では、画面からは「県連(slug)・フォーム種別・入力値」だけを受け取り、
//     1. 入力値を種別ごとの許可項目・長さで検査し
//     2. サービスロールでDBへ保存し（kenren_id はここで解決して付ける）
//     3. その県連の settings.form_notify_to にだけ通知する
//   宛先が未登録の県連は、保存だけ行い通知はしない（他県の宛先へは送らない）。
//
// 必要なシークレット:
//   RESEND_API_KEY   … Resend の APIキー
//   FORM_NOTIFY_FROM … 送信元アドレス（Resendで認証済みのドメインのもの）
//   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY は Supabase が自動で設定する

const ALLOWED_ORIGINS = [
  "https://3kochikenren.github.io",
  "http://localhost:8765"
];

type FieldRule = { label: string; required?: boolean; max: number; kind?: "email" | "int" };
type FormDef = { table: string; label: string; fields: Record<string, FieldRule> };

const FORMS: Record<string, FormDef> = {
  contact: {
    table: "contact_inquiries",
    label: "お問い合わせ",
    fields: {
      name: { label: "お名前", required: true, max: 100 },
      email: { label: "メールアドレス", required: true, max: 254, kind: "email" },
      phone: { label: "電話番号", max: 30 },
      subject: { label: "件名", required: true, max: 200 },
      message: { label: "お問い合わせ内容", required: true, max: 5000 }
    }
  },
  volunteer: {
    table: "volunteer_applications",
    label: "ボランティア応募",
    fields: {
      name: { label: "お名前", required: true, max: 100 },
      email: { label: "メールアドレス", required: true, max: 254, kind: "email" },
      phone: { label: "電話番号", max: 30 },
      area: { label: "参加可能エリア", max: 200 },
      activity_type: { label: "希望する活動", required: true, max: 50 },
      message: { label: "自由記入", max: 5000 }
    }
  },
  donation: {
    table: "donation_applications",
    label: "ご寄付の連絡",
    fields: {
      name: { label: "お名前", required: true, max: 100 },
      email: { label: "メールアドレス", required: true, max: 254, kind: "email" },
      phone: { label: "電話番号", max: 30 },
      amount_yen: { label: "寄付予定金額（円）", required: true, max: 12, kind: "int" },
      contact_preference: { label: "希望する連絡方法", required: true, max: 20 },
      message: { label: "備考", max: 5000 }
    }
  }
};

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const SLUG_RE = /^[a-z0-9_-]{1,40}$/;

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") || "";
  const h: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
  if (ALLOWED_ORIGINS.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function json(req: Request, status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" }
  });
}

// 入力値の検査。問題があれば利用者向けの文言を返す
function validate(def: FormDef, data: Record<string, unknown>): { clean: Record<string, string | number>; error?: string } {
  const clean: Record<string, string | number> = {};
  for (const [key, rule] of Object.entries(def.fields)) {
    const raw = data[key];
    const value = typeof raw === "string" ? raw.trim() : (typeof raw === "number" ? String(raw) : "");
    if (!value) {
      if (rule.required) return { clean, error: `${rule.label}を入力してください。` };
      continue;
    }
    if (value.length > rule.max) return { clean, error: `${rule.label}が長すぎます。` };
    if (rule.kind === "email" && !EMAIL_RE.test(value)) return { clean, error: `${rule.label}の形式が正しくありません。` };
    if (rule.kind === "int") {
      if (!/^\d+$/.test(value)) return { clean, error: `${rule.label}は数字で入力してください。` };
      const n = Number(value);
      if (n < 1 || n > 100000000) return { clean, error: `${rule.label}の値が正しくありません。` };
      clean[key] = n;
      continue;
    }
    clean[key] = value;
  }
  return { clean };
}

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  const url = Deno.env.get("SUPABASE_URL") || "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  return await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers || {}) }
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, 405, { ok: false, error: "Method Not Allowed" });

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return json(req, 400, { ok: false, error: "送信内容を読み取れませんでした。" });
  }

  const def = FORMS[String(payload?.formType || "")];
  const slug = String(payload?.kenren || "");
  if (!def || !SLUG_RE.test(slug)) return json(req, 400, { ok: false, error: "送信内容が正しくありません。" });

  const { clean, error } = validate(def, (payload?.data || {}) as Record<string, unknown>);
  if (error) return json(req, 400, { ok: false, error });

  // 県連を解決（有効な県連のみ）
  const kRes = await rest(`kenren?slug=eq.${encodeURIComponent(slug)}&status=eq.active&select=id,display_name&limit=1`);
  const kRows = kRes.ok ? await kRes.json() : [];
  const kenren = Array.isArray(kRows) ? kRows[0] : null;
  if (!kenren) return json(req, 400, { ok: false, error: "送信先の県連が見つかりません。" });

  const sourcePage = typeof (payload?.data as Record<string, unknown>)?.source_page === "string"
    ? String((payload.data as Record<string, unknown>).source_page).slice(0, 100)
    : "";

  // 保存（サービスロールで書き込む。kenren_id は必ずここで付ける）
  const insRes = await rest(def.table, {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ ...clean, source_page: sourcePage, kenren_id: kenren.id })
  });
  if (!insRes.ok) {
    console.error("insert failed", def.table, insRes.status, await insRes.text());
    return json(req, 500, { ok: false, error: "送信に失敗しました。時間をおいて再度お試しください。" });
  }
  const inserted = await insRes.json();
  const recordId = Array.isArray(inserted) && inserted[0] ? inserted[0].id : null;

  // 通知（その県連に登録された宛先にだけ送る）
  const sRes = await rest(`settings?kenren_id=eq.${kenren.id}&key=eq.form_notify_to&select=value&limit=1`);
  const sRows = sRes.ok ? await sRes.json() : [];
  const to = String((Array.isArray(sRows) && sRows[0] && sRows[0].value) || "").trim();
  const resendKey = String(Deno.env.get("RESEND_API_KEY") || "").trim();
  const from = String(Deno.env.get("FORM_NOTIFY_FROM") || "").trim();

  if (!to || !EMAIL_RE.test(to) || !resendKey || !from) {
    console.warn("notify skipped", { kenren: slug, hasTo: !!to, hasKey: !!resendKey, hasFrom: !!from });
    return json(req, 200, { ok: true, notified: false });
  }

  const lines = [
    `${kenren.display_name} のサイトから${def.label}が届きました。`,
    "",
    `受付番号: ${recordId ?? "-"}`,
    ""
  ];
  for (const [key, rule] of Object.entries(def.fields)) {
    if (clean[key] !== undefined) lines.push(`■ ${rule.label}\n${clean[key]}\n`);
  }

  const mailRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: String(clean.email),
      subject: `【${kenren.display_name}】${def.label}が届きました`,
      text: lines.join("\n")
    })
  });
  if (!mailRes.ok) {
    console.error("notify failed", mailRes.status, await mailRes.text());
    return json(req, 200, { ok: true, notified: false });
  }
  return json(req, 200, { ok: true, notified: true });
});
