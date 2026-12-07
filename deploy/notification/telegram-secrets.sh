#!/usr/bin/env bash
# Asks for the Telegram Bot token (not echoed), makes a new webhook secret,
# stores both on the hub Worker and points Telegram's webhook at the hub.
# Nothing is printed or written to disk.
set -euo pipefail
cd "$(dirname "$0")/../.."
read -rsp "Telegram Bot Token（BotFather の /mybots → Bot → API Token）: " TELEGRAM_BOT_TOKEN; echo
# Pasted text often carries spaces, quotes or a line break.
TELEGRAM_BOT_TOKEN="$(printf '%s' "$TELEGRAM_BOT_TOKEN" | tr -d '[:space:]"'"'"'')"
if [[ ! "$TELEGRAM_BOT_TOKEN" =~ ^[0-9]{5,20}:[A-Za-z0-9_-]{20,100}$ ]]; then
  echo "Token の形が違います（数字:英数字 の形、${#TELEGRAM_BOT_TOKEN} 文字）。何も変更していません。" >&2
  exit 1
fi
TELEGRAM_WEBHOOK_SECRET="$(openssl rand -hex 32)"
export TELEGRAM_BOT_TOKEN TELEGRAM_WEBHOOK_SECRET
node deploy/notification/run.mjs secret TELEGRAM_BOT_TOKEN
node deploy/notification/run.mjs secret TELEGRAM_WEBHOOK_SECRET
node deploy/notification/run.mjs admin telegram-setup https://tomokichi-notification.tomoki-ttttt.workers.dev
