import type { NewsPost } from "@tomokichi/app-site/news";

const newsPostsJa: NewsPost[] = [
  {
    id: "released",
    date: "2026.10.14",
    datetime: "2026-10-14",
    badge: "お知らせ",
    title: "Remeetを、App Storeでリリースしました",
    summary:
      "次に会える日までを数え、待っている日々を残すRemeetが、App Storeでダウンロードいただけます。",
    body: [
      "RemeetをApp Storeでリリースしました。大切な人と次に会える日までのカウントダウン、待っている間の写真とメモ、会ったらやりたいことを、ひとつの再会としてまとめて残せます。",
      "基本機能と最初の再会の共有は無料です。一部の画面に広告が表示されます。2回目以降の再会をパートナーと共有するときは、Share Pass（1枚¥500）を使います。サブスクリプションではありません。",
      "独自アカウントの登録は不要です。iOS 26以降のiPhoneと、iPadOS 26以降のiPadに対応し、6言語で利用できます。",
    ],
  },
  {
    id: "site-launch",
    date: "2026.08.01",
    datetime: "2026-08-01",
    badge: "お知らせ",
    title: "Remeet公式ブランドサイトを公開しました",
    summary:
      "機能、使い方、ウィジェット、Share Pass、FAQ、プライバシーポリシー、利用規約をまとめて掲載しています。",
    body: [
      "Remeetの公式ブランドサイトを公開しました。大切な人との次の再会までのカウントダウンと、待っている間の記録というアプリの位置づけを、公開準備中の段階からそのままお伝えしています。",
      "現時点ではApp Storeへのリンクはありません。配信の準備が整い次第、サイトからもご案内します。",
      "Remeetは独自アカウント不要です。最初の再会は無料で共有でき、2回目以降はShare Passを使って1人のパートナーとiCloud共有できます。詳細はShare Pass・プライバシーポリシー・利用規約のページをご確認ください。",
    ],
  },
];

const newsPostsEn: NewsPost[] = [
  {
    id: "released",
    date: "2026.10.14",
    datetime: "2026-10-14",
    badge: "Update",
    title: "Remeet is now available on the App Store",
    summary:
      "Remeet, for counting down to the day you meet again and keeping the days in between, is available to download.",
    body: [
      "Remeet is live on the App Store. It keeps the countdown to your next meeting, photos and notes from the wait, and the things you want to do together, all as one reunion.",
      "The core features and your first shared reunion are free, with ads on some screens. Sharing a later reunion with a partner uses a Share Pass (¥500 each). It is not a subscription.",
      "No proprietary account is required. Remeet runs on iPhone with iOS 26 or later and iPad with iPadOS 26 or later, in six languages.",
    ],
  },
  {
    id: "site-launch",
    date: "2026.08.01",
    datetime: "2026-08-01",
    badge: "Update",
    title: "The official Remeet brand site is now live",
    summary: "Features, how-to, widgets, Share Pass, FAQ, Privacy Policy, and Terms—in one place.",
    body: [
      "The official Remeet brand site is live. It explains the countdown to a reunion and the on-device records you keep while waiting—while the app is still preparing for release.",
      "There is no App Store link yet. When distribution is ready, we will share it here as well.",
      "Remeet needs no proprietary account. Share your first reunion for free, then use a Share Pass for each additional reunion shared with one partner through iCloud. See the Share Pass, Privacy, and Terms pages for details.",
    ],
  },
];

export function getNewsPosts(lang: "ja" | "en"): NewsPost[] {
  return lang === "ja" ? newsPostsJa : newsPostsEn;
}
