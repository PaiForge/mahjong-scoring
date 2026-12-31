import type {
  QuestionGeneratorOptions,
  SanmaRuleId,
} from "@mahjong-scoring/core";

/**
 * 翻数即答の出題オプション
 * 翻数即答出題条件
 *
 * 四麻は端末のルール設定を読まない既定の出題（undefined）。三麻はルールの名前
 * だけを渡す。ダブル役満の手も落とさない — 答えは区分（満貫…役満）で、
 * ダブル役満は役満にまとまるため、天鳳と雀魂で正解が割れない。
 * web・アプリの盤面とサーバーの出題が同じ条件で作るために features に置く。
 *
 * @param sanmaRule - 三麻で出題するルール。四麻は undefined
 */
export function hanCountGenerateOptions(
  sanmaRule: SanmaRuleId | undefined,
): QuestionGeneratorOptions | undefined {
  return sanmaRule === undefined ? undefined : { sanma: sanmaRule };
}
