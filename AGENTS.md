# App brand sites

For every app-specific brand site under `apps/*`, follow the shared conventions in
[`docs/app-brand-sites.md`](docs/app-brand-sites.md).

New brand sites must use `@tomokichi/app-site/AppSiteShell.astro` for the shared
header, footer, locale navigation, compact-on-scroll behaviour, mobile menu, SEO
metadata, and reveal behaviour. Do not create another app-local copy of this shell.

Landing-page heroes must use `@tomokichi/app-site/AppHeroChrome.astro` for the
Scroll affordance and dated news bar.

開発時は tomoki013/tomokichi-development-rules の審査済み固定版の governance/v1/ADOPTION.md を読み、正本ルートから node governance/v1/dev.mjs doctor OWNER/REPO を実行する。PJの共通判断をそのファイルとCLIに集約する。開始・終了は同手順のstartとfinishで確認する。登録不明、未実行、権限不明は保留。対象SHAの公開はOwnerの別判断。
共通の改善提案・緊急報告・承認範囲は同じ固定版の common/DEVELOPMENT_BASELINE.md に従う。
