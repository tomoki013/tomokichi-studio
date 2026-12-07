# 通知基盤（tomokichi-notification）

運用者向け通知のハブ。問い合わせ基盤（Core）は `NOTIFICATION_HUB` バインディング（`tomokichi-notification#EventPublisher`、publisher `support-core`）でイベントを渡すだけで、配信・再試行・Telegram/Discord の Bot は通知基盤が持つ。専用 D1 `tomokichi-notification` を使う。

- Telegram: 全体の運用者向け（`/v1/telegram/webhook`）
- Discord: Zakkary サーバー。問い合わせ通知（配信先 `discord-zakkary` → `#問い合わせ通知`）、分析レポート（zakkary-analytics が `DiscordMessages` で `#分析レポート` へ）、`/analytics`・`/ops`（zakkary-analytics へ中継）。設定は `discord.json`

```bash
node deploy/notification/run.mjs check     # dry-run
node deploy/notification/run.mjs deploy
node deploy/notification/run.mjs admin status
```

Secret（Worker `tomokichi-notification`）: `TELEGRAM_BOT_TOKEN`、`TELEGRAM_WEBHOOK_SECRET`、`DISCORD_BOT_TOKEN`。

## 2026-12 の切り替え手順（Core 内蔵 → 単独、PRH の Bot → 通知基盤）

1. D1 作成とマイグレーション（済）: `tomokichi-notification`（`87c530c8-…`）。
2. Secret を登録する（値はプロンプトで入力）。Telegram の Webhook シークレットは新しく作り、手順 6 で登録し直す。Discord の Token は Developer Portal の Bot で再発行してよい（PRH は廃止するため）。
3. Core の `notification_hub_*` を写す: `node deploy/notification/run.mjs copy-from-core`（何度実行しても重複しない）。
4. Zakkary の Discord 配信先とルート: `node deploy/notification/run.mjs settings`。
5. Core を `NOTIFICATION_HUB` 経由に切り替えてデプロイし、続けて通知基盤をデプロイする（Core が先。通知基盤が出るまでの発行は Core の配送ジョブが再試行する）。
6. Telegram の Webhook を登録し直す: `TELEGRAM_BOT_TOKEN=… TELEGRAM_WEBHOOK_SECRET=… node deploy/notification/run.mjs admin telegram-setup https://tomokichi-notification.tomoki-ttttt.workers.dev`。
7. 次の Cron（1 分以内）で Discord のコマンドと Interactions Endpoint が通知基盤へ移る。`admin status` と Discord の `/ops` で確認し、zakkary-analytics をデプロイする。
8. PRH（`product-request-hub-api` / `-web`、D1 `product-request-hub`）を削除する。
