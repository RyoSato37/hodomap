# メールの設定（Resend と 問い合わせ用アドレス）

2026-12-12 作成。hodomap.com を買ったので、止まっていたメールの作業ができるようになった。
やるのは諒さん（各サービスの画面の操作）。この手順どおりに進めれば、コードの変更はいらない。

- **A. Resend**：ログインのメール（登録の確認・パスワードの再設定・メールアドレスの変更）を hodomap.com から送る。
  今の Supabase 標準のメールは、プロジェクトのメンバー（諒さん）にしか届かないので、**ほかの人が登録を終えられない**。テスターを呼ぶ前に必須
- **B. Cloudflare Email Routing**：`hello@hodomap.com` 宛てのメールを、今の Gmail に転送する。規約の「お問い合わせ先」に書く
- A と B は DNS の別の場所を使うのでぶつからない（A は `send.hodomap.com` と `resend._domainkey`、B は `hodomap.com` そのもの）

---

## A. Resend でログインのメールを送る（30分ほど）

### A-1. Resend に登録して、ドメインを足す
1. https://resend.com で登録（無料プラン：1日100通・月3,000通。今の規模なら足りる）。登録したら**2段階認証もオン**にする
2. **Domains** → **Add Domain** → `hodomap.com`、地域（Region）は **Tokyo（ap-northeast-1）** があればそれ
   - Resend は「サブドメイン（mail.hodomap.com など）を使うのがおすすめ」と書いている。メールの評判を本体と分けるため。
     ほどマップの規模ならどちらでもよいので、送り元がすっきりする `hodomap.com` で進める
3. **Sign in to Cloudflare**（自動で設定）を押して、Cloudflare にログインして許可する
   - 自動がうまくいかないときだけ、Resend に出た3つ（MX・TXT・TXT）を Cloudflare の DNS に手で足す。
     名前の欄は `send.hodomap.com` ではなく `send` だけを入れる（ドメインは自動で付く）
4. 数分〜で Resend の画面が **Verified** になれば OK

### A-2. なりすまし防止の記録（DMARC）を足す（2分）
Gmail は、送り元に DMARC の記録がないメールを迷惑メールにしやすい。
Cloudflare → hodomap.com → **DNS** → **レコードを追加**
- タイプ：`TXT`
- 名前：`_dmarc`
- コンテンツ：`v=DMARC1; p=none;`

（`p=none` は「チェックに失敗しても止めない」。まずはこれで様子を見る）

### A-3. Resend の鍵（API キー）を作る
1. Resend → **API Keys** → **Create API Key**
2. 名前：`supabase-hodomap`、権限：**Sending access**、ドメイン：`hodomap.com`
3. 出てきた `re_...` を**その場で** A-4 に貼る。**どこにも保存しない・コードにも .env にも入れない**（画面を閉じると二度と見られないが、なくしたら作り直せばよい）

### A-4. Supabase に送り先を設定する
Supabase → **Authentication** → **Emails** → **SMTP Settings** → **Enable Custom SMTP** をオン

| 欄 | 入れるもの |
| --- | --- |
| Sender email | `no-reply@hodomap.com` |
| Sender name | `ほどマップ` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | A-3 の `re_...` |

→ **Save**

### A-5. 日本語の文面を貼る
Supabase → **Authentication** → **Emails** → **Templates**。`supabase/templates/README.md` の表のとおり、3種類それぞれに件名と HTML を貼って保存する。

### A-6. 確かめる
- [ ] 自分のアドレスで「パスワードを忘れた方」→ 日本語のメールが `ほどマップ <no-reply@hodomap.com>` から届く（迷惑メールに入っていないかも見る）
- [ ] 別のメールアドレス（家族のものは使わない。Gmail の `ryo+test@gmail.com` のように `+` を付けると、同じ受信箱に別のアドレスとして届く）で https://hodomap.com/signup から登録 → 確認メールが届く → 押すと登録が終わる
- [ ] 試しに作ったアカウントは、設定画面から削除しておく

---

## B. 問い合わせ用のアドレス hello@hodomap.com（10分ほど）

1. Cloudflare → hodomap.com → **メール（Email）** → **Email Routing** → **始める（Get started）**
2. カスタムアドレス：`hello` → 転送先：今の Gmail
3. Gmail に Cloudflare から確認メールが届くので、リンクを押す
4. Cloudflare が「DNS のレコードを足しますか？」と聞くので **追加して有効にする**
5. 別のアドレスから `hello@hodomap.com` に送って、Gmail に届けば OK

- これは**受け取るだけ**。返事を `hello@hodomap.com` から送るのは、まだしない（Gmail から返すと諒さんの Gmail のアドレスが相手に見える。気になるようになったら、そのとき考える）
- 届いたメールに返事をするときの言い方は、Notion の「向けない人・つらい声が来たときの対応（たたき台）」

---

## 終わったらやること（Claude）
- 規約の「お問い合わせ先」に `hello@hodomap.com` を入れる（`src/pages/legalText.ts`）
- `docs/deploy.md` の「仮公開の間は、ほかの人は実際には使えない」の注意を消す
