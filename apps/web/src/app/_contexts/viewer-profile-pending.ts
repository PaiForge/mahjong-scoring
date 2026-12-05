/**
 * 閲覧者のプロフィール（特典・アバター）がまだ決まっていないか
 * プロフィール未確定判定
 *
 * 認証の解決中か、ログイン済みでプロフィールの取得中なら true。未ログインと
 * 決まった時点で false になる（未ログインの人はプロフィールを待たない）。
 * 特典で出し分ける画面は、これが true の間はどちらの出し方にも決めずに
 * スケルトンで待つ。
 *
 * `auth-context` はテストでモックに差し替えられるので、判定はこの別ファイルに置く。
 *
 * @param auth - `useAuth()` の認証とプロフィールの読み込みの状態
 */
export function isViewerProfilePending(auth: {
  readonly user: object | null;
  readonly isLoading: boolean;
  readonly isProfileLoading: boolean;
}): boolean {
  return auth.isLoading || (auth.user !== null && auth.isProfileLoading);
}
