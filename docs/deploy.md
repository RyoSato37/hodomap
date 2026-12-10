# Cloudflare Pagesで公開する手順（2026-12-09）

ほどマップを Cloudflare Pages で公開するための手順。まずは無料の `○○.pages.dev` で自分用に仮公開する。
独自ドメイン（hodomap.com）は、買ってから最後の「あとでやること」で足す。

> 仮公開の間は、ほかの人は実際には使えない：Supabase標準のメールは、Supabaseのプロジェクトのメンバーにしか届かないので、
> 知らない人が登録しても確認メールが届かず、登録が終わらない（Resendに切り替えるまで）。

## 0. 前もって

- [ ] Macのターミナルで `git push` が終わっていて、GitHubの `blankpage1219/hodomap` が最新になっている
- [ ] 手元で `npm run build` が通る（Cloudflareでも同じことをする）

## 1. Cloudflareのアカウントを作る（諒さん・約5分）

1. https://dash.cloudflare.com/sign-up で登録する
2. **2段階認証をすぐオンにする**（右上のアカウント → My Profile → Authentication）。管理者アカウントの乗っ取りが、外からの攻撃でいちばん現実的なので

## 2. Pagesのプロジェクトを作る（約10分）

1. 左のメニューで **Workers & Pages** → **Create** → **Pages** のタブ → **Connect to Git**
   - 「Create app」から進むと **Workers** の設定画面（デプロイコマンドが `npx wrangler deploy`）になる。それは違うので、必ず **Pages** のタブから入る
2. GitHubとつなぐ。GitHub側の画面では **Only select repositories** を選び、`hodomap` だけを許可する（ほかのリポジトリは見せない）
3. `hodomap` を選んで **Begin setup**
4. ビルドの設定を、次のとおりにする

   | 項目 | 入れる値 |
   | --- | --- |
   | Project name | `hodomap`（これが `hodomap.pages.dev` になる。使われていたら別の名前） |
   | Production branch | `main` |
   | Framework preset | `React (Vite)`（なければ None のままで下を手で入れる） |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | 空のまま |

5. **Environment variables**（環境変数）に、次を足す。値は手元の `.env.local` と同じ

   | 名前 | 値 |
   | --- | --- |
   | `VITE_SUPABASE_URL` | `https://〜.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | anon（公開用）キー |
   | `NODE_VERSION` | `22` |

   - **service_role キーは絶対に入れない**（画面のコードに入ると、誰でも全部のデータを触れてしまう）
   - anonキーは画面に入っても大丈夫な鍵（守りはRLSがしている）
   - ロボットよけを使うときは、あとで `VITE_TURNSTILE_SITE_KEY` を足す

6. **Save and Deploy**。1〜2分で終わり、`https://hodomap.pages.dev` のようなURLが出る

## 3. SupabaseにURLを登録する（約3分）

ログインのあとや、メールのリンクを押したあとに、公開したURLへ戻ってこられるようにする。

1. Supabaseの管理画面 → **Authentication** → **URL Configuration**
2. **Site URL** を公開したURL（例：`https://hodomap.pages.dev`）にする
3. **Redirect URLs** に `https://hodomap.pages.dev/**` を足す（パスワード再設定の `/reset-password` もこれで入る）
4. 開発用の `http://localhost:5173/**` は消さずに残す

## 4. 公開したら確かめること

- [ ] 公開したURLを開くと、紹介ページが出る
- [ ] `/login` でメールアドレスとパスワードでログインできる
- [ ] マップの一覧・マップ画面が開き、書いた内容が保存される（別の端末で開いても同じ）
- [ ] マップ画面で再読み込みしても、「ページが見つかりません」にならない（Pagesは自動で画面の切り替えに対応する）
- [ ] パスワードを忘れた方 → メール → リンクで、公開したURLの `/reset-password` に戻ってくる
- [ ] Chromeの開発者ツール（⌥⌘I）→ **Console** に赤いエラー（特に `Content Security Policy`）が出ていない
- [ ] 開発者ツール → **Network** → 一番上の行 → **Headers** に `content-security-policy` や `x-frame-options` が付いている（`public/_headers` が効いている）
- [ ] スマホ（モトローラ）のChromeで開き、メニューの「ホーム画面に追加」で、新しいアイコンでホーム画面に置ける

## うまくいかないとき

- **ビルドが失敗する**：Pagesの画面の **Deployments** → 失敗した行 → ログを見る。多いのは環境変数の打ち間違いと、`NODE_VERSION` の入れ忘れ
- **画面は出るがログインできない／データが出ない**：Consoleに `Content Security Policy` のエラーがあれば `public/_headers` の `connect-src` を確かめる（SupabaseのURLを変えたときは、ここも変える）
- **ログインのあと localhost に戻ってしまう**：3. のSite URLとRedirect URLsを確かめる
- **前の版に戻したい**：Pagesの **Deployments** → 戻したい版の「…」→ **Rollback**

## あとでやること

- **Googleログイン**：Google Cloud で OAuth のクライアントを作り、Supabase の Authentication → Providers → Google に入れる
- **メールをResendに切り替える**：独自ドメインが必要。日本語の文面は `supabase/templates` にある
- **独自ドメイン**：Cloudflareで買い、Pagesの **Custom domains** で足す。足したら 3. のSupabaseのURLも足す
- **ロボットよけ**：順番が大事。①CloudflareでTurnstileの鍵を作る → ②`VITE_TURNSTILE_SITE_KEY` を環境変数に足して公開し直す → ③**最後に**SupabaseのAuthentication → Attack Protection でCaptchaをオンにして秘密の鍵を入れる。③を先にすると、鍵のない画面からログインできなくなる
- **バックアップ**：`docs/backup/README.md` の手順
