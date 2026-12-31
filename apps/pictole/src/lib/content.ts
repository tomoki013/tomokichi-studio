/**
 * Copy for the Pictole brand site.
 *
 * Everything here has to stay true to the shipped app (1.0.0): a photo jigsaw
 * whose finished picture becomes a wooden shadow box through an on-device depth
 * model. No account, no ads, no analytics, no network use, no in-app purchases.
 * The interface is Japanese only. Do not add claims the app cannot back up.
 */

export type Page = "support" | "privacy" | "terms" | "updates";

export const pages: Page[] = ["support", "privacy", "terms", "updates"];

export const APP_STORE_URL = "https://apps.apple.com/app/id6804115611";

export const pick = (ja: boolean, value: [string, string]) => (ja ? value[0] : value[1]);

/** Dates shown on the Privacy Policy and Terms. */
export const legalDates = {
  effective: ["2026年12月7日", "December 7, 2026"] as [string, string],
  updated: ["2026年12月7日", "December 7, 2026"] as [string, string],
};

export const titles: Record<Page, [string, string]> = {
  support: ["サポート", "Support"],
  privacy: ["プライバシーポリシー", "Privacy Policy"],
  terms: ["利用規約", "Terms of Service"],
  updates: ["アップデート情報", "App updates"],
};

export const subtitles: Record<Page, [string, string]> = {
  support: [
    "Pictoleについてのよくある質問と、お問い合わせの方法です。",
    "Answers to common questions about Pictole, and how to reach us.",
  ],
  privacy: [
    "Pictoleは、写真もパズルも端末の外へ送りません。",
    "Pictole never sends your photos or puzzles off your device.",
  ],
  terms: ["Pictoleをご利用いただくための条件です。", "The terms for using Pictole."],
  updates: ["Pictoleのバージョンごとの変更記録です。", "A version-by-version record of Pictole."],
};

export const descriptions: Record<Page, [string, string]> = {
  support: [
    "Pictoleのサポートページ。対応端末、写真の扱い、途中保存、箱庭のしくみなどのよくある質問と、お問い合わせ方法をまとめています。",
    "Support for Pictole: supported devices, how photos are handled, auto-save, how shadow boxes are made, and how to contact us.",
  ],
  privacy: [
    "Pictoleのプライバシーポリシー。写真の処理はすべて端末内で行われ、アカウント、広告、トラッキング、アナリティクス、通信はありません。",
    "Pictole's Privacy Policy. All processing happens on your device, with no account, ads, tracking, analytics, or network use.",
  ],
  terms: [
    "Pictole（iPhone・iPad向け写真ジグソーパズル）の利用規約です。",
    "Terms of Service for Pictole, a photo jigsaw puzzle for iPhone and iPad.",
  ],
  updates: [
    "Pictoleのアップデート情報。バージョンごとの変更内容を掲載します。",
    "Pictole app updates: what changed in each version.",
  ],
};

/** The three steps of play, used on the landing page. */
export function steps(ja: boolean): [string, string, string][] {
  return ja
    ? [
        [
          "01",
          "写真を選ぶ",
          "思い出の1枚をiOSの写真ピッカーから選ぶか、同梱のサンプル写真ですぐに遊べます。",
        ],
        [
          "02",
          "ピース数を決める",
          "9・16・25ピースから選択。ピースがばらばらの向きで出てくる回転モードと、ヒントも使えます。",
        ],
        [
          "03",
          "箱庭に飾る",
          "完成すると、端末内の深度推定モデルが写真を立体の木製シャドーボックスに。ガーデンに並べて眺められます。",
        ],
      ]
    : [
        [
          "01",
          "Pick a photo",
          "Choose a photo of your own through the iOS photo picker, or start right away with a bundled sample.",
        ],
        [
          "02",
          "Choose your pieces",
          "Play with 9, 16, or 25 pieces. Turn on rotation mode to scatter the pieces at random angles, and use hints when you need them.",
        ],
        [
          "03",
          "Keep it as a shadow box",
          "When you finish, an on-device depth model turns the photo into a 3D wooden shadow box that you can place in your Garden.",
        ],
      ];
}

/** Short, checkable facts about the app. */
export function facts(ja: boolean): [string, string][] {
  return ja
    ? [
        ["料金", "無料。アプリ内課金・広告はありません。"],
        ["対応端末", "iPhone・iPad（iOS 17以降）"],
        ["言語", "日本語"],
        ["データ", "すべて端末内。アカウント登録は不要です。"],
      ]
    : [
        ["Price", "Free. No in-app purchases, no ads."],
        ["Devices", "iPhone and iPad, iOS 17 or later"],
        ["Language", "The app's interface is in Japanese"],
        ["Data", "Everything stays on your device. No account."],
      ];
}

/** FAQ shown on the support page: [question, answer]. */
export function faqs(ja: boolean): [string, string][] {
  return ja
    ? [
        ["料金はかかりますか？", "Pictoleは無料です。アプリ内課金や広告はありません。"],
        ["対応している端末は？", "iOS 17以降のiPhoneとiPadでご利用いただけます。"],
        [
          "英語など、日本語以外で使えますか？",
          "現在、アプリの表示は日本語のみです。この公式サイトは日本語と英語でご覧いただけます。",
        ],
        [
          "写真はどこかに送信されますか？",
          "いいえ。パズルづくりも箱庭（シャドーボックス）づくりも、すべて端末内で処理されます。Pictoleは通信を行わず、写真や記録を外部へ送信しません。",
        ],
        [
          "写真ライブラリ全体にアクセスしますか？",
          "いいえ。写真はiOSのシステム写真ピッカーから選んだものだけをアプリが受け取ります。写真ライブラリ全体へのアクセス許可は求めません。",
        ],
        [
          "途中でアプリを閉じても大丈夫ですか？",
          "はい。未完成のパズルは自動で保存され、次に開いたときに続きから遊べます。",
        ],
        [
          "難易度は選べますか？",
          "9・16・25ピースから選べます。「ピースの回転あり」をオンにすると、ピースがばらばらの向きで出てきて、タップで90°ずつ回転できます。",
        ],
        [
          "箱庭はどうやってできるのですか？",
          "パズルを完成させると、端末内の深度推定モデル（Depth Anything V2 Small）が写真の奥行きを推定し、立体の木製シャドーボックスに仕立てます。仕上がりは写真の構図によって変わります。",
        ],
        [
          "機種変更でデータを引き継げますか？",
          "Pictoleにはアカウントやクラウド同期の機能はありません。データはアプリ内に端末ごとに保存されます。",
        ],
        [
          "データを消すには？",
          "Pictoleをアンインストールすると、アプリ内に保存された写真・パズル・箱庭・設定はすべて削除されます。削除したデータは運営者でも復元できません。",
        ],
      ]
    : [
        [
          "Does Pictole cost anything?",
          "Pictole is free. There are no in-app purchases and no ads.",
        ],
        ["Which devices are supported?", "iPhone and iPad running iOS 17 or later."],
        [
          "Is the app available in English?",
          "Not yet. The app's interface is Japanese only for now. This website is available in Japanese and English.",
        ],
        [
          "Are my photos uploaded anywhere?",
          "No. Making the puzzle and making the shadow box both happen entirely on your device. Pictole does not use the network and never sends your photos or records anywhere.",
        ],
        [
          "Does Pictole access my whole photo library?",
          "No. The app only receives the photo you pick in the iOS system photo picker. It does not ask for access to your photo library.",
        ],
        [
          "What if I close the app in the middle of a puzzle?",
          "Unfinished puzzles are saved automatically, so you can pick up where you left off.",
        ],
        [
          "Can I change the difficulty?",
          "Choose 9, 16, or 25 pieces. With piece rotation turned on, pieces start at random angles and turn 90° with each tap.",
        ],
        [
          "How is the shadow box made?",
          "When you complete a puzzle, an on-device depth model (Depth Anything V2 Small) estimates the depth of the photo and builds a 3D wooden shadow box from it. The result depends on the composition of the photo.",
        ],
        [
          "Can I move my data to a new device?",
          "Pictole has no account or cloud sync of its own. Your data is stored inside the app on each device.",
        ],
        [
          "How do I delete my data?",
          "Uninstalling Pictole deletes every photo, puzzle, shadow box, and setting the app has stored. Deleted data cannot be recovered, including by us.",
        ],
      ];
}

export function privacySections(ja: boolean): [string, string][] {
  return ja
    ? [
        [
          "1. はじめに",
          "本ポリシーは、Tomokichi（以下「運営者」）が提供するiOS・iPadOSアプリケーション「Pictole」（以下「本アプリ」）および公式Webサイト（https://pictole.tmkch.io、以下あわせて「本サービス」）における利用者情報の取扱いを定めるものです。公式Webサイトに掲載する内容を正本とします。",
        ],
        [
          "2. 運営者情報",
          "運営者：Tomokichi（個人開発者）\nお問い合わせ：https://tmkch.io の共通サポートフォーム（アプリとして Pictole を選択）\nメール：support@tmkch.io",
        ],
        [
          "3. 基本方針",
          "本アプリは、運営者が利用者の情報を収集しない設計です。\n\n・アカウント登録はありません\n・広告は表示しません\n・トラッキングは行いません\n・アナリティクス（利用状況の解析）ツールは使用しません\n・本アプリは通信を行いません\n\n写真の読み込み、パズルの作成、立体の箱庭（シャドーボックス）の生成はすべて利用者の端末内で行われ、写真やプレイの記録が運営者や第三者に送信されることはありません。",
        ],
        [
          "4. 写真へのアクセス",
          "本アプリは、iOSのシステム写真ピッカーを通じて利用者が選んだ写真だけを受け取ります。写真ライブラリ全体へのアクセス許可は求めません。選ばれた写真は、パズルと箱庭を作るためだけに端末内で使用されます。",
        ],
        [
          "5. 端末内での処理",
          "パズルを完成させると、本アプリに同梱された深度推定モデル（Depth Anything V2 Small）が端末内で写真の奥行きを推定し、立体の木製シャドーボックスを生成します。この処理に外部サーバーは使用しません。",
        ],
        [
          "6. 端末内に保存する情報",
          "本アプリは、次の情報を利用者の端末内（本アプリの保存領域）にのみ保存します。\n\n・パズルに使うために選ばれた写真と、そこから作られたパズル・箱庭のデータ\n・未完成のパズルの途中経過（自動保存）\n・完成記録（タイトル、完成日、所要時間、ピース数、ヒントの使用回数など）\n・設定\n\nこれらの情報が運営者に送信されることはなく、運営者が閲覧することもできません。",
        ],
        [
          "7. 第三者への提供・外部サービス",
          "本アプリは、利用者の情報を第三者に提供しません。本アプリには、広告、アナリティクス、トラッキングのためのSDKは含まれていません。",
        ],
        [
          "8. 保存期間と削除",
          "端末内の情報は、本アプリが端末にある限り保存されます。本アプリをアンインストールすると、本アプリが保存したすべての情報は端末から削除されます。運営者は利用者のデータを保有していないため、削除されたデータを復元することはできません。",
        ],
        [
          "9. お問い合わせ時の情報",
          "利用者が共通サポートフォームを明示的に送信した場合、またはメールでお問い合わせいただいた場合に限り、入力された情報（カテゴリ、名前、メールアドレス、本文など）と、対応に必要な技術情報（ブラウザ・OS情報、送信日時、不正利用防止に必要な情報など）を受け取ります。これらはお問い合わせへの対応のためにのみ使用し、対応・法令・不正防止に必要な期間保存します。サポートフォームの処理にはCloudflare（API）およびメール配信事業者を利用します。本アプリの写真やプレイの記録が自動で添付されることはありません。",
        ],
        [
          "10. 公式Webサイト",
          "公式Webサイトは、Cloudflareの配信基盤で提供しています。Webサイトには広告、アナリティクス、トラッキングCookieはありません。配信事業者は、配信とセキュリティのため、IPアドレスやブラウザ情報などの一般的なアクセス情報を処理する場合があります。",
        ],
        [
          "11. 未成年の方",
          "本アプリは個人情報を収集しないため、年齢にかかわらず安心してご利用いただけます。未成年の方がお問い合わせをされる場合は、保護者の同意を得たうえでご連絡ください。",
        ],
        [
          "12. ポリシーの変更",
          "法令または機能の変更に応じて本ポリシーを改定することがあります。改定した場合は、本ページの最終更新日を更新します。将来、情報の取扱いが変わる機能を追加する場合は、事前に本ポリシーを改定します。",
        ],
        [
          "13. お問い合わせ先",
          "本ポリシーに関するお問い合わせは、共通サポートフォーム（Pictole を選択）、または support@tmkch.io までご連絡ください。",
        ],
      ]
    : [
        [
          "1. Introduction",
          "This policy explains how Tomokichi (the “Operator”) handles user information for the iOS and iPadOS app “Pictole” (the “App”) and its official website, https://pictole.tmkch.io (together, the “Service”). The version on the official website is authoritative.",
        ],
        [
          "2. Operator",
          "Operator: Tomokichi (individual developer)\nContact: the shared support form at https://tmkch.io (select Pictole)\nEmail: support@tmkch.io",
        ],
        [
          "3. Our approach",
          "The App is designed so that the Operator collects no information about you.\n\n・There is no account\n・There are no ads\n・There is no tracking\n・No analytics tools are used\n・The App does not use the network\n\nLoading photos, making puzzles, and generating the 3D shadow box all happen on your device. Your photos and play records are never sent to the Operator or to anyone else.",
        ],
        [
          "4. Access to your photos",
          "The App only receives the photos you pick in the iOS system photo picker. It does not ask for access to your photo library. A photo you pick is used on your device only, to make its puzzle and shadow box.",
        ],
        [
          "5. On-device processing",
          "When you complete a puzzle, a depth estimation model bundled with the App (Depth Anything V2 Small) estimates the depth of the photo on your device and builds a 3D wooden shadow box from it. No external server is involved.",
        ],
        [
          "6. Information stored on your device",
          "The App stores the following only on your device, inside the App’s own storage:\n\n・Photos you picked for a puzzle, and the puzzle and shadow box data made from them\n・Progress on unfinished puzzles (saved automatically)\n・Completion records (title, date completed, time taken, piece count, hints used, and similar)\n・Settings\n\nNone of this is sent to the Operator, and the Operator cannot see it.",
        ],
        [
          "7. Third parties and service providers",
          "The App does not share your information with third parties. It contains no SDKs for advertising, analytics, or tracking.",
        ],
        [
          "8. Retention and deletion",
          "Information on your device stays there for as long as the App is installed. Uninstalling the App deletes everything it has stored. Because the Operator holds none of your data, deleted data cannot be recovered.",
        ],
        [
          "9. When you contact us",
          "Only when you explicitly submit the shared support form, or email us, do we receive what you entered (category, name, email address, message, and similar) together with the technical details needed to respond (browser and OS details, submission time, and details needed to prevent abuse). We use this only to respond to you and keep it for as long as response, law, and abuse prevention require. The support form is processed with Cloudflare (API) and an email delivery provider. Photos and play records from the App are never attached automatically.",
        ],
        [
          "10. The official website",
          "The official website is delivered by Cloudflare. It has no ads, analytics, or tracking cookies. The hosting provider may process ordinary access information such as IP address and browser details to deliver and secure the site.",
        ],
        [
          "11. Children",
          "Because the App collects no personal information, it can be used at any age. If you are a minor and want to contact us, please do so with a parent or guardian’s consent.",
        ],
        [
          "12. Changes",
          "This policy may change with the law or with the App. When it does, the last-updated date on this page changes too. If a future feature would change how information is handled, this policy will be updated before that feature ships.",
        ],
        [
          "13. Contact",
          "Questions about this policy: the shared support form (select Pictole), or support@tmkch.io.",
        ],
      ];
}

export function termsSections(ja: boolean): [string, string][] {
  return ja
    ? [
        [
          "第1条（適用）",
          "本規約は、運営者（Tomokichi）が提供するiOS・iPadOSアプリ「Pictole」および公式Webサイト（あわせて「本サービス」）の利用条件を定めます。利用者は、本アプリをダウンロードまたは本サービスを利用した時点で本規約に同意したものとみなされます。",
        ],
        [
          "第2条（サービス内容）",
          "Pictoleは、写真または同梱のサンプル写真からジグソーパズル（9・16・25ピース、回転モード、ヒント）を作って遊び、完成した写真を端末内の深度推定モデルで立体の箱庭（シャドーボックス）にしてガーデンに飾る機能を提供します。未完成のパズルは自動保存されます。アカウント登録は不要です。",
        ],
        [
          "第3条（利用料金）",
          "本アプリは無料です。アプリ内課金および広告はありません。本アプリのダウンロードに必要な通信費は利用者の負担とします。",
        ],
        [
          "第4条（写真の利用）",
          "利用者は、自らが利用する権利を有する写真のみを本アプリで使用するものとします。本アプリで作成したパズルや箱庭は端末内でのみ扱われ、運営者がその内容を取得することはありません。同梱のサンプル写真は、本アプリ内で楽しむために提供するものです。",
        ],
        [
          "第5条（禁止事項）",
          "法令違反、本アプリの不正な改変・解析・複製・再配布、サポート窓口への迷惑行為、その他運営者が不適切と合理的に判断する行為を禁止します。",
        ],
        [
          "第6条（知的財産権）",
          "本サービスに含まれるプログラム、デザイン、文章、画像、サンプル写真等の権利は、運営者または正当な権利者に帰属します。本アプリが利用する第三者のソフトウェアやモデルは、それぞれのライセンスに従います。",
        ],
        [
          "第7条（データの管理）",
          "写真、パズル、箱庭、設定は端末内に保存されます。クラウド同期やアカウントによる引き継ぎはありません。アプリの削除、端末の故障・紛失等によりデータが失われる場合があり、運営者は復元できません。",
        ],
        [
          "第8条（保証の否認・責任制限）",
          "本サービスは現状有姿で提供されます。箱庭の仕上がりは写真の内容によって異なり、特定の結果を保証するものではありません。運営者の故意または重過失による場合および強行法規の定めがある場合を除き、運営者は法令で認められる範囲で責任を負いません。",
        ],
        [
          "第9条（変更・中断・終了）",
          "運営者は、OS対応、法令、保守、セキュリティ等の理由により、本サービスの内容を変更し、または提供を中断・終了することがあります。",
        ],
        [
          "第10条（規約変更）",
          "本規約は変更されることがあります。変更後の規約は、本アプリまたは公式Webサイトに掲載された時点から効力を生じます。",
        ],
        [
          "第11条（準拠法・管轄）",
          "本規約は日本法に準拠します。消費者契約法その他の強行法規に別段の定めがある場合を除き、東京地方裁判所を第一審の専属的合意管轄裁判所とします。",
        ],
        [
          "第12条（お問い合わせ）",
          "本規約に関するお問い合わせは、共通サポートフォーム（Pictole を選択）、または support@tmkch.io までご連絡ください。",
        ],
      ]
    : [
        [
          "Article 1 — Application",
          "These Terms govern the iOS and iPadOS app “Pictole” and its official website (together, the “Service”) provided by Tomokichi. By downloading the App or using the Service, you agree to these Terms.",
        ],
        [
          "Article 2 — The Service",
          "Pictole lets you make and play a jigsaw puzzle from your own photo or a bundled sample (9, 16, or 25 pieces, with an optional rotation mode and hints), then turns the finished photo into a 3D shadow box with an on-device depth model and places it in your Garden. Unfinished puzzles are saved automatically. No account is required.",
        ],
        [
          "Article 3 — Fees",
          "The App is free. There are no in-app purchases and no ads. You are responsible for any data charges incurred when downloading the App.",
        ],
        [
          "Article 4 — Your photos",
          "Use only photos you have the right to use. Puzzles and shadow boxes you make are handled on your device only; the Operator never obtains their content. The bundled sample photos are provided for enjoyment within the App.",
        ],
        [
          "Article 5 — Prohibited conduct",
          "You must not break the law, modify, reverse engineer, copy, or redistribute the App without authorization, abuse the support channel, or engage in other conduct the Operator reasonably finds inappropriate.",
        ],
        [
          "Article 6 — Intellectual property",
          "Rights in the Service’s programs, design, text, images, and sample photos belong to the Operator or the rightful holders. Third-party software and models used by the App are subject to their own licenses.",
        ],
        [
          "Article 7 — Data management",
          "Photos, puzzles, shadow boxes, and settings are stored on your device. There is no cloud sync or account-based transfer. Data may be lost if you uninstall the App or if the device is damaged or lost; the Operator cannot restore it.",
        ],
        [
          "Article 8 — Disclaimer and limitation",
          "The Service is provided as is. How a shadow box turns out depends on the photo, and no particular result is guaranteed. Except for the Operator’s willful misconduct or gross negligence, or where mandatory law provides otherwise, the Operator’s liability is excluded to the extent permitted by law.",
        ],
        [
          "Article 9 — Changes, suspension, termination",
          "The Operator may change, suspend, or end the Service for reasons such as OS support, law, maintenance, or security.",
        ],
        [
          "Article 10 — Changes to these Terms",
          "These Terms may change. Updated Terms take effect when published in the App or on the official website.",
        ],
        [
          "Article 11 — Governing law and venue",
          "These Terms are governed by Japanese law. Except where mandatory consumer law provides otherwise, the Tokyo District Court has exclusive jurisdiction as the court of first instance.",
        ],
        [
          "Article 12 — Contact",
          "Questions about these Terms: the shared support form (select Pictole), or support@tmkch.io.",
        ],
      ];
}
