# 通報基盤（moderation-platform）

通報の受付・証拠・審査・異議申し立てを受け持つ Worker `moderation-core`。D1 `moderation-core` と R2 `moderation-evidence` を使う。公開 URL はなく、問い合わせ基盤（Core）と各プロダクトが Service Binding で呼ぶ。

```bash
node deploy/moderation/run.mjs check     # dry-run
node deploy/moderation/run.mjs migrate
node deploy/moderation/run.mjs deploy
```

- 版は `release.json`、扱うプロジェクトは `projects.json`
- Secret は `DATA_KEYS` だけ。最初に 1 回 `bash deploy/moderation/secrets.sh` で作って登録する。**なくすと通報と証拠が読めなくなる**
- `DATA_KEYS` を登録するまでは受け付けられない。Core は渡すはずの通報を残し、登録後に届ける

## プロジェクトを切り替える

1. `projects.json` に足してデプロイする
2. `deploy/notification/run.mjs` の `operatorMail` でそのプロジェクトの `publisher` を `both` にし、`operator-mail on <project>` を実行する
3. 審査する管理画面の Worker に `Moderation` の binding（`can: ["read", "review"]`、自分のプロジェクトだけ）を足す
4. `deploy/inquiry-platform/api.config.ts` の `MODERATION` の `projects` に足し、そのプロジェクトの `moderationPlatform` を `true` にして Core をデプロイする

前からある通報は、4 の後に Core が 1 件ずつ引き渡す（inquiry-platform の `docs/operations/tickets.md`）。

切り替えるのは、プロダクトの管理画面で通報基盤の通報を審査できるようになってから。戻すときは `moderationPlatform` を外す。渡した通報は通報基盤に残る。
