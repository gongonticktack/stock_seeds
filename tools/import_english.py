#!/usr/bin/env python3
"""英語版コンテンツを Supabase へ投入する（日英切り替え対応）。

前提: migrations/2026-12-23-english-columns.sql を Supabase ダッシュボードで実行済み。
投入内容:
- stock_picks: name_en / brand_en / benefit_en / benefit_short(_en) / note_en /
  per_en / pbr_en / dividend_yield_en / market_cap_en（tools/english-data.json）
- stock_pick_runs: headline_en / detail_en（同上）
- stock_daily_reports: title_en / content_md_en（tools/english.py の定型変換で生成）
- sector_stats: sector_name_en ＋ __outlook__ 行の closes JSON へ *_en をマージ

使い方: python3 tools/import_english.py [--dry-run]
"""
import json
import os
import sys

sys.path.insert(0, os.path.expanduser(
    "~/workspace/custom-connectors/custom.supabase-write/bin"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sb  # noqa: E402
from english import daily_content_en, daily_title_en  # noqa: E402

DRY = "--dry-run" in sys.argv
DATA = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                   "english-data.json")))


def patch(table, params, body):
    if DRY:
        return
    sb.call("PATCH", table, params, body, "return=minimal")


def main():
    # カラム存在チェック（未実行なら止まる）
    try:
        sb.call("GET", "stock_picks", "select=id,name_en&limit=1")
    except Exception as e:
        print("英語カラムがありません。先に migrations/2026-12-23-english-columns.sql "
              "を Supabase ダッシュボードの SQL Editor で実行してください。", e)
        return 1

    n = 0
    for row in DATA["picks"]:
        body = {k: v for k, v in row.items() if k != "id" and v}
        if body:
            patch("stock_picks", "id=eq.%d" % row["id"], body)
            n += 1
    print("stock_picks updated:", n)

    n = 0
    for row in DATA["runs"]:
        body = {k: v for k, v in row.items() if k != "id" and v}
        if body:
            patch("stock_pick_runs", "id=eq.%d" % row["id"], body)
            n += 1
    print("stock_pick_runs updated:", n)

    # 日報: 日本語原文から定型変換で生成して投入
    reports = sb.call("GET", "stock_daily_reports",
                      "select=report_date,title,content_md&order=report_date.asc")
    n = 0
    for r in reports:
        patch("stock_daily_reports", "report_date=eq." + r["report_date"], {
            "title_en": daily_title_en(r["title"]),
            "content_md_en": daily_content_en(r["content_md"]),
        })
        n += 1
    print("stock_daily_reports updated:", n)

    # セクター名
    n = 0
    for key, name_en in DATA["sector_names_en"].items():
        market, sector_key = key.split(":", 1)
        patch("sector_stats",
              "market=eq.%s&sector_key=eq.%s" % (market, sector_key),
              {"sector_name_en": name_en})
        n += 1
    print("sector_stats names updated:", n)

    # 未来予想: closes JSON の各要素へ *_en をマージ（日本語は既存を保持）
    for market in ("JP", "US"):
        rows = sb.call("GET", "sector_stats",
                       "select=closes&market=eq.%s&sector_key=eq.__outlook__" % market)
        if not rows:
            continue
        current = rows[0]["closes"] or []
        by_theme = {o["theme"]: o for o in DATA["outlook"].get(market, [])}
        merged = []
        for o in current:
            en = by_theme.get(o.get("theme"), {})
            merged.append({**o, **{k: v for k, v in en.items() if k.endswith("_en")}})
        patch("sector_stats",
              "market=eq.%s&sector_key=eq.__outlook__" % market,
              {"closes": merged})
        print("outlook merged:", market, len(merged))
    print("done" + (" (dry-run)" if DRY else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
