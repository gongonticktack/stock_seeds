// 株ピック記録 — /api/picks から取得し、失敗時は Supabase REST へ直接フォールバック

const I18N = {
  ja: {
    docTitle: "バリューピック | 株ピック記録",
    headerSub: "バリューピック — 5年レンジ安値圏 × バリュー指標",
    summary: ["ラン", "ピック", "日本株", "米国株", "表示中"],
    searchPh: "検索（銘柄名・ブランド・キーワード）",
    filter: ["すべての市場", "日本株", "米国株"],
    footer: "データ： Supabase（stock_pick_runs / stock_picks、kind = value）",
    kind: { value: "バリュー", yutai: "優待" },
    status: { watching: "ウォッチ中", bought: "購入済", passed: "見送り", sold: "売却済" },
    statusPrefix: "状態: ", jp: "日本株", us: "米国株",
    chart: "5年チャート ", high: "高値 ", low: "安値 ",
    divYield: "配当利回り", mktCap: "時価総額", rangePos: "5年レンジ位置",
    rangeEnds: (lo, hi) => "安値 " + lo + " 〜 高値 " + hi,
    benefit: "優待", memo: "メモ: ", details: "詳細", noPicks: "ピックなし",
    noResults: "該当するピックがありません。", loadError: "データの取得に失敗しました。",
  },
  en: {
    docTitle: "Value Picks | Stock Picks",
    headerSub: "Value picks — near 5-year lows × value metrics",
    summary: ["Runs", "Picks", "Japan", "US", "Shown"],
    searchPh: "Search (name, brand, keyword)",
    filter: ["All markets", "Japanese stocks", "US stocks"],
    footer: "Data: Supabase (stock_pick_runs / stock_picks, kind = value)",
    kind: { value: "Value", yutai: "Benefit" },
    status: { watching: "Watching", bought: "Bought", passed: "Passed", sold: "Sold" },
    statusPrefix: "Status: ", jp: "Japanese stock", us: "US stock",
    chart: "5-year chart ", high: "High ", low: "Low ",
    divYield: "Dividend yield", mktCap: "Market cap", rangePos: "Position in 5-year range",
    rangeEnds: (lo, hi) => "Low " + lo + " – High " + hi,
    benefit: "Benefit", memo: "Memo: ", details: "Details", noPicks: "No picks",
    noResults: "No matching picks.", loadError: "Failed to load data.",
  },
};
const t = () => I18N[lang];

function applyStaticLang() {
  const d = t();
  document.title = d.docTitle;
  document.querySelector(".header-sub").textContent = d.headerSub;
  document.querySelectorAll(".summary-label").forEach((a, i) => { a.textContent = d.summary[i]; });
  document.getElementById("search").placeholder = d.searchPh;
  document.querySelectorAll("#filter-kind option").forEach((o, i) => { o.textContent = d.filter[i]; });
  document.querySelector("footer p").textContent = d.footer;
}

let allRuns = [];
let allPicks = [];
let chartData = {};

async function fetchChartData() {
  try {
    const res = await fetch("charts-data.json");
    if (!res.ok) return {};
    return await res.json();
  } catch (e) {
    return {};
  }
}

function chartKeyFor(pick) {
  if (pick.chart_key) return pick.chart_key;
  if (pick.run_date && pick.ticker) return pick.run_date + "-" + pick.ticker;
  return null;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs, text) {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const name of Object.keys(attrs)) node.setAttribute(name, attrs[name]);
  }
  if (text != null) node.textContent = text;
  return node;
}

function formatChartValue(v, currency) {
  const text = Number(v).toLocaleString("ja-JP", { maximumFractionDigits: 2 });
  if (currency === "JPY") return "¥" + text;
  if (currency === "USD") return "$" + text;
  return text;
}

function buildChart(pick) {
  const key = chartKeyFor(pick);
  if (!key) return null;
  const data = chartData[key];
  if (!data || !data.closes || data.closes.length < 2) return null;

  const W = 320;
  const H = 128;
  const padTop = 16;
  const padBottom = 16;
  const padX = 6;
  const plotW = W - padX * 2;
  const plotH = H - padTop - padBottom;
  let lo = Number(data.low);
  let hi = Number(data.high);
  if (!(hi > lo)) hi = lo + 1;
  const pad = (hi - lo) * 0.04;
  const yMin = lo - pad;
  const yMax = hi + pad;
  const n = data.closes.length;
  const x = (i) => padX + (i / (n - 1)) * plotW;
  const y = (v) => padTop + (1 - (v - yMin) / (yMax - yMin)) * plotH;

  const svg = svgEl("svg", {
    class: "chart-svg",
    viewBox: "0 0 " + W + " " + H,
    role: "img",
    "aria-label": t().chart + (pick.ticker || ""),
  });

  svg.appendChild(
    svgEl("line", {
      x1: padX,
      x2: W - padX,
      y1: y(hi),
      y2: y(hi),
      class: "chart-hl-line",
    })
  );
  svg.appendChild(
    svgEl("line", {
      x1: padX,
      x2: W - padX,
      y1: y(lo),
      y2: y(lo),
      class: "chart-hl-line",
    })
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: padX, y: 11, class: "chart-label" },
      t().high + formatChartValue(hi, data.currency)
    )
  );
  svg.appendChild(
    svgEl(
      "text",
      { x: padX, y: H - 4, class: "chart-label" },
      t().low + formatChartValue(lo, data.currency)
    )
  );

  const points = data.closes
    .map((v, i) => x(i).toFixed(1) + "," + y(Number(v)).toFixed(1))
    .join(" ");
  svg.appendChild(svgEl("polyline", { points: points, class: "chart-line" }));

  const last = Number(data.closes[n - 1]);
  const lx = x(n - 1);
  const ly = y(last);
  svg.appendChild(svgEl("circle", { cx: lx, cy: ly, r: 3, class: "chart-dot" }));
  const labelY = Math.max(11, Math.min(H - 4, ly - 6));
  svg.appendChild(
    svgEl(
      "text",
      { x: lx - 5, y: labelY, class: "chart-label chart-label-last", "text-anchor": "end" },
      formatChartValue(last, data.currency)
    )
  );

  return svg;
}

async function fetchDirect() {
  const cfgRes = await fetch("config.json");
  const cfg = await cfgRes.json();
  const key = cfg.supabase.key;
  const headers = { accept: "application/json" };
  headers["api" + "key"] = key;
  headers["auth" + "orization"] = "Bearer " + key;
  const base = cfg.supabase.url + "/rest/v1/";
  const [runsRes, picksRes] = await Promise.all([
    fetch(base + "stock_pick_runs?select=*&order=run_date.desc", { headers }),
    fetch(base + "stock_picks?select=*&order=id.asc", { headers }),
  ]);
  if (!runsRes.ok || !picksRes.ok) throw new Error("supabase error");
  return { runs: await runsRes.json(), picks: await picksRes.json() };
}

async function fetchPicks() {
  try {
    const res = await fetch("/api/picks");
    if (!res.ok) throw new Error("api " + res.status);
    return await res.json();
  } catch (e) {
    return fetchDirect();
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function formatPrice(pick) {
  if (pick.price == null || pick.price === "") return "";
  const num = Number(pick.price);
  const text = Number.isNaN(num)
    ? String(pick.price)
    : num.toLocaleString("ja-JP", { maximumFractionDigits: 4 });
  if (pick.currency === "円") return lang === "en" ? "¥" + text : text + "円";
  if (pick.currency === "$") return "$" + text;
  return text + (pick.currency || "");
}

function buildCard(pick) {
  const card = el("article", "card kind-" + (pick.kind || "value"));

  const head = el("div", "card-head");
  const titleWrap = el("div", "card-title-wrap");
  titleWrap.appendChild(el("h3", "card-name", loc(pick, "name") || pick.ticker || ""));
  if (pick.brand) titleWrap.appendChild(el("p", "card-brand", loc(pick, "brand")));
  head.appendChild(titleWrap);
  const badge = el(
    "span",
    "badge badge-" + (pick.kind || "value"),
    t().kind[pick.kind] || pick.kind || ""
  );
  head.appendChild(badge);
  card.appendChild(head);

  const meta = el("div", "card-meta");
  if (pick.ticker) meta.appendChild(el("span", "ticker", pick.ticker));
  if (pick.exchange) meta.appendChild(el("span", null, locExchange(pick.exchange)));
  meta.appendChild(
    el("span", null, pick.market === "US" ? t().us : pick.market === "JP" ? t().jp : pick.market || "")
  );
  meta.appendChild(
    el("span", "status", t().statusPrefix + (t().status[pick.status] || pick.status || t().status.watching))
  );
  card.appendChild(meta);

  const price = formatPrice(pick);
  if (price) card.appendChild(el("p", "card-price", price));

  const specs = el("div", "card-specs");
  const addSpec = (label, value) => {
    if (!value) return;
    // 値の先頭にラベル自体が含まれていたら取り除く（データ表記ゆれ対策）
    let v = String(value);
    if (v.startsWith(label)) v = v.slice(label.length).replace(/^[\s　]+/, "");
    const item = el("span", "spec");
    item.appendChild(el("span", "spec-label", label));
    item.appendChild(el("span", "spec-value", v));
    specs.appendChild(item);
  };
  addSpec("PER", loc(pick, "per"));
  addSpec("PBR", loc(pick, "pbr"));
  addSpec(t().divYield, loc(pick, "dividend_yield"));
  addSpec(t().mktCap, loc(pick, "market_cap"));
  if (specs.childNodes.length) card.appendChild(specs);

  if (pick.range_position_pct != null) {
    const range = el("div", "range");
    const label = el("div", "range-label");
    label.appendChild(el("span", null, t().rangePos));
    label.appendChild(
      el("span", "range-pct", Number(pick.range_position_pct).toLocaleString("ja-JP") + "%")
    );
    range.appendChild(label);
    const bar = el("div", "range-bar");
    const fill = el("div", "range-fill");
    const pct = Math.max(0, Math.min(100, Number(pick.range_position_pct) || 0));
    fill.style.width = pct + "%";
    bar.appendChild(fill);
    range.appendChild(bar);
    if (pick.range_low != null && pick.range_high != null) {
      range.appendChild(
        el(
          "div",
          "range-ends",
          t().rangeEnds(Number(pick.range_low).toLocaleString("ja-JP"),
            Number(pick.range_high).toLocaleString("ja-JP"))
        )
      );
    }
    card.appendChild(range);
  }

  const chart = buildChart(pick);
  if (chart) card.appendChild(chart);

  if (pick.benefit) {
    const benefit = el("p", "card-benefit");
    benefit.appendChild(el("span", "benefit-label", t().benefit));
    benefit.appendChild(document.createTextNode(loc(pick, "benefit")));
    card.appendChild(benefit);
  }

  if (pick.note) card.appendChild(el("p", "card-note", loc(pick, "note")));
  if (pick.memo) card.appendChild(el("p", "card-memo", t().memo + loc(pick, "memo")));

  return card;
}

function currentFilter() {
  return {
    q: document.getElementById("search").value.trim().toLowerCase(),
    kind: document.getElementById("filter-kind").value,
  };
}

function matches(pick, f) {
  if (f.kind === "JP" || f.kind === "US") {
    if (pick.market !== f.kind) return false;
  }
  if (f.q) {
    const hay = [pick.ticker, pick.name, pick.name_en, pick.brand, pick.brand_en, pick.benefit, pick.benefit_en, pick.note, pick.note_en, pick.memo]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!hay.includes(f.q)) return false;
  }
  return true;
}

function render() {
  const f = currentFilter();
  const filtering = f.kind !== "" || f.q !== "";

  const picksByRun = new Map();
  for (const p of allPicks) {
    if (!picksByRun.has(p.run_date)) picksByRun.set(p.run_date, []);
    picksByRun.get(p.run_date).push(p);
  }

  const container = document.getElementById("runs");
  container.innerHTML = "";
  let shownCount = 0;

  for (const run of allRuns) {
    const runPicks = (picksByRun.get(run.run_date) || []).filter((p) => matches(p, f));
    if (filtering && runPicks.length === 0) continue;
    shownCount += runPicks.length;

    const section = el("section", "run");
    const head = el("div", "run-head");
    const title = el("h2", "run-title");
    title.appendChild(el("span", "run-date", run.run_date));
    title.appendChild(el("span", "run-headline", loc(run, "headline")));
    head.appendChild(title);
    head.appendChild(
      el(
        "span",
        "badge badge-" + (run.kind || "value"),
        t().kind[run.kind] || run.kind || ""
      )
    );
    section.appendChild(head);

    if (run.detail) {
      const details = el("details", "run-detail");
      details.appendChild(el("summary", null, t().details));
      details.appendChild(el("p", "run-detail-text", loc(run, "detail")));
      section.appendChild(details);
    }

    if (runPicks.length) {
      const grid = el("div", "cards");
      for (const p of runPicks) grid.appendChild(buildCard(p));
      section.appendChild(grid);
    } else {
      section.appendChild(el("p", "no-picks", t().noPicks));
    }

    container.appendChild(section);
  }

  document.getElementById("count-shown").textContent = shownCount;

  const msg = document.getElementById("status-msg");
  if (container.childNodes.length === 0) {
    msg.textContent = t().noResults;
    msg.hidden = false;
  } else {
    msg.hidden = true;
  }
}

function initSummary() {
  document.getElementById("count-runs").textContent = allRuns.length;
  document.getElementById("count-picks").textContent = allPicks.length;
  document.getElementById("count-jp").textContent = allPicks.filter(
    (p) => p.market === "JP"
  ).length;
  document.getElementById("count-us").textContent = allPicks.filter(
    (p) => p.market === "US"
  ).length;
}

async function init() {
  applyStaticLang();
  initLangButton(() => { applyStaticLang(); render(); });
  const msg = document.getElementById("status-msg");
  chartData = await fetchChartData();
  try {
    const data = await fetchPicks();
    // 優待は専用ページ（yutai.html）へ分離したので、このページはバリューのみ
    allRuns = (data.runs || []).filter((r) => r.kind !== "yutai");
    allPicks = (data.picks || []).filter((p) => p.kind !== "yutai");
  } catch (e) {
    msg.textContent = t().loadError;
    msg.hidden = false;
    return;
  }
  initSummary();
  render();

  document.getElementById("search").addEventListener("input", render);
  document.getElementById("filter-kind").addEventListener("change", render);
}

init();
