-- 日英切り替え対応: カード内コンテンツの英語版カラム追加
-- Supabase ダッシュボード（プロジェクト job_post）の SQL Editor で実行する。
-- 既存の public read ポリシーは行単位のため、新カラムもそのまま anon 読み取り可。

alter table public.stock_picks
  add column if not exists name_en text,
  add column if not exists brand_en text,
  add column if not exists benefit_en text,
  add column if not exists benefit_short text,
  add column if not exists benefit_short_en text,
  add column if not exists note_en text,
  add column if not exists memo_en text,
  add column if not exists per_en text,
  add column if not exists pbr_en text,
  add column if not exists dividend_yield_en text,
  add column if not exists market_cap_en text;

alter table public.stock_pick_runs
  add column if not exists headline_en text,
  add column if not exists detail_en text;

alter table public.stock_daily_reports
  add column if not exists title_en text,
  add column if not exists content_md_en text;

alter table public.sector_stats
  add column if not exists sector_name_en text;
