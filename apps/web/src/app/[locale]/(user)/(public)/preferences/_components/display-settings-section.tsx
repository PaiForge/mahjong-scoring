"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";

import {
  SettingsCard,
  SettingToggleRow,
} from "@/app/[locale]/(user)/_components/setting-toggle-row";
import { ToggleGroup } from "@/app/[locale]/(user)/_components/toggle-group";
import {
  useDisplaySettingsStore,
  useDoraDisplayMode,
  useFuHanOrder,
  useTermLinksEnabled,
} from "@/app/_hooks/use-display-settings-store";
import { useThemePreference } from "@/app/_hooks/use-theme-preference";
import { THEME_PREFERENCES } from "@/app/_lib/theme-preference";
import { PREFERENCE_ANCHORS } from "@mahjong-scoring/features/settings/preference-anchors";

/**
 * 表示設定セクション
 *
 * 端末ローカルに保存される、アプリ全体の「見え方」の設定を切り替える — 外観（配色）・
 * ドラの見せ方・用語リンクの有無・符と翻の並び順。どれも練習の盤面に限らずレッスンや
 * 点数表でも効く。出題内容も正解判定も変わらない（ドラの判定は常に表示牌から導く）。
 *
 * 外観は最も広く効く（全画面の配色）ので節の先頭に置く。節ごと会員限定ゲートの
 * 内側にあるため、未ログインのあいだは切り替えられず、OS の設定（既定の
 * 「システムに合わせる」）に従う。
 *
 * 問題を解く画面（練習・昇級試験）でだけ効く設定（点数と子ツモの入力方式、Pro の
 * 盤面の 2 行、役の並び順）は `PracticeSettingsSection` に置く。保存先は同じ表示設定
 * ストアだが、節は画面上の分類でストアの分け方とは一致させない。
 */
export function DisplaySettingsSection() {
  const t = useTranslations("settings");
  const doraDisplay = useDoraDisplayMode();
  const setDoraDisplay = useDisplaySettingsStore((s) => s.setDoraDisplay);
  const termLinks = useTermLinksEnabled();
  const setTermLinks = useDisplaySettingsStore((s) => s.setTermLinks);
  const fuHanOrder = useFuHanOrder();
  const setFuHanOrder = useDisplaySettingsStore((s) => s.setFuHanOrder);

  return (
    <SettingsCard>
      <AppearanceRow />

      {/* 練習中の「ドラの見方」から `/preferences#dora-display` で直接飛んで来られる */}
      <SettingToggleRow
        id={PREFERENCE_ANCHORS.doraDisplay}
        title={t("doraDisplayTitle")}
        description={t("doraDisplayDescription")}
        checked={doraDisplay === "actual"}
        onChange={(checked) => setDoraDisplay(checked ? "actual" : "indicator")}
      />

      {/* 保存値（termLinks）は「リンクを出す」で既定 true のまま、スイッチだけ
          反転して「リンクなしで表示する」として見せる。設定のスイッチは既定 OFF に
          揃えており、リンクは覚えた人が外すものなので、ON にする側を外す操作に置く */}
      <SettingToggleRow
        id={PREFERENCE_ANCHORS.termLinks}
        title={t("termLinksTitle")}
        description={t("termLinksDescription")}
        checked={!termLinks}
        onChange={(checked) => setTermLinks(!checked)}
      />

      {/* 翻→符が既定なので、スイッチは「符を先にする」の向きで出す */}
      <SettingToggleRow
        id={PREFERENCE_ANCHORS.fuHanOrder}
        title={t("fuHanOrderTitle")}
        description={t("fuHanOrderDescription")}
        checked={fuHanOrder === "fu-first"}
        onChange={(checked) =>
          setFuHanOrder(checked ? "fu-first" : "han-first")
        }
      />
    </SettingsCard>
  );
}

/**
 * 外観（配色）の行
 * 外観設定行
 *
 * 「システムに合わせる / ライト / ダーク」の 3 択。2 値のスイッチでは
 * 「OS に従う」を表せないので、`SettingToggleRow` ではなく `ToggleGroup` を
 * 見出し・説明の下に置く（3 つのラベルはスマホ幅で見出しの右に並ばない）。
 * 選ぶとその場で `<html data-theme>` が付け替わり、再読み込み後も保たれる。
 *
 * 値は表示設定ストアではなく `useThemePreference()`（localStorage の専用の鍵）から
 * 読み書きする — 描画前のインラインスクリプトが素の文字列で読むため。
 */
function AppearanceRow() {
  const t = useTranslations("settings");
  const titleId = useId();
  const [preference, setPreference] = useThemePreference();

  return (
    // scroll-mt-* と target: は SettingToggleRow と同じ（アンカーの着地）
    <div
      id={PREFERENCE_ANCHORS.appearance}
      className="scroll-mt-24 px-5 py-4 target:bg-brand-subtle"
    >
      <span id={titleId} className="block text-sm font-medium text-surface-900">
        {t("appearanceTitle")}
      </span>
      <span className="mt-0.5 block whitespace-pre-line text-xs text-surface-500">
        {t("appearanceDescription")}
      </span>
      <div role="group" aria-labelledby={titleId} className="mt-3 flex">
        <ToggleGroup
          options={THEME_PREFERENCES.map((value) => ({
            value,
            // settings.appearanceOptions.system / .light / .dark
            label: t(`appearanceOptions.${value}`),
          }))}
          selected={preference}
          onChange={setPreference}
        />
      </div>
    </div>
  );
}
