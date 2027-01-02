# inquiry-platform の Tomokichi 環境

最終更新: 2027-01-02。

お問い合わせ・通報・運営 API（`admin.tmkch.io`）は、公開 OSS の [tomoki013/inquiry-platform](https://github.com/tomoki013/inquiry-platform) を Tomokichi の設定でデプロイしたものです。基盤は API とセキュリティの共通部分だけを提供し、Studio の管理画面 UI はこの Repository の `apps/admin` にあります。基盤には Tomokichi 固有の値は無く、それらはすべてこの Repository に置いています（ADR-023）。

## v0.38.1: 対外メールの配送結果を受け取る（2027-01-02）

- 管理画面から送った対外メールの配送結果（sent / delivered）が、Message-ID の食い違いで毎回断られていた（Core が 409、Project の受け口が 503）。配送結果が運ぶ転送側の Message-ID で、送信時の仮の ID を置き換えて記録する。相手の返信もヘッダで同じ会話につながる。
- 変わるのは Core だけ。migration は無い。戻すときは `release.json` を v0.38.0 に戻して Core を配信する。

## v0.38.0: 滞留の計測（2026-12-31）

- Core が 5 分ごとに、配送と、預かり中の問い合わせの待ち件数・最古の待ち時間・失敗の件数を `METRICS`（Analytics Engine `tomokichi_app_signals`）に書く。読むのは tomokichi-status。Project・宛先・本文は書かない。
- 変わるのは Core だけ。migration は無い。戻すときは `release.json` を v0.37.0 に戻して Core を配信する。
- 通報基盤と通知基盤も、同じ計測が入った版に上げた（`deploy/*/release.json`）。

## v0.37.0: 添付と、アプリ登録のないサービス（2026-12-31）

- `ProjectOperator` が、やり取りに付いた添付の一覧と中身を、自分の Project の分だけ返す。
- `apps` に登録のない Studio（`tmkch-io`）の問い合わせも、binding に名前があれば `ProjectOperator` で開ける。チケット基盤の画面が使う。
- 変わるのは Core だけ。migration と設定の変更は無い。戻すときは `release.json` を v0.36.0 に戻して Core を配信する。

## v0.36.0: 入口の一本化とメール受信の権限縮小（2026-12-27）

- 共有コードを読めるのは `https://inquiry-mcp.tmkch.io/mcp` だけ。Gateway の `/inquiry-mcp`、日記の operator MCP の `read_approved_inquiry`、`mcp.zakkary.app` は廃止した（Zakkary の本番反映はその Repository の次のデプロイ）。
- `inquiry-mail` は Core 全体（`AdminCore`）ではなく、受信の保存だけができる `MailIngress` を呼ぶ（binding `MAIL_CORE`）。
- 共有キーの Resend には送信記録の照会をしない（権限が無く 401 が続いていた）。
- 反映順は Core → mail-ingress → Gateway → share-mcp。migration は無い。戻すときは `release.json` と `mail-ingress.config.ts` を一緒に戻す。

## v0.35.0: AI への共有の入口を1つに（2026-12-27）

- 共有コードは今までどおり各管理画面（Studio・日記・Zakkary）で作る。AI は `https://inquiry-mcp.tmkch.io/mcp` の1つをつなげば、どのプロダクトのコードも読める。
- Worker は `tomokichi-inquiry-share-mcp`（`deploy/inquiry-platform/share-mcp.config.ts`）。Core の `InquiryShares` だけに bind し、できるのはコードの引き換えだけ。Access アプリ「Inquiry share MCP」は Owner だけを通し、Managed OAuth で接続する。Worker も Access の JWT を検証する。
- 共有の発行と引き換えが監査ログに残る（`inquiry_share.created`、`inquiry_share.redeemed`）。コードと文章は残さない。
- 以前の入口は v0.36.0 で廃止した。
- 反映順は Core → share-mcp → 各管理画面。migration は無い。戻すときは `release.json` を v0.34.0 に戻し、share-mcp の Worker を外す。

## v0.34.0: AI への共有と外部メールを各プロダクトへ（2026-12-27）

- Zakkary と日記の「AI への共有」、日記の外部メールは、それぞれの管理画面と API が `ProjectOperator`（自分の Project だけ）を直接呼ぶ。`admin.tmkch.io` と Gateway は通らない。
- 共有コードを読む MCP も分かれた。日記は `mcp.tomokichidiary.com/operator/mcp`、Zakkary は `mcp.zakkary.app/mcp`、Studio のサービスは今までどおり `admin.tmkch.io/inquiry-mcp`。
- Gateway から `INQUIRY_SHARE_*`・`EXTERNAL_MAIL_*` の設定と binding を外した。外部メールを使える人（`EXTERNAL_MAIL_OPERATORS`）は Core の設定のまま。
- 反映順は Core → 日記・Zakkary → Gateway → Studio の管理画面。migration は無い。

## v0.33.0: チケットと通報を別の基盤へ（2026-12-27 反映）

- 番号・状態・担当・履歴はチケット基盤、通報の証拠と審査は通報基盤が正（ADR-025）。`api.config.ts` の `TICKET_PROJECTS[..].switched` と `PROJECT_FEATURES[..].moderationPlatform` で Project ごとに選ぶ。手順と戻し方は inquiry-platform の `docs/operations/tickets.md`。
- 通報の審査は、Studio は `admin.tmkch.io/reports/<ID>`、Zakkary は Zakkary の管理画面で行う。どちらも通報基盤を直接呼ぶ。
- 切り替えた Project の旧い通報表は、引き渡した時点のまま残る。旧い `cases` 表には、やり取りとチケットをつなぐ行が今も作られるが、状態の正ではない。
- 切り替えた後は、旧い表に状態の変更が無いため、設定だけを戻さない。先に差分を記録する。

## 設定を cf 形式へ移行（2026-12-07）

- `deploy/inquiry-platform/{api,admin,mail-ingress}.config.ts` を追加し、`*.jsonc` を削除した。値は jsonc から機械的に移した。jsonc に無く本番にだけあった変数は、本番の現行 version から足した。
  - Core（`cb358b3e`）: `EXTERNAL_MAIL_IDENTITIES`・`EXTERNAL_MAIL_OPERATORS`・`EXTERNAL_MAIL_RETENTION_DAYS`・`EXTERNAL_MAIL_REVIEW_URLS`
  - Gateway: `EXTERNAL_MAIL_CONSOLES`（v0.34.0 で廃止）
  - mail-ingress: `MAIL_IMPORT_TRUST_CLOUDFLARE_MX`
- `pnpm deploy:inquiry check` の dry-run で、3 Worker の変数・bindings が本番と一致することを確かめた。Secret（`MAIL_IMPORT_ROUTES` など）は Worker に残り、設定ファイルには書かない。
- `storage-apply.mjs`（完了済みの専用表移行）は、Wrangler の file import 用に D1 binding だけの設定を書き出す。

## v0.21.2: Discord の投稿先が無い間の通知を残す（2026-12-07 反映）

- inquiry-platform #50。Project の Discord Bot が `waiting_for_channel` を返したとき、通知を完了扱いで捨てず `DISCORD_CHANNEL_UNAVAILABLE` で再試行し、使い切ったら配送処理画面に残す。
- **本番の Core は 2026-12-07 に、この Repository の外の設定で v0.21.1（外部メール、migration 0026〜0030 適用済み）が出ていた。** そのため v0.21.2 は、本番で動いていた版と変数・bindings が全文一致することを確かめた設定から `deploy api` 相当（Core のみ）で出した。反映後 `cb358b3e-8881-436b-b0df-1a6f0fdff03e`、切り戻し先 `99e06094-e1e9-4a8a-8b9e-137614e0ef56`（v0.21.1）。
- 設定は上記「設定を cf 形式へ移行」で Repository に入った。

## v0.19.0: 返信の差出人と署名を Project のアドレスから選ぶ

- `OperatorReply.from` / `signature` で、Project が許可したアドレスから、そのアドレスの署名で返信できる。許可は `api.jsonc` の Project の route の `senderAddresses`（完全一致）か `senderDomains`（ドメイン）。並べていない Project は何も変わらない。
- Zakkary の route に `senderDomains: ["zakkary.app"]` を足した。企業・店舗への返信を tech@ / sales@ / 個人アドレスから送れる（Zakkary 側の `SUPPORT_SENDER_IDENTITIES_ENABLED` で有効）。お客様への返信は従来どおり support@。
- `mail-ingress.jsonc` に tech@zakkary.app / sales@zakkary.app を Zakkary として追加（Email Routing の Worker ルールも追加済み）。部署アドレス宛ての返事も同じチケットに入る。
- migration・SDK の変更は無い（SDK の型は増えたが、Studio の SDK は v0.12.0 のまま）。デプロイは `deploy api`（mail-ingress は設定変更のみで反映済み）。

## Studio の問い合わせ返信

Studio・Remeet・Colorvia・Yohaku の問い合わせは、受付アドレス `support@tmkch.io` を受付メールと手動返信の CC に追加します。どちらのメールも件名の末尾に `[TK-…]` が入り、手動返信の件名は送信前に編集できます。

- Studio の共有フォームと受付メールを使います。メールからの新規起票は共有受付先に割り当て、アプリ別の問い合わせではフォーム受付と既存チケットへのメール返信を使います。アプリ内通報は Remeet で受け付けます。
- 一次受付メールは旅行日記と同じ本文構成で、サイト名と署名を Studio の表記に合わせています。初回のみ `inquiry_receipt_studio` の seed が必要です。
- この変更は問い合わせ基盤 v0.18.0 を使います。一次受付テンプレートを登録してから Core → Gateway → Studio 管理画面の順で反映します。

## v0.16.0: 返信を自分の受付アドレスにも CC

- メール配信設定（`api.jsonc` の Project ごとの route）の `replyCcSupport: true` で、管理画面からの返信と自動の受付メールすべての CC に、その Project の `supportEmail` を入れる。Diary は `contact@tomokichidiary.com`。
- 自分のアドレス（`SUPPORT_EMAIL`・`NOREPLY_EMAIL`・`REPORT_EMAIL`・各 route の `supportEmail`・Project のメール設定の `supportEmail`）から届いたメールは取り込まない。CC の控えが mail-ingress に戻っても、新しい問い合わせにも既存のやり取りにもならない（mail-ingress の転送は今までどおり取り込みの前に行う）。
- Diary の mail-ingress route に転送先 `tomokichidiary@gmail.com`（Email Routing で確認済み）を足した。contact@ に届くメールは、読者からのものも CC の控えも Gmail に届く。CC に出るアドレスは contact@ のまま。
- migration・SDK の変更は無い。デプロイは `deploy all`（Core のコードと mail-ingress の設定が変わる）。

## v0.12.3: Project ごとの AI 共有とマスク

- Studio・Diary・Zakkary の問い合わせ詳細から共有を準備する（Diary と Zakkary の共通レビュー画面は v0.34.0 で廃止し、それぞれの管理画面に移した）。サイト別の共有可否は Core の `PROJECT_FEATURES` の `inquiryShare` で設定する。
- メールアドレスと電話番号らしき箇所はブラウザ内でマスクして取り込める。選択範囲のマスクと直接編集も使える。作業後の全文を確認した時点で共有コードを発行する。

## v0.12.2: 確認済みの問い合わせだけを共有する MCP

- チケット詳細の「AIへの共有を準備」で、1件分のやり取りから共有する文章を確認し、専用 MCP `/inquiry-mcp` 用のコードを発行する。コードは同じ Access アカウントで10分以内に一度使える。
- 返信案は MCP クライアント側で作り、宛名などは管理画面に戻って差し替える。本番は D1 migration `0023` → Core → Gateway → 管理画面の順。SDK は v0.12.0 を継続する。

## v0.12.1: MCP の返信下書き

- 管理 MCP は停止。問い合わせ・通報の本文や会話履歴には、利用者が書いた個人情報が含まれる場合がある。MCP を再開する場合は専用の入口と、共有できる内容に絞ったデータ契約を用意する。
- SDK は v0.12.0 のまま。Core → Gateway の順で更新する。

## v0.12.0: Project ごとの機能選択

- `deploy/inquiry-platform/api.jsonc` の `PROJECT_FEATURES` で、一次受付メール・手動返信・署名・添付・通知などを受付種別ごとに選ぶ。既存の差出人・文面・署名・配送先は引き継ぐ。
- 本番 D1 に migration `0022_intake_verifications.sql` を適用してから 3 Worker を更新する。既存フォームで検証している Turnstile は引き続きフォーム側で検証する。

## v0.11.2: テスト基盤のメジャー更新

- テスト基盤を `@cloudflare/vitest-plugin`・vitest 5・vite 8・TypeScript 7 に上げ、受信メールの解析に使う postal-mime を 4 にした版。Worker の bindings・SDK の型は v0.11.1 と同じ。
- migration の追加は無い。デプロイは `migrate` → `deploy all`。

## v0.11.1: 依存の脆弱性修正

- hono 4.13.13（`serveStatic` のパス二重デコード）と vite 7.3.7（launch-editor）など、依存を各メジャー内の最新に上げただけの版。Worker の挙動・bindings・SDK の型は v0.11.0 と同じ。
- migration の追加は無い。v0.11.0 の `0021` が未適用なら、`migrate` で一緒に入る。デプロイは `migrate` → `deploy all`。

## v0.11.0: 受付メールを Project ごとに設定

- 自動受付メールを送るかどうかと文面のテンプレートを、seed の `mailSettings[]` の `inquiryReceipt` / `inquiryReceiptTemplate` で Project ごとに決める（D1 の `app_mail_settings`）。メールルート（`PROJECT_MAIL_PROVIDERS`）の同名項目より優先される。
- Zakkary は `zakkary_auto_ack`（Zakkary の管理画面で編集する全文）で基盤が送る。Zakkary の Worker はもう送らない（zakkaya-discovery #37）。
- Diary も一次受付を送る。最新の運用は下記「Diary のメール返信運用」を参照。
- 受付メールのテンプレートでは `{{receiptId}}` と件名が使え、`{{userName|お客様}}` のように値が無いときの語を書ける。
- migration `0021_inquiry_receipt_settings.sql` を追加（`app_mail_settings` に列を追加）。デプロイは `migrate` → `seed` → `deploy api` の順。

## v0.10.0: 自動受付メール・1スレッド化・全員に返信・結び

- 新しい問い合わせ（Webフォーム、新規メール）に受付番号つきの自動受付メールを送る（Zakkary を含む）。文面は返信定型文 `inquiry_receipt` / `inquiry_receipt_<slug>` で上書きできる。
- 返信ごとに Message-ID を付けて保存するので、1件のやりとりは相手のメールソフトで1つの会話になり、相手の返信も同じチケットに入る。
- 返信は全員に返信（相手の最新メールの差出人と To/Cc を CC。自分たちのアドレスは除く）。
- `BRANDING.replyClosing`（「以上、よろしくお願いいたします。」）を全メールの署名の直前に付ける。
- migration の追加はない。

## v0.9.0: 専用テーブルへの移行済み

2026-10-16に全Projectを専用テーブルへ切替・sealした。[実行記録](storage-isolation-2026-10-16.md)と
[移行・新Project追加手順](../../deploy/inquiry-platform/STORAGE-MIGRATION.md)を参照。
**以後の障害は前進修復する。下記の旧タグへの書込rollback手順はv0.9.0には適用しない。**

## どこに何があるか

| パス | 何か |
|---|---|
| `apps/api/package.json` の `@inquiry-platform/sdk` | 使う release tag（例 `#v0.2.0`）。SDK とデプロイする Worker の版をこの 1 行で決める |
| `deploy/inquiry-platform/api.config.ts` | Core（`inquiry-core`）。D1 `inquiry-core`、R2 `inquiry-files`、アドレス、`BRANDING`、`SIGNED_MODERATION`、Project ごとのメール配信設定（Diary のロゴ・結び・Resend key を含む） |
| `deploy/inquiry-platform/admin.config.ts` | API Gateway（`inquiry-gateway`、Access の JWT 検証）。route を持たず、`apps/admin` から Service Binding で呼ばれる。UI の assets は設定しない |
| `apps/admin` | Studio の運営画面（Worker `tomokichi-admin`、`admin.tmkch.io`）。React SPA を配信し、`/api/*` をそのまま Gateway へ渡す |
| `deploy/inquiry-platform/mail-ingress.config.ts` | 受信メール（`inquiry-mail`）。`contact@tomokichidiary.com` は `tomokichi-diary` のチケットに保存 |
| `deploy/inquiry-platform/share-mcp.config.ts` | AI への共有の共通 MCP（`tomokichi-inquiry-share-mcp`、`inquiry-mcp.tmkch.io`） |
| `deploy/inquiry-platform/seed.ts`, `seed/` | アプリ・定型文・署名、`studio` service と既定値 |
| `deploy/inquiry-platform/run.mjs` | 指定 tag を `.cache/inquiry-platform/<tag>` に取得し、基盤の `scripts/deploy.mjs` を実行 |

Secret（`HASH_PEPPER`、`MAIL_API_KEY`、`MAIL_API_KEY_ZAKKARY`、`MAIL_API_KEY_TOMOKICHI_DIARY`、`NOTIFICATION_EMAIL`、`SUPPORT_FORWARD_EMAIL`）は各 Worker に設定し、Repository には置かない。

Diary の管理画面返信は `contact@tomokichidiary.com` から送り、Web のお問い合わせ通知は Diary API から `noreply@tomokichidiary.com` で送る。どちらも Resend のドメイン送信キーを使い、Core と Diary API の各 Worker に `MAIL_API_KEY_TOMOKICHI_DIARY` を Secret として設定する。`contact@` 宛ての受信メールは Cloudflare Email Routing から `inquiry-mail` へ渡し、このファイルの `APP_MAIL_ROUTES` が Diary の Project に割り当てる。`noreply@` は送信専用。通常のフォーム通知はチケット番号と管理画面リンクだけで、基盤に登録できなかった場合だけお問い合わせ本文を固定受信箱へ送る。

## コマンド

```bash
pnpm deploy:inquiry check                 # 4 Worker の dry-run（何も変えない）
pnpm deploy:inquiry migrate               # D1 migration（remote）
pnpm deploy:inquiry seed --dry-run        # seed の SQL を表示
pnpm deploy:inquiry deploy all            # api → admin → mail-ingress → share-mcp
```

本番に触るコマンド（`migrate`、`seed`、`deploy`）は Owner が手元で実行する。

## 版を上げる

1. inquiry-platform の新しい tag の変更点と `apps/api/migrations` の追加を確認。
2. `apps/api/package.json` の tag を上げて `pnpm install`。`pnpm --filter @tomokichi/api test` と `pnpm deploy:inquiry check` で bindings が変わっていないことを確認して PR。
3. マージ後、D1 を private にバックアップ（下の手順 1）、Worker version を控えて `migrate` → `deploy all` → `tomokichi-api` をデプロイ。

ロールバック: 直前の tag に戻して `deploy all`。D1 は戻さない（migration は forward-only）。

`apps/admin` は `@inquiry-platform/core`（型と定数）と `@inquiry-platform/sdk` を同じ tag で持つ。tag を上げるときは `apps/admin/package.json` と `pnpm-workspace.yaml` の override 説明も合わせ、`pnpm --filter @tomokichi/admin check test` を通す。core の `workspace:*` の SDK 依存は git 由来の subdependency として block されるため、override で外し、`apps/admin` の vite / tsconfig が SDK を自分の依存へ alias している。

## 運営画面（apps/admin）

`admin.tmkch.io` は Worker `tomokichi-admin`（`apps/admin`）が持つ。Access application はこの hostname に付いたまま。`/api/*` は Service Binding `GATEWAY` で `inquiry-gateway` へ request をそのまま渡すので、Access の JWT（`Cf-Access-Jwt-Assertion` / cookie）と `Origin: https://admin.tmkch.io` が Gateway に届き、認証・権限・CSRF は従来どおり Gateway が判定する。それ以外は `dist/` の SPA（deep link は `index.html`）に CSP などの header を付けて返す。UI は inquiry-platform v0.1.0 の画面を基にしている。

表示範囲: Studio のブランド（Remeet・Colorvia・Yohaku と、アプリ指定なしの問い合わせが入る `tmkch-io` service）だけ。`admin.config.ts` の `ADMIN_CORE` binding の `props.scope.services` で指定し、inquiry-platform v0.4.0 以降の Core が一覧・件数・ダッシュボード・監査を絞り、範囲外の Ticket・通報・問い合わせ・アプリは `NOT_FOUND` にする（Zakkary・ともきちの旅行日記はそれぞれの管理画面で扱う）。新しい Studio アプリを登録したら slug をこの配列に足す。通知（メール・Push）は範囲と無関係にデプロイ単位のまま。

デプロイ（Owner が手元で、この順）:

```bash
pnpm deploy:inquiry deploy gateway        # admin.jsonc に route が無い Gateway（custom domain を手放す）
pnpm --filter @tomokichi/admin run deploy # tomokichi-admin が admin.tmkch.io を取る
```

1 と 2 の間は `admin.tmkch.io` が応答しない。2 で wrangler が「既に別 Worker に割り当て済み」と聞いてきたら付け替えてよい。ロールバック: `admin.jsonc` に `admin.tmkch.io` の custom domain を戻して `deploy gateway`（UI は無くなり API だけに戻る）。

ローカル: `.cache/inquiry-platform/<tag>/apps/{api,admin}/wrangler.deployment.jsonc` を置き（`pnpm deploy:inquiry check` でコピーされる）、Gateway 側に `.dev.vars`（`ENVIRONMENT=local`、`DEV_ADMIN_EMAIL=…`、空の `ACCESS_TEAM_DOMAIN=` / `ACCESS_AUD=`）を作って、`apps/admin` で `pnpm build && pnpm exec wrangler dev --port 4331 -c wrangler.jsonc -c ../../.cache/inquiry-platform/<tag>/apps/admin/wrangler.deployment.jsonc -c ../../.cache/inquiry-platform/<tag>/apps/api/wrangler.deployment.jsonc`。D1 は `apps/admin/.wrangler/state` に入るので、migration と seed は `--local --persist-to ../../../../apps/admin/.wrangler/state` で当てる。

## v0.3.1 への移行（2026-09-29）

v0.3.0（v0.3.1 は operator id の検証修正）は `ProjectOperator` entrypoint と migration `0012_project_ticket_url.sql` を追加する。Project が自分の管理画面（例: `admin.tomokichidiary.com`、`admin.zakkary.app`）から自分のチケットを扱うときは、その Project の API Worker が `inquiry-core` の `ProjectOperator` に Service Binding する。`admin.tmkch.io`（API gateway）と Access には何も足さない。通知リンクは seed の `mailSettings[].ticketUrlTemplate` で各 Project の管理画面へ向ける。

手順は「版を上げる」と同じ: バックアップ → `migrate`（0012 のみ）→ `deploy all` → `seed`。そのあと各 Project の API をデプロイする（Core に `ProjectOperator` が無いと binding を作れない）。

## v0.1.0 への移行（2026-09-27 実施済み）

v0.1.0 は migration `0010_default_service_setting.sql` を含む。既存 trigger に埋め込まれていた既定値 `studio` を `platform_settings` に移し、trigger をそれを読む形に置き換える。Project のない問い合わせは引き続き `studio` に入る。Worker のコードの違いはログの `worker` 欄（`admin` / `mail-ingress`）と中立化されたコメントだけ。

1. `pnpm deploy:inquiry check` で bindings・vars が従来どおりか確認。
2. バックアップ: `.cache/inquiry-platform/v0.1.0/apps/api` で `pnpm exec wrangler d1 export DB --remote --config wrangler.deployment.jsonc --output <private path>`（設定は `check` で一度コピーされる）。
3. `pnpm deploy:inquiry migrate`（0010 のみ適用されるはず）。
4. 確認（3 のあと、設定は取得した版の中にコピー済み）:
   `cd .cache/inquiry-platform/v0.1.0/apps/api && pnpm exec wrangler d1 execute DB --remote --config wrangler.deployment.jsonc --command "SELECT * FROM platform_settings"` → `default_service_id | studio`。行が無ければ `pnpm deploy:inquiry seed` で入る。
5. `pnpm deploy:inquiry deploy all`。API の Access・認証・通知件名が従来どおりか確認する。画面やアイコンはこのリリースの対象外。

## v0.2.0（2026-09-27 実施済み）

管理画面 UI を基盤から除去し、`inquiry-gateway` を Access 付き API Gateway として再デプロイした。HTML、PWA、静的 assets、SPA fallback は提供しない。SDK の tag も `apps/api/package.json` で `v0.2.0` に固定し、PR #83 の main マージ後に `tomokichi-api` も自動デプロイされた。

本番確認: `admin.tmkch.io` と `/api` は Access のログインへ 302、静的 manifest は Gateway の API-only 応答になった。運営画面、CLI、BFF は利用者側で実装する。

## 記録

- 2026-12-28 名前の変更（v0.36.0 のまま、migration なし）: Worker を `tomokichi-admin-core` → `inquiry-core`、`tomokichi-admin-web` → `inquiry-gateway`、`tomokichi-mail-ingress` → `inquiry-mail` に改名（同じ Worker のまま。Secrets と Durable Object は残る）。D1 と R2 は改名できないので、`inquiry-core` と `inquiry-files` を新しく作り、旧 `tomokichi-admin` と `tomokichi-admin-files` から写して照合した。
- 2026-12-27 v0.31.2（基盤の migration なし、Core のみ）: 定期処理が 1 回に外部を呼ぶ数を無料プランの上限（50 件）に収めた（inquiry-platform #71）。あわせてテスト用プロジェクト `platform-test` を追加（`storage-migrations/0043`〜`0045`）。core `1707bbe5`（直前 `0213e9a1`、ロールバック先）。
- 2026-12-27 v0.31.1（migration なし、Core のみ）: チケットの写しを定期処理の最後に移し、受付メールの再送を待たせないようにした（inquiry-platform #70）。`deploy api`: core `4e8fcf8c`（直前 `0601b3dd`、ロールバック先）。
- 2026-12-27 v0.31.0（migration 0033）: 全 Project のチケットをチケット基盤（`ticket-core`）へ写し、1 時間ごとに両方の一覧を比べてログ `ticket_mirror.compared` に出す（inquiry-platform #69）。この基盤のチケットが正のまま。写しはチケット基盤の画面では閲覧専用。止めるときは `api.config.ts` の `TICKET_PROJECTS` を空にする。`migrate` → `deploy api`: core `0601b3dd`（直前 `17a959dd`、ロールバック先）。
- 2026-12-27 v0.30.0（migration 0032）: Project ごとに、新しい通報を通報基盤（`moderation-core`、`deploy/moderation`）へ渡せるようにした（inquiry-platform #68）。渡す Project はまだない。あわせて全 Project の運営宛てメールを通知基盤から送るようにした。`migrate` → `deploy api`: core `17a959dd`（v0.29.0 は `bd9eb846`）。
- 2026-12-26 v0.29.0（migration なし、Core のみ）: D1 が書き込めない間も問い合わせを Durable Object に預かり、復旧後に登録する（inquiry-platform #67）。この版の導入より前へは戻せない（Durable Object を消すことになるため）。
- 2026-12-26 v0.28.1（migration なし、Core のみ）: 運営宛てメールの件名を「【サービス名・種別】内容」にそろえた（inquiry-platform #65）。SDK は変更なし。`deploy api`: core `1a70c454`（直前 `1dbac979`、ロールバック先）。あわせて Diary の `noreply_email` だけを本番 D1 で `notification@tomokichidiary.com` に更新した（seed 全体は実行していない）。実際の問い合わせによる通知メールは未確認。
- 2026-12-26 v0.28.0（migration なし、Core のみ）: 通知基盤へ送る運用者通知の題名を「【サービス名】新しいお問い合わせ」の形にし、Telegram ではカード（サービス・受付番号の表と「管理画面で開く」ボタン）で表示する。載せるのは番号・種別・サービス名・リンクだけで変わらない。配送確認用のテスト通知（`notification.test`）を追加（inquiry-platform #64、手順は同 `docs/operations/notifications.md`）。SDK は変更なし。`deploy api` のみ。ロールバック先は core `0464d204`。
- 2026-12-23 v0.27.1（migration なし、Core のみ）: 管理画面の新規メールで、From が Project の受付アドレス（Diary は contact@）のとき、同じアドレスを CC に指定できるようにした（inquiry-platform #63）。`replyCcSupport` が有効な Project では、To があれば下書き保存時に CC へ自動で入る。To・BCC への受付アドレス、他 Project の受付アドレス、取り込み専用アドレスは引き続き拒否する。SDK は変更なし（`release.json` で固定、`compatibleSdk` は v0.12.0）。`deploy api`: core `78be18a6`（直前 `960f6acc`、ロールバック先）。gateway・mail-ingress・管理画面は変更なしのため据え置き。デプロイ前に全 bindings が本番と一致、デプロイ後に Secret 8 件が残っているのを確認。本番の Diary 管理画面で、CC に contact@ を入れた下書きの保存が 200、To・BCC に contact@、CC に support@zakkary.app を入れた保存が 400 になるのを確認（実送信はしていない）。
- 2026-12-07 v0.22.0（migration 0031）: 再設計の段階 3。Core の運用者通知はメールと通知基盤（`NOTIFICATION_HUB`）へのイベントだけになった。Web Push（購読 0 件）、Core に同居していた通知基盤、`discordBotBinding` を削除。管理画面の通知設定はメールだけ（#173）。順序は `deploy all` → `pnpm --filter @tomokichi/admin run deploy` → `migrate`（新しいコードは消す表を読まないので先に出す）。core `f3b761a9`（直前 `5cd0fde7`）、gateway `e25e5c02`、mail-ingress `4b602668`、admin `929245f1`。0031 で `push_subscriptions` と `notification_hub_*` を削除（行は通知基盤の D1 へ複写済み）。Core の Secret `VAPID_PRIVATE_KEY`・`NOTIFICATION_TELEGRAM_BOT_TOKEN`・`NOTIFICATION_TELEGRAM_WEBHOOK_SECRET` を削除。表を消したので v0.21.x へのロールバックでは Push と同居の通知基盤は戻らない（受付・返信は動く）。
- 2026-11-21 v0.16.0（migration なし）: `replyCcSupport` で Diary の返信と受付メールの CC に contact@ を入れ、自分のアドレスから届いたメールを取り込まないようにした。Diary の mail-ingress route に転送先 `tomokichidiary@gmail.com` を追加。SDK は変更なし（`release.json` で固定）。`deploy all`: core `c0c73175`（直前 `771ee173`）、gateway `43423fa3`（直前 `938e3576`）、mail-ingress `59a6c4d1`（直前 `440df893`）。直前の版がロールバック先。デプロイ後、本番の `APP_MAIL_ROUTES` と `PROJECT_MAIL_PROVIDERS` に新しい値が入っているのを確認。
- 2026-11-15 v0.15.0（migration なし、Core のみ）: 返信の件名を「Re: 会話の最新メールの件名」にし、運営者が変えた件名を以降も引き継ぐ（件名がすでに Re: などで始まっていればそのまま。受付番号・受付ID・通報ID が消えたら末尾に戻す）。タイムラインの各メールに `subject`、チケットに `mailSubject` を追加。`ProjectOperator` の返信から `ccSelf`・プレビューの `self`・`selfCopy` を削除した（返信入力は strict なので、`ccSelf` を送る呼び出し側は VALIDATION_ERROR になる。Diary は #198 で先に外した）。SDK 0.11.0、Worker は SDK v0.12.0 の呼び出し側と互換なので `release.json` で固定。`deploy api`: core `771ee173`（直前 `bc17a003`、ロールバック先）。gateway・mail-ingress は変更なしのため据え置き。本人の判断で Diary #198（`ccSelf` を外す変更）より先に出し、その後 #198 も本番に出た。デプロイ後、cron と `ProjectOperator.listTemplates` が Ok なのを tail で確認。
- 2026-11-15 v0.14.0（migration なし、Core のみ）: `ProjectOperator` に返信プレビュー `previewReply`（From・To・reply-all の CC・`ccSelf` で入るアドレス・件名）と、返信ごとの To・CC・件名の上書き（バインディング props の `allowReplyOverrides: true` があるときだけ）を追加。Diary のメールルートに `inquiryReceiptNumberAt: "end"` を設定し、フォームの一次受付の件名を `お問い合わせを受け付けました: 件名 [TK-…]` にした。SDK 0.10.0、Worker は SDK v0.12.0 の呼び出し側と互換なので `release.json` で固定。`deploy api`: core `bc17a003`（直前 `84012271`）。gateway・mail-ingress は変更なしのため据え置き。
- 2026-11-15 v0.13.0（migration なし、Core のみ）: 返信の In-Reply-To をスレッドの最新メッセージ（送信も含む）にし、続けて送る返信がこちらの直前のメールにぶら下がるようにした。`ProjectOperator` の返信に `ccSelf`（運営者の非公開アドレスを CC に入れる。Project の通知先、無ければ `NOTIFICATION_EMAIL`）を追加。SDK 0.9.0 だが Worker は SDK v0.12.0 の呼び出し側と互換なので `release.json` で固定。`deploy api`: core `84012271`（直前 `718d0455`）。gateway・mail-ingress は変更なしのため据え置き。
- 2026-10-11 v0.7.0（migration なし）: Project 管理画面向けに担当者（受付済みにした操作者）と各操作の操作者を返す。`deploy all`: core `2beb19c7`、gateway `40aa7381`、mail-ingress `ca339127`。ロールバック: `v0.6.0` に戻して `deploy all`（Zakkary API も前版 `c725450d` へ）。
- 2026-10-11 v0.6.0（migration なし）: Project ごとの通報受付メール文面（`reportReceiptTemplate`、Zakkary は `zakkary_report_receipt`）と、お客様向けの不透明な受付ID。`deploy all`: core `89484c12`、gateway `99ddaff1`、mail-ingress `ac6bb6d1`。Studio アプリの受付メールは従来どおり。ロールバック: `v0.5.1` に戻して `deploy all`（Zakkary API も前版 `0afb0aa5` へ）。
- 2026-10-11 v0.5.1（migration なし）: ヘッダーの無い返信も受付番号＋送信者一致で同じチケットへ。`deploy all`: core `50a45819`、gateway `40e171cc`、mail-ingress `878e84b0`。続けて `seed` で Zakkary の `fromName` を「Zakkaryカスタマーサポート」に（`app_mail_settings` 2 行）。ロールバック: `v0.5.0` に戻して `deploy all`。
- 2026-10-11 v0.5.0（migration なし）: `ProjectOperator` に Project 所有の返信テンプレート操作を追加（Zakkary の管理画面が使う）。`deploy all`: core `ce83ece9`、gateway `e63f67e7`、mail-ingress `15895e8e`。`admin.tmkch.io` は Access へ 302 のまま。ロールバック: `apps/api` / `apps/admin` を `v0.4.0` に戻して `deploy all`（Zakkary API も前版 `7e544f60` へ）。
- 2026-10-11 運営画面と v0.4.0: `admin.tmkch.io` を `tomokichi-admin`（`apps/admin`、version `6810ee6c`）に付け替え、Gateway は route なし（`0e0f6492`）。続けて v0.4.0（migration なし）を `deploy all`: core `d3a1d3d1`、admin `857e9981`（`ADMIN_CORE` の `props.scope.services` = remeet / colorvia / yohaku / tmkch-io）、mail-ingress `56d3d322`。未ログインは Access へ 302 のまま。ロールバック: `apps/api/package.json` を `v0.3.4` に戻して `deploy all`（scope は無視され全件表示に戻る）。

- 2026-09-27 v0.1.0: 事前バックアップ `tomokichi-admin-2026-09-27-pre-v0.1.0.sql`（Owner の手元）。バックアップのコピーで 0010 を予行演習（未適用は 0010 のみ、外部キー違反なし、再実行で変化なし）。本番に 0010 を適用し、`default_service_id = studio`、trigger は新形式、Ticket 23 件は不変。Worker version: core `dc5ef595`、admin `e88b6c5d`、mail-ingress `6c157e52`。`admin.tmkch.io` は Access のログインへ 302、manifest は「Tomokichi Studio Admin / Tomokichi Admin」、アイコンは `admin-assets` と同一。`tomokichi-api` は deploy workflow（`f10b151`）で反映。ロールバック先: tag `v0.0.0` が無いため、inquiry-platform `0bbd0d2` の Tomokichi 設定で再デプロイ。

- [独立化の棚卸し](extraction.md)、[Cutover](cutover.md)（ADR-022）
- [通報対応とメール返信（Remeet）](report-workflow.md)
- [Ticket モデル移行の結果](tickets-migration-2026-09-18.md)

### Diary のメール返信運用（2026-11-05）

Diary の一次受付は有効で、受付のお礼・確認後に返答する旨・受付番号の後に最初の問い合わせ本文だけを引用する。差出人と返信先は contact@tomokichidiary.com、宛先は問い合わせ者のみ。inquiryReceiptCopyToNotification は false で、Gmail へ CC しない。

運営は管理画面から contact@tomokichidiary.com 名義で回答する。問い合わせ者の返信は contact 宛てに届き、mail-ingress が同じチケットへ追記する。Diary の APP_MAIL_ROUTES には forwardEmail を設定せず、受信メールの Gmail 転送は行わない。Gmail には Diary API が noreply@tomokichidiary.com からフォーム新着通知（受付番号と管理画面リンク）を送る。基盤の notifyByEmail は false のままで二重の新着通知を防ぐ。

返信ヘッダーを優先し、失われた場合は受付番号と問い合わせ者／送信済みメールの宛先で照合する。件名が同じだけの新規メールを自動統合しない。一次受付は1チケット1回、自動メール・既存会話への返信に再送しない。

private 保存済み DB では seed 全体を実行すると暗号化済み notification_email の平文上書きが拒否される。今回の運用切替は公開設定列 inquiry_receipt のみを対象に更新し、暗号化済み宛先を維持する。

Diary の署名のメールアドレスは contact@tomokichidiary.com。左罫線はサイトの --accent-line と同じ #c9927d（signatureAccentColor）を使う。既存の署名本文はメールアドレスだけを置き換え、名前やサイト URL は保持する。

Diary の返信差出人は PROJECT_MAIL_PROVIDERS の supportEmail でも contact@tomokichidiary.com に固定する。管理画面の返信は一次受付の実際の Message-ID を参照する。Diary API が /webhooks/resend で email.sent の署名を検証し、Intake に ID のみを登録する。requireVerifiedReplyParent は true で、確認できていない親メールに対して新規会話で送信しない。署名鍵のセットアップは Diary の docs/OPERATIONS.md を参照。


### 共用 D1 の通知ゲートウェイ

問い合わせ Core の `NOTIFICATION_JOBS` が配信 Queue のプロデューサーです。公開通知 Worker がその Queue を受信し、Core の `NotificationGateway` へ Service Binding で委任します。通知の回収・再試行は Core の既存の 5 分間隔の Cron で行います。Telegram のトークンと Webhook シークレットは Core の `NOTIFICATION_TELEGRAM_BOT_TOKEN` と `NOTIFICATION_TELEGRAM_WEBHOOK_SECRET` に登録します。

通知テーブルは共用 D1 の `notification_hub_*` に置きます。通知側の `shared-migrations` は `notification_hub_migrations` の履歴で管理します。初回は両方のマイグレーションを適用してから Core と通知ゲートウェイの順に反映します。サービス追加は通知側の `service-register` で既存のスラッグに対して行います。
