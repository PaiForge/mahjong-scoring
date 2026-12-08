/**
 * ブラウザ経由のログイン（OAuth）を出す条件と、戻ってきた URL の読み方
 * OAuthの出す条件と戻りの読み方
 *
 * このモジュールは純粋（React Native・Supabase を読まない）。
 */

/**
 * このビルドと端末で Google のログインを出すか
 * Googleログインの出す条件
 *
 * ビルドの変数 `EXPO_PUBLIC_OAUTH_PROVIDERS`（カンマ区切り。例: `google`）に `google` が
 * あるビルドだけが出す。アプリは Google のクライアント ID を持たず、Supabase に設定された
 * Google プロバイダ（web と同じもの）をブラウザで開くので、端末側に要る設定はこの印だけ。
 * 印を既定で立てないのは、Supabase の許可リストにアプリの戻り先を足す前のビルドが、
 * 押しても失敗するだけのボタンを出さないため。
 *
 * 画面確認用の web 版では出さない（戻り先がアプリのスキームで、ブラウザには戻れない）。
 *
 * 変数は一覧の形にしてある。Android に Apple のログインをブラウザ経由で足すときは、
 * 同じ変数に `apple` を並べて読む（今は読まない。iOS の Apple はネイティブのシートで、
 * 変数に依らず出る）。
 *
 * @param setting - `EXPO_PUBLIC_OAUTH_PROVIDERS` の値
 * @param platform - `Platform.OS`
 */
export function isGoogleSignInOffered({
  setting,
  platform,
}: {
  readonly setting: string | undefined;
  readonly platform: string;
}): boolean {
  if (platform !== "ios" && platform !== "android") return false;
  return (setting ?? "")
    .split(",")
    .some((name) => name.trim().toLowerCase() === "google");
}

/** ブラウザから戻ってきた URL の中身 */
export type OAuthRedirect =
  | { readonly kind: "code"; readonly code: string }
  | { readonly kind: "error"; readonly description: string };

/**
 * PKCE のログインの後に Supabase がブラウザを戻す URL を読む
 * OAuthの戻りURLの解釈
 *
 * 成功なら `?code=` が付く。断られたとき（本人が同意しなかった・プロバイダが無効）は
 * `error` / `error_description` が、クエリか、Supabase の版によってはフラグメントに付く。
 * どちらも無い URL は失敗として扱う。
 *
 * `URL` で解釈しない。アプリのスキームの URL（`mahjong-scoring://auth-callback?code=…`）を
 * Hermes の `URL` が web と同じに読むとは限らないため、区切りの位置で切り出す。
 *
 * @param url - ブラウザが戻ってきた URL
 */
export function parseOAuthRedirect(url: string): OAuthRedirect {
  const params = new URLSearchParams();
  const queryStart = url.indexOf("?");
  const hashStart = url.indexOf("#");
  if (queryStart !== -1 && (hashStart === -1 || queryStart < hashStart)) {
    const end = hashStart === -1 ? url.length : hashStart;
    new URLSearchParams(url.slice(queryStart + 1, end)).forEach(
      (value, key) => {
        params.set(key, value);
      },
    );
  }
  if (hashStart !== -1) {
    new URLSearchParams(url.slice(hashStart + 1)).forEach((value, key) => {
      if (!params.has(key)) params.set(key, value);
    });
  }
  const code = params.get("code");
  if (code) return { kind: "code", code };
  return {
    kind: "error",
    description:
      params.get("error_description") ??
      params.get("error") ??
      "no code in redirect",
  };
}
