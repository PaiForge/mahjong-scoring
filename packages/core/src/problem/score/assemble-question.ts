import {
  type HaiKindId,
  type Kazehai,
  type RuleConfig,
  type ScoreResult,
  type Tehai14,
} from "@pai-forge/riichi-mahjong";
import { convertScoreDetailToFuDetails } from "../../score/fu-calculator";
import { getYakuNameJa } from "../../core/yaku-names";
import type { SanmaScene } from "../../rules/sanma";
import type { ScoreQuestion, YakuDetail } from "./types";

/**
 * detectYaku の結果から YakuDetail 配列を構築する
 * 役詳細構築
 */
export function buildYakuDetailsFromResult(
  yakuResult: readonly (readonly [string, number])[],
): YakuDetail[] {
  return yakuResult.map(([name, han]) => ({
    name: getYakuNameJa(name),
    han,
  }));
}

/**
 * ScoreQuestion 組立パラメータ
 * 問題組立入力
 */
interface AssembleScoreQuestionInput {
  readonly tehai: Tehai14;
  readonly agariHai: HaiKindId;
  readonly isTsumo: boolean;
  readonly jikaze: Kazehai;
  readonly bakaze: Kazehai;
  readonly doraMarkers: readonly HaiKindId[];
  readonly isRiichi: boolean;
  readonly uraDoraMarkers: readonly HaiKindId[] | undefined;
  /** 採点に使ったルール設定。問題に残して表示側へ引き継ぐ */
  readonly ruleConfig: RuleConfig;
  /** 三麻の局面。四麻なら渡さない（問題にキーごと残さない） */
  readonly sanma: SanmaScene | undefined;
  /** 最終的な ScoreResult（リーチ・役牌補正適用済み） */
  readonly answer: ScoreResult;
  /** convertScoreDetailToFuDetails のソースとなる元の answer（補正前） */
  readonly originalAnswer: ScoreResult;
  /** 全ての yakuDetails（立直・裏ドラ・ドラの後付けを済ませたもの） */
  readonly yakuDetails: readonly YakuDetail[];
}

/**
 * 共通の ScoreQuestion 組立処理
 *
 * fuDetails の計算を行い、最終的な ScoreQuestion を返す。役の内訳は
 * 後付け（立直・裏ドラ・ドラ）まで済んだものを受け取り、ここでは足さない
 * （役満の手に何を乗せないかの判断を `build-question.ts` の 1 箇所に置くため）。
 * 問題組立
 */
export function assembleScoreQuestion(
  input: AssembleScoreQuestionInput,
): ScoreQuestion {
  const {
    tehai,
    agariHai,
    isTsumo,
    jikaze,
    bakaze,
    doraMarkers,
    isRiichi,
    uraDoraMarkers,
    ruleConfig,
    sanma,
    answer,
    originalAnswer,
    yakuDetails,
  } = input;

  const fuDetails = originalAnswer.detail
    ? convertScoreDetailToFuDetails(originalAnswer.detail, {
        isTsumo,
        bakaze,
        jikaze,
      })
    : undefined;

  return {
    tehai,
    agariHai,
    isTsumo,
    jikaze,
    bakaze,
    doraMarkers,
    isRiichi,
    uraDoraMarkers,
    ruleConfig,
    ...(sanma === undefined ? {} : { sanma }),
    answer,
    fuDetails,
    yakuDetails,
    machiType: originalAnswer.detail?.machiType,
  };
}
