// DBに登録された値を画面に組み込むときの共通部品（XSS対策）
// innerHTML の文字列へ値を埋め込むときは、必ずこのどれかを通す。

// 文字として表示する（タグや引用符を無効にする）
function escapeHtml(s) {
    return String(s == null ? "" : s)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// 使ってよいURLだけを返す（http / https / mailto / tel とサイト内の相対パス）。
// javascript: や data: などは空文字にする。
function safeUrl(value) {
    const text = String(value == null ? "" : value).trim();
    if (!text) return "";
    let url;
    try { url = new URL(text, window.location.href); } catch (e) { return ""; }
    return ["http:", "https:", "mailto:", "tel:"].indexOf(url.protocol) >= 0 ? text : "";
}

// src="…" や href="…" の中に入れるURL
function attrUrl(value) {
    return escapeHtml(safeUrl(value));
}

// 色の指定は #RGB 形式だけを使う
function safeColor(value, fallback) {
    return /^#[0-9a-fA-F]{3,8}$/.test(String(value || "")) ? value : fallback;
}

// onclick="f(decodeURIComponent('…'))" の中に入れるデータ。
// encodeURIComponent は ' を変換しないので、追加で変換する。
function encodeForHandler(obj) {
    return encodeURIComponent(JSON.stringify(obj)).replace(/'/g, "%27");
}

// onclick="f('…')" の引用符の中に入れる文字（JavaScriptとHTMLの両方で無害にする）
function jsArg(value) {
    // 記号と改行はすべて \uXXXX の形にする
    return escapeHtml(String(value == null ? "" : value).replace(/[\\'\r\n\u2028\u2029]/g, function(c) {
        return "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0");
    }));
}
