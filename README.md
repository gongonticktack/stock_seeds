# 株ピック記録

バリュー株／株主優待のスクリーニング実行日（ラン）ごとに、ピック銘柄をまとめた記録サイト。

公開URL: https://stockpicks.gongonticktack.workers.dev/

## データ

- データソースは Supabase のテーブル `public.stock_pick_runs` と `public.stock_picks`
- 初期データの投入は `schema.sql` を Supabase の SQL Editor で実行する（テーブル作成・RLS・公開 select ポリシー・全ラン／全ピックのシードを含む）
- サイトは Cloudflare Worker の `/api/picks` 経由で Supabase REST からランとピックを読み取り、失敗時はブラウザから直接 Supabase REST を読む
- 接続情報（URL と anon キー）は `config.json` にある。書き込みは公開していない（RLS で select のみ許可）

## ローカル開発

```sh
npm install
npm run dev
```

## デプロイ

```sh
npm run deploy
```

wrangler で Cloudflare Workers にデプロイされる（`wrangler.jsonc` の `name: stockpicks`）。

## 日英切り替え（2026-12-23）

- 全ページ共通の切り替えボタン（lang.js、localStorage で保持）。UI文言に加え、カード内のデータも英語表示に切り替わる。
- 英語データは DB の英語カラムに記録する：stock_picks（name_en / brand_en / benefit_en / benefit_short / benefit_short_en / note_en / memo_en / per_en / pbr_en / dividend_yield_en / market_cap_en）、stock_pick_runs（headline_en / detail_en）、stock_daily_reports（title_en / content_md_en）、sector_stats（sector_name_en、未来予想は closes JSON 内の *_en）。
- カラム追加は `migrations/2026-12-23-english-columns.sql` を Supabase ダッシュボードの SQL Editor で実行する。
- 既存データの英訳投入は `python3 tools/import_english.py`（英訳データは `tools/english-data.json`、日報は `tools/english.py` の定型変換で生成）。
- 英語データが無い項目は日本語表示にフォールバックする。新規登録（平日夜の取り込み・月次優待・日報同期・統計更新）の手順にも英語登録を含めてある。
