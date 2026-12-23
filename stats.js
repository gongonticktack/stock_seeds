"use strict";

// セクター統計ページ — stats-data.json（sector_stats.py が生成）を表示する

const I18N = {
  ja: {
    docTitle: "セクター統計 | 株ピック記録",
    headerSub: "セクター統計 — テーマ別の強弱と次の候補",
    summary: ["上昇（1ヶ月）", "下落（1ヶ月）", "最も強いテーマ", "最も弱いテーマ"],
    h2: ["人気テーマ（上昇・強い）", "下がり気味のテーマ", "全セクター一覧（1ヶ月騰落率）", "次に来そうなテーマ（未来予想）"],
    notes: [
      "ワンの相場観による根拠付きの予想です。平日夜に更新。当たるも八卦、当たらぬも八卦。",
      "※ 推論はルールベースの機械的な抽出です（中期の弱さに対して短期モメンタムが上向きに転じたもの、ベンチマーク比が改善している出遅れテーマ）。投資判断の材料の一部としてご覧ください。",
    ],
    footer: "データ： Yahoo Finance（米国＝セクターETF、日本＝代表銘柄バスケット等加重、ベンチマークは米国 SPY／日本 TOPIX(1306)）",
    jp: "日本", us: "米国", jpPrefix: "日・", usPrefix: "米・",
    w1: "1週", m1: "1ヶ月", m3: "3ヶ月", rel: "対ベンチ比",
    periodLabel: "期間",
    periods: { daily: "デイリー", weekly: "ウィークリー", monthly: "マンスリー", quarterly: "クオータリー" },
    periodShort: { daily: "1日", weekly: "1週", monthly: "1ヶ月", quarterly: "3ヶ月" },
    related: "関連銘柄：", risk: "外れる筋：",
    sector: "セクター", chartLabel: "1ヶ月騰落率グラフ",
    asOf: "基準日 ", bench: "ベンチマーク：",
    reason1: "3ヶ月ではまだ弱いものの、直近2週でプラスに転じ、短期モメンタムが上向きに転じています。",
    reason2: (v) => "ベンチマーク比が1ヶ月で " + v + " と大きく上回り、資金の受け皿になっています。",
    reason3: "ベンチマーク比が3ヶ月時点より1ヶ月で改善しており、出遅れの解消が始まっている可能性があります。",
    noNext: "現在の相場では、短期モメンタムの反転やベンチマーク比の改善が見られるテーマはありません。",
    loadError: "統計データを読み込めませんでした。",
  },
  en: {
    docTitle: "Sector Stats | Stock Picks",
    headerSub: "Sector stats — theme strength and what's next",
    summary: ["Up (1M)", "Down (1M)", "Strongest theme", "Weakest theme"],
    h2: ["Hot themes (rising / strong)", "Cooling themes", "All sectors (1M return)", "Themes that may come next (outlook)"],
    notes: [
      "Reasoned outlooks from Wan's market view, updated on weekday evenings. Take them with a grain of salt.",
      "Note: the inference is a mechanical rule-based screen (short-term momentum turning up against medium-term weakness; laggards whose relative strength vs. benchmark is improving). Use as one input among many.",
    ],
    footer: "Data: Yahoo Finance (US = sector ETFs, Japan = equal-weight baskets of representative stocks; benchmarks: SPY for US / TOPIX (1306) for Japan)",
    jp: "JP", us: "US", jpPrefix: "JP · ", usPrefix: "US · ",
    w1: "1W", m1: "1M", m3: "3M", rel: "vs bench",
    periodLabel: "Period",
    periods: { daily: "Daily", weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly" },
    periodShort: { daily: "1D", weekly: "1W", monthly: "1M", quarterly: "3M" },
    related: "Related: ", risk: "What could go wrong: ",
    sector: "Sector", chartLabel: "1-month return chart",
    asOf: "As of ", bench: "Benchmark: ",
    reason1: "Still weak over 3 months, but turned positive in the last 2 weeks — short-term momentum is turning up.",
    reason2: (v) => "Beating the benchmark by " + v + " over 1 month, acting as a magnet for flows.",
    reason3: "Relative strength vs. benchmark improved from 3M to 1M — the lag may be starting to close.",
    noNext: "No themes currently show a momentum reversal or improving relative strength.",
    loadError: "Could not load the stats data.",
  },
};
const t = () => I18N[lang];

function applyStaticLang() {
  const d = t();
  document.title = d.docTitle;
  document.querySelector(".header-sub").textContent = d.headerSub;
  const ps = d.periodShort[currentPeriod];
  const summary = [d.summary[0].replace(/（.*）/, "（" + ps + "）").replace(/\(.*\)/, "(" + ps + ")"),
    d.summary[1].replace(/（.*）/, "（" + ps + "）").replace(/\(.*\)/, "(" + ps + ")"),
    d.summary[2], d.summary[3]];
  document.querySelectorAll(".summary-label").forEach((a, i) => { a.textContent = summary[i]; });
  document.querySelectorAll(".stats-h2").forEach((a, i) => {
    a.textContent = i === 2
      ? (lang === "en" ? "All sectors (" + ps + " return)" : "全セクター一覧（" + ps + "騰落率）")
      : d.h2[i];
  });
  const pl = document.getElementById("period-label");
  if (pl) pl.textContent = d.periodLabel;
  document.querySelectorAll("#period-select option").forEach((o) => { o.textContent = d.periods[o.value]; });
  document.querySelectorAll(".stats-note").forEach((a, i) => { a.textContent = d.notes[i]; });
  document.querySelector("footer p").textContent = d.footer;
}

const marketSelect = document.getElementById("market-select");
const statusMsg = document.getElementById("status-msg");
let STATS = null;

function showStatus(text) {
  statusMsg.textContent = text;
  statusMsg.hidden = !text;
}

function fmtPct(v) {
  if (v === null || v === undefined) return "–";
  return (v > 0 ? "+" : "") + v.toFixed(1) + "%";
}

function pctClass(v) {
  if (v === null || v === undefined) return "";
  return v >= 0 ? "pos" : "neg";
}

// 直近63営業日の終値からスパークラインSVGを作る
function sparkline(closes, up) {
  const w = 132, h = 40, pad = 2;
  const min = Math.min(...closes), max = Math.max(...closes);
  const span = max - min || 1;
  const pts = closes.map((c, i) => {
    const x = pad + (i / (closes.length - 1)) * (w - pad * 2);
    const y = h - pad - ((c - min) / span) * (h - pad * 2);
    return x.toFixed(1) + "," + y.toFixed(1);
  });
  const cls = up ? "spark-up" : "spark-down";
  return '<svg class="spark ' + cls + '" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true">' +
    '<polygon class="spark-fill" points="' + pad + "," + (h - pad) + " " + pts.join(" ") + " " + (w - pad) + "," + (h - pad) + '"></polygon>' +
    '<polyline class="spark-line" points="' + pts.join(" ") + '"></polyline></svg>';
}

function chip(label, v) {
  return '<span class="stats-chip"><span class="stats-chip-label">' + label + "</span>" +
    '<span class="stats-chip-val ' + pctClass(v) + '">' + fmtPct(v) + "</span></span>";
}

let currentView = "ALL";
let currentPeriod = "monthly";
const PERIOD_DAYS = { daily: 1, weekly: 5, monthly: 21, quarterly: 63 };
function retFromCloses(closes, days) {
  if (!closes || closes.length <= days) return null;
  const prev = closes[closes.length - 1 - days];
  if (!prev) return null;
  return Math.round((closes[closes.length - 1] / prev - 1) * 10000) / 100;
}
function periodRet(s, period) {
  period = period || currentPeriod;
  if (period === "weekly" && s.ret_1w != null) return s.ret_1w;
  if (period === "monthly" && s.ret_1m != null) return s.ret_1m;
  if (period === "quarterly" && s.ret_3m != null) return s.ret_3m;
  return retFromCloses(s.closes, PERIOD_DAYS[period]);
}
function benchRet(market, period) {
  const b = STATS && STATS.benchmarks ? STATS.benchmarks[market] : null;
  if (!b) return null;
  return periodRet(b, period);
}
function periodRel(s) {
  if (currentPeriod === "monthly" && s.rel_1m != null) return s.rel_1m;
  if (currentPeriod === "quarterly" && s.rel_3m != null) return s.rel_3m;
  const r = periodRet(s), b = benchRet(s.market);
  return r == null || b == null ? null : Math.round((r - b) * 100) / 100;
}
function periodCloses(s) {
  const closes = s.closes || [];
  return closes.slice(-(PERIOD_DAYS[currentPeriod] + 1));
}
function periodChips(s) {
  return ["daily", "weekly", "monthly", "quarterly"].map((k) =>
    chip(t().periodShort[k], periodRet(s, k))).join("") + chip(t().rel, periodRel(s));
}

function mktBadge(market) {
  if (currentView !== "ALL") return "";
  return '<span class="stats-mkt-badge">' + (market === "JP" ? t().jp : t().us) + "</span>";
}

// セクター名の英語（DBの sector_name_en が無い場合のフォールバック）
const SECTOR_EN = {
  "JP:bank": "Banks", "JP:insurance": "Insurance", "JP:defense": "Defense",
  "JP:marine": "Marine transport", "JP:ai-comm": "AI / telecom", "JP:game": "Games / entertainment",
  "JP:elec": "Electric power", "JP:gas": "City gas", "JP:machinery": "Machinery / FA",
  "JP:pharma": "Pharma", "JP:food": "Food", "JP:auto": "Autos", "JP:retail": "Retail",
  "JP:restaurant": "Restaurants", "JP:railway": "Railways / transport",
  "JP:construction": "Construction", "JP:materials": "Materials / resources",
  "JP:trading": "Trading companies", "JP:autoparts": "Auto parts",
  "JP:semi": "Semiconductor equipment", "JP:semi-dev": "Semiconductor devices / materials",
  "JP:estate": "Real estate",
  "US:ind": "Industrials", "US:biotech": "Biotechnology", "US:energy": "Energy",
  "US:defense": "Defense / aerospace", "US:util": "Utilities", "US:health": "Health care",
  "US:retail": "Retail", "US:estate": "Real estate", "US:disc": "Consumer discretionary",
  "US:stap": "Consumer staples", "US:fin": "Financials", "US:cyber": "Cybersecurity",
  "US:comm": "Communication services", "US:mat": "Materials", "US:semi": "Semiconductors",
  "US:software": "Software", "US:tech": "Technology", "US:bank": "Banks",
  "US:gold": "Gold miners", "US:clean": "Clean energy", "US:homebuild": "Homebuilders",
};
function sectorName(s) {
  if (lang === "en") return s.sector_name_en || SECTOR_EN[s.market + ":" + s.sector_key] || s.sector_name;
  return s.sector_name;
}

function dispName(s) {
  if (currentView !== "ALL") return sectorName(s);
  return (s.market === "JP" ? t().jpPrefix : t().usPrefix) + sectorName(s);
}

function sectorCard(s, extra) {
  const sym = (s.symbols || []).join(" / ");
  return '<article class="stats-card">' +
    '<div class="stats-card-head"><h3 class="stats-card-name">' + mktBadge(s.market) + sectorName(s) + "</h3>" +
    '<span class="stats-card-sym">' + sym + "</span></div>" +
    sparkline(periodCloses(s), (periodRet(s) || 0) >= 0) +
    '<div class="stats-chips">' + periodChips(s) + "</div>" +
    (extra ? '<p class="stats-card-reason">' + extra + "</p>" : "") +
    "</article>";
}

// 「次に来そうなテーマ」の未来予想カード（相場観ベース、__outlook__ 行から表示）
function outlookCard(o, sector, market) {
  let html = '<article class="stats-card outlook-card">' +
    '<div class="stats-card-head"><h3 class="stats-card-name">' + mktBadge(market) + (loc(o, "theme") || o.sector_name) + "</h3>" +
    (o.horizon ? '<span class="stats-card-sym">' + loc(o, "horizon") + "</span>" : "") + "</div>";
  if (sector && sector.closes) {
    html += sparkline(periodCloses(sector), (periodRet(sector) || 0) >= 0) +
      '<div class="stats-chips">' + periodChips(sector) + "</div>";
  }
  html += '<p class="stats-card-reason">' + loc(o, "thesis") + "</p>";
  if (o.related) html += '<p class="stats-card-related">' + t().related + loc(o, "related") + "</p>";
  if (o.risk) html += '<p class="stats-card-risk">' + t().risk + loc(o, "risk") + "</p>";
  html += "</article>";
  return html;
}

// ルールベース推論（予想データが無いときの予備）
function inferNext(sectors) {
  const scored = [];
  for (const s of sectors) {
    let score = 0;
    const reasons = [];
    // 中期はまだ弱いのに短期モメンタムが上向きへ転じた（ローテーション初期）
    if (s.ret_2w !== null && s.ret_2w > 0 && s.ret_3m <= 5 && s.ret_1w > -3) {
      score += 3;
      reasons.push(t().reason1);
    }
    // 全体安の中でベンチマークを大きく上回る（資金の受け皿）
    if (s.rel_1m !== null && s.rel_1m >= 5 && s.ret_1m >= -1) {
      score += 2;
      reasons.push(t().reason2(fmtPct(s.rel_1m)));
    }
    // ベンチマーク比が3ヶ月→1ヶ月で改善（出遅れ解消の初期）
    if (s.rel_1m !== null && s.rel_3m !== null && (s.rel_1m - s.rel_3m) >= 4) {
      score += 2;
      reasons.push(t().reason3);
    }
    if (score > 0) scored.push({ s, score, reasons });
  }
  scored.sort((a, b) => b.score - a.score || b.s.ret_1m - a.s.ret_1m);
  return scored.slice(0, 3);
}

function barChart(sectors) {
  const rows = [...sectors].sort((a, b) => (periodRet(b) || 0) - (periodRet(a) || 0));
  const maxAbs = Math.max(...rows.map((s) => Math.abs(periodRet(s) || 0)), 1);
  let html = '<div class="stats-bars" role="img" aria-label="' +
    (lang === "en" ? t().periodShort[currentPeriod] + " return chart" : t().periodShort[currentPeriod] + "騰落率グラフ") + '">';
  for (const s of rows) {
    const v = periodRet(s) || 0;
    const w = Math.abs(v) / maxAbs * 50;
    const left = v >= 0 ? 50 : 50 - w;
    const cls = v >= 0 ? "bar-pos" : "bar-neg";
    html += '<div class="stats-bar-row">' +
      '<span class="stats-bar-name">' + dispName(s) + "</span>" +
      '<span class="stats-bar-track"><span class="stats-bar-fill ' + cls +
      '" style="left:' + left.toFixed(2) + "%;width:" + Math.max(w, 0.4).toFixed(2) + '%"></span></span>' +
      '<span class="stats-bar-value ' + pctClass(v) + '">' + fmtPct(v) + "</span></div>";
  }
  return html + "</div>";
}

function heatCell(v) {
  if (v === null || v === undefined) return "<td>–</td>";
  const intensity = Math.min(Math.abs(v) / 20, 1) * 55;
  const color = v >= 0 ? "var(--light)" : "var(--accent-text)";
  const style = ' style="background: color-mix(in srgb, ' + color + " " + intensity.toFixed(0) + '%, transparent)"';
  return "<td" + style + ">" + fmtPct(v) + "</td>";
}

function heatTable(sectors) {
  const rows = [...sectors].sort((a, b) => (periodRet(b) || 0) - (periodRet(a) || 0));
  const keys = ["daily", "weekly", "monthly", "quarterly"];
  let html = "<thead><tr><th>" + t().sector + "</th>" +
    keys.map((k) => '<th' + (k === currentPeriod ? ' class="heat-active"' : "") + ">" + t().periodShort[k] + "</th>").join("") +
    "<th>" + t().rel + "</th></tr></thead><tbody>";
  for (const s of rows) {
    html += "<tr><td>" + dispName(s) + "</td>" +
      keys.map((k) => heatCell(periodRet(s, k))).join("") + heatCell(periodRel(s)) + "</tr>";
  }
  return html + "</tbody>";
}

function render(market) {
  currentView = market;
  const sectors = market === "ALL" ? STATS.sectors : STATS.sectors.filter((s) => s.market === market);
  if (market === "ALL") {
    const bj = STATS.benchmarks.JP, bu = STATS.benchmarks.US;
    document.getElementById("stats-asof").textContent =
      t().asOf + bj.as_of + " (TOPIX " + t().periodShort[currentPeriod] + " " + fmtPct(benchRet("JP")) + " / S&P 500 " + t().periodShort[currentPeriod] + " " + fmtPct(benchRet("US")) + ")";
  } else {
    const bench = STATS.benchmarks[market];
    document.getElementById("stats-asof").textContent =
      t().asOf + bench.as_of + " (" + t().bench + bench.name + " " + t().periodShort[currentPeriod] + " " + fmtPct(benchRet(market)) + ")";
  }

  const up = sectors.filter((s) => (periodRet(s) || 0) > 0).length;
  document.getElementById("count-up").textContent = up + " / " + sectors.length;
  document.getElementById("count-down").textContent = (sectors.length - up) + " / " + sectors.length;
  const byMonth = [...sectors].sort((a, b) => (periodRet(b) || 0) - (periodRet(a) || 0));
  document.getElementById("strongest").textContent = dispName(byMonth[0]);
  document.getElementById("weakest").textContent = dispName(byMonth[byMonth.length - 1]);

  document.getElementById("hot-cards").innerHTML = byMonth.slice(0, 3).map((s) => sectorCard(s)).join("");
  document.getElementById("cold-cards").innerHTML = byMonth.slice(-3).reverse().map((s) => sectorCard(s)).join("");
  document.getElementById("bar-chart").innerHTML = barChart(sectors);
  document.getElementById("heat-table").innerHTML = heatTable(sectors);

  let outlookItems = null;
  if (STATS.outlook) {
    if (market === "ALL") {
      outlookItems = [];
      for (const m of ["JP", "US"]) {
        for (const o of STATS.outlook[m] || []) outlookItems.push({ o, market: m });
      }
      if (!outlookItems.length) outlookItems = null;
    } else if (STATS.outlook[market] && STATS.outlook[market].length) {
      outlookItems = STATS.outlook[market].map((o) => ({ o, market }));
    }
  }
  if (outlookItems) {
    const byKey = {};
    for (const s of STATS.sectors) byKey[s.market + ":" + s.sector_key] = s;
    document.getElementById("next-cards").innerHTML =
      outlookItems.map(({ o, market: m }) => outlookCard(o, byKey[m + ":" + o.sector_key], m)).join("");
  } else {
    const next = inferNext(sectors);
    document.getElementById("next-cards").innerHTML = next.length
      ? next.map((n) => sectorCard(n.s, n.reasons.join(" "))).join("")
      : '<p class="stats-note">' + t().noNext + "</p>";
  }
}

async function init() {
  const periodSelect = document.getElementById("period-select");
  if (periodSelect) {
    periodSelect.value = currentPeriod;
    periodSelect.addEventListener("change", () => {
      currentPeriod = periodSelect.value;
      applyStaticLang();
      if (STATS) render(currentView);
    });
  }
  applyStaticLang();
  initLangButton(() => { applyStaticLang(); if (STATS) render(currentView); });
  try {
    let res = await fetch("/api/sector-stats");
    if (!res.ok) throw new Error("api failed");
    STATS = await res.json();
    if (!STATS.sectors || !STATS.sectors.length) throw new Error("api empty");
  } catch (apiErr) {
    try {
      const res = await fetch("stats-data.json");
      if (!res.ok) throw new Error("fetch failed");
      STATS = await res.json();
    } catch (e) {
      showStatus(t().loadError);
      return;
    }
  }
  try {
    render("ALL");
  } catch (e) {
    showStatus(t().loadError);
  }
}

init();
