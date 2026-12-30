#!/usr/bin/env bash
# Makes a new key for the hub service `zakkary-reports` and hands it to the analytics
# platform (Secret Manager). The key is never shown or written to disk. Running it
# again replaces the key on both sides.
set -euo pipefail
cd "$(dirname "$0")/../.."
secret=ta-report-notification-key-zakkary
project=tomokichidiary-analytics
# Before the hub's key changes: can this login reach the other side at all?
gcloud secrets describe "$secret" --project "$project" --format='value(name)' >/dev/null
[[ "${1:-}" == "check" ]] && { echo "準備はできています。何も変更していません。"; exit 0; }
key="$(node deploy/notification/run.mjs admin service-key zakkary-reports 2>/dev/null | tail -n 1)"
if [[ ! "$key" =~ ^[A-Za-z0-9_-]{43}$ ]]; then
  echo "鍵を作れませんでした。分析基盤側は変更していません。" >&2
  exit 1
fi
printf %s "$key" | gcloud secrets versions add "$secret" --project "$project" --data-file=- --quiet >/dev/null 2>&1
echo "登録しました。次の収集（8:30・20:30）から使われます。"
