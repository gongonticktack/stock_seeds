"""英語版テキスト生成ヘルパー（日英切り替え対応）。

- metric_en: PER/PBR/配当利回り/時価総額の表示テキストを英訳する
- daily_title_en / daily_content_en: 株式日報の見出し・定型文を英訳する
  （ニュース見出しや銘柄説明などの自由文は日本語のまま残る）
"""
import re

_METRIC_REPL = [
    ("FY27会社見通しの調整後EPS", "on FY27 company-guidance adjusted EPS"),
    ("換算", " basis"), ("実績PERは高め", "trailing P/E is higher"),
    ("会社予想", "company forecast "), ("予想PER", "Forward P/E "), ("実績PER", "Trailing P/E "),
    ("実績", "trailing "), ("予想", "forward "),
    ("増配発表後は", "after the dividend hike: "), ("増配後の", "post-hike "),
    ("増配発表", "dividend hike announced"), ("次回権利落ち", "next ex-div date "),
    ("四半期配当を", "quarterly dividend "), ("四半期配当", "quarterly dividend "),
    ("年間", "annual "), ("利回り", "yield "),
    ("年連続増配", " consecutive years of dividend growth"),
    ("無配", "No dividend"), ("高い", "high"),
    ("簿価が小さく参考外", "tiny book value, not meaningful"),
    ("出所により乖離", "sources differ"), ("出所で乖離", "sources differ"),
    ("で約", ", approx. "), ("円", " yen"), ("約", "approx. "), ("倍", "x"),
    ("〜", "–"), ("・", ", "), ("、", ", "), ("＝", " = "),
    ("（", " ("), ("）", ")"), ("へ", " to "), ("を", " "), ("は", " "),
]


def metric_en(s):
    if not s:
        return s
    out = str(s)
    out = re.sub(
        r"([\d,]+(?:\.\d+)?)〜([\d,]+(?:\.\d+)?)億円",
        lambda m: "¥%g–%gB" % (float(m.group(1).replace(",", "")) / 10.0,
                                 float(m.group(2).replace(",", "")) / 10.0),
        out)
    out = re.sub(r"([\d,]+(?:\.\d+)?)億円",
                 lambda m: "¥%gB" % (float(m.group(1).replace(",", "")) / 10.0), out)
    out = re.sub(r"([\d.]+)兆円", lambda m: "¥%gT" % float(m.group(1)), out)
    out = re.sub(r"(\d+/\d+)に", r"on \1: ", out)
    for a, b in _METRIC_REPL:
        out = out.replace(a, b)
    out = re.sub(r"\s+", " ", out).strip()
    return out.replace("( ", "(").replace(" )", ")")


_WEEKDAY_EN = {"月": "Mon", "火": "Tue", "水": "Wed", "木": "Thu",
               "金": "Fri", "土": "Sat", "日": "Sun"}


def daily_title_en(title):
    if not title:
        return title
    m = re.match(r"株式日報｜(\d{4}-\d{2}-\d{2})（(.)）", title)
    if m:
        return "Daily Stock Report | %s (%s)" % (m.group(1), _WEEKDAY_EN.get(m.group(2), m.group(2)))
    return title.replace("株式日報", "Daily Stock Report")


_DAILY_REPL = [
    # 見出し
    ("## 市場指数（直近取得値）", "## Market indices (latest available)"),
    ("## 市場関連ニュース（見出し・公開日時を参照）",
     "## Market news (headlines and publication times)"),
    ("日本株｜過去5年安値圏候補", "Japanese stocks | Near 5-year lows"),
    ("米国株｜過去5年安値圏候補", "US stocks | Near 5-year lows"),
    ("日本株｜直近営業日の変動率（監視銘柄内）", "Japanese stocks | Latest-session movers (watchlist)"),
    ("米国株｜直近営業日の変動率（監視銘柄内）", "US stocks | Latest-session movers (watchlist)"),
    ("日本株｜週間変動率（監視銘柄内）", "Japanese stocks | Weekly movers (watchlist)"),
    ("米国株｜週間変動率（監視銘柄内）", "US stocks | Weekly movers (watchlist)"),
    ("日本株｜今週の注目候補（前営業日の変動率を基に選定・予想ではない）",
     "Japanese stocks | This week's candidates (based on prior-session moves, not a forecast)"),
    ("米国株｜今週の注目候補（前営業日の変動率を基に選定・予想ではない）",
     "US stocks | This week's candidates (based on prior-session moves, not a forecast)"),
    # 冒頭・表
    ("日本時間の生成日：", "Generated (JST): "),
    ("日本時間の対象日：", "Report date (JST): "),
    ("／前営業日の注目変動", " / notable moves in the prior session"),
    ("株価はデータ提供元で確認できた**直近の通常取引終値**です。日本・米国それぞれの最終取引日を明記しています。",
     "Prices are the **latest regular-session closes** confirmed from the data provider. The last trading day is stated for Japan and the US separately."),
    ("監視対象銘柄から選定しており、市場全銘柄の値上がり率ランキングではありません。",
     "Selections come from a watchlist; this is not a market-wide gainers ranking."),
    ("| 指数 | 最終取引日 | 終値 | 前日比 |", "| Index | Last trading day | Close | Change |"),
    ("日経平均", "Nikkei 225"), ("NASDAQ総合", "Nasdaq Composite"), ("NYダウ", "Dow Jones"),
    ("ニュースの取得に失敗しました。", "Failed to fetch news."),
    # 銘柄カードのラベル
    ("[株価・5年チャート]", "[Price / 5-year chart]"),
    ("**直近終値：", "**Latest close: "), ("｜前日比：", " | Change: "),
    ("**取引日：", "**Trading day: "), ("（現地市場の通常取引終値）", " (regular-session close, local market)"),
    ("**事業概要（登録情報）：**", "**Business (registered info):**"),
    ("**主要ブランド・サービス（登録情報）：**", "**Main brands / services (registered info):**"),
    ("**主要リスク（登録情報）：**", "**Main risks (registered info):**"),
    ("**事実・注目理由：**", "**Facts / why it stands out:**"),
    ("**事業環境：**", "**Business environment:**"),
    ("**予想・確認点：**", "**Outlook / what to check:**"),
    ("**注目理由：**", "**Why it stands out:**"),
    ("**安値の理由：**", "**Why it is near its low:**"),
    ("**業績・財務（取得値）：**", "**Earnings / financials (fetched):**"),
    ("業績・財務データは取得できませんでした。評価保留。",
     "Earnings/financial data could not be fetched. Assessment on hold."),
    ("**理由の参考資料：**", "**Sources for the above:**"),
    ("**関連報道の見出し（直接の株価変動要因とは限りません）：**",
     "**Related headlines (not necessarily the direct cause of the move):**"),
    ("直近営業日の前日比", "Prior-session change "),
    ("週間騰落率", "weekly change "),
    ("変動の継続は未確定。次回決算・一次情報を確認。",
     "Whether the move continues is uncertain. Check the next earnings release and primary sources."),
    ("業績、財務、事業環境の改善が継続するかを確認。安値が底値とは限りません。",
     "Check whether earnings, financials and the business environment keep improving. A low price does not guarantee a bottom."),
    ("という話題に注目。主力事業の需要拡大や収益への波及を見たい材料です。",
     " — a topic worth watching for spillover into core-business demand and earnings."),
    # 5年レンジ表示
    ("**5年高値", "**5-year high"), ("5年安値", "5-year low"),
    ("● 現在", "● Now"),
    ("価格レンジ位置は「(現在値−5年安値)÷(5年高値−5年安値)」。取得できた過去5年の日足（少なくとも約4年分）を使用し、配当再投資は含みません。",
     "Range position = (current − 5y low) / (5y high − 5y low), using available daily bars for the past 5 years (at least ~4 years), excluding dividend reinvestment."),
    # 末尾の注意書き
    ("**データの注意：** 株価・5年高安値はYahoo Financeの非公式取得経路を使用します。データ遅延、株式分割調整、欠損、提供元の仕様変更があり得ます。5年高安値は取得できた日足データに限ります。",
     "**Data note:** Prices and 5-year highs/lows come via an unofficial Yahoo Finance route. Delays, split adjustments, gaps and provider spec changes are possible. 5-year highs/lows cover only the daily data obtained."),
    ("**ニュースの注意：** GoogleニュースRSSの見出しは参考情報であり、記事本文や一次情報の確認を保証しません。",
     "**News note:** Google News RSS headlines are for reference only and do not guarantee verification of article bodies or primary sources."),
    ("**投資助言ではありません。** 安値圏は割安や反発を保証しません。",
     "**Not investment advice.** Trading near lows does not guarantee undervaluation or a rebound."),
    ("**注記：**", "**Note:**"),
]


def daily_content_en(md):
    if not md:
        return md
    out = md
    # タイトル行
    out = re.sub(r"^# 株式日報｜(\d{4}-\d{2}-\d{2})（(.)）",
                 lambda m: "# Daily Stock Report | %s (%s)"
                 % (m.group(1), _WEEKDAY_EN.get(m.group(2), m.group(2))),
                 out, flags=re.M)
    for a, b in _DAILY_REPL:
        out = out.replace(a, b)
    out = re.sub(r"(\d)銘柄", r"\1 stocks", out)
    # 円表記（数値の直後）
    out = re.sub(r"([\d,]+\.\d+)円", r"¥\1", out)
    out = re.sub(r"([\d,]+)円", r"¥\1", out)
    return out
