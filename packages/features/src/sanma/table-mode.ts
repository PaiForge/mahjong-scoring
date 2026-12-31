import {
  DEFAULT_TABLE_FORMAT,
  resolveSanmaRuleId,
  type SanmaRuleId,
  type TableFormat,
} from "@mahjong-scoring/core";

/**
 * アプリ全体の対局の形式（今どちらのモードか）
 * 対局の形式のモード
 *
 * ホーム・練習一覧・点数表など「どの問題や表を並べるか」を決める画面が読む。
 */
export interface TableMode {
  readonly tableFormat: TableFormat;
  /** 三麻で採点に使うルール。四麻のあいだは undefined */
  readonly sanmaRule: SanmaRuleId | undefined;
}

/** 四麻のモード。切り替えていない人・切り替えられない人はこれになる */
export const YONMA_MODE: TableMode = {
  tableFormat: DEFAULT_TABLE_FORMAT,
  sanmaRule: undefined,
};

/** 端末に保存した形式とルール（検証していない値） */
interface SavedTableMode {
  readonly tableFormat: unknown;
  readonly sanmaRule: unknown;
}

/**
 * 保存値から今のモードを決める
 * モード解決
 *
 * @design 切り替えは会員だけの機能
 * 未ログインの人は、端末に三麻が保存されていても（ログアウトした後など）四麻で
 * 見せる。切り替えの置き場所であるホームが、web の未ログインでは紹介ページに
 * なるため。戻す手段の無い三麻のまま残さない。保存値は消さず、次にログインした
 * ときは前に選んだ形式で始まる。
 *
 * @design モードは URL の意味を変えない
 * モードが決めるのは一覧や表の初期表示と、これから始める練習の URL に `table` を
 * 付けるかどうかだけ。すでにある URL（練習の play・問題ページ）は、誰がどちらの
 * モードで開いても同じ問題を出す。共有した URL の中身が相手の設定で変わるのを
 * 防ぎ、未ログインの人とクローラーにも三麻の問題を開けるようにするため。
 *
 * @param saved 端末に保存した値
 * @param canSwitch 切り替えを使える人か（会員か）
 */
export function resolveTableMode(
  saved: SavedTableMode,
  canSwitch: boolean,
): TableMode {
  if (!canSwitch) return YONMA_MODE;
  const sanmaRule = resolveSanmaRuleId(saved.tableFormat, saved.sanmaRule);
  return sanmaRule === undefined
    ? YONMA_MODE
    : { tableFormat: "sanma", sanmaRule };
}
