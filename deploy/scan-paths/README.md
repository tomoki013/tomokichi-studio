# 全ドメイン共通の WAF の基準

設定ファイル探し（`/.env`、`/.git/`、`/wp-login.php`、`/backup.sql` など）を、Worker が動く前に 403 で止める。全サービスが Workers 無料枠を共有しているため、どのドメインにも同じルールを 1 件ずつ置く。

- 条件・対象ドメイン・ドメインごとの例外の正は [`scan-paths.mjs`](scan-paths.mjs)。
- `/.well-known/` は必ず通す（AASA、OAuth の探索）。
- `/openapi.json` や `/config.json` などを公開するときは、先にそのドメインの `except` に入れて適用し直す。
- WAF はドメイン単位なので `*.workers.dev` には効かない。
- `tabide.ai` は Vercel が直接配信し、`nobo.page` は未使用。Cloudflare を通る名前ができたときのための予防で、今の効果はほとんど無い。
- `zakkary.app` は `/openapi.json` だけを例外にする（`api.zakkary.app` が公開している）。
- `zakkary.app` の予算制御は、知らない WAF ルールがあると止まる。`block_scan_paths` を末尾の 1 件だけ許す版の `budget-controller` が動いていることを確かめてから適用する。その版より前へ戻すときは、先にこのルールを `rollback` で外す。

## 手順

本番の設定変更なので、適用のたびにオーナーの承認を得る。1 ドメインずつ行う。ログイン済みの `cf` を使い、トークンは要らない。

```sh
node deploy/scan-paths/waf.mjs plan                                # 読み取りだけ
node deploy/scan-paths/waf.mjs backup tmkch.io ~/waf-tmkch.json    # repo の外に保存
node deploy/scan-paths/waf.mjs apply tmkch.io ~/waf-tmkch.json     # このルールだけを追加・更新
node deploy/scan-paths/waf.mjs verify tmkch.io                     # 1 経路 1 回の GET
node deploy/scan-paths/waf.mjs rollback tmkch.io ~/waf-tmkch.json  # 元に戻す
```

`apply` は、バックアップの後に誰かがルールを変えていたら止まる。ほかのルールの内容と順番は変えない。適用後は UptimeRobot と `tomokichi-status` の結果も見る。

検査: `node --test deploy/scan-paths/*.test.mjs`（ビルド済みの全サイトのファイルとも照合する）。
