import { err, ok, type Result } from "neverthrow";
import {
  calculateScoreForTehai,
  countDora,
  detectYaku,
  type HaiKindId,
  type RuleConfig,
  type ScoreResult,
  type Tehai14,
  type YakuResult,
} from "@pai-forge/riichi-mahjong";
import { ScoreLevel } from "../../core/constants";
import { isOya } from "../../core/kaze";
import {
  DORA_NAME,
  NUKI_DORA_NAME,
  hasYakumanYaku,
} from "../../core/yaku-names";
import type { SanmaScene } from "../../rules/sanma";
import { recalculateScore } from "../../score/calculator";
import type { AgariContext } from "../shared/agari-context";
import {
  assembleScoreQuestion,
  buildYakuDetailsFromResult,
} from "./assemble-question";
import type { ScoreQuestion, ScoreRange, YakuDetail } from "./types";
import { applyAppScoringRules, type RiichiInput } from "./utils/reconciler";
import { sumYakuHan } from "./yaku-han";

/**
 * 点数計算入力
 *
 * 共通の和了状況（{@link AgariContext}）に、点数計算にだけ必要なドラ表示牌と
 * ルール設定を足したもの。
 */
interface ScoringInput extends AgariContext {
  readonly doraMarkers: readonly HaiKindId[];
  readonly ruleConfig: RuleConfig;
  /**
   * 三麻の局面。渡すなら `ruleConfig` は同じ三麻のルールから作ったものにする
   * （`toSanmaRuleConfig`）。ライブラリは人数を知らず、食い違った入力を
   * 検証しない
   */
  readonly sanma?: SanmaScene;
}

/**
 * リーチしている手の追加情報
 * リーチ情報
 *
 * リーチはライブラリの概念ではなく、翻と裏ドラをアプリ側で後付けする
 * （{@link applyAppScoringRules}）。裏ドラ表示牌はリーチしている手だけが
 * 持つため、リーチと同じ構造体に置いて「リーチしているのに裏ドラ表示牌が
 * 無い」状態を型で作れなくする。
 *
 * 役満の手に渡しても翻と裏ドラは乗らない（役満は通常役と複合しない。
 * {@link buildScoreQuestion} 参照）。リーチ棒と裏ドラ表示牌は盤面の状態として
 * 問題に残る。
 *
 * ダブル立直は出題しない（常に立直の 1 翻）。以前は生成器がリーチの 1 割を
 * ダブル立直として 2 翻を足していたが、盤面が持つ情報はリーチ棒 1 本だけで
 * 「一巡目のリーチか」は手牌からも状況からも読めない。解答者はリーチと
 * 解釈するしかなく、そう答えると翻数が必ず 1 つずれて不正解になる。
 * 和了形の点数計算では役の判定がダブル立直を無視するため「立直」を選んでも余分な
 * 役として不正解になり、正しく答える手段が無かった。出題するなら盤面に
 * 「ダブルリーチ」の表示を足し、問題の型と保存済み結果のスキーマにも
 * ダブルかどうかを持たせる必要があり、実戦での出現率に見合わない。
 * 設定で正解が割れる手を出題から落とすのと同じ方針で、見えない条件で
 * 正解が変わる手は出さない。
 */
export type { RiichiInput };

/**
 * 1 つの和了形から点数計算問題を組み立てるための入力
 * 問題構築入力
 */
export interface ScoreQuestionBuildInput extends ScoringInput {
  readonly tehai: Tehai14;
  /** リーチしていれば渡す。門前でない手には渡さないこと（呼び出し側の責務） */
  readonly riichi?: RiichiInput;
}

/**
 * 点数計算問題を組み立てられない理由
 * 問題構築エラー
 *
 * - `noYaku`: 役が 1 つも無く和了できない（形式聴牌の和了牌）
 * - `unsupportedYakuman`: 役満 3 個分以上。回答の点数選択肢がダブル役満まで
 *   しか無く、選べない問題になるため出題しない
 */
export type ScoreQuestionBuildError = "noYaku" | "unsupportedYakuman";

/**
 * ライブラリで点数と役を計算する
 * 点数役計算
 *
 * 役が1つも成立しない手（形式和了）は `calculateScoreForTehai` が Err で
 * 返す。その場合はこちらも undefined を返す。
 */
function computeScoreAndYaku(
  tehai: Tehai14,
  context: ScoringInput,
):
  | {
      readonly answer: ScoreResult;
      readonly yakuResult: YakuResult;
    }
  | undefined {
  const { agariHai, isTsumo, jikaze, bakaze, doraMarkers, ruleConfig, sanma } =
    context;
  // 抜いた北は点数計算と役判定の両方に渡す。片方だけだと、足された翻で高点法の
  // 採る解釈が両者で割れうる
  const nukiPei =
    sanma === undefined ? {} : { nukiPeiCount: sanma.nukiPeiCount };
  const answer = calculateScoreForTehai(tehai, {
    agariHai,
    isTsumo,
    jikaze,
    bakaze,
    doraMarkers,
    ruleConfig,
    ...nukiPei,
  });
  if (answer.isErr()) return undefined;
  const yakuResult = detectYaku(tehai, {
    agariHai,
    bakaze,
    jikaze,
    doraMarkers,
    isTsumo,
    ruleConfig,
    ...nukiPei,
  });
  return { answer: answer.value, yakuResult };
}

/**
 * 和了形 1 つと和了状況から点数計算問題を組み立てる
 * 点数計算問題構築
 *
 * 手牌の生成と出題条件の絞り込み（点数帯・役の指定など）は持たない。
 * 「この 14 枚をこの状況で和了したら何点か」を、内訳（役・符）付きの
 * {@link ScoreQuestion} にする部分だけを担う。和了形の点数計算は生成した
 * 手牌を 1 回渡し、聴牌形の点数計算は聴牌形の待ち牌ごと・ツモロンごとに渡す。
 * 両者が同じ経路を通るため、同じ和了形に対して同じ答えが出る。
 *
 * 手順:
 * 1. ライブラリで点数と役を計算する。役牌（三元牌・場風・自風）はライブラリが
 *    判定して返すので、ここで手牌を数えて補完しない（補完すると二重に数える）
 * 2. リーチなら立直の翻と裏ドラを後付けして点数を再計算する。ただし役満の
 *    手には乗せない — 役満は通常役と複合せず、ライブラリも役満の手では通常役を
 *    返さない。立直はライブラリが判定しない役なので、ここで同じ規則に従わせる
 *    （{@link hasYakumanYaku}）。`isRiichi` と `uraDoraMarkers` は宣言と盤面の
 *    状態なのでそのまま残す。聴牌形の点数計算では同じ聴牌形でも待ちによって
 *    役満になったりならなかったりする（四暗刻の双碰待ちをロンすると三暗刻）ため、
 *    リーチの抽選時ではなく和了形ごとに採点するここで判断する。表ドラも同じ
 *    扱いで、役満の手では内訳に出さない
 * 3. 表ドラと抜きドラ（三麻）を内訳に足し、翻数を役の内訳の合計に合わせる。
 *    抜きドラはライブラリが翻数に足すが役の一覧には出さないので、行を足さないと
 *    下の「内訳の合計に合わせる」補正がその翻を消してしまう。表示牌が西のときに
 *    抜いた北へ重なるドラは、抜きドラの行ではなくドラ・裏ドラの行に入る。内訳の合計を翻数の
 *    正典にし、内訳と翻数と点数が画面上で必ず一致することを保証する（結果表示が
 *    役の内訳を出すため、ここがずれると見えてしまう）。ライブラリ 0.5 までは `detectYaku` と
 *    `calculateScoreForTehai` が同じ手牌で食い違うことがあった（門前の
 *    清一色・混一色・混全帯么九を含む手で後者が副露のときの値で数え、
 *    30000 手中 19 件で 1〜2 翻少なかった）。0.6 で両者の解釈が統一されて
 *    以降は一致するはずだが、内訳と翻数の一致は画面の前提なので、この補正は
 *    防波堤として残す
 * 4. 役満 3 個分以上は組み立てない（{@link ScoreQuestionBuildError}）
 */
export function buildScoreQuestion(
  input: ScoreQuestionBuildInput,
): Result<ScoreQuestion, ScoreQuestionBuildError> {
  const {
    tehai,
    agariHai,
    isTsumo,
    jikaze,
    bakaze,
    doraMarkers,
    ruleConfig,
    riichi,
    sanma,
  } = input;
  const nukiPeiCount = sanma?.nukiPeiCount;

  const scored = computeScoreAndYaku(tehai, {
    agariHai,
    isTsumo,
    jikaze,
    bakaze,
    doraMarkers,
    ruleConfig,
    sanma,
  });
  if (!scored) return err("noYaku");

  // 役満は通常役と複合しない。ライブラリは役満の手で通常役を返さないので、
  // アプリが後付けする立直・裏ドラ・ドラも同じく乗せない（判断は
  // applyAppScoringRules に集約。面子分解の候補も同じ規則を通る）
  const yakuman = hasYakumanYaku(scored.yakuResult);
  const ruled = applyAppScoringRules({
    tehai,
    answer: scored.answer,
    yakuResult: scored.yakuResult,
    isTsumo,
    jikaze,
    ruleConfig,
    riichi,
    nukiPeiCount,
  });
  let finalAnswer = ruled.answer;
  let yakuDetails: YakuDetail[] = [
    ...buildYakuDetailsFromResult(scored.yakuResult),
    ...ruled.additionalYakuDetails,
  ];

  // 表ドラ。ライブラリは役満の手でも翻数にドラを足して返す（支払いは役満
  // 単位で固定なので点数には効かない）が、内訳には出さず翻数も役満の翻に
  // 揃える（下の再計算）
  // ルール設定と抜いた北を渡すのは三麻のため（表示牌が一萬ならドラは九萬、
  // 西なら抜いた北にも乗る）。四麻ではどちらも結果を変えない
  const doraHan = yakuman
    ? 0
    : countDora(tehai, doraMarkers, { nukiPeiCount, ruleConfig });
  if (doraHan > 0) {
    yakuDetails = [...yakuDetails, { name: DORA_NAME, han: doraHan }];
  }
  // 抜きドラ。役ではないので、役満の手にはドラと同じく乗せない
  if (!yakuman && nukiPeiCount !== undefined && nukiPeiCount > 0) {
    yakuDetails = [...yakuDetails, { name: NUKI_DORA_NAME, han: nukiPeiCount }];
  }

  const detailsHan = sumYakuHan(yakuDetails);
  if (detailsHan !== finalAnswer.han) {
    finalAnswer = recalculateScore(finalAnswer, detailsHan, {
      isTsumo,
      isOya: isOya(jikaze),
      ruleConfig,
    });
  }

  if (finalAnswer.yakumanMultiplier >= 3) return err("unsupportedYakuman");

  return ok(
    assembleScoreQuestion({
      tehai,
      agariHai,
      isTsumo,
      jikaze,
      bakaze,
      doraMarkers,
      isRiichi: riichi !== undefined,
      uraDoraMarkers: riichi?.uraDoraMarkers,
      ruleConfig,
      sanma,
      answer: finalAnswer,
      originalAnswer: scored.answer,
      yakuDetails,
    }),
  );
}

/**
 * 点数区分（満貫未満 / 満貫以上）が出題する点数帯に入るか
 * 点数帯判定
 *
 * 点数帯を 1 つだけ指定したときに絞り込む。両方（または空）なら絞らない。
 * 引数を文字列で受けるのは、ライブラリが `ScoreLevel` の型を公開していない
 * ため（`core/constants` の `ScoreLevel` 参照）。
 */
export function isScoreLevelAllowed(
  scoreLevel: string,
  allowedRanges: readonly ScoreRange[],
): boolean {
  if (allowedRanges.length !== 1) return true;
  const isNormal = scoreLevel === ScoreLevel.Normal;
  return allowedRanges[0] === "nonMangan" ? isNormal : !isNormal;
}
