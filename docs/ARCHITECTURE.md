# Architecture — Tomokichi Studio (tmkch.io)

最終更新: 2026-12-27。コードと `wrangler.jsonc` で確認（2026-12 に各アプリの `cloudflare.config.ts` へ移行）。詳細は各所に既にある文書（`README.md`、`docs/app-brand-sites.md`）へリンクする。

## 1. System overview

Tomokichi Studio は「小さなアプリの集まり」を 1 つの monorepo で持つ。この Repository にあるのは 2 種類。

| 種類 | Worker | 何であるか |
|---|---|---|
| **ブランドサイト**（Astro 静的） | `tomokichi-main`（tmkch.io）、`tomokichi-remeet`、`tomokichi-tripory`、`tomokichi-colorvia`、`tomokichi-yohaku`、`tomokichi-quiet-solitaire`、`tomokichi-pictole`、`review` | 各アプリの LP・法務文書・FAQ・更新情報。`packages/app-site` の共通シェル |
| **公開 API**（Hono） | `tomokichi-api`（api.tmkch.io） | お問い合わせ・通報の受付口、Remeet の招待・モデレーション manifest |

お問い合わせ・通報・返信・通知・運営 API（`admin.tmkch.io`）は **問い合わせ基盤 [tomoki013/inquiry-platform](https://github.com/tomoki013/inquiry-platform)**（public OSS）にあり、Worker `inquiry-core` / `inquiry-gateway` / `inquiry-mail` もそこからデプロイする（ADR-022 / ADR-023）。管理画面 UI は基盤に含めず、この Repository の `apps/admin`（Worker `tomokichi-admin`）が `admin.tmkch.io` で配信し、`/api/*` を Service Binding で Gateway に渡す。Tomokichi Studio は基盤を使う Project の 1 つ。

チケットの状態は**チケット基盤**（非公開、Worker `ticket-core`、tickets.tmkch.io）、通報の証拠・審査・判定は**通報基盤**（非公開、Worker `moderation-core`、URL なし）、運営者への通知は**通知基盤**（[tomokichi-notification](https://github.com/tomoki013/tomokichi-notification)、notify.tmkch.io）が持つ。問い合わせ基盤は受付・メール・返信を持つ（ADR-025）。 管理画面の「引き継ぎ・再発時の対応」（`/ticket-desk/`）は、チケット基盤の画面を Studio のアプリだけに限って出す（binding `TICKET_DESK`、`apps/admin/src/worker/ticket-desk.ts`）。返信と審査は今までの画面で行う。

```mermaid
flowchart TB
  subgraph Studio["この Repository"]
    Sites["ブランドサイト ×7 (Astro, static assets)"]
    API["tomokichi-api (Hono)\n/api/v1/support\n/remeet/v1/{invites,reports,moderation}"]
    Console["tomokichi-admin\nadmin.tmkch.io (Access)\n運営画面 SPA"]
  end
  subgraph Platform["inquiry-platform（別 Repository）"]
    Intake["inquiry-core#Intake\n受付のみ（読み取りなし）"]
    Admin["inquiry-gateway\nAPI gateway only（route なし）"]
  end
  Console -- "/api/* → GATEWAY binding" --> Admin
  Sites -- "/support form (Turnstile)" --> API
  Apps((Remeet / Colorvia)) -- "X-Support-Client / X-Remeet-Client" --> API
  API -- "INQUIRY binding + SDK\n(reports: outbox, support: 同期)" --> Intake
  Platform -- "番号・状態・履歴" --> Tickets["ticket-core\ntickets.tmkch.io"]
  Platform -- "通報を渡す" --> Moderation["moderation-core（URL なし）"]
  Moderation -- "番号・判定" --> Tickets
  Console -- "通報の審査" --> Moderation
  Moderation -- "REMEET_ADAPTER → RemeetModeration entrypoint" --> API
  Platform --> Hub["tomokichi-notification\n運営者への通知"]
  Moderation --> Hub
  API --> D1b[("D1 REMEET_INVITES_DB")]
  API --> R2b[("R2 REMEET_REPORTS_BUCKET")]
  API -- "manifest 期限警告のみ" --> Resend["Resend (mail)"]
  Mac(("運営 Mac\nEd25519 秘密鍵\n127.0.0.1:47831")) -. "署名" .- Admin
```

## 2. Components

| パス | 役割 | 主なファイル |
|---|---|---|
| `apps/main`, `apps/remeet`, … | ブランドサイト | `astro.config.mjs`（`seoAssets()`）、`src/pages/**` |
| `apps/mcp`（mcp.tmkch.io） | Studio の公開 MCP。`/mcp` は匿名・読み取りだけの stateless JSON。tmkch.io・各ブランドサイト（*.tmkch.io）・workers.dev プレビュー・localhost からのブラウザ呼び出しを CORS で許可し、それ以外の Origin は 403。ツールは `list_apps`・`get_app`・`list_news`・`get_news`・`list_journal_entries`。アプリ一覧（`apps/main/src/data/apps.ts`）と各ブランドサイトのニュース（`apps/*/src/lib/news.ts`）はデプロイ時に同梱し、Journal は tomokichi-main の service binding で `/agent/journal.json` を読む | `src/index.ts`、`src/sources.ts`、`packages/agent`（カタログ・ツール・MCP ハンドラ） |
| WebMCP（全サイト） | `AppSiteShell` と main の `BaseLayout` で同じツールをブラウザに登録し、読み取りは mcp.tmkch.io に送る。ブラウザ側だけ `open_page`（tmkch.io と各アプリのサイトのページに移動） | `packages/app-site/src/{webmcp,agent-tools}.ts` |
| `packages/app-site` | 共通シェル・SEO・構造化データ・AI クローラ方針 | `AppSiteShell.astro`, `AppHeroChrome.astro`, `src/seo.ts` |
| `apps/api` | 公開 API | `src/index.ts`（route 登録 + cron + `RemeetModeration` entrypoint）、`routes/support.ts`、`routes/remeet/{invites,reports,moderation}.ts`、`services/admin-bridge.ts`（基盤への受け渡し）、`services/remeet/*`、`scripts/moderation.ts`（Mac 署名 CLI） |
| `deploy/inquiry-platform` | 問い合わせ基盤の Tomokichi 環境の設定・seed | `run.mjs`、[inquiry-platform/README.md](inquiry-platform/README.md) |

## 3. Dependencies（方向）

```
apps/api ──▶ @inquiry-platform/sdk（git tag） ──(Service Binding: Intake)──▶ inquiry-platform
apps/<brand> ──▶ packages/app-site
```

- `apps/api` は基盤の SDK の型しか知らない。基盤の D1 スキーマも管理用の RPC も知らない。
- `INQUIRY` binding は基盤の `Intake` entrypoint に届き、`props` でこの Worker が登録できる Project（サポートフォームの 9 アプリ + 未割当）が固定されている。`src/inquiry-binding.test.ts` が逸脱を検知する。

## 4. Data flow（代表 2 本）

**お問い合わせ**: サイト `/support`（Turnstile）または アプリ（client key）→ `api /api/v1/support` → `admin-bridge` が `createContact` で基盤に保存（これが受付。不達なら 502）。以降（Ticket 化、運営への番号だけの通知、返信）は基盤側。

**通報**: Remeet → `api /remeet/v1/reports`（rate limit、client key、`reportId` で冪等）→ R2 に証跡 → outbox → `createReport` / `attachReportEvidence` で問い合わせ基盤へ（5 分 cron で再送）→ 通報基盤へ。通報者のメールアドレスだけは問い合わせ基盤に残る。運営が「削除 / 対応なし」を選ぶと、通報基盤が `RemeetModeration` entrypoint に操作案を求め → Mac が署名 → api が manifest 公開 → 通報基盤が状態を更新し、チケットを完了にする。

## 5. Major domains

| ドメイン | 中心 | 文書 |
|---|---|---|
| 問い合わせの受付・返信・監査 | inquiry-platform | 同 Repository `docs/` |
| チケット / 通報の審査 / 運営者への通知 | チケット基盤 / 通報基盤 / 通知基盤 | 各 Repository、設定は `deploy/{moderation,notification}` |
| Remeet 招待 | `services/remeet/invite-*` | Remeet リポジトリ `docs/invite-flow.md` |
| Remeet モデレーション | `services/remeet/moderation-*`, `scripts/moderation.ts` | Remeet `docs/moderation-plan.md`、[inquiry-platform/report-workflow.md](inquiry-platform/report-workflow.md) |
| ブランドサイト | `packages/app-site` | `app-brand-sites.md` |

## 6. Persistence

- **D1 `REMEET_INVITES_DB`**（api）: `migrations/0001〜0009`。招待、通報、モデレーション決定。
- **R2 `REMEET_REPORTS_BUCKET`**（api）: 通報の証跡と outbox。
- 基盤の D1 `inquiry-core` / R2 `inquiry-files` は基盤の Core が持つ。設定は `deploy/inquiry-platform/api.config.ts`。
- ローカル: `cf dev`（api）/ `cf-wrangler dev`（ビルド済みサイト）の Miniflare。テストは `cloudflare:test` の D1 に実 migration。

## 7. External services

| 先 | 用途 | 秘密 |
|---|---|---|
| Cloudflare Turnstile | Web の support フォーム | `TURNSTILE_SECRET_KEY`（api）、site key は repository variable |
| Cloudflare Rate Limiting | 公開 API 6 経路 | binding |
| 通知基盤（`tomokichi-notification`） | manifest 期限警告 | なし（Service Binding `NOTIFICATION_HUB`） |
| 運営 Mac の署名サービス | モデレーション manifest の Ed25519 署名 | Keychain。Worker には公開鍵のみ |
| App Store Connect（MCP） | リリース同期・審査 | 別リポジトリ（Remeet） |

Access・Email Routing・受付/返信/新着通知のメールは基盤側、Telegram・Discord は通知基盤（tomokichi-notification）（inquiry-platform `docs/security/overview.md`）。

## 8. CI / Deploy

`ci.yml`（path filter で変更アプリのみ検査）→ 成功後 `deploy.yml`（`workflow_run`、`affected-apps` artifact を読んでデプロイ）。手動は `Deploy → Run workflow`。`CLOUDFLARE_DEPLOY_ENABLED` で無効化。基盤の 3 Worker はこの workflow に含まれない。詳細は [RELEASE.md](RELEASE.md)。
