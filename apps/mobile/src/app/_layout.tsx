import { TileImageProvider } from "@pai-forge/mahjong-react-ui";
import { resolveBundledTileImage } from "@pai-forge/mahjong-react-ui/bundled-images";
import { Stack } from "expo-router";
import type { NativeStackNavigationOptions } from "expo-router/native-stack";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { UpdateRequiredOverlay } from "../app-version/update-required-overlay";
import { usePurchaseSync } from "../billing/use-purchase-sync";
import { AppErrorFallback } from "../components/app-error-fallback";
import { ToastHost } from "../components/toast";
import { WindowOverlay } from "../components/window-overlay";
import { useAppearancePreferenceSync } from "../lib/appearance";
import { AppIntlProvider } from "../lib/intl-provider";
import { useAccountSync } from "../records/use-account-sync";
import { useStackScreenOptions } from "../lib/stack-options";
import { useColors } from "../lib/use-theme";
import { YakuPracticeHost } from "../practice/endless/agari-score/yaku-practice-host";
import { TermLinkProvider } from "../reference/term-sheet";

/**
 * 詳細のシート（用語・お知らせ・級の詳細）の出し方
 *
 * `formSheet`（半分と全画面の 2 段・取っ手あり・OS のヘッダーなし）。枠は
 * `SheetScreen`（`components/sheet-screen.tsx`）が見出しと × を自前で描く。
 * シートにする基準は「読んで閉じる。開いた場所を失わせない。多くの場所から開く」。
 * 役一覧・用語集の一覧・レッスン・練習の説明は行き来の起点なのでシートにしない。
 * Android の formSheet はヘッダーも中のスタックも持てない。画面の中で開くシート
 * （説明・選択肢の一覧・選択欄）は別物で `BottomSheet`。
 */
const SHEET_OPTIONS: NativeStackNavigationOptions = {
  presentation: "formSheet",
  sheetAllowedDetents: [0.5, 1],
  sheetGrabberVisible: true,
  headerShown: false,
};

/**
 * ルートレイアウト
 *
 * @description
 * タブ（`(tabs)`。ホーム・道場・練習・レッスン・点数表）を土台に、詳細の画面
 * （練習の説明・レッスン・参照・試験の説明等）をその上へ積むネイティブスタック。
 * 見出しと戻るは各画面が `Screen` で OS のヘッダーに載せる（共通の既定は
 * `useStackScreenOptions()`）。
 *
 * 詳細の画面はタブの中ではなくここに積む（詳細ではタブバーが隠れる）。同じ
 * 詳細へ複数のタブから入るので、タブの中に積むには共有ルートで同じ画面を
 * タブの数だけ持つことになり、URL から居るタブが決まらない。浮くタブバーは
 * タブの入口で得られれば足りる。タブの入口へ戻る決まり（`useGoToTab`・
 * `isTabHref`・`backFallbackHref`）もこの形を前提にしている。
 *
 * スタックは 3 つの組と 3 つのシートを持つ（URL はグループ名を含まないので、
 * 組に入れても web と同じパスのまま）。モーダルとして出すのは次の 5 つ
 * （`lib/modal-routes.ts` の `MODAL_ROUTE_NAMES`。ここの `presentation` と同じ集合で、
 * 足すときは両方に足す）:
 * - `(session)` — 解答中の画面と結果。`fullScreenModal`。全画面のモーダルには戻る
 *   スワイプが無く、× の行き先とスワイプの行き先が食い違わない。解答 → 結果・
 *   「もう一度」・トレーニング → チャレンジはモーダルの中の `replace` にする —
 *   モーダルを別のモーダルで置き換えると、間に下の画面が見える
 * - `(account)` — ログイン・登録・パスワードの再設定・ユーザー名の設定・プラン・設定。
 *   `modal` で、中にスタックを持つ。iOS ではモーダルの後に積んだ通常の画面は
 *   モーダルの下に入って見えない。解答中から開く画面（ペイウォールのログイン /
 *   登録 / プラン・試験の前のユーザー名の設定・ドラの説明から開く設定）がすべてこの
 *   集まりなので、モーダルにして解答中の上に重ねる。マイページとその奥（マイレコード・
 *   ランキング・アカウント等）は
 *   詳細と同じ通常の画面（理由は `app/(account)/_layout.tsx`）
 * - 用語・お知らせ・級の詳細 — 半分の高さから出るシート（{@link SHEET_OPTIONS}）
 *
 * iOS ではモーダルの後に積んだ通常の画面はモーダルの下に入って見えないので、
 * モーダルの中から詳細を開くときは `useOpenFromModal` で先に閉じる。
 * ルートに anchor は置かない（理由は `lib/back-fallback.ts`）。
 *
 * トーストと更新必須の覆いは `WindowOverlay` に描く（iOS のネイティブのモーダルの
 * 上に出すため）。
 *
 * 外観（ライト / ダーク）と OS が描く部品:
 * - 外観の既定は OS の設定に従う（`app.json` の `userInterfaceStyle: "automatic"`）。
 *   変えるとネイティブの再ビルドが要る。設定で選んだライト / ダークは
 *   `useAppearancePreferenceSync()` が窓ごと上書きする（`lib/appearance.ts`）。Android では `expo-system-ui` が入っていないと
 *   `userInterfaceStyle` が無視される（開発ビルドでもライトに固定される）ので外せない
 * - ステータスバーは `style="auto"`（ライトは墨・ダークは白の文字）
 * - ルートビューの地は `card`（ライトは白・ダークは紺）。`SystemUI.setBackgroundColorAsync`
 *   で外観が変わるたびに塗り直す。画面の切り替え・モーダルの出入り・キーボードの
 *   出入りの間に見えるのはこの地で、ネイティブの既定（白）のままだとダークで白く光る
 * - ヘッダー・タブバー・シート・アラートは OS が描く。こちらは色合い（文字・記号の
 *   tint と地）だけ渡し、形や透けは OS の外観に任せる
 * - スプラッシュはダークで紺（`#0b1220`）の地に同じ画像（`app.json` の
 *   `expo-splash-screen`）。緑のスプラッシュの直後に紺の画面が出ると暗い部屋で眩しい
 */
export default function RootLayout() {
  usePurchaseSync();
  useAppearancePreferenceSync();
  const colors = useColors();
  const screenOptions = useStackScreenOptions();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.card);
  }, [colors.card]);
  return (
    <SafeAreaProvider>
      <AppIntlProvider>
        <AccountSync />
        {/* 牌はパッケージ同梱の画像（base64）で描く。web と違い静的ファイルを
            配信する手段が無く、アプリのバンドルに画像が入っても起動時に
            一度読むだけなので構わない。Provider が無いと Hai は描けない（例外） */}
        <TileImageProvider resolve={resolveBundledTileImage}>
          {/* 本文の用語リンクはどの画面からでも用語のシートを開く */}
          <TermLinkProvider>
            {/* 解説・レッスンから始める練習の受け渡し。始める側（解答中の画面・レッスン）と
                盤面（`(session)/practice/yaku-practice`）の両方を包む位置に置く */}
            <YakuPracticeHost>
              <Stack screenOptions={screenOptions}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                {/* 解答中の画面と結果。下から全画面で出し、閉じるまで他へ行かせない */}
                <Stack.Screen
                  name="(session)"
                  options={{
                    headerShown: false,
                    presentation: "fullScreenModal",
                  }}
                />
                {/* 認証・プラン・設定。中にスタックを持つモーダル */}
                <Stack.Screen
                  name="(account)"
                  options={{ headerShown: false, presentation: "modal" }}
                />
                {/* 詳細のシート（半分 → 全画面）。見出しはシートの中身が持つ */}
                <Stack.Screen
                  name="reference/glossary/[slug]"
                  options={SHEET_OPTIONS}
                />
                <Stack.Screen
                  name="announcements/[slug]"
                  options={SHEET_OPTIONS}
                />
                <Stack.Screen
                  name="dojo/ranks/[slug]"
                  options={SHEET_OPTIONS}
                />
                {/* 初回の紹介。自前の枠で全画面に出す。スライドを横に送るので、
                  端からの戻るスワイプは切る（マイページから見返すときに下の画面がある） */}
                <Stack.Screen
                  name="onboarding"
                  options={{
                    headerShown: false,
                    animation: "fade",
                    gestureEnabled: false,
                  }}
                />
                {/* Google のログインの戻り先（Android だけが通る）。何も描かずにすぐ戻るので、
                  ヘッダーも動きも出さない */}
                <Stack.Screen
                  name="auth-callback"
                  options={{ headerShown: false, animation: "none" }}
                />
              </Stack>
            </YakuPracticeHost>
          </TermLinkProvider>
        </TileImageProvider>
        {/* ネイティブのモーダルより上に描く（iOS はモーダルがルートの view より上に出る） */}
        <WindowOverlay>
          {/* 遷移をまたいで生き、どの画面の上にも出す（`showToast`） */}
          <ToastHost />
          {/* 使えなくなった版では全面を覆う。トーストより上に置く */}
          <UpdateRequiredOverlay />
        </WindowOverlay>
        <StatusBar style="auto" />
      </AppIntlProvider>
    </SafeAreaProvider>
  );
}

/** 描画に失敗した画面の受け皿。expo-router がこの名前の export を拾う */
export { AppErrorFallback as ErrorBoundary };

/** 預かりの送信を回す（記録できた知らせに辞書を引くので Provider の内側に置く） */
function AccountSync() {
  useAccountSync();
  return null;
}
