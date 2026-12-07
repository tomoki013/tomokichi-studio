#!/usr/bin/env bash
# Asks for the Telegram Bot token (not echoed), makes a new webhook secret,
# stores both on the hub Worker and points Telegram's webhook at the hub.
# Nothing is printed or written to disk.
set -euo pipefail
cd "$(dirname "$0")/../.."
read -rsp "Telegram Bot Token（BotFather の /mybots → Bot → API Token）: " TELEGRAM_BOT_TOKEN; echo
TELEGRAM_WEBHOOK_SECRET="$(openssl rand -hex 32)"
export TELEGRAM_BOT_TOKEN TELEGRAM_WEBHOOK_SECRET
node deploy/notification/run.mjs secret TELEGRAM_BOT_TOKEN
node deploy/notification/run.mjs secret TELEGRAM_WEBHOOK_SECRET
node deploy/notification/run.mjs admin telegram-setup https://tomokichi-notification.tomoki-ttttt.workers.dev
