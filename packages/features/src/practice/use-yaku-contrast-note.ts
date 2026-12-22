import { useMemo } from "react";
import { useTranslations } from "use-intl";
import type { ScoreQuestion } from "@mahjong-scoring/core";
import { tileNameKey } from "../tiles/tile-name-key";
import {
  practiceContrastOf,
  practiceTopicLabel,
  type PracticeTopic,
} from "./yaku-practice";

/**
 * 答え合わせに添える、題材の役が付く／付かないの説明
 * 役の対照の説明
 */
export interface YakuContrastNote {
  /** 役が付いているか（見た目の出し分け用） */
  readonly holds: boolean;
  /** 「この手は断么九が付きません。」 */
  readonly headline: string;
  /** 「四萬で和了れば付きます。」。待ちで有無が変わらない手には無い */
  readonly otherWaits?: string;
  /** 役の条件（「断么九は、么九牌を 1 枚も使わない手に付きます。」） */
  readonly condition: string;
}

/**
 * 役別の練習の答え合わせに添える説明を組み立てる（対照役の題材でだけ返す）
 * 役の対照の説明フック
 *
 * 付く手と付かない手を混ぜて出すので、答え合わせでどちらだったかを先に言い、
 * 待ちが変わると逆になる牌と、役の条件を 1 行ずつ添える。牌の名前は牌画像の
 * 代替テキストと同じ辞書（`common.tileNames`）から引く。
 *
 * @param question 答え合わせ中の出題。未回答のうちは渡さない（役の有無が答えになる）
 */
export function useYakuContrastNote(
  topic: PracticeTopic,
  question: Readonly<ScoreQuestion> | undefined,
): YakuContrastNote | undefined {
  const t = useTranslations("reference.yaku.practice");
  const tYaku = useTranslations("yakuNames");
  const tCommon = useTranslations("common");
  const contrast = useMemo(
    () => question && practiceContrastOf(topic, question),
    [topic, question],
  );
  if (!contrast) return undefined;
  const name = practiceTopicLabel(topic, t, tYaku);
  const tiles = contrast.otherWaits
    .map((hai) => tCommon(`tileNames.${tileNameKey(hai)}`))
    .join(tCommon("listSeparator"));
  return {
    holds: contrast.holds,
    headline: t(contrast.holds ? "contrast.holds" : "contrast.absent", {
      name,
    }),
    otherWaits: tiles
      ? t(contrast.holds ? "contrast.otherAbsent" : "contrast.otherHolds", {
          tiles,
        })
      : undefined,
    condition: t(`contrast.conditions.${contrast.yaku}`, { name }),
  };
}
