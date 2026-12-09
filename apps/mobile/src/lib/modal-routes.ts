import {
  MYPAGE_PLAN_PATH,
  PREFERENCES_PATH,
  SETUP_USERNAME_PATH,
} from "@mahjong-scoring/features/routes";

/**
 * ルートのスタックでモーダルとして出すルート名
 * モーダルのルート
 *
 * グループ 2 つ（解答中の画面と結果の `(session)`・認証とプランと設定の
 * `(account)`）と、詳細のシート 3 つ（用語・お知らせ・級の詳細）。
 * `app/_layout.tsx` の `Stack.Screen` の `presentation` と同じ集合を持つ。
 *
 * iOS では、モーダルの後に積んだ通常の画面（card）はモーダルの下に入って
 * 見えない（ネイティブのスタックはモーダルの列を push の列の上に提示する）。
 * モーダルの中から通常の画面を開くときは、先にモーダルを閉じる
 * （`useOpenFromModal`）。その数を数えるのに使う。
 */
export const MODAL_ROUTE_NAMES: ReadonlySet<string> = new Set([
  "(session)",
  "(account)",
  "reference/glossary/[slug]",
  "announcements/[slug]",
  "dojo/ranks/[slug]",
]);

/**
 * `(account)` のグループに入る画面のパス。その下のパス（`/sign-up/verify-email`）も含む
 *
 * 解答中の画面（全画面のモーダル）や他のモーダルの中から入る画面だけを
 * 置く。マイページとその奥の画面（マイレコード・ランキング・通知・アカウント・
 * 退会）はルートのスタックの通常の画面（理由は `app/(account)/_layout.tsx`）。
 */
const ACCOUNT_PATHS: readonly string[] = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  SETUP_USERNAME_PATH,
  MYPAGE_PLAN_PATH,
  PREFERENCES_PATH,
];

/**
 * 行き先が `(account)` の画面か（クエリ・ハッシュは見ない）
 * アカウントの画面の判定
 *
 * ログイン・登録（確認コードの画面を含む）・パスワードの再設定・ユーザー名の
 * 設定・プラン・設定（役の並び順を含む）。`(account)` はモーダルの中にスタックを持つので、その中の画面へは
 * モーダルを閉じずに積む。
 *
 * @param href - 行き先（`/sign-in?x=1` のようなクエリ付きでよい）
 */
export function isAccountHref(href: string): boolean {
  const pathname = href.split(/[?#]/, 1)[0] ?? href;
  return ACCOUNT_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/**
 * ルートのスタックの末尾に連なるモーダルの数
 * 末尾のモーダルの数
 *
 * `index`（今見えている画面）から下へ、{@link MODAL_ROUTE_NAMES} に入る
 * 画面が続く数を返す。いちばん上がモーダルでなければ 0。
 *
 * @param routes - ルートのスタックの画面の列（`navigation.getState().routes`）
 * @param index - 今見えている画面の位置（`state.index`）
 */
export function trailingModalCount(
  routes: readonly { readonly name: string }[],
  index: number,
): number {
  let count = 0;
  for (let i = Math.min(index, routes.length - 1); i >= 0; i--) {
    const route = routes[i];
    if (route === undefined || !MODAL_ROUTE_NAMES.has(route.name)) break;
    count++;
  }
  return count;
}
