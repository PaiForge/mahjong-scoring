"use client";

import { useTranslations } from "next-intl";
import { SANMA_HELP_ITEMS } from "@mahjong-scoring/features/sanma/help-items";

import { InfoModal } from "./info-modal";

interface SanmaRulesModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * 三麻のルールの説明
 * 三麻ルール説明モーダル
 *
 * 四麻と違う所（ツモ損・抜きドラ・使う牌・符と満貫・役満）を項目ごとに並べる。
 * 練習の設定の「?」と点数早見表の下端のリンクから開く。項目の並びと文言は
 * アプリと共有する（`SANMA_HELP_ITEMS`・辞書 `common.sanma.help`）。
 *
 * 冒頭に「各サービスが公式に示したものではない」と書く。ルールの名前に
 * サービス名（天鳳・雀魂）を使うので、提携や公認と読まれないようにする。
 */
export function SanmaRulesModal({ isOpen, onClose }: SanmaRulesModalProps) {
  const t = useTranslations("common");
  return (
    <InfoModal
      isOpen={isOpen}
      onClose={onClose}
      title={t("sanma.help.title")}
      closeLabel={t("close")}
    >
      <div className="space-y-4">
        <p>{t("sanma.help.intro")}</p>
        <dl className="space-y-3">
          {SANMA_HELP_ITEMS.map((item) => (
            <div key={item}>
              {/* 完成形のキーの例: common.sanma.help.items.tsumoLoss.title */}
              <dt className="font-bold text-surface-900">
                {t(`sanma.help.items.${item}.title`)}
              </dt>
              <dd>{t(`sanma.help.items.${item}.body`)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-surface-500">
          {t("sanma.help.settingsNote")}
        </p>
      </div>
    </InfoModal>
  );
}
