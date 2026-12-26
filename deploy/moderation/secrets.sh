#!/usr/bin/env bash
# 通報基盤の暗号化キー（DATA_KEYS）を作り、保管を確かめてから登録する。
# 値は画面にもファイルにも出さない。登録済みなら何もしない。
#
#   bash deploy/moderation/secrets.sh
set -euo pipefail
set +x
umask 077
cd "$(dirname "$0")/../.."
WORKER=moderation-core

fail() { printf '  失敗: %s\n' "$*" >&2; exit 1; }
cf() { (cd apps/api && mise exec -- pnpm exec cf "$@"); }

names="$(cf workers secrets list --script-name "$WORKER" 2>/dev/null)" || fail "Cloudflare から一覧を取れません"
if grep -q '"DATA_KEYS"' <<<"$names"; then
  echo "登録済みです（変更しません）"
  exit 0
fi

value="k1:$(openssl rand -base64 32 | tr -d '\n')"
printf %s "$value" | pbcopy
echo "暗号化キーをクリップボードに入れました。パスワード管理ツールに「通報基盤 DATA_KEYS」として保存してください。"
echo "なくすと、通報の内容と証拠が読めなくなります。"
echo "保存できたら、保存した値をコピーし直して、ここに貼り付けて Enter（表示されません）:"
IFS= read -rs saved
printf '' | pbcopy
[ "$saved" = "$value" ] || fail "保存した値が一致しません。何も登録していないので、最初からやり直せます"

# 値は標準入力で渡す。コマンドの引数にすると、ほかのプロセスから見える。
printf '{"DATA_KEYS":{"name":"DATA_KEYS","type":"secret_text","text":"%s"}}' "$value" |
  cf workers secrets bulk-edit --script-name "$WORKER" --secrets @/dev/stdin --quiet >/dev/null 2>&1 ||
  fail "登録できませんでした"
unset saved value
cf workers secrets list --script-name "$WORKER" 2>/dev/null | grep -q '"DATA_KEYS"' || fail "登録を確認できません"
echo "OK: 登録しました"
