# 通知基盤（tomokichi-notification）

運用者向け通知のハブ。問い合わせ基盤（Core）は `NOTIFICATION_HUB` バインディング（`tomokichi-notification#EventPublisher`、publisher `support-core`）でイベントを渡すだけで、配信・再試行・Telegram/Discord の Bot は通知基盤が持つ。専用 D1 `tomokichi-notification` を使う。

- Telegram: 全体の運用者向け（`/v1/telegram/webhook`）
- Discord: Zakkary サーバー。問い合わせ通知と既存チケットへの返信（配信先 `discord-zakkary` → `#問い合わせ通知`。返信は inquiry-platform v0.23.0 から）、分析レポート（共通の分析基盤 tomokichi-analytics がサービス `zakkary-reports` へ送る → 配信先 `discord-zakkary-reports` → `#分析レポート`）。Zakkary の Discord 通知はすべてこの Bot 1 つから送る。コマンドは置かない（`/analytics`・`/ops` は旧分析 zakkary-analytics とともに 2026-12-30 に外した）。設定は `discord.json`

```bash
node deploy/notification/run.mjs check     # dry-run
node deploy/notification/run.mjs deploy
node deploy/notification/run.mjs admin status
```

Secret（Worker `tomokichi-notification`）: `TELEGRAM_BOT_TOKEN`、`TELEGRAM_WEBHOOK_SECRET`、`DISCORD_BOT_TOKEN`、`EMAIL_API_KEY`・`EMAIL_FROM`（Studio と Diary）、`EMAIL_API_KEY_ZAKKARY`・`EMAIL_FROM_ZAKKARY`。

Telegram の Webhook は、通知基盤が起動後 1 分以内に自分でこのホストへ登録し直す（Token は Worker の外に出ない）。

公開 URL は `https://notify.tmkch.io` だけ。workers.dev の URL は閉じている。

## 運営者向けメール

メールは通知基盤が送り、送達記録も通知基盤に残す。プロジェクトごとに切り替える。

```bash
node deploy/notification/run.mjs operator-mail on remeet    # 通知基盤からメールを送る
node deploy/notification/run.mjs operator-mail off remeet   # 戻す
```

全プロジェクトを 2026-12-27 に切り替えた。どのプロジェクトを通知基盤から送るかは `deploy/inquiry-platform/api.config.ts` の `OPERATOR_MAIL_VIA_HUB`。戻すときは、先にそこから外して Core をデプロイし、それから `off` にする。

`held-contacts` は、データベースの障害中に Core が預かった問い合わせの知らせ（全プロジェクト分）。inquiry-platform の `HeldContacts` 対応版をデプロイする前に `on` にする。Core からの直送は無いので、二重には届かない。

`diary-api` は使わなくなった。日記の新しい版をデプロイしたら `off` にする。

`studio-api`・`zakkary-api`・`zakkary-monitor` は、送信元をデプロイする前に `on` にする。送信元は直接メールを送らない。`on` から送信元のデプロイまでの間は、検索の自動制限だけ同じメールが 2 通届く。

直送のメールは UptimeRobot だけで、通知基盤が止まったことはそこから届く。

## 2026-12 の切り替え手順（Core 内蔵 → 単独）

1. D1 作成・マイグレーション・Core からのコピー・Zakkary の配信先とルート（済）。
2. `deploy/notification/telegram-secrets.sh`: Telegram の Token を聞いて、Webhook シークレットを作り、両方を Worker に入れて Webhook を登録し直す。
3. Core を `NOTIFICATION_HUB` 経由に切り替えてデプロイし、続けて通知基盤をデプロイする。

## Discord Bot（新規作成、別手順）

PRH の Bot は引き継がない。新しいアプリを作る。

1. Developer Portal で New Application → Bot → Reset Token。
2. OAuth2 → URL Generator で `bot` と `applications.commands`、権限は View Channels・Send Messages・Change Nickname。その URL で Zakkary サーバーに招待し、`#問い合わせ通知`・`#分析レポート` に Bot の閲覧・送信を許可する。
3. `deploy/notification/discord-secret.sh` で Token を入れる。1 分以内に通知基盤が表示名と Interactions Endpoint を登録する。
4. 分析レポート: `run.mjs zakkary-reports` で配信先・ルート・サービスを作り、`zakkary-reports-key.sh` でサービスのキーを分析基盤に渡す（tomokichi-analytics `docs/OPERATIONS.md` の Report notices）。
5. 問い合わせ通知: 配信先 `discord-zakkary` を有効にする（2026-12-30 済）。
6. 監視通知: `run.mjs zakkary-monitoring`。`#監視通知` へは、送信元が添えた Zakkary 向けの版（`variants.zakkary`）だけを送る。版の無い通知（Diary・Studio、全サービス合計、セキュリティ）は送らない。Telegram とメールは今までどおり。
