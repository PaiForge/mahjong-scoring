# apps/mobile

web と同じ画面をネイティブで出す Expo アプリ。ロジックは `packages/features`・`core` を共有し、アプリは
画面と RN の部品だけを持つ。リポジトリ全体の規約（用語・Git の運用）はルートの `CLAUDE.md`、辞書は
`packages/messages/CLAUDE.md`、共有ロジックは `packages/features/CLAUDE.md`。開発環境・EAS の環境変数・
TestFlight・外部ログインの設定は `README.md`。部品・フック・ルートごとの決まりは、それぞれの TSDoc にある。

- 画面や動きを変えたら、iOS シミュレーターの Release ビルドと Maestro で確かめる（手順はスキル
  `mobile-verification`）。web 版（react-native-web）は画面の構成を見るためのもので、ネイティブでだけ
  壊れるものを通してしまう
- 本番の接続先（EAS の `production` 環境の値）で作ったビルドでは、登録・ログイン・記録を試さない。
  画面の表示を見るまで
- Expo SDK・React Native・React・TypeScript の版を上げるときはスキル `expo-sdk-upgrade`
- JS は Static Hermes で動き、web にある組み込みの一部（`toSorted`・`Object.groupBy` 等）が無い。
  知られているものは lint が弾く。新しい組み込みを使う前に実機の Release ビルドで確かめ、無ければ同じ規則に足す

## 外観: 仕様は web を踏襲し、外観は写さない

スマホアプリとして見慣れない形（web のヘッダーとタブバーの帯・グレー + 下線のリンク・中央のモーダル）は、
OS の部品かネイティブの定石に置き換える。web から写すのは、色・角丸の値（`src/lib/theme.ts`。web の
`globals.css` と同じ値で、ダークの値も web の `:root[data-theme="dark"]` と同じ）、線と影の規則（フラット）、
主操作の塗り = 押して始める面の記号（ライトは緑、ダークは白群 `#b4c6ff` に紺の文字）だけ。

- 画面の枠は `Screen`（OS のヘッダーを載せる）。画面は `Screen` の props だけを渡し、`Stack.*` を直接
  書かない（lint が強制）。主操作は下端に固定する（`footer`）。サーバーの値を出す画面は `usePullToRefresh` で読み直しを登録する
- アイコンは `SymbolIcon`（iOS は SF Symbols、Android は Material Symbols）。盤面とボタンの中の記号は
  SVG（`components/icons/icons.tsx`）
- リンクは下線を引かない（`lib/link-styles.ts`・`InlineLink`）
- 説明・選択肢の一覧・選択欄は `BottomSheet`（OS 標準のシート）、確認だけ `ConfirmationModal`、「?」の
  ヘルプは `HelpTourSheet`、一覧の絞り込みは `FilterChips`、2〜3 択の切り替えは `ToggleGroup`
- 短い知らせは `showToast`（出すのは読み流してよい完了だけ）。振動は `lib/haptics.ts` からだけ出す（lint が強制）
- 線は 1px で、太枠・右下へずらした影・押し込み（押すと面が動く・縮む）・文字の影は使わない。押せる面は
  `PressableSurface`、ボタンは `Button` / `BeltButton`、表示だけの枠は `panelFrameStyle()`、フォーム部品の
  選択中は `InsetRing`、段級位のカードは `beltCardFrame()`、小さな印は `Chip`、区切りは `Divider`。
  影（`floatingShadow`）は中央のダイアログだけ。色・枠の一式を画面側で書かない
- 本文の文字は 15〜16pt（web の 14px を写さない）
- 牌は `LocaleHai`、副露は `FuroTiles`（ライブラリの `Hai`・`Furo`・`HaiBack`・`Tehai` は lint が弾く）
- `Modal` を含む木の祖先では、平坦化を左右する props（`pointerEvents`・`transform`・`opacity`）を
  動的に切り替えない。切り替えるなら `collapsable={false}` で常にネイティブの view を持たせる — 平坦化が
  外れると子の view が付け替えられ、同じ commit で開いた `Modal` が iOS で表示に失敗して押せない画面が
  残る（`recorded-challenge.tsx`。疑ったらシミュレーターのログで "Attempt to present" を grep する）
- 出た時点で読ませる知らせは `useLiveRegion`（`hooks/use-live-region.ts`）、読み上げから隠すのは
  `hiddenFromAccessibility`（`lib/accessibility-hidden.ts`）の戻り値を展開する。片方の OS にしか効かない
  props（`accessibilityLiveRegion`・`accessibilityElementsHidden`・`importantForAccessibility`）の直書きは
  lint が弾く。理由はそれぞれの TSDoc

### 外観（ライト / ダーク）

- 外観は設定の「表示」で「システムに合わせる / ライト / ダーク」から選べる（web と同じ 3 択。既定は
  システム）。選んだ値は `Appearance.setColorScheme()` で窓ごと上書きするので、OS の部品も
  `useTheme()` も追従する（`lib/appearance.ts`）。設定はログイン中だけ開けるので、ゲストは OS に従う
- 色は `useTheme()` / `useColors()` / `themed()`（`lib/use-theme.ts`）で今の外観のパレットから引き、
  描画用の補助関数は `colors` を引数で受ける。静的な値（`PALETTES` / `THEMES`）を画面から import しない。
  共有の体裁も関数か hook（`panelFrameStyle(colors)`・`useLinkStyles()`・`beltStyle(slug, theme)` 等）で引く
- 置き換えの規則は web（`apps/web/src/app/CLAUDE.md`「外観」）と同じで、web の対応ファイルが `dark:` で
  替えた値に揃える。面の白は `card`、塗りの上の白い文字は `*Foreground`、卓は `table` / `tableEdge`、
  選択中の地は `selected` に `selectedRing` の縁（`InsetRing`）。牌の裏打ち・点棒・つまみと、卓・帯色・
  写真・黒い幕の上の白は `colors.white` のまま。Tailwind 既定の色はダークで淡い面を同じ色相の 950、
  濃い文字を 200 / 300 にし、帯・カテゴリ・順位・ライフの色そのものは変えない。外観で分けるのは
  `useTheme().scheme` か `themed()` の第 2 引数（web の `dark:` に当たる）
- `src/lib/color-usage.test.ts` が `colors.white`・`primary*`・hex・`rgba(`・`amber*`・`red500` の直書きを
  走査で検査する。意図して残すものは、理由をコードのコメントに書いてそのテストの許可リストに
  ファイルと理由を載せる
- ダークの見た目は Release ビルドのシミュレーターで `MAESTRO_APPEARANCE=dark` を付けて Maestro を流して確かめる
  （`.maestro/README.md`）

## 画面の構成と移り方

ルートは expo-router で web と同じパスに置き、パスは `@mahjong-scoring/features/routes` で組む。練習を
足すのは `src/practice/boards/<slug>/index.tsx` と `src/practice/registry.ts` の 1 行。web に広告の置き場所が
ある画面は、こちらにも同じ位置に出す。

ルートのスタック（`src/app/_layout.tsx`）は `(tabs)`・`(session)`（解答中と結果。全画面のモーダル）・
`(account)`（認証・プラン・設定。モーダル）と 3 つのシートを持つ。詳細の画面とマイページ以下はタブではなく
ルートのスタックに積む。モーダルのルートを足すときは `presentation` と `lib/modal-routes.ts` の
`MODAL_ROUTE_NAMES` の両方に足す（理由はどちらも同ファイルの TSDoc）。

画面の移り方は行き先で決める。`push` / `navigate` をそのまま使うと、タブ一式がもう 1 組積まれたり、
モーダルの下に入って押しても何も起きないように見えたりする。

| 行き先                                 | 使うもの                                                             |
| -------------------------------------- | -------------------------------------------------------------------- |
| タブの入口（`isTabHref`）              | `useGoToTab`                                                         |
| モーダルの中から、モーダルでない画面へ | `useOpenFromModal`（行き先が `(account)` の画面ならそのまま `push`） |
| 解答中の画面・結果を閉じる             | `useCloseSession`                                                    |
| 履歴にある画面                         | `findRouteIndexByHref` で確かめてから `dismissTo`、無ければ積む      |
| Android の戻るボタン                   | `useHardwareBack`                                                    |

## ログイン・記録・課金

- ログインは web と同じ Supabase Auth（`src/auth/`）で任意。ゲストのまま、設定と手牌パターンの
  解説の後半（`MembersOnlyGate`）以外の全機能を使える。
  サーバーへの書き込みは web のアプリ向け API（`/api/mobile/v1/*`）を通し、DB を直接読み書きしない
- 設定はログイン中だけ使う（入口はマイページ）。設定に置くのはアプリの振る舞いを変える項目だけ
- 記録はログイン中（ユーザー名を決めた人）だけサーバーに残す。端末に預けた記録は、預けたユーザーの
  名義でだけ送る（`records/account-records.ts`）
- iOS は Pro を App Store のアプリ内課金で売る（`src/billing/`）。画面は `IAP_AVAILABLE` だけを見て
  `Platform.OS` を見ない。ストアに出す Android は Pro を扱わない（購入・表示・回数制限のどれも出さない）。
  アプリの中で web の価格・`/plan`・特商法・Stripe に触れず、購入履歴に金額を出さない（審査ガイドライン 3.1.1）

## アプリの中で他の利用者を見せない

受け付ける自由入力はユーザー名だけ。ランキングの詳細・練習の画面の上位・公開プロフィール・通報・
ブロック・プロフィールの編集（表示名・自己紹介・SNS・アバター）は web だけに置き、アプリは自分の順位
（`app/leaderboard/index.tsx`）とランキングへの掲載の切り替え（設定のプライバシー）だけを持つ。

他の利用者が入力したものをアプリに出すと、App Store の審査ガイドライン 1.2（利用者の投稿を載せる
アプリは通報・ブロック・フィルタ・迅速な対応を備えること）の対象になりうる。ユーザー名だけの一覧が
免除されるとは本文に無いので、名前付き・匿名を問わず他の人の行を足さない（匿名の順位表も、web の
同じ順位と突き合わせれば誰か分かる）。web のページを WebView で開いて同じものを見せることもしない
（外部ブラウザで開く）。アプリで記録したユーザー名と成績も web のランキングに載るので、そのことは
ユーザー名の設定画面で伝えている。

## 言語

表示言語は日本語と英語で、端末のアプリ優先言語で起動時に 1 回だけ決まる（`lib/app-locale.ts`）。
アプリ内に切り替えの設定は置かない（OS の「設定 > アプリ > 言語」に任せる。理由は同ファイルの TSDoc）。

- 画面で言語が要るときは `useAppLocale()` で読み、画面ごとに決めない。辞書を直接 import しない（lint が強制）
- web のページを開くリンクは features の `webLocalePath(path, locale)` を通し、開くページは
  `MOBILE_WEB_PAGES` に載せる（web 側のテストが英語で公開済みであることを固定する）
- 一覧・読み上げの区切りは辞書の `common.listSeparator` で `join` し、`、` をリテラルで書かない
- 日付は features の書式関数に言語を渡す。時刻の基準は言語に依らず JST
- iOS のホーム画面の名前は `app.json` の `locales`（`locales/ja.json`・`en.json`）で言語ごとに持つ。
  キーは `ios` の下に置く（理由は `locales/README.md`）

## app.json の決まり

JSON にはコメントを書けないので、理由はここに置く。

- iPad も対象にする（`ios.supportsTablet: true`）。一度ストアで iPad に対応すると、対応を外した版は
  App Store Connect が受け付けないので、戻さない。`orientation: "portrait"` が固定するのはスマートフォンだけで、
  タブレットの窓は回り・分割され・大きさが変わる（理由と、広い窓での組み方は `src/layout/content-width.ts`）
- 使わない権限の用途の文言を Info.plist に残さない（expo-secure-store が既定で書き込む Face ID の用途は、
  `requireAuthentication` を使わないので `faceIDPermission: false` で消している）
- 収集するデータは `ios.privacyManifests` に書き、App Store Connect のプライバシーラベルと揃える。いまは
  メールアドレス・ユーザー ID（ユーザー名を含む）・購入履歴・練習の記録（GameplayContent）・アプリの利用
  （ProductInteraction。web の `lib/mobile-api/app-usage.ts`。用途は Analytics）で、どれもアカウントに
  紐づき、トラッキングしない。サーバーに送るものを足したら両方を直す。API の利用理由（UserDefaults 等）は
  書かない — `pod install` が依存のマニフェストから集めて足す（prebuild 直後のファイルでは空に見える）
- 外観の既定は OS に従う（`userInterfaceStyle: "automatic"`。設定で選んだ外観は JS から上書きする）。Android の開発ビルドでは `expo-system-ui` が
  無いとこの値が無視されるので、依存から外さない。`userInterfaceStyle` を変えたらネイティブの再ビルドが
  要る（JS の更新では効かない）
- スプラッシュ（`expo-splash-screen`）はダークで紺 `#0b1220` の地に同じ画像（`dark`）。緑のスプラッシュの
  直後に紺の画面が出ると暗い部屋で眩しい
- iOS のホーム画面のアイコンは `ios.icon` にライト・ダーク・ティントの 3 枚を渡す（iOS 18 以降が外観で
  切り替える）。ダーク用は牌の白い面が暗い地で浮くので明るさを落とした透過の牌、ティント用はグレースケール。
  2 枚は `pnpm --filter web icons:mobile-variants` が `icon.png` とロゴから作る（手で描き直さない）。
  ルートの `icon` は Android 等のために残す

## リリースとタグ

ストアに出す版ごとに注記付きタグ `mobile@<version>` を、その版のビルドを作ったコミットに付ける
（`<version>` は `app.json` の `expo.version`。番号の上げ方・付け方・注記の書式・過去の版の引き方は
`README.md`「バージョンとタグ」）。タグを付けるのはこのアプリだけで、web はコミット SHA がそのまま版、
`packages/*` は publish せず `version` も触らない（Changesets 等のツールは入れない）。iOS と Android は
同じ番号の系列を共有し、1 つの番号 = 1 つのコミット（使い回さない）。ビルド番号は EAS が持ち、タグに載せない。

次の場面では、自分から「タグを付けるべきか」を確かめる。付けるときは、コマンドと対象のコミットを
見せてユーザーに 1 回だけ確認する。

1. TestFlight / ストアへの提出が終わったとき（スキル `ship-to-testflight` の最後）
2. `app.json` の `version` を上げるとき。前の番号に `mobile@<前の番号>` が無ければ付け忘れを指摘する
3. ユーザーが「リリースした」「審査に出した」「審査が通った」と言ったとき
4. 不具合が「どの版から入ったか」を引くとき（`git log mobile@1.0.0..mobile@1.1.0 -- apps/mobile packages`）

タグの push・付け替え・削除は、push と同じく明示的な許可を取る。クラウドセッションでタグの push が
拒否されたら回避せず、ユーザーが手元で打つコマンドを示して止まる。
