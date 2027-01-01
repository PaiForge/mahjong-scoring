/**
 * 作成した問題のメモの長さの上限（文字数）
 *
 * 表 `curated_problems` の CHECK・保存の Server Action・フォームの入力欄が同じ値を使う。
 * フォーム（クライアント）からも読むので、DB のモジュールに置かない。
 */
export const CURATED_PROBLEM_NOTE_MAX_LENGTH = 2000;
