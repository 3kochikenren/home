// 各ページ共通のブランディング（県連名・住所・連絡先等）を、Supabaseの
// kenren/settingsから読み込んで data-brand 属性の要素に反映する。
// HTMLの初期文言は県名の入らない中立な文言にしてあり、県連ごとの値
// （住所・連絡先・SNS等）は settings に登録されているものだけを表示する
// （＝読み込み前や通信失敗時にも、特定の県連の情報が他県で見えない）。
const SUPABASE_URL = "https://yaimsonvxpujfupstpsd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlhaW1zb252eHB1amZ1cHN0cHNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0ODEwMjksImV4cCI6MjA5NTA1NzAyOX0.2PAKyBs8z44Ft4TXigKAsRfh6zEQwdVl2KNRZojxwzk";

const DEFAULT_KENREN_SLUG = "kochi";
function resolveKenrenSlug() {
    const params = new URLSearchParams(window.location.search);
    return params.get("k") || DEFAULT_KENREN_SLUG;
}
const KENREN_SLUG = resolveKenrenSlug();

// ---------------------------------------------------------------------
// ページ間リンクに ?k= を引き継ぐ
// URLに ?k= が付いているときだけ、同じサイト内の .html へのリンクへ同じ
// ?k= を付ける（?k= 無し＝高知の既存URLはそのまま）。後から描画される
// タイル等のリンクにも効くよう、DOMの追加も監視して書き換える。
// ---------------------------------------------------------------------
const KENREN_PARAM = new URLSearchParams(window.location.search).get("k");

function withKenren(href) {
    if (!KENREN_PARAM || !href) return href;
    let url;
    try { url = new URL(href, window.location.href); } catch (e) { return href; }
    if (url.origin !== window.location.origin) return href;
    if (!/\.html$/i.test(url.pathname)) return href;
    if (url.searchParams.has("k")) return href;
    url.searchParams.set("k", KENREN_PARAM);
    return url.pathname.split("/").pop() + url.search + url.hash;
}

function propagateKenrenToLinks(root) {
    if (!KENREN_PARAM || !root) return;
    const links = [];
    if (root.matches && root.matches("a[href]")) links.push(root);
    if (root.querySelectorAll) root.querySelectorAll("a[href]").forEach(function(a) { links.push(a); });
    links.forEach(function(a) {
        const raw = a.getAttribute("href");
        const next = withKenren(raw);
        if (next !== raw) a.setAttribute("href", next);
    });
}

if (KENREN_PARAM) {
    document.addEventListener("DOMContentLoaded", function() {
        propagateKenrenToLinks(document.body);
        new MutationObserver(function(mutations) {
            mutations.forEach(function(m) {
                m.addedNodes.forEach(function(n) { if (n.nodeType === 1) propagateKenrenToLinks(n); });
            });
        }).observe(document.body, { childList: true, subtree: true });
    });
}

// 取得失敗（通信エラー等）は null、該当なしは [] を返す
async function fetchBrandingJson(table, query) {
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
            headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
        });
        if (!res.ok) return null;
        const data = await res.json();
        return Array.isArray(data) ? data : null;
    } catch (e) {
        return null;
    }
}

function applyText(selectorSuffix, value) {
    if (!value) return;
    document.querySelectorAll('[data-brand="' + selectorSuffix + '"]').forEach(function(el) {
        el.textContent = value;
    });
}

// 改行を <br> にして表示する（値はテキストとして扱い、HTMLとしては解釈しない）
function applyMultiline(selectorSuffix, value) {
    if (!value) return;
    document.querySelectorAll('[data-brand="' + selectorSuffix + '"]').forEach(function(el) {
        el.textContent = "";
        value.split("\n").forEach(function(line, i) {
            if (i > 0) el.appendChild(document.createElement("br"));
            el.appendChild(document.createTextNode(line));
        });
    });
}

// http/https のURLだけをリンク先として使う（javascript: 等は使わない）
function applyHref(selectorSuffix, value) {
    if (!value || !/^https?:\/\//i.test(value)) return;
    document.querySelectorAll('[data-brand="' + selectorSuffix + '"]').forEach(function(el) {
        el.href = value;
    });
}

function showBrand(selectorSuffix) {
    document.querySelectorAll('[data-brand="' + selectorSuffix + '"]').forEach(function(el) {
        el.classList.remove("hidden");
    });
}

// 「高知県」→「高知」のように、都道府県名の末尾（県/府/都）を外した短縮形
function stripPrefectureSuffix(name) {
    if (!name) return "";
    return name.replace(/(県|府|都)$/, "");
}

// URLの ?k= に該当する県連が無いときは、中身を出さずに案内だけ表示する
function showKenrenNotFound() {
    const main = document.querySelector("main");
    if (!main) return;
    main.textContent = "";
    const box = document.createElement("div");
    box.className = "container mx-auto px-4 py-24 text-center";
    const msg = document.createElement("p");
    msg.className = "text-gray-600 text-lg";
    msg.textContent = "指定された県連のページが見つかりません。URLをご確認ください。";
    box.appendChild(msg);
    main.appendChild(box);
}

async function applyBranding() {
    const kenrenRows = await fetchBrandingJson("kenren", "slug=eq." + encodeURIComponent(KENREN_SLUG) + "&status=eq.active&select=id,display_name,prefecture_name");
    if (kenrenRows === null) return;
    const kenren = kenrenRows[0];
    if (!kenren) { showKenrenNotFound(); return; }
    const prefectureFull = kenren.prefecture_name || "";
    const prefectureShort = stripPrefectureSuffix(prefectureFull);

    const settingsRows = await fetchBrandingJson("settings", "kenren_id=eq." + kenren.id + "&select=key,value") || [];
    const settings = {};
    settingsRows.forEach(function(s) { settings[s.key] = s.value; });

    // HTMLの初期文言は「参政党」だけにしてあるので、最初の「参政党」を県連名に置き換える
    const siteName = settings.site_title || kenren.display_name;
    applyText("site-name", siteName);
    if (siteName) {
        document.title = document.title.replace("参政党", siteName);
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.content = metaDesc.content.replace("参政党", siteName);
    }

    // 所属議員の見出し・ナビ表記、参加を呼びかける見出しは都道府県名から自動生成
    if (prefectureFull) applyText("members-heading", prefectureFull + "所属議員");
    if (prefectureShort) applyText("join-heading", "あなたの力が、" + prefectureShort + "を変え、そして日本を変える");

    // ヒーロー見出し: 設定があればそれを使う。無ければ県名から自動生成する
    if (settings.hero_headline) {
        applyMultiline("hero-headline", settings.hero_headline);
    } else if (prefectureShort) {
        applyMultiline("hero-headline", prefectureShort + "の未来を、\n共に創る。");
    }
    applyText("hero-subheadline", settings.hero_subheadline);

    // フッター住所・連絡先・SNS: その県連に設定がある項目だけ表示する（初期状態は非表示）
    if (settings.footer_address) {
        applyMultiline("footer-address", settings.footer_address);
        showBrand("footer-address");
    }
    if (settings.footer_email) {
        applyText("footer-email", settings.footer_email);
        showBrand("footer-email-row");
    }
    if (settings.footer_x_url && /^https?:\/\//i.test(settings.footer_x_url)) {
        applyHref("footer-x-url", settings.footer_x_url);
        showBrand("footer-x-url");
    }
    if (settings.footer_facebook_url && /^https?:\/\//i.test(settings.footer_facebook_url)) {
        applyHref("footer-facebook-url", settings.footer_facebook_url);
        showBrand("footer-facebook-url");
    }
}

document.addEventListener("DOMContentLoaded", applyBranding);
