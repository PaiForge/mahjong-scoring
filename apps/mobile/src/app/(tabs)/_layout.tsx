import { Redirect } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useTranslations } from "use-intl";

import { useColors } from "../../lib/use-theme";
import { useOnboardingGate } from "../../onboarding/onboarding-status";

/** タブの文字（OS のタブバーに渡せるのは大きさ・太さ・色だけ） */
const LABEL_STYLE = { fontSize: 11, fontWeight: "600" } as const;

/**
 * 下部タブ
 *
 * web のモバイル下部タブバー（`TAB_BAR_NAV_ITEMS`）と同じ並び: ホーム・道場・
 * 練習・レッスン・点数表。起動時は先頭のホームを開く。web がドロワーと
 * アカウントのメニューに置く設定は、どちらも持たないモバイルではマイページ
 * （ホームのヘッダー右のアバター）の奥に置く（タブを 6 つにすると 1 つあたりの
 * 幅が狭まり、OS の上限の 5 も超える）。
 *
 * タブバーは OS のもの（`expo-router/native-tabs` の `NativeTabs`）。iOS 26 以降は
 * Liquid Glass で浮き、下へスクロールすると縮む（`minimizeBehavior`）。地の色と
 * 区切りは OS が描き、`backgroundColor` 等は効かない。Android は Material 3 の
 * タブバーで、地の色・選択中の印の色・ラベルの常時表示をここで決める。
 * アイコンは iOS が SF Symbols（選択中は塗り）、Android が Material Symbols
 * （`expo-symbols` が描く）。
 *
 * 色はパレットから引き、外観に追従する。現在地の記号と文字は `selectedRing`
 * （ダークの `selected` は地との差が小さく、記号・文字の色にすると読めない。
 * ライトは `selected` と同じ墨）、既定の文字は `mutedForeground`。Android の
 * 地は `card`、選択中の印は `surface100`。
 *
 * 各タブはそれぞれ 1 画面だけのスタック（`(home)/_layout.tsx` 等）。OS の
 * ヘッダー（左寄せの見出し・透ける帯）はネイティブスタックのもので、タブの入口に
 * 出すにはタブごとにスタックを入れる必要がある。URL は変えない（ホームは
 * グループ `(home)` に入れて `/` のまま）。詳細の画面はタブの中ではなくルートの
 * スタックに積む（理由は `app/_layout.tsx`）。
 * 却下: JS のタブバーと自前のヘッダーを残し `Stack.Header asChild` で差し込む形
 * （ガラスのヘッダー・タブバーが得られない）。
 *
 * `NativeTabs` は expo-router で unstable の API。SDK を上げるたびにこのファイルの
 * props（`minimizeBehavior`・`labelStyle`・`Trigger.Icon` の `md` 等）を見直す。
 * 実機の階層に「ブックマーク」（`book` の記号の OS 標準の説明）が見えるのは、ボタン
 * （名前はラベルどおり「レッスン」）の中の記号の画像で、OS が付ける。props では消せず、
 * ボタンの名前はラベルで正しいので放置する（`accessibilityLabel` を足しても二重になるだけ）。
 * タブバーの高さは OS 任せで JS から読めない（トーストの位置は `toast.tsx` の
 * 定数で持つ）。
 *
 * 三麻のモードでも道場のタブは隠さない（web はナビゲーションから外す）。`Trigger` の
 * `hidden` を動的に変えるとナビゲーターが作り直されて各タブの状態が消え、隠したタブへは
 * リンクからも移れなくなる（expo-router の型定義の注記）。段級位が四麻だけであることは、
 * 道場の画面の注記（`YonmaOnlyNotice`）が伝える。
 *
 * タブはアプリの入口（`/` がホーム）なので、初めて開いた人を紹介（`/onboarding`）へ
 * 送るのもここ。出すかどうかの規則は `resolveOnboardingGate`。材料（端末の記録と、
 * 見ていない人についてはログインの状態）を読み終えるまでは何も描かない — タブを
 * 一瞬見せてから紹介に替えない。詳細の画面をリンクで直接開いたときはタブを通らない
 * ので紹介は出ず、次にタブを開いたときに出る。
 */
export default function TabsLayout() {
  const t = useTranslations("nav");
  const gate = useOnboardingGate();
  const colors = useColors();
  if (gate === "wait") return null;
  if (gate === "show") return <Redirect href="/onboarding" />;
  return (
    <NativeTabs
      tintColor={colors.selectedRing}
      minimizeBehavior="onScrollDown"
      labelStyle={{
        default: { ...LABEL_STYLE, color: colors.mutedForeground },
        selected: { ...LABEL_STYLE, color: colors.selectedRing },
      }}
      // ここから下は Android だけに効く
      backgroundColor={colors.card}
      labelVisibilityMode="labeled"
      indicatorColor={colors.surface100}
    >
      <NativeTabs.Trigger name="(home)" testID="tab-home">
        <NativeTabs.Trigger.Label>{t("home")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "house", selected: "house.fill" }}
          md="home"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="dojo" testID="tab-dojo">
        <NativeTabs.Trigger.Label>{t("dojo")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="figure.martial.arts"
          md="sports_martial_arts"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="practice" testID="tab-practice">
        <NativeTabs.Trigger.Label>{t("practice")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "dumbbell", selected: "dumbbell.fill" }}
          md="fitness_center"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="lessons" testID="tab-lessons">
        <NativeTabs.Trigger.Label>{t("learn")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "book", selected: "book.fill" }}
          md="menu_book"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="score-table" testID="tab-score-table">
        <NativeTabs.Trigger.Label>{t("scoreTable")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "tablecells", selected: "tablecells.fill" }}
          md="table_chart"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
