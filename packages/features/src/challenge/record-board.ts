import { DEFAULT_TABLE_FORMAT, type TableFormat } from "@mahjong-scoring/core";

import { practiceBoardKey, type PracticeBoard } from "../practice-menu-types";

/**
 * 対局の形式まで決めた記録の土俵
 * 記録の土俵
 *
 * 記録の表の土俵は (menu_type, leaderboard_key, table_format) の組で、四麻と
 * 三麻は順位も自己ベストも別に数える。記録を DB から引く・キャッシュする所は
 * {@link PracticeBoard} ではなくこちらを受け取る — 形式を省けると、渡し忘れた
 * 所で黙って四麻と三麻が混ざる。{@link PracticeBoard} だけを扱う画面
 * （ランキングの一覧・マイレコード）は四麻の土俵を並べている。
 */
export interface RecordBoard extends PracticeBoard {
  readonly tableFormat: TableFormat;
}

/**
 * 記録の土俵を 1 つの文字列キーにする（キャッシュのキー・タグ用）
 * 記録の土俵キー
 *
 * 四麻は {@link practiceBoardKey} と同じ文字列、三麻は形式を後ろに付ける。
 */
export function recordBoardKey(board: RecordBoard): string {
  const key = practiceBoardKey(board);
  return board.tableFormat === DEFAULT_TABLE_FORMAT
    ? key
    : `${key}:${board.tableFormat}`;
}
