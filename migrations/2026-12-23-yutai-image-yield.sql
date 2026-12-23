-- 優待ページ：画像URL・利回りカラム追加（Supabase SQL Editorで実行）
-- 実行前でもフロントは yutai.js の PHOTO_URLS と note 内の利回り表記で表示できる。
alter table public.stock_picks add column if not exists image_url text;
alter table public.stock_picks add column if not exists benefit_yield_pct numeric;
