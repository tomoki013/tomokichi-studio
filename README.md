# tomokichi studio

Tomokichiの小さなアプリをまとめたpnpm + Turborepo monorepoです。

## Public URLs

- Main: `https://tmkch.io`
- Remeet: `https://remeet.tmkch.io`
- Tripory: `https://tripory.tmkch.io`
- Colorvia: `https://colorvia.tmkch.io`
- Yohaku: `https://yohaku.tmkch.io`
- Quiet Solitaire: `https://solitaire.tmkch.io`
- Pictole: `https://pictole.tmkch.io`
- Support API v1: `https://api.tmkch.io/api/v1/support`
- Remeet Invite API v1: `https://api.tmkch.io/remeet/v1/invites`

各ブランドのプライバシーポリシー、利用規約、特定商取引法に基づく表記は、
それぞれ `/privacy`、`/terms`、`/commercial-transactions` で公開します。
サポート窓口は `support@tmkch.io` と共通お問い合わせフォームです。

## Journal

`tmkch.io` is not an app list — it shows what was noticed, what came of it, and
what didn't. Entries live in `apps/main/src/content/journal/<lang>/<slug>.md`
and are plain Markdown:

```markdown
---
title: 何もしない時間まで、有効活用しようとしていた
date: 2026-07-22
category: thought   # daily | living | city | travel | making | thought | experiment
summary: 一覧に出る一〜二行。
products: [yohaku]  # そのプロダクトのページから逆リンクされる
related: [studio-rebuild]
current: false      # トップの「今、考えていること」に出す（各言語1件）
draft: false
---
```

The slug is shared across `ja/` and `en/`, which is what lets the language
switcher stay on the same entry. Short notes and long pieces use the same
collection on purpose — the home page mixes them without the site turning into
a feed. `products` here and `origin` on the product are the two halves of the
Journal ↔ Products cross-link.

## Local development

```bash
pnpm install
pnpm dev
```

各アプリは個別にも起動できます。

```bash
pnpm --filter @tomokichi/main dev     # http://localhost:4321
pnpm --filter @tomokichi/remeet dev   # http://localhost:4322
pnpm --filter @tomokichi/tripory dev  # http://localhost:4323
pnpm --filter @tomokichi/api dev      # http://localhost:8787
```

## SEO

Every site serves its own `robots.txt` and `sitemap.xml`, generated at build
time by the `seoAssets()` integration in each `astro.config.mjs`. The sitemap is
read back out of the built HTML, so it lists exactly the pages that shipped an
indexable canonical — adding a page needs no sitemap edit, and the two cannot
drift apart.

Search and AI-search crawlers (`Googlebot`, `Bingbot`, `OAI-SearchBot`,
`Claude-SearchBot`, `Claude-User`) are allowed explicitly. Model-training
crawlers are a separate decision, kept in one place: `aiTraining` in
`packages/app-site/src/seo.ts`, currently `allow`, which is the policy these
sites have always had. Changing it does not touch anything else.

Structured data lives in `packages/app-site/src/seo.ts`. The studio is one
entity — `https://tmkch.io/#studio` — referenced from every site, and each app
has one `@id` shared between tmkch.io and its brand site. Nothing there may
claim what the page does not: no legal entity, no ratings, and no `offers` for
an app that is not on the App Store yet.

## Support form

The shared support form at `/support` posts to `api.tmkch.io`, which the Remeet
and Colorvia apps also use.

Cloudflare Turnstile sits in front of the **web form only** — the apps have no
browser to solve a challenge in, so requiring a token of them would silently
break support from inside them. It is off until both halves are configured, and
until then the form behaves exactly as it did before:

1. Create a Turnstile widget in the Cloudflare dashboard for `tmkch.io`.
2. Set the site key as the repository variable `PUBLIC_TURNSTILE_SITE_KEY`.
   It is public, baked in at build time; with none set no widget renders and
   the third-party script is not loaded at all.
3. Set the secret with `pnpm -w cf secret put TURNSTILE_SECRET_KEY`. With no
   secret, the API verifies nothing.

The widget uses `interaction-only`, so it stays invisible unless it actually
has something to ask. Turn both on together: a site key without a secret means
a widget that verifies nothing, and a secret without a site key rejects every
real sender.

The widget can be created from the Cloudflare CLI (`cf`, see below):

```bash
pnpm -w cf turnstile widgets create --name "tmkch.io support" --domains tmkch.io --widget-mode managed
```

Run `pnpm -w cf auth login` first: an older login predates the Turnstile scope,
and `pnpm -w cf auth scopes turnstile` shows what the current one grants.

The apps carry a shared key instead, sent as `X-Support-Client`, because they
have no browser to challenge. Without it Turnstile would be decorative —
anything could claim `source: "remeet-ios"` and skip the token. Set it in the
apps first, then here:

```bash
# prompts for the value; use the same key the apps were built with
pnpm -w cf workers secrets update SUPPORT_CLIENT_KEY --worker tomokichi-api --type secret_text
```

## Cloudflare CLI

Every Cloudflare command goes through `cf` (Cloudflare's CLI). It is a
devDependency of the workspace root and of each Worker app, so `pnpm -w cf`
works from anywhere:

```bash
pnpm -w cf auth whoami
pnpm -w cf workers versions list --worker tomokichi-main
```

Commands that build or deploy read the `cloudflare.config.ts` of the directory
they run in, so run them through the app: `pnpm --filter @tomokichi/main run
deploy`. cf cannot build Astro or Vite apps itself yet, so their `deploy` script
bundles with `cf-wrangler build` (wrangler's build adapter for cf) and uploads
with `cf deploy --prebuilt`; `wrangler.config.ts` next to each config holds
those build settings. wrangler stays installed only for that delegated build.

## Documentation

| | |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | the three kinds of Worker, the data flows, dependencies |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | requirements (mise), setup, environment, dev servers, troubleshooting |
| [docs/TESTING.md](docs/TESTING.md) | test philosophy, running, CI, critical areas |
| [docs/SECURITY.md](docs/SECURITY.md) | threat surface, secrets, auth, data protection, logging policy |
| [docs/RELEASE.md](docs/RELEASE.md) | branch strategy, deploy order, migrations, rollback |
| [docs/OPERATIONS.md](docs/OPERATIONS.md) | monitoring, backup, incidents, restore |
| [docs/DECISIONS.md](docs/DECISIONS.md) | design decisions (ADR-001…) |
| [docs/AI_INSTRUCTIONS.md](docs/AI_INSTRUCTIONS.md) | rules for coding agents |
| [docs/audit/tomokichi-studio-platform-audit.md](docs/audit/tomokichi-studio-platform-audit.md) | platform audit: Incident, monitoring, audit log, roles, MCP |
| [docs/testing/test-gap-analysis.md](docs/testing/test-gap-analysis.md) | risk map and coverage |

## Inquiry platform API (admin.tmkch.io)

Contacts, reports, replies and notifications run on
[tomoki013/inquiry-platform](https://github.com/tomoki013/inquiry-platform),
a separate, public, brand-neutral project. Its API gateway
(`tomokichi-admin-web`) provides no admin screen, HTML, PWA or static assets.
`admin.tmkch.io` is served by this repository's operator console, `apps/admin`
(Worker `tomokichi-admin`, behind Cloudflare Access), which forwards `/api/*`
to the gateway over a Service Binding. This repository holds Tomokichi's deployment configuration
and seed for the `tomokichi-admin-core`, `tomokichi-admin-web` and
`tomokichi-mail-ingress` Workers in `deploy/inquiry-platform/`, deployed with
`pnpm deploy:inquiry`
([docs/inquiry-platform/README.md](docs/inquiry-platform/README.md), ADR-023).

`apps/admin` and any other operator UI, CLI or automation are consumer-owned and
use the gateway's standard API. It must not copy the platform's ticket, authorization, audit or
notification rules.

This repository is one of its users. `apps/api` hands each support-form
message and Remeet report to the platform through the `INQUIRY` Service Binding.
That binding reaches the platform's `Intake` entrypoint, which can only submit
and cannot read. The calls go through `@inquiry-platform/sdk`, pinned by
release tag in `apps/api/package.json` (`src/services/admin-bridge.ts`). The platform's record
is the only copy, and without the binding neither route accepts anything.
`apps/api` also still serves the platform the `RemeetModeration` entrypoint
used for signed report decisions.

## Checks

```bash
pnpm check
pnpm test
pnpm build
pnpm check:seo
```

## Cloudflare deployment

各アプリは専用の `cloudflare.config.ts`（cf CLI）を持つCloudflare Workers Static Assetsとして個別にデプロイできます。

- `apps/main/cloudflare.config.ts` → `tomokichi-main`
- `apps/remeet/cloudflare.config.ts` → `tomokichi-remeet`
- `apps/tripory/cloudflare.config.ts` → `tomokichi-tripory`
- `apps/api/cloudflare.config.ts` → `tomokichi-api`

GitHub ActionsのRepository secretsに `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を設定し、Repository variable `CLOUDFLARE_DEPLOY_ENABLED=true` を設定してください。Cloudflareの設定前はデプロイjobが自動的にskipされるため、CIを赤くしません。

デプロイは単一の `Deploy` workflow (`.github/workflows/deploy.yml`) にまとまっており、`main`へのpushで直接起動するのではなく **CIの成功を待ってから** 起動します（`workflow_run`）。デプロイ対象はCIが算出した変更アプリ一覧をそのまま引き継ぐため、CIが赤いままデプロイが進むことはありません。

```
CI (成功)
 └─ 変更アプリ判定
      └─ main / remeet / tripory / colorvia / yohaku / quiet-solitaire / pictole / api
```

問い合わせ・通報基盤の 3 Worker はこの workflow に含まれません。手元から `pnpm deploy:inquiry` でデプロイします（[docs/inquiry-platform/README.md](docs/inquiry-platform/README.md)）。

手動デプロイはActionsの `Deploy` → *Run workflow* から行えます。`apps` に `all`（既定）か、`main,api` のようなカンマ区切りのアプリ名を渡します。
