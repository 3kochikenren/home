// SUPABASE_URL / SUPABASE_KEY / KENREN_SLUG は branding.js（先に読み込み）で定義済み
//
// フォームの送信は Edge Function「form-notify」に一本化している。
// 関数側で 入力検査 → DB保存（県連IDは関数側で付与）→ その県連の通知先へメール
// を行う。画面からは宛先を送らない（任意の宛先へ送れる踏み台にしないため）。
const FORM_ENDPOINT = `${SUPABASE_URL}/functions/v1/form-notify`;

function collectFormPayload(form) {
    const fd = new FormData(form);
    const payload = {};
    fd.forEach((value, key) => {
        if (typeof value === "string") {
            payload[key] = value.trim();
        }
    });
    payload.source_page = window.location.pathname.split("/").pop() || "";
    return payload;
}

async function submitForm(formType, data) {
    const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`
        },
        body: JSON.stringify({ kenren: KENREN_SLUG, formType, data })
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || !body.ok) {
        throw new Error((body && body.error) || "送信に失敗しました。時間をおいて再度お試しください。");
    }
    return body;
}

function setStatus(el, message, tone) {
    if (!el) return;
    el.classList.remove("hidden", "text-red-600", "text-emerald-700", "text-amber-700");
    if (tone === "error") el.classList.add("text-red-600");
    if (tone === "success") el.classList.add("text-emerald-700");
    if (tone === "warn") el.classList.add("text-amber-700");
    el.textContent = message;
}

function bindFormSubmit(config) {
    const form = document.getElementById(config.formId);
    const submitBtn = document.getElementById(config.submitId);
    const status = document.getElementById(config.statusId);
    if (!form || !submitBtn || !status) return;

    form.addEventListener("submit", async function(e) {
        e.preventDefault();
        submitBtn.disabled = true;
        submitBtn.classList.add("opacity-70", "cursor-not-allowed");
        setStatus(status, "送信中です。しばらくお待ちください。", "warn");

        try {
            await submitForm(config.formType, collectFormPayload(form));
            setStatus(status, "送信が完了しました。ありがとうございました。", "success");
            form.reset();
        } catch (err) {
            console.error(err);
            setStatus(status, err.message || "送信時にエラーが発生しました。", "error");
        } finally {
            submitBtn.disabled = false;
            submitBtn.classList.remove("opacity-70", "cursor-not-allowed");
        }
    });
}
