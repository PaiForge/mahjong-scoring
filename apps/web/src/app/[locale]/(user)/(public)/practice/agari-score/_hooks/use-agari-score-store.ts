import { recordYakuAnswer } from "../../_lib/yaku-answer-record";
import { createAgariScoreStore } from "@mahjong-scoring/features/practice/score/use-agari-score-store";

import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { useTableModeStore } from "@/app/_hooks/use-table-mode";

import { archiveAgariQuestion } from "../../_lib/problem-archive";

/**
 * 和了形の点数計算のストア（web）
 * 点数練習ストア
 *
 * モジュールスコープに置き、盤面を離れても解答中の問題を保つ（料金ページを
 * 見て戻ったときに引き継ぐため）。生成できた問題は保存 API へ送る（送信は
 * 待たず、失敗しても練習を止めない。`_lib/problem-archive.ts`）。
 *
 * 三麻のルールは、モード（四麻 / 三麻）に関わらず端末に保存した値を読む。問題ページ・
 * 共有のリンクで開いた三麻の盤面を採点するためのもので、四麻のモードの人・未ログインの
 * 人も三麻の問題を開ける（ルールを選んだことが無ければ既定の天鳳）。
 */
export const useAgariScoreStore = createAgariScoreStore(
  () => useRuleSettingsStore.getState(),
  archiveAgariQuestion,
  recordYakuAnswer,
  () => useTableModeStore.getState().sanmaRule,
);
