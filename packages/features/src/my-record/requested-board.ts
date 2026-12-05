import { DEFAULT_VARIANT, practiceBoardKey } from "../practice-menu-types";

import { isMyRecordMenuType } from "./menu-scope";
import type { PracticeBoard } from "../practice-menu-types";

/** URL クエリ（Next.js の解決済み searchParams・expo-router の useLocalSearchParams と同じ形） */
type ResolvedSearchParams = Record<
  string,
  string | readonly string[] | undefined
>;

/**
 * URL クエリ `?menu=&variant=` からマイレコードの土俵を読む
 * 要求土俵解決
 *
 * 練習結果ページの「マイレコードで推移を見る」と全履歴のページ送りが付ける。
 * `variant` が無ければ既定（設定を持たない練習の唯一の土俵）とみなす。
 * マイページのアクティビティの内訳は練習だけを指定する（経験値は練習ごとにしか
 * 集計しない）ので、その練習に無いバリアント（省いた既定を含む）も練習の指定
 * としては残す。どの土俵を開くかは {@link selectRecordBoard} が決める。
 * マイレコードが扱わない種別は undefined（呼び出し側は「指定なし」として扱う）。
 */
export function resolveRequestedBoard(
  params: ResolvedSearchParams,
): PracticeBoard | undefined {
  const menu = params.menu;
  if (typeof menu !== "string" || !isMyRecordMenuType(menu)) return undefined;

  const variant = params.variant;
  return {
    menuType: menu,
    variant: typeof variant === "string" ? variant : DEFAULT_VARIANT,
  };
}

/**
 * 記録のある土俵の中から、表示する土俵を選ぶ
 * 表示土俵選択
 *
 * 要求された土俵に記録があればそれ、無ければ同じ練習の記録のある最初の土俵
 * （練習だけの指定・記録の無いバリアント）、それも無ければ（要求なし・記録の
 * 無い練習）先頭の土俵に落とす — 空のダッシュボードを開かせない。記録が 1 件も
 * 無ければ undefined。web のマイレコードとアプリ向け API で同じ規則にする。
 *
 * @param boards 記録のある土俵（表示順）
 * @param requested 要求された土俵（`resolveRequestedBoard` の結果）
 */
export function selectRecordBoard(
  boards: readonly PracticeBoard[],
  requested: PracticeBoard | undefined,
): PracticeBoard | undefined {
  const requestedKey =
    requested === undefined ? undefined : practiceBoardKey(requested);
  return (
    boards.find((board) => practiceBoardKey(board) === requestedKey) ??
    boards.find((board) => board.menuType === requested?.menuType) ??
    boards[0]
  );
}
