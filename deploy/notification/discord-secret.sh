#!/usr/bin/env bash
# Asks for the new Discord Bot token (not echoed) and stores it on the hub Worker.
# Within a minute the hub registers the commands and its interactions endpoint itself.
set -euo pipefail
cd "$(dirname "$0")/../.."
read -rsp "Discord Bot Token（Developer Portal → アプリ → Bot → Reset Token）: " DISCORD_BOT_TOKEN; echo
export DISCORD_BOT_TOKEN
node deploy/notification/run.mjs secret DISCORD_BOT_TOKEN
