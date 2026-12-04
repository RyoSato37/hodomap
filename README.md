# ほどマップ（hodomap）

頭のモヤモヤを、どの端末からでも迷わず整理できるマインドマップアプリ。

- 吐き出す → まとめる → 次の一歩
- 型は4つ：放射型／ロジックツリー／Whyツリー／3分け
- 通常の利用でマップ枚数の制限なし。書いた内容は他のユーザーからは見えない

## 技術構成

- 画面：TypeScript + React（Vite）、React Flow、Zustand、d3-hierarchy
- DB・ログイン：Supabase（PostgreSQL + Auth + RLS）。自前のサーバーは持たない
- 公開：Cloudflare Pages（PWA）

## はじめかた（Mac）

```bash
npm install
cp .env.example .env.local   # SupabaseのURLとanonキーを書く
npm run dev
```

DBの定義は `supabase/migrations/` にある。

## 設計書

要件定義・基本設計・詳細設計はNotionで管理。要約は `docs/design-summary.md`。
