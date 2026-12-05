import {
  DOJO_PATH,
  LESSONS_PATH,
  MYPAGE_ACCOUNT_DELETE_PATH,
  MYPAGE_ACCOUNT_PATH,
  MYPAGE_PATH,
  PRACTICE_PATH,
  PREFERENCES_PATH,
} from "@mahjong-scoring/features/routes";

/** 点数表のタブ（役一覧・用語集の入口） */
const SCORE_TABLE_TAB_PATH = "/score-table";

/**
 * 戻る履歴が無いときの戻り先
 * 戻り先の既定
 *
 * ディープリンクやアプリの再起動で画面を直接開くと、スタックに下の画面が
 * 無い。そのときヘッダーの戻るは、その画面を開く入口のタブ（一覧）へ
 * 送る。どこから開いても練習一覧へ送ると、レッスンを読んでいた人が
 * 練習のタブに落ちる。
 *
 * - レッスン → レッスンの目次
 * - 道場・級の詳細・昇級試験 → 道場
 * - 参照（役一覧・用語）→ 点数表のタブ（表の下に入口がある）
 * - 設定の下のページ → 設定、設定 → マイページ（入口がマイページのため）
 * - 退会 → アカウント、それ以外のマイページの下のページ → マイページ、
 *   マイページ → ホーム（入口がホームのヘッダーのため）
 * - ログイン・登録 → ホーム（入口がホームとマイページの記録の案内のため）
 * - 本日の問題 → ホーム（入口がホームのカードのため）
 * - それ以外（練習）→ 練習一覧
 *
 * ルートのスタックに anchor（`unstable_settings` の `anchor` / `initialRouteName`）は
 * 置かない。置くとディープリンクで開いた画面の下に必ずタブが入り、全部の戻り先が
 * ホームになって、この「入口のタブへ戻す」決まりと食い違う。直接開いた画面は
 * 下に画面を持たないので、`Screen` の戻る / ×（モーダルなら `useCloseModal`）は
 * これまでどおりここで決めた行き先へ置き換える。
 *
 * 解答中の画面の × だけは、ここではなく呼び出し側（`useCloseSession`）が
 * その練習・試験の説明画面へ置き換える（入口のタブではなく、始める前の画面へ戻す）。
 *
 * @param pathname 今の画面のパス（`usePathname()`）
 */
export function backFallbackHref(pathname: string): string {
  const [section, child] = pathname.split("/").filter(Boolean);
  switch (section) {
    case "lessons":
      return LESSONS_PATH;
    case "dojo":
    case "exam":
      return DOJO_PATH;
    case "reference":
      return SCORE_TABLE_TAB_PATH;
    case "preferences":
      return child === undefined ? MYPAGE_PATH : PREFERENCES_PATH;
    case "mypage":
      if (child === undefined) return "/";
      return pathname === MYPAGE_ACCOUNT_DELETE_PATH
        ? MYPAGE_ACCOUNT_PATH
        : MYPAGE_PATH;
    case "sign-in":
    case "sign-up":
    case "daily-problem":
      return "/";
    default:
      return PRACTICE_PATH;
  }
}
