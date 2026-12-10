# ほどマップ（hodomap）

頭のモヤモヤを、どの端末からでも迷わず整理できるマインドマップアプリ。

- 吐き出す → まとめる → 次の一歩
- 型は4つ：放射型／ロジックツリー／Whyツリー／3分け。目的から選べるので迷わない
- 通常の利用でマップ枚数の制限なし。書いた内容は他のユーザーからは見えない
- 白黒が基本のシンプルな見た目。通知やログイン日数のような「使わせる仕組み」は入れない

> 開発中です（2026年12月時点）。いまは自分用に仮公開して試しています。一般公開はPWA（ホーム画面に置けるWebアプリ）から始める予定です。

## 今できること

| 画面 | 状態 | 中身 |
| --- | --- | --- |
| ログイン | 🔶 | メールアドレスとパスワード（登録の確認メール・パスワードの再設定つき）。「Googleで続ける」は設定中 |
| マップ一覧 | ✅ | 並べ替え（更新日・作成日・名前）、型やタグで絞り込み、リスト／カード切り替え、型を選んで新規作成 |
| マップ | ✅ | 表示（自動配置）、ノードの追加・編集・削除、自動保存、ドラッグで枝ごと移動・兄弟の入れ替え、線を切る・つなぎ直す・浮いたノード、整列し直す、元に戻す・やり直す、Markdownで書き出し |
| タグ・ゴミ箱・設定 | ✅ | タグの付け外し・名前の変更・削除、ゴミ箱（30日後に自動で完全削除）、パスワードの変更、アカウント削除 |
| PWA | ✅ | ホーム画面に置ける（実機での確認は公開後） |
| スマホの調整 | 🔶 | 仮公開したURLをスマホで開けることを確認。一覧のカードはスマホで2列。残りは実機での操作確認と重さの計測 |

## 技術構成

- 画面：TypeScript + React（Vite）、React Flow（マップの描画）、Zustand（画面の状態）、d3-hierarchy（自動配置の計算）
- DB・ログイン：Supabase（PostgreSQL + Auth）。自前のサーバーは持たない
- 公開：Cloudflare Workers（Static Assets）。自分用に仮公開中（手順は `docs/deploy.md`）
- テスト：Vitest

### 設計で大事にしたこと

- **他人のデータは見えない**：画面から直接DBを読み書きするので、守りはDB側のルール（RLS：行ごとに「誰が読めるか・書けるか」を決める仕組み）に置いた。本番のDBで「別の人としてログインしたふり」をして、他人のマップを読めない・書き換えられない・消せないことを確かめている
- **保存で待たせない**：操作はまず画面に反映し、保存は後ろで1本ずつ送る。送れなかったら自動で送り直す。親より先に子を送らない順番にしている（`src/features/editor/saveQueue.ts`）
- **元に戻すは差分で持つ**：操作ごとに「変わる前」と「変わった後」のノードだけを記録する。ノードのidは画面側で作るので、消した枝を戻しても同じidのまま作り直せる（`src/features/editor/history.ts`）
- **お金をかけない**：Supabaseの無料枠とCloudflare Workersの無料プランで始められる構成
- **ログインは見慣れた形に**：「Googleで続ける」とメールアドレス＋パスワード。パスワードの中身はSupabaseが安全な形で保存し、こちらは見ない。よくあるパスワードは登録のときに弾く（`src/features/auth/authModel.ts`）
- **アカウント削除はサーバー側で**：画面から直接は消せないので、Edge Function（`supabase/functions/delete-account`）が、ログインの証明から本人を確かめて消す。画面からidは受け取らない

## フォルダ構成

```
src/
├ App.tsx              URLと画面の対応
├ lib/supabase.ts      Supabaseへの接続
├ types/database.ts    DBの型（Supabaseから自動生成）
├ styles/tokens.css    色・文字・余白の変数（白黒・ダークモード）
└ features/
  ├ auth/              ログイン・登録・パスワード再設定・ログインが必要な画面の門番
  ├ maps/              マップ一覧・タグ一覧
  ├ editor/            マップ画面（状態・保存・自動配置・元に戻す・Markdown）
  ├ tags/              タグ
  ├ trash/             ゴミ箱
  └ settings/          設定（パスワードの変更・アカウント削除）
public/_headers        公開したときの安全のための設定（Cloudflare Workersでそのまま効く）
wrangler.jsonc         Cloudflare Workersで公開する設定（distを配る・再読み込みに対応）
supabase/
├ migrations/          DBの定義（表・RLS・トリガー・関数・自動削除）
├ functions/           Edge Function（アカウント削除）
└ templates/           ログインのメールの日本語の文面
docs/                  企画・設計の要約、バックアップの手順（docs/backup）
```

## はじめかた（Mac）

```bash
npm install
cp .env.example .env.local   # SupabaseのURLと公開用キーを書く
npm run dev                  # http://localhost:5173 で開く
```

`.env.local` には公開用のキーだけを書く。管理者用のキー（service_role）は、ここにも画面のコードにも書かない。

## よく使うコマンド

```bash
npm test        # テスト（Vitest）
npm run build   # 型チェックと本番用のビルド
npm run lint    # コードのチェック（oxlint）
```

## 設計書

要件定義・基本設計・詳細設計はNotionで管理している。要約は `docs/design-summary.md`。
