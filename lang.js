// 日英切り替え（全ページ共通）。状態は localStorage でページを跨いで保持する
let lang = "ja";
try {
  const saved = localStorage.getItem("stock-seeds-lang") || localStorage.getItem("yutai-lang");
  lang = saved === "en" ? "en" : "ja";
} catch (e) {}

const COMMON_I18N = {
  ja: { siteTitle: "株ピック記録", nav: ["株主優待", "バリュー", "日報", "統計"] },
  en: { siteTitle: "Stock Picks", nav: ["Benefits", "Value", "Daily", "Stats"] },
};

function applyCommonLang() {
  document.documentElement.lang = lang;
  const h1 = document.querySelector(".header-titles h1");
  if (h1) h1.textContent = COMMON_I18N[lang].siteTitle;
  document.querySelectorAll(".page-nav-link").forEach((a, i) => {
    a.textContent = COMMON_I18N[lang].nav[i];
  });
  const btn = document.getElementById("lang-button");
  if (btn) btn.innerHTML = '<span aria-hidden="true">🌐</span><span class="lang-button-name">' + (lang === "ja" ? "English" : "日本語") + "</span>";
}

// DBの英語カラム（<field>_en）があれば英語表示で使い、無ければ日本語にフォールバック
function loc(obj, field) {
  if (!obj) return "";
  if (lang === "en" && obj[field + "_en"]) return obj[field + "_en"];
  return obj[field] || "";
}

const EXCHANGE_EN = { "東証": "TSE", "福証": "FSE", "名証": "NSE", "札証": "SSE" };
function locExchange(v) {
  if (!v) return "";
  return lang === "en" ? EXCHANGE_EN[v] || v : v;
}

// ページ側の静的文言適用＋再描画コールバックを受けてボタンを配線する
function initLangButton(onChange) {
  applyCommonLang();
  const btn = document.getElementById("lang-button");
  if (!btn) return;
  btn.addEventListener("click", () => {
    lang = lang === "ja" ? "en" : "ja";
    try { localStorage.setItem("stock-seeds-lang", lang); } catch (e) {}
    applyCommonLang();
    if (onChange) onChange();
  });
}
