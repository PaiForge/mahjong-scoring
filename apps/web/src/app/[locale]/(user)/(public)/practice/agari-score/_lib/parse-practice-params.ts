import {
  buildScoreGeneratorOptions,
  type ScoreGeneratorOptions,
} from "@mahjong-scoring/features/practice/score/generator-options";
import {
  HAND_SHAPE_PARAM,
  parseHandShape,
} from "@mahjong-scoring/features/practice/score/hand-shape-param";

import {
  TABLE_PARAM,
  parseTableParam,
} from "@mahjong-scoring/features/practice/score/table-param";

import { RANGE_PARAM, parseRangeValues } from "../../_lib/range-params";
import { ROLE_PARAM, parseRoleValues } from "../../_lib/role-params";
import { YAKU_PARAM, parseYakuValues } from "./yaku-filter-params";

/**
 * 無限練習（score）のクエリパラメータから問題生成オプションを組み立てる
 * 練習パラメータ解析
 *
 * - `ranges`: "non" / "plus" の複数指定。未指定時は両方
 * - `roles`: "oya" / "ko" の複数指定。未指定時は両方
 * - `yaku`: 出題役トークンの複数指定（OR）。未指定時は絞り込みなし
 * - `hand`: "menzen" / "furo" で手の形を絞る。未指定時は両方出す
 * - `table`: "sanma-tenhou" / "sanma-mahjong-soul" で三麻にする。未指定・未知の
 *   値は四麻。`readsTable` を渡した練習（和了形の点数計算）だけが読む
 *
 * 絞り込みからオプションを組む部分はモバイルと共有する（`buildScoreGeneratorOptions`）。
 *
 * @param options.readsTable - `table` を読むか（既定 false）。聴牌形の点数計算は
 *   三麻に対応していないので読まない（URL に書かれていても四麻で出題する）
 */
export function parseGeneratorOptionsFromParams(
  params: URLSearchParams,
  options: { readonly readsTable?: boolean } = {},
): ScoreGeneratorOptions {
  const ranges = parseRangeValues(params.getAll(RANGE_PARAM));
  const roles = parseRoleValues(params.getAll(ROLE_PARAM));
  return buildScoreGeneratorOptions({
    includeNonMangan: ranges.includeNonMangan,
    includeManganPlus: ranges.includeManganPlus,
    includeParent: roles.includeOya,
    includeChild: roles.includeKo,
    requiredYaku: parseYakuValues(params.getAll(YAKU_PARAM)),
    handShape: parseHandShape(params.get(HAND_SHAPE_PARAM)),
    sanmaRule: options.readsTable
      ? parseTableParam(params.get(TABLE_PARAM))
      : undefined,
  });
}

/**
 * 無限練習（score）のクエリパラメータから回答時間の計測（`measure`）を読み取る
 * 回答時間計測の解析
 *
 * 回答時間の計測は Pro の拡張機能。設定画面は Pro のときだけ `measure=1` を
 * 付け、盤面は特典の有無をサーバーの返事（`beginPracticeQuestion`）で改めて
 * 確かめる。
 *
 * 答え方（役・翻数と符・5翻以上の答え方・満貫以上の符）は URL に載せず、
 * 保存した設定ストア（`useAgariScoreSettingsStore` / `useTenpaiScoreSettingsStore`）
 * から読む。URL に載せると、解答中に答え方を切り替えたとき URL が変わり、盤面は
 * 「クエリが変わったら出題し直す」ので問題を作り直して成績を戻し、無料枠を
 * 1 回消費してしまう（答え方だけを比較から外す分岐が要る）。URL を初期値にして
 * 画面内だけ上書きする形も、URL・保存値・画面の 3 つが食い違うので採らない。
 * 保存値を正本にすると、解答中の切り替えは保存値の書き換えだけで済み、設定画面・
 * 次の問題・次回とも同じ値になる（アプリは元からこの形）。レッスンの「関連する
 * 練習」から開いても保存した答え方に従う。以前の URL に残っている答え方の
 * パラメータは黙って無視する。
 *
 * 出題条件（`ranges`・`roles`・`yaku`・`hand`・`table`）と `problem` は今までどおり
 * クエリから読む（{@link parseGeneratorOptionsFromParams}）。
 */
export function parseMeasureTimeFromParams(params: URLSearchParams): boolean {
  return params.get("measure") === "1";
}
