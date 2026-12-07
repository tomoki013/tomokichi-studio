#!/usr/bin/env bash
# Asks for the new Discord Bot token (not echoed) and stores it on the hub Worker.
# Within a minute the hub registers the commands and its interactions endpoint itself.
set -euo pipefail
cd "$(dirname "$0")/../.."
read -rsp "Discord Bot Token（Developer Portal → アプリ → Bot → Reset Token）: " DISCORD_BOT_TOKEN; echo
DISCORD_BOT_TOKEN="$(printf '%s' "$DISCORD_BOT_TOKEN" | tr -d '[:space:]"'"'"'')"
if [[ ! "$DISCORD_BOT_TOKEN" =~ ^[A-Za-z0-9_-]{20,40}\.[A-Za-z0-9_-]{4,10}\.[A-Za-z0-9_-]{20,60}$ ]]; then
  echo "Token の形が違います（${#DISCORD_BOT_TOKEN} 文字）。何も変更していません。" >&2
  exit 1
fi
export DISCORD_BOT_TOKEN
node deploy/notification/run.mjs secret DISCORD_BOT_TOKEN
