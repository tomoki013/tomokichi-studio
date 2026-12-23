# 設定ファイル探しを止める WAF ルール

`tmkch.io` と `tomokichidiary.com` の WAF カスタムルールに 1 件ずつ置く。全サービスが Workers 無料枠を共有しているため、明らかなスキャンを Worker が動く前に 403 で止める。

- 条件の正は [`scan-paths.mjs`](scan-paths.mjs)。`node scan-paths.mjs` で API に渡す JSON を出す。
- `/.well-known/` は必ず通す（AASA、OAuth の探索）。
- `/openapi.json` や `/config.json` などを将来公開するときは、先にルールから外す。
- WAF はドメイン単位なので `*.workers.dev` には効かない。
- `zakkary.app` は別に管理している。ここから変更しない。

## 適用と戻し方

本番の設定変更なので、毎回オーナーの承認を得る。1 ドメインずつ行う。

```sh
# 1. 現状を repo の外に保存する（ルールが無いドメインでは 404）
pnpm exec cf rulesets entrypoint get http_request_firewall_custom --zone <domain> > <repo の外>/<domain>-before.json

# 2a. ルールセットが無いとき: このルールだけで作る
pnpm exec cf rulesets entrypoint update http_request_firewall_custom --zone <domain> \
  --rules "[$(node deploy/scan-paths/scan-paths.mjs)]"
# 2b. あるとき: 既存のルールを置き換えず、1 件だけ追加する（cf rulesets rules create）

# 3. 戻す: このルールだけを削除する（cf rulesets rules delete）
```

適用後は、`/.env` が 403、`/`・`/health`・AASA が従来どおりであることを 1 回ずつ確認し、UptimeRobot と `tomokichi-status` の結果を見る。

ルールの検査: `node --test deploy/scan-paths/*.test.mjs`（ビルド済みの全サイトのファイルとも照合する）。
