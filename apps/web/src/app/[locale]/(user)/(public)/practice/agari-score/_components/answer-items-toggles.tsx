"use client";

import { useTranslations } from "next-intl";
import type { useAgariScoreSettingsStore } from "../_hooks/use-agari-score-settings-store";
import { SettingToggle, SettingToggleGroup } from "./setting-toggle";

interface AnswerItemsTogglesProps {
  /**
   * 読み書きする設定ストア（和了形 / 聴牌形の点数計算のどちらか）。同じ形の
   * ストアなので和了形の型で受ける
   */
  readonly settingsStore: typeof useAgariScoreSettingsStore;
  /** 値を書いた直後に呼ぶ（解答中の盤面が入力を消すため） */
  readonly onChange?: () => void;
  /**
   * 「5翻以上も翻数で回答する」の説明を開く。渡したときだけ行に「?」を出す。
   * 解答中のモーダルの中では渡さない（モーダルを重ねない）
   */
  readonly onExactHanInfoClick?: () => void;
}

/**
 * 回答する項目のトグル（役 / 翻数と符 / その細目 2 つ）
 * 回答する項目のトグル
 *
 * 設定画面の「回答する項目」カードの中身と、解答中の見出しのボタンから開く
 * モーダル（`AnswerSettingsButton`）の中身を同じ部品にする。入口が 2 つでも
 * 同じ形・同じ保存先なので値が食い違わない。細目（5翻以上の答え方・満貫以上の
 * 符）は翻数と符を答えるときだけ意味を持つので、そのときだけ出す — 細目を
 * 隠したままにすると、翻数と符をオンにした瞬間に保存済みの細目が黙って効く。
 *
 * 枠と見出しは持たない（設定画面は `SettingCard`、モーダルは自分の見出しで包む）。
 */
export function AnswerItemsToggles({
  settingsStore,
  onChange,
  onExactHanInfoClick,
}: AnswerItemsTogglesProps) {
  const t = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  const useSettingsStore = settingsStore;
  const {
    requireYaku,
    setRequireYaku,
    requireHanFu,
    setRequireHanFu,
    exactHan,
    setExactHan,
    requireFuForMangan,
    setRequireFuForMangan,
  } = useSettingsStore();

  /** setter を呼んでから、書いたことを呼び出し側へ知らせる */
  const notify =
    (set: (value: boolean) => void) =>
    (value: boolean): void => {
      set(value);
      onChange?.();
    };

  return (
    <>
      <SettingToggle
        checked={requireYaku}
        onChange={notify(setRequireYaku)}
        label={t("setup.requireYaku")}
      />
      {/* 細目を開いても親の行との間に線を引かない（細目の囲みが続く） */}
      <SettingToggle
        checked={requireHanFu}
        onChange={notify(setRequireHanFu)}
        label={t("setup.requireHanFu")}
        isLast={true}
      />
      {/* 翻数と符の答え方の細目。翻数と符を答えないときは意味が無いので出さない */}
      {requireHanFu && (
        <SettingToggleGroup isLast={true}>
          <SettingToggle
            checked={exactHan}
            onChange={notify(setExactHan)}
            label={t("setup.exactHan")}
            onInfoClick={onExactHanInfoClick}
            infoAriaLabel={
              onExactHanInfoClick ? tCommon("showDetailInfo") : undefined
            }
            nested={true}
          />
          <SettingToggle
            checked={requireFuForMangan}
            onChange={notify(setRequireFuForMangan)}
            label={t("setup.requireFu")}
            nested={true}
          />
        </SettingToggleGroup>
      )}
    </>
  );
}
