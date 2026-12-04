# apps/mobile

web と同じ画面をネイティブで出す Expo アプリ。リポジトリ全体の規約（用語・Git の運用）は
ルートの `CLAUDE.md`、辞書は `packages/messages/CLAUDE.md`、共有ロジックは `packages/features/CLAUDE.md`。ここにはアプリだけの規約を置く。
開発環境の作り方・EAS の環境変数・TestFlight・Apple / Google でログインの設定は `README.md`。

## 方針

web と同じ画面をネイティブで出す Expo アプリ。技術スタック（Expo + expo-router）は
参考プロジェクト（blindfold-chess の apps/mobile）に揃えている（バージョンは揃えない）。ロジックは
packages/features / core を共有し、アプリ側は画面と RN の部品だけを持つ。

**仕様は web を踏襲するが、外観まで web を写さない。** スマホアプリとして見慣れない
形（web のヘッダーとタブバーの帯・グレー + 下線のリンク・中央のモーダル）は、OS の
部品（ネイティブスタックのヘッダー・`NativeTabs` のタブバー・ネイティブのモーダルと
シート）かネイティブの定石に置き換える。web から写すのは色の値と、線と影の規則
（フラット。ルートの `apps/web/src/app/CLAUDE.md`「線と影（フラット）」）と、緑の塗り =
押して始める面の記号。

- 画面の枠は OS のヘッダー（ネイティブスタックのヘッダー）で、`Screen`
  （`components/screen.tsx`）が載せる。画面は `Screen` の props（`title`・`back`・`onBack`・
  `backIcon`・`titleAction`）だけを渡し、`Stack.*` を直接書かない — 呼び出しが多く、画面ごとに
  書くと余白・戻り先・testID の決まりが散る。タブの入口はヘッダーの行の左端に
  一回り大きな見出し（22pt。LINE のタブの見出しの形）、それ以外は中央の小さな見出し。iOS の large title は
  使わない（理由と置き方は `Screen` の TSDoc「見出しの位置」）
  - iOS ではヘッダーが透け、本文がその下へ潜る（OS の自動の inset）。Android は透けさせない
    （本文を潜らせる自動の inset が無い）。`stickyHeaderIndices` を渡した画面も透けさせない
    （追従する子がヘッダーの裏に貼り付く）。透けるヘッダーの下で本文を先頭へ戻すときは
    `y: 0` ではなく `y: -ヘッダーの高さ`（`HeaderHeightContext`）へ送る（0 では 1 行目が
    ヘッダーの裏で止まる）
  - ヘッダー右のボタン（「?」・ホームのアバター）は `HeaderIconButton`（`components/header-action.tsx`）で、
    `titleAction` に渡す部品の中で使う。部品（「?」が開くシート等）は本文の木に描き、ボタン
    だけを `Screen` がヘッダーへ並べる — ヘッダーの要素はナビゲーターが画面の外で描くので、
    画面の中の Context と状態を持てない。ボタンは `Stack.Toolbar.View` に `Pressable`
    （testID 付き）を置く形で、`Stack.Toolbar.Button` は使わない（Android で記号を受けず、
    testID も持たない）
  - ヘッダー左: 同じスタックに下の画面があれば OS 標準の戻る（スワイプ・長押しで履歴）。
    モーダルの組の先頭は ×。解答中の画面と結果は `backIcon="close"` の × で、
    `useCloseSession` がモーダルを閉じて下の画面へ戻る（チャレンジだけ中止の確認を挟む）。
    `onBack` を渡した画面は端からのスワイプを切る（スワイプは `onBack` を通らない）
  - 履歴が無いとき（ディープリンク・再起動で直接開いた）の戻る / × は、その画面の入口の
    タブ（`lib/back-fallback.ts` の `backFallbackHref`）へ置き換える。解答中の × だけは
    その練習・試験の説明画面へ置き換える。ルートのスタックに anchor を置かない — 置くと
    全部のディープリンクの戻り先がホームになる
- タブ・ヘッダー・行のアイコンは `SymbolIcon`（`components/icons/symbol-icon.tsx`。iOS は
  SF Symbols、Android は Material Symbols）。盤面とボタンの中の記号は SVG
  （`components/icons/icons.tsx`）のまま
- リンクは下線を引かない（`lib/link-styles.ts`）。押せる行は濃い題名 + 右端の矢印 +
  押したときの地の色、単独の文字の操作はアクセント色の太字、本文中の語だけ下線。
  凡例や表の中で押せない語と同じ大きさで並ぶ語（「不正解: N」・内訳の役名）は
  色だけでは見分けられないが、`Text` の下線は太さも位置も選べず web の下線に
  見えないので、`InlineLink` で末尾の記号（矢印・ⓘ）を添える
- 説明・選択肢の一覧・選択欄は `BottomSheet`（下からのシート）。確認だけ中央の
  ダイアログ（`ConfirmationModal`）。`BottomSheet` の中身は OS 標準のシート
  （`@expo/ui`。iOS は SwiftUI の sheet、Android は Material 3）で、引き下げ・
  スクロールとの受け渡し・閉じる動き・幕・取っ手は各 OS のものが出る。シートの
  ジェスチャーや動きを自前で書き足さない。高さは `size`（`content` / `tall`）で
  選び、画面の割合を渡さない（Android は半分と全画面しか持たない。理由は
  `bottom-sheet.tsx` の TSDoc）
- 「?」のヘルプは `HelpTourSheet`（1 枚ずつ送るシート）。web の 2 種類（設定画面の
  `HelpTourModal` と画面の要素を照らす `SpotlightTour`）を、どちらもこの形で出す
  （要素を照らす仕組みはネイティブに無い。進め方の方だけ実物の見本を添える）
- 一覧の絞り込みは `FilterChips`（端まで流す独立したチップ）、2〜3 択の表示切り替えは
  `ToggleGroup`（セグメントコントロール）。どちらも見た目は OS の部品に近い大きさ（30〜36pt）のまま、当たり判定を上下に広げて 44pt にしている
- 画面の主操作は下端に固定する（`Screen` の `footer`。本文をスクロールしても常に押せる）。いまは
  練習の説明画面の「トレーニング / スタート」（`PracticeStartCta`）、試験の説明画面の「模試 / 本番の試験」
  （`ExamStartFooter`。受けられない本番は鍵付きのボタンで、押すとシートで理由を出す）、和了形・聴牌形の
  点数計算の設定画面の「開始する」（`ScoreSetupStartButton`）、同じ練習の答え合わせの「次の問題へ」
  （`EndlessNextButton`。答え合わせの間だけ出し、回答中の「わからない / 終了する」は本文の末尾のまま）。本文の途中に主ボタンを置いて
  「または」の線で区切る web の形は写さない。トーストは帯の上に出る（`setToastFooterClearance`）
- サーバーの値を出す画面は「引っ張って更新」を持つ。材料を読む部品が `usePullToRefresh(reload)`
  （`components/screen-refresh.ts`）で読み直しを登録すると、`Screen` が OS の更新の印を出す。
  サーバーから読む画面を足したら登録する（`useFocusRead` の `reload` をそのまま渡せる）
- 振動（触覚）は `lib/haptics.ts` からだけ出す（lint が他からの `expo-haptics` の import を禁じる）。
  いま鳴らすのは答え合わせの不正解だけで、正解では鳴らさない。出来事と振動の対応・足すときの基準は
  同ファイルの TSDoc。設定の「振動をオフにする」（`hooks/use-haptics-settings-store.ts`）がすべてを止める
- 短い知らせは画面下の帯（`components/toast.tsx` の `showToast`。react-native-toast-message に
  自前の見た目を渡す）。位置は Android の Snackbar と同じ画面下（上端は OS の通知バナーと
  重なる）で、タブの入口では浮いたタブバーの上に出す。タブバーの高さは JS から読めないので
  `toast.tsx` の定数で持ち、OS を上げてタブバーの形が変わったら測り直す。ホストはルートで
  `WindowOverlay`（`components/window-overlay.tsx`）に包み、更新必須の覆いも同じ層に置く —
  ルート直下の view は iOS ではネイティブのモーダル（解答中・アカウント・シート）の下になる。
  `WindowOverlay` は読み上げのモーダル（`accessibilityViewIsModal`）を切っている（既定のままだと
  VoiceOver と Maestro からこの層しか見えない）。web が
  トーストを出す操作はこちらでも出す。出すのは「読み流してよい完了」だけで、次の行動が要る
  知らせ（確認メールの送信・退会の受付）は画面かパネルに残し、失敗の理由はフォームの下
  （`FormMessage`）に置き、取り返しのつかない操作の確認は `ConfirmationModal` にする。
  OS の Toast（Android）や iOS の中央の HUD は使わない（両 OS で見た目が割れ、配色も選べない）。
  `Modal` を含む木の祖先では、平坦化を左右する props（`pointerEvents`・`transform`・`opacity`）を
  動的に切り替えない。切り替えるなら `collapsable={false}` で常にネイティブの view を持たせる —
  平坦化が外れると子の view が付け替えられ、同じ commit で開いた `Modal` が iOS で表示に失敗して
  押せない画面が残る（`recorded-challenge.tsx`。疑ったらシミュレーターのログで
  "Attempt to present" を grep する）
- 本文の文字は 15〜16pt（web の 14px を写さない）。辞書の改行は設定の説明では取り除く

- **画面の構成は web をなぞる。** ルートは expo-router で web と同じパス（`/practice/<slug>`,
  `/practice/<slug>/play` …）に置き、パスは `@mahjong-scoring/features/routes` で組み立てる。
  練習ごとに違うのは盤面と結果の一覧だけで、`src/practice/boards/<slug>/index.tsx` が
  `PracticeScreens`（Play / Training / Demo / ProblemList）を返し、`src/practice/registry.ts` に
  1 行足すと一覧・説明・チャレンジ・トレーニング・結果のすべてに載る
- **ルートのスタック（`app/_layout.tsx`）は 3 つの組と 3 つのシートを持つ。** URL はグループ名を
  含まないので、組に入れても web と同じパスのまま
  - `(tabs)` — 下部タブ（`app/(tabs)/_layout.tsx` の `NativeTabs`）。各タブは入口の 1 画面だけの
    スタック（OS のヘッダーはネイティブスタックのもの）。`NativeTabs` は expo-router で unstable の
    API なので、SDK を上げるたびにこのファイルの props を見直す
  - 詳細の画面（練習の説明・レッスン・参照・試験の説明等）はタブの中ではなくルートのスタックに
    積む（詳細ではタブバーが隠れる）。同じ詳細へ複数のタブから入るので、タブの中に積むと同じ
    画面をタブの数だけ持つことになり、URL から居るタブが決まらない
  - `(session)` — 解答中の画面と結果。`fullScreenModal` で出す。全画面のモーダルには戻るスワイプが
    無く、× の行き先とスワイプの行き先が食い違わない。解答 → 結果・「もう一度」・トレーニング →
    チャレンジはモーダルの中の `replace` — モーダルを別のモーダルで置き換えると、間に下の画面が見える。
    全画面のモーダルでは UIKit が入れ物に `accessibilityViewIsModal` を付け、同じ window の直下に出る
    `BottomSheet`（SwiftUI の sheet）とトースト（`WindowOverlay`）が VoiceOver と Maestro の木から
    外れる（見えて押せるのに読めない）。react-native-screens の patch
    （`patches/react-native-screens@<版>.patch`、ルートの `package.json` の `pnpm.patchedDependencies`）で、
    `fullScreenModal` の提示が終わったあとに外している（下の画面が window から外れる全画面だけ。
    `transparentModal` は下が透けて残るので外さない）。SDK・react-native-screens を上げたら、
    patch がまだ要るか見直す（版が変わると pnpm が patch を当てられずに止まる）。
    SDK 58 は precompiled modules が既定で、配布元の URL があると RNScreens をビルド済みの
    xcframework で入れて patch を当てたソースを使わないため、`package.json` の
    `expo.autolinking.ios.buildFromSource` に `RNScreens` を載せて常にソースからビルドさせる
  - `(account)` — マイページ・設定・ログイン・登録・パスワードの再設定・ランキング。`modal` で出し、
    中にスタックを持つ。iOS ではモーダルの後に積んだ通常の画面はモーダルの下に入って見えない。
    解答中から開く画面（設定・ペイウォールのログイン / 登録 / プラン・マイレコード等）がすべてこの
    集まりなので、モーダルにして解答中の上に重ねる
  - シート — 用語（`reference/glossary/[slug]`）・お知らせ（`announcements/[slug]`）・級の詳細
    （`dojo/ranks/[slug]`）の 3 画面。`formSheet`（半分と全画面の 2 段・取っ手あり・OS のヘッダー
    なし）で、枠は `SheetScreen`（`components/sheet-screen.tsx`。見出しと × を自前で描く）。シートに
    する基準は「読んで閉じる。開いた場所を失わせない。多くの場所から開く」。役一覧・用語集の一覧・
    レッスン・練習の説明は行き来の起点なのでシートにしない。Android の formSheet はヘッダーも
    中のスタックも持てない。画面の中で開くシート（説明・選択肢の一覧・選択欄）は別物で `BottomSheet`
  - モーダルとして出すルートの集合は `lib/modal-routes.ts` の `MODAL_ROUTE_NAMES` も持つ
    （`app/_layout.tsx` の `presentation` と同じ集合）。足すときは両方に足す
- **画面の移り方は行き先で決める。**
  - タブの入口（`/`・`/dojo`・`/practice`・`/lessons`・`/score-table`。`isTabHref`）へは
    `useGoToTab` で移る。積んだ画面から `push` / `navigate` でタブへ送ると、タブ一式がもう 1 組積まれる
  - モーダル（`(account)`・シート・解答中）の中から、モーダルでない画面へ進むときは
    `useOpenFromModal` で、上に重なったモーダルをすべて閉じてから積む — 閉じずに積むとモーダルの
    下に入り、押しても何も起きないように見える。行き先が `(account)` の画面ならそのまま `push`
    （モーダルの中のスタックに積む）
  - 解答中の画面・結果を閉じるのは `useCloseSession`。モーダルを閉じて下の画面へ戻り、下が同じ
    練習の説明画面なら `?variant=` を今回の値に合わせる
  - 履歴にある画面へ戻るリンクは、履歴にあることを `findRouteIndexByHref`（`lib/route-pathname.ts`。
    パスまで照合する）で確かめてから `dismissTo`、無ければ積む。`dismissTo` はルート名だけで照合し、
    見つからないと今の画面を置き換える
  - Android の戻るボタンは `useHardwareBack`（フォーカス中だけ購読する）
- **初めての起動では全画面の紹介（`/onboarding`、`src/onboarding/`）を出す。** 機能を 1 枚 1 つずつ
  見せるスライド（レッスン → 練習 → 道場 → 登録）で、右上にスキップ、下端の固定のフッターに点と
  「次へ」。見本は画像ではなく、その画面の本物の部品を端末の枠（`DeviceFrame`）に縮めて描く。
  出すかどうかはタブの手前（`app/(tabs)/_layout.tsx`）が `resolveOnboardingGate` で決め、見終えた
  記録は端末（AsyncStorage）に持つ。ログイン中の人には出さない（登録で終わる紹介なので）。
  最後の枚には登録せずに出る操作を必ず置く（ログインは任意のまま）。見返す入口はマイページの
  「その他」の「アプリの紹介」。枚を足すときは `ONBOARDING_SLIDES`・`SlidePreview`・辞書の
  `mobileApp.onboarding.slides.<名前>` の 3 か所
- **ログインは web と同じ Supabase Auth（`src/auth/`）。** ゲストの入口はホーム・
  マイページ・チャレンジの結果画面・レッスンの完了の記録の案内（`RecordCtaCard`）、ログアウト・退会はマイページの下のアカウントの
  画面（web の `/mypage/account`。web はログアウトをヘッダーのメニューに置くが、アプリには無い）で、
  ログイン・登録・ユーザー名の設定・退会の画面は web と同じパスに置く。セッションは
  SecureStore、サーバーへの書き込みは web のアプリ向け API（`/api/mobile/v1/*`、
  `Authorization: Bearer`。web の `lib/mobile-api/`）を通す。DB を直接読み書きしない。
  ログインはメール・Apple（iOS のネイティブだけ。`auth/apple-sign-in.ts`）・Google（iOS と Android の
  ネイティブ。`auth/google-sign-in.ts`。クライアント ID を EAS の環境変数に入れたビルドだけ出す）。
  Apple・Google のボタンは `auth/external-sign-in-section.tsx` に並べ、Apple を上に置く。Apple の認可コードは
  サーバーが交換して保存し、退会の最後の工程で Apple 側の連携を取り消す（`apple_refresh_tokens`）。
  外部の設定と実機での確かめ方は `apps/mobile/README.md`。
  ログインは任意で、ゲストのまま設定以外の全機能を使える。結果はメモリのストアで結果画面へ運ぶ
  （web の sessionStorage の代わり）。設定は端末ローカル（AsyncStorage）。例外はランキングへの
  掲載の設定（設定のプライバシー）で、web と同じくサーバーに保存する（`profiles` に持つ値で、
  web のランキングの母集団を決めるため）
- **設定は web と同じくログイン中だけ使う。** 入口はマイページの「設定」の行（web の
  アカウントのメニューに当たる）で、ログイン中にだけ出す。ホームのヘッダーに歯車を
  常設しない（web もヘッダーに設定を常設しない）。ゲストが項目へのリンクから開くと
  会員限定ゲート（`preferences/members-only-gate.tsx`）が中身の代わりに登録の案内を出す。
  設定に置くのはアプリの振る舞いを変える項目だけ。アカウント（ログアウト・退会）と
  利用規約・プライバシーポリシー等（審査ガイドライン 5.1.1）はマイページに置く（web と同じ
  画面の構成。規約等は web のフッターに当たり、ゲストにもログイン中の人にも出す）
- **記録はログイン中（ユーザー名を決めた人）だけサーバーに残す。** チャレンジは web と
  同じくサーバーで採点・記録し（`practice/recorded-challenge.tsx`）、通信できなければ記録付きでは
  始めない。サーバーへ送り切るまでの記録（進行中のチャレンジ・確定待ち・未送信のレッスン完了）は
  userId ごとに端末へ預け（`records/account-records.ts`）、預けたユーザーの名義でだけ送る
  （`callMobileApi` の `asUser`）。ゲストのレッスン完了・「チャレンジを終えた練習」は端末の
  ゲストの記録で、ログイン中の記録をそこへ書かない。ゲストのレッスン完了は端末で 1 度だけ
  最初にログインしたアカウントへ取り込み、「チャレンジを終えた練習」はサーバーへ送らず
  案内（行程）にだけ合わせる。昇級試験の本番は記録付きでしか始めず（ゲスト等は説明画面へ戻す）、
  確定の応答の `grantedRanks` で結果画面に昇級を出す。受験資格はサーバーが開始時に検査する
- **iOS は Pro を App Store のアプリ内課金で売る。** 30 日パスは消耗型（購入シートのボタンを
  「購入」にするため。理由は web の `record.ts` の `APPLE_PRODUCT_TYPES`）、買い切りは非消耗型。
  購入の権利は web と共通（同じ `purchases`、同じ `hasBenefit`）で、web で買った Pro はアプリで、
  アプリで買った Pro は web で有効。使うストアは `src/billing/iap-availability.ts` の `IAP_STORE`
  （iOS は App Store、Android は開発ビルドで `EXPO_PUBLIC_IAP_STORE=fake` のときだけ偽ストア、他は無し）で
  決まり、`iap.ts` がそのアダプタ（`iap-apple.ts`・`iap-fake.ts`。ポートは `iap-store.ts`）へ委譲する。
  画面は `IAP_AVAILABLE` だけを見て `Platform.OS` を見ない（例外は App Store 固有の案内を `IAP_STORE` で
  出し分けるプラン画面）。ストアに出す Android は Pro を扱わない（購入・表示・回数制限のどれも出さない）。
  通知（`/mypage/notifications`）も種別がすべて Pro の出来事なので、ストアを使えるビルドだけに出す。購入・復元・プラン画面は `src/billing/`。購入の同期
  （`usePurchaseSync`）がルートで動き、取引はサーバーが 2xx か 4xx を返したときだけ finish する
  （理由は `purchase-sync.ts`）。アプリの中で web の価格・`/plan`・特商法・Stripe に触れず、購入履歴に
  金額を出さない（審査ガイドライン 3.1.1）。回数制限は web と同じ表と規則で iOS だけに掛かり
  （`src/practice/quota/`）、ゲストは端末ローカルで練習ごとに 1 日 1 問。対象は和了形・聴牌形の
  点数計算と 1級・初段の模試（`isQuotaMenu`。模試は `createTrainingView` が出題ホストで通す）。
  販売していない（サーバーに Product ID が無い）間は制限しない。ストアの設定・環境変数・Sandbox の許可リストは `README.md`「アプリ内課金」
- **アプリの中で他の利用者を見せない。受け付ける自由入力はユーザー名だけ。** ランキングの詳細・
  練習の画面の上位・公開プロフィール・通報・ブロック・プロフィールの編集（表示名・自己紹介・SNS・
  アバター）は web だけに置き、アプリは自分の順位（`app/(account)/leaderboard/index.tsx`）とランキングへの
  掲載の切り替え（設定のプライバシー）だけを持つ。他の利用者が入力したものをアプリに出すと、
  App Store の審査ガイドライン 1.2（利用者の投稿を載せるアプリは通報・ブロック・フィルタ・迅速な
  対応を備えること）の対象になりうる。ユーザー名だけの一覧が免除されるとは本文に無いので、名前付き・
  匿名を問わず他の人の行を足さない（匿名の順位表も、web の同じ順位と突き合わせれば誰か分かる）。
  web のページを WebView で開いて同じものを見せることもしない（外部ブラウザで開く）。web は通報・
  ブロック・禁止語フィルタ・管理画面でこれまでどおり運用する。アプリで記録したユーザー名と成績も
  web のランキングに載るので、そのことはユーザー名の設定画面で伝えている
- **色・角丸の値は web から写す。** `src/lib/theme.ts`（web の `globals.css` と同じ値）
- **線と影はフラット（web と同じ）。** 線は 1px（`borderWidth.panel`）で、太枠・右下へずらした
  ハードシャドウ・押し込み（押すと面が動く・縮む）・文字の影は使わない（2026-10 に web に揃えた）。
  情報の優先順位は線の太さではなく、塗り（ボタンの緑・段級位の帯色・状態色）と文字の大きさで示す
  - 押せる面（ボタン・選択肢・待ち牌・マス）は `PressableSurface`。押している間は `pressedStyle`
    （一段濃い塗り・枠の色）だけを重ね、位置も大きさも変えない。ボタンは `Button` / `BeltButton`
    （塗り + 1px の枠。塗りのボタンは枠を透明に）で、色・枠の一式を画面側で書かない
  - 影（`floatingShadow`）は画面の上に浮く層（中央のダイアログ）だけ。下からのシートは影も枠も
    持たず、幕の暗さで浮かせる。地に置いた面（カード・ボタン・表・選択肢）は影を持たない
  - 表示だけのカード・表・設定のカード・一覧の枠は `lib/panel-styles.ts` の `panelFrame`
    （1px の `colors.panel` + `radius.panel`。web の `rounded-panel border border-panel`）
  - フォーム部品（選択欄・入力欄・選択肢・待ち牌・練習の設定のタイル）の枠は一段濃い灰
    （`surface300` / `surface400`）。選択中は `InsetRing`（枠の内側の 1px の線。web の
    `ring-1 ring-inset`）を足し、塗りだけに頼らない
  - 段級位のカードは `beltCardFrame()`（細枠 + 上端だけ帯色の 2px。1px では淡い級が細線に紛れる）。
    小さな印は `Chip`、区切りは `Divider`（破線は使わない）
  - 2px が残るのは状態の印だけ（表の注目のセル・答え合わせの牌の印・小さなチェックボックス・
    目次の丸）。面の枠には使わない
- **牌は `Hai` / `FuroTiles` を使う。** `@pai-forge/mahjong-react-ui` の `Furo` /
  `HaiBack` / `Tehai` は `div` と Tailwind のクラスで描く web 専用の実装で、ネイティブでは描けない。
  `Hai` は 0.5.0 から `onClick` が無ければ `View` で包まれ、ボタンの中に置いてもタップを奪わない
  （0.4.0 までは常に `Pressable` で包まれ、ネイティブでは画像も描かれなかった）
- **Expo SDK の推奨と違う版を 3 つ意図して使う**（`package.json` の `expo.install.exclude`）。
  `npx expo install --fix` で戻さないこと
  - `react` / `react-dom` — ワークスペース全体と同じ版にそろえる。packages/features も devDependency で
    React を持ち、版が違うと pnpm が別の実体を置き、Metro が共有コードの React を別に解決して
    React が 2 つバンドルに入る（フックが落ちる）。RN のレンダラーは React の版を厳密には検査しないが、
    React Native は peer に React の最低版を求める。SDK を上げて unmet peer が出たら、web・features の
    React も一緒に上げる
  - `typescript` — 他のパッケージと同じ TS7。`expo start` から iOS / Android / web のバンドルまで通る
    （以前の SDK では Expo の CLI が TS7 で Metro まで届かず、5 系に固定していた。SDK を上げて
    バンドルが落ちたらまずここを疑う）
- **ネイティブ広告は web と同じ画面の同じ位置に出す。** 広告は web の広告配信 API
  （`/api/ads/<スロット>`）から読み（`src/ads/use-native-ads.ts`）、スロットは
  `MOBILE_AD_SLOTS`（features の `ads/native-ad.ts`）で web とは別に持つ（成果をトラッキング ID で
  分けるため）。web に広告の置き場所を足したら、アプリに同じ画面があればこちらにも足す。
  開発中は Metro を動かす Mac の web（`:3200`）を読む（`src/lib/site-url.ts`）
- **JS は Static Hermes で動き、web にある組み込みの一部が無い。** `Array.prototype.toSorted`・
  `Object.groupBy` は無く、呼ぶと画面ごと落ちる（型も web のテストも通る）。アプリと共有コード
  （`packages/features`・`core`）ではルートの `eslint.config.mjs` が弾く。新しい組み込みを使う前に
  実機の Release ビルドで確かめ、無ければ同じ規則に足す
- **iPad は対象にしない（`app.json` の `ios.supportsTablet: false`）。** 本文に最大幅の上限が無く、
  iPad の横向き・分割表示ではボタンやカードが端まで伸び、牌（`AutoScale` は拡大しない）だけが
  小さく浮く。iPad では iPhone 版が互換モードで動く。足すなら本文の最大幅を決めて iPad で
  確かめてから — 一度ストアで iPad に対応すると、対応を外した版は App Store Connect が受け付けない
- **使わない権限の用途の文言を Info.plist に残さない。** expo-secure-store は既定で Face ID の
  用途（英語）を書き込むが、`requireAuthentication` を使わないので `faceIDPermission: false` で消している
- **収集するデータは `app.json` の `ios.privacyManifests` に書き、App Store Connect のプライバシー
  ラベルと揃える。** いまはメールアドレス・ユーザー ID（ユーザー名を含む）・購入履歴・練習の記録
  （GameplayContent）・アプリの利用（ProductInteraction。初めて・最後に使った日時と OS・版を
  サーバーが記録する。web の `lib/mobile-api/app-usage.ts`。用途は Analytics）で、どれもアカウントに
  紐づき、トラッキングしない。サーバーに送るものを足したら
  両方を直す。API の利用理由（UserDefaults 等）は書かない — `pod install` が依存のマニフェストから
  集めて足す（prebuild 直後のファイルでは空に見える）
- **web 版（`pnpm --filter @mahjong-scoring/mobile web`）は画面確認用**
- 辞書は web と同じもの（`@mahjong-scoring/messages`）を use-intl で読む

## 言語

アプリの表示言語は日本語と英語。**端末のアプリ優先言語で決まり、アプリ内に切り替えの設定は無い。**

- 言語は起動時に 1 回だけ決める（`lib/app-locale.ts` の `APP_LOCALE` / `APP_MESSAGES`）。
  `expo-localization` の `getLocales()` の言語タグを features の `resolveAppLocale()` に渡し、
  `ja-*` は日本語、`en-*` は英語、どちらも無い端末は英語。辞書は `messagesForLocale()` で選ぶ
  （アプリが辞書を丸ごと読むのはここだけ）。起動中の言語の変化には追従しない — iOS はアプリの
  言語を変えるとアプリを再起動する
- 切り替えは OS に任せる。`app.json` の `expo-localization` の `supportedLocales`（`ja`・`en`）が
  `CFBundleLocalizations` になり、iOS の「設定 > アプリ > 言語」が出る。Apple でログインの
  ボタン・購入シート・共有など OS 側の画面もその言語で出る。アプリ内に設定を置くと、ゲストにも
  設定画面を開かせることになる（設定はログイン中だけの規約）。iOS ではマイページの「言語」の行
  （`mypage/language-settings-row.tsx`）が設定アプリのこのアプリの画面を開き、場所を探させない
- ホーム画面の名前は `app.json` の `locales`（`locales/ja.json`・`en.json` の `CFBundleDisplayName`）で
  言語ごとに持つ。英語は切れない長さ（"Mahjong Scoring"）。画面の文言はここに置かず辞書に置く
- 画面で言語が要るときは `useAppLocale()`（`lib/use-app-locale.ts`）で読み、言語を画面ごとに
  決めない。辞書の Provider の外（ルートの先頭で動く購入の同期の `createTranslator`）だけは
  `APP_LOCALE` / `APP_MESSAGES` を直接読む
- web のページを開くリンクは features の `webLocalePath(path, locale)` を通す（英語は `/en` を前置）。
  アプリが開く web のページは `MOBILE_WEB_PAGES` に載せ、web 側のテストが英語で公開済みであることを固定する
- 一覧・読み上げの区切りは辞書の `common.listSeparator`（日本語は `、`、英語は `, `）で `join` し、
  `、` をリテラルで書かない
- 牌は `LocaleHai`（`components/locale-hai.tsx`）で描く。ライブラリの `Hai` の読み上げは日本語の
  牌の名前なので、英語では辞書の `common.tileNames` を渡す
- 日付は features の書式関数に言語を渡す。時刻の基準は言語に依らず JST

## 確かめ方

- **見た目と動きは iOS シミュレーターの Release ビルドで確かめる。** web 版
  （react-native-web）は画面の構成を見るためのもので、ネイティブでだけ壊れるもの
  （`crypto.randomUUID` の不在・`measureLayout` の引数等）を通してしまう
- ビルドは `pnpm --filter @mahjong-scoring/mobile sim:release`（`scripts/sim-release.sh`）。
  Xcode は `xcode-select` のものでよい（起動直後に落ちたときの見方は `README.md`「使う Xcode」）。
  手元の Supabase（`:56321`）と web（`:3200`）に向けるので、シードユーザーでログインから
  記録まで確かめられ、本番には触れない。手でやると落とす工程を含む: Metro の変換
  キャッシュを捨てる（`EXPO_PUBLIC_*` はキャッシュのキーに入らず、前回の接続先が
  そのまま焼き込まれる）、焼き込まれた接続先の検査、`expo run:ios` が書き換える
  `package.json` の復元
- 操作と撮影は Maestro（`.maestro/`）。`pnpm --filter @mahjong-scoring/mobile maestro <flow>`
  でシミュレーターを名前で引いて流し、撮った画面のパスを出す（`MAESTRO_OUTPUT_DIR` で
  出力先を指定する）。撮った PNG は Read で開いて見る。画面を変えたら該当のフローを
  流し、無ければ足す。既存のフローの一覧と各フローが確かめることは `.maestro/README.md`
- アプリは端末の言語で表示を変えるので、`maestro.sh` はフローを流す前にシミュレーターの言語を
  `MAESTRO_LOCALE`（既定 `ja`）に合わせる。既存のフローは日本語の文言で要素を待つので既定のまま流し、
  英語の画面は `MAESTRO_LOCALE=en` で英語のフローを流す
- フローで要素を押すときは `testID` で引く（文字は辞書で変わり、座標は端末で変わる）。
  押す部品に印が無ければ `testID` を足す。OS 標準の戻る（`<`）には testID が無いので、フローで
  戻るときは `.maestro/_back.yaml` の部品を `runFlow` で使う（自前のヘッダーのボタンは
  `screen-back`・`screen-close`・`header-help`・`sheet-close` 等の testID を持つ）。見えることの確認（assert）は辞書の文言でよい。
  その代わり文言を変えるとフローが落ちるので、辞書の文言を変えたら `.maestro/` をその文言で grep する
  （「次にやること」はほぼ全フローの起動待ちに使っている）。
  ただし `LinkRow` のように行全体が 1 つのアクセシビリティ要素にまとまる部品の中の文字
  （「固定」のチップ等）は単体では見つからないので `".*固定.*"` の正規表現で引く。広告の行は
  `accessibilityLabel` が「広告、<題名>、<説明>」なので `"広告、.*"`（画面の「PR」では引けない）。
  段落の中のリンク（入れ子の `Text`）も段落全体が 1 要素で、リンクだけを押せない
- Android はエミュレーターの Release ビルドで確かめる（`android/` は gitignore 済みで
  `npx expo run:android --variant release --no-bundler` が生成する。`expo run:*` は package.json を
  書き換えるので前後で退避・復元する）。Maestro は `maestro --device emulator-5554 test <flow>`
  （`scripts/maestro.sh` は iOS 専用）。Release は平文 HTTP を通さずローカルの Supabase に
  ログインできない（「通信できませんでした」）ので、ログインが要る確認は iOS で行い、Android は
  ゲストで同じ構造を確かめる。起動直後の `openLink` は捨てられるので `launchApp` の後に画面の文言を
  待ってから開く。`hideKeyboard` は複数行の入力欄で効かない（return が改行）ので見出し等を押して閉じる。
  iOS の反復は `sim:release` を毎回回さず、`expo export:embed --platform ios --dev false
--bundle-output "$APP/main.jsbundle" --assets-dest "$APP"`（`APP` は `simctl get_app_container`）で
  JS だけ差し替えられる（`EXPO_PUBLIC_*` と metro-cache の削除は `sim-release.sh` と同じにする）
- `launchApp` の `clearState` の直後には `- runFlow: _skip-onboarding.yaml` を置く。`clearState` は
  端末の「紹介を見終えた」記録も消し、ゲストの起動ではタブの代わりに初回の紹介が出る
- 状態の用意は web の dev seed（`apps/web/CLAUDE.md`「管理者ロールと開発用シード」）。
  ゲストは `launchApp` の `clearState`、ユーザー名未設定は `ivan@`、記録が残る人は `bob@` 等
- 本番の接続先（EAS の `production` 環境の値）でビルドしたときは、登録・ログイン・記録を
  試さない。画面の表示を見るまで。ビルドしたら `strings <app>/main.jsbundle` で接続先を
  確かめてから操作する（`sim-release.sh` がローカル向けに行うのと同じ検査）
- TestFlight はスキル `ship-to-testflight`（`scripts/testflight.sh` で投入し、`testflight-status.sh` で
  見届ける）。EAS 側の設定は `README.md` の「TestFlight に出す」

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
