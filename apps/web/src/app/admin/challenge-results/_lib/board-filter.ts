import {
  isExamMenuType,
  practiceMenuByType,
  PRACTICE_MENU_TYPES,
  type PracticeMenuDescriptor,
} from "@mahjong-scoring/features/practice-menu-types";

/** 土俵の絞り込みで練習とバリアントをつなぐ区切り（`<menuType>:<variant>`） */
const BOARD_SEPARATOR = ":";

/** 絞り込みに並べる練習（レジストリ順）。昇級試験は記録を残さないので除く */
export const FILTERABLE_PRACTICES: readonly PracticeMenuDescriptor[] =
  PRACTICE_MENU_TYPES.filter((menuType) => !isExamMenuType(menuType)).map(
    (menuType) => practiceMenuByType(menuType),
  );

/** 土俵の絞り込みの値。どちらも undefined なら絞り込まない */
export interface BoardFilter {
  readonly menuType: string | undefined;
  /** `menuType` があるときだけ。undefined はその練習のバリアントすべて */
  readonly leaderboardKey: string | undefined;
}

/**
 * 練習だけ、または練習とバリアントを `?board=` の値にする
 * 土俵絞り込み値
 */
export function boardFilterValue(menuType: string, variant?: string): string {
  return variant === undefined
    ? menuType
    : `${menuType}${BOARD_SEPARATOR}${variant}`;
}

/**
 * URL の `?board=` を練習とバリアントに読む
 * 土俵絞り込みの解釈
 *
 * 1 つの select で「練習すべて / 練習 1 つ / 練習のバリアント 1 つ」を選ぶため、
 * 値は `<menuType>` か `<menuType>:<variant>`。絞り込みに並ぶ練習とその
 * バリアント（レジストリ）に無い値は、絞り込まない（下の select に無い値を
 * 選んだ状態にしない）。
 */
export function parseBoardFilter(raw: string): BoardFilter {
  const [menuType, variant, ...rest] = raw.split(BOARD_SEPARATOR);
  const practice = FILTERABLE_PRACTICES.find((p) => p.menuType === menuType);
  if (practice === undefined || rest.length > 0) {
    return { menuType: undefined, leaderboardKey: undefined };
  }
  if (variant === undefined) {
    return { menuType: practice.menuType, leaderboardKey: undefined };
  }
  if (!practice.variants.includes(variant)) {
    return { menuType: undefined, leaderboardKey: undefined };
  }
  return { menuType: practice.menuType, leaderboardKey: variant };
}
