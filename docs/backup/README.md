# バックアップと復元（詳細設計書 8章）

2026-12-07にひな形を作成。**まだ動いていない**（下の「準備」をしてから動く）。公開前に一度、復元テストをする。

## しくみ

- 週に1回（月曜 3:17 日本時間）、GitHub ActionsがDBの中身を書き出す
- 書き出したものは圧縮して **age** で暗号化し、非公開リポジトリ `hodomap-backup` に保存する。最新12週分だけ残す
- 鍵は2つ。**閉じる鍵**（公開鍵）はGitHubに渡す。**開ける鍵**（秘密鍵）は諒さんだけが持ち、GitHubには置かない。GitHubの設定が漏れても、中身は読めない
- 表の作り（スキーマ）は `supabase/migrations` にあるので、バックアップは中身（データ）だけ
  - 対象：ほどマップの表（maps・nodes・tags・map_tags）と、ログインの表（auth.users・auth.identities）
- 失敗したらGitHubから通知メールが届く

## 準備（1回だけ・諒さんの操作）

1. **非公開リポジトリを作る**：GitHubで `hodomap-backup` を **Private** で作る
2. **鍵を作る**（Macのターミナル）
   ```bash
   brew install age
   age-keygen -o hodomap-backup-key.txt
   ```
   - 画面に出る `Public key: age1...` が **閉じる鍵**
   - `hodomap-backup-key.txt` の中身が **開ける鍵**。パスワード管理アプリなど安全な場所に保存し、ファイルは消す。**なくすとバックアップを開けない**
3. **閉じる鍵を登録**：`hodomap-backup` → Settings → Secrets and variables → Actions → **Variables** に `AGE_RECIPIENT`（値は `age1...`）
4. **DBの接続先を登録**：Supabase → Connect → **Session pooler** の接続文字列（`postgresql://postgres.xxxx:[パスワード]@aws-...pooler.supabase.com:5432/postgres`）を、同じ画面の **Secrets** に `SUPABASE_DB_URL` として登録。GitHubの実行環境はIPv6につながらないので、Direct connectionではなくSession poolerを使う
5. **設定ファイルを置く**：このフォルダの `weekly-backup.yml` を、`hodomap-backup` の `.github/workflows/weekly-backup.yml` にコピーしてpush
6. **手で1回動かす**：Actions → weekly-backup → Run workflow。`backups/` に `.sql.gz.age` ができれば成功

## 復元のしかた（公開前に一度、別のプロジェクトで試す）

1. Supabaseで**新しいプロジェクト**を作る（テスト用。終わったら消す）
2. **表の作りを入れる**：`supabase/migrations` のSQLを古い順に流す（`supabase db push --db-url <新しいプロジェクト>`、またはSQL Editorに順に貼る）
3. **開ける**（Macで）
   ```bash
   age -d -i hodomap-backup-key.txt hodomap-YYYY-MM-DD.sql.gz.age | gunzip > data.sql
   ```
4. **中身を入れる**（トリガーや上限チェックを止めて入れる）
   ```bash
   psql "<新しいプロジェクトの接続文字列>" -v ON_ERROR_STOP=1 --single-transaction \
     -c 'set session_replication_role = replica' -f data.sql
   ```
5. 確かめる：マップ・ノード・タグの件数が元と同じか。ログインできるか
6. `data.sql` と開ける鍵のファイルを消す

## 公開前の復元テストで確かめること

- [ ] Session poolerで `pg_dump` が通るか（`auth.users` を読む権限があるか）
- [ ] 復元先でトリガー（上限チェック・更新日）が邪魔をしないか
- [ ] ゴミ箱の自動削除（Supabase Cron）とEdge Functionは、復元先で別に設定が要る（バックアップには入らない）
