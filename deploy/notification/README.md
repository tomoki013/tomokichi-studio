# 通知基盤（tomokichi-notification）

運用者向け通知のハブ。問い合わせ基盤（Core）は `NOTIFICATION_HUB` バインディング（`tomokichi-notification#EventPublisher`、publisher `support-core`）でイベントを渡すだけで、配信・再試行・Telegram/Discord の Bot は通知基盤が持つ。専用 D1 `tomokichi-notification` を使う。

- Telegram: 全体の運用者向け（`/v1/telegram/webhook`）
- Discord: Zakkary サーバー。問い合わせ通知と既存チケットへの返信（配信先 `discord-zakkary` → `#問い合わせ通知`。返信は inquiry-platform v0.23.0 から）、分析レポート（zakkary-analytics が `DiscordMessages` で `#分析レポート` へ）、`/analytics`・`/ops`（zakkary-analytics へ中継）。設定は `discord.json`

```bash
node deploy/notification/run.mjs check     # dry-run
node deploy/notification/run.mjs deploy
node deploy/notification/run.mjs admin status
```

Secret（Worker `tomokichi-notification`）: `TELEGRAM_BOT_TOKEN`、`TELEGRAM_WEBHOOK_SECRET`、`DISCORD_BOT_TOKEN`、`EMAIL_API_KEY`・`EMAIL_FROM`（Studio と Diary）、`EMAIL_API_KEY_ZAKKARY`・`EMAIL_FROM_ZAKKARY`。

公開 URL は `https://notify.tmkch.io`。workers.dev の URL も、すべての送信元と Webhook を移すまで残す。

## 運営者向けメール

メールは通知基盤が送り、送達記録も通知基盤に残す。プロジェクトごとに切り替える。

```bash
node deploy/notification/run.mjs operator-mail on remeet    # 通知基盤からメールを送る
node deploy/notification/run.mjs operator-mail off remeet   # 戻す
```

問い合わせ・通報のプロジェクト（studio・remeet・colorvia・yohaku・unassigned・zakkary）は、`on` のあとすぐに `deploy/inquiry-platform/api.config.ts` の `OPERATOR_MAIL_VIA_HUB` へ service ID を足して Core をデプロイする。その間に届いた 1 件は、両方からメールが届くことがある。戻すときは、先に Core を戻してから `off` にする。

diary は inquiry-platform の `delivery.failed` 対応版をデプロイする前に `on` にする。Core は diary の新着をメールしていないので、`on` で新着のメールも届くようになる。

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
3. `deploy/notification/discord-secret.sh` で Token を入れる。1 分以内に通知基盤がコマンドと Interactions Endpoint を登録する。zakkary-analytics は通知基盤の検証を信頼して `DiscordCommands` で受けるので、Discord の鍵は要らない。
4. zakkary-analytics をデプロイし、PRH を削除する。
